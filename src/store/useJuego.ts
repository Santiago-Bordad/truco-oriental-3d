import { create } from 'zustand';
import {
  aplicar,
  crearPartida,
  iniciarRondaConCartas,
  type Accion,
  type Equipo,
  type Evento,
  type MotivoPuntos,
  type Partida,
} from '../engine';
import { decidirBot, type Dificultad } from '../bot';
import { fraseAlAzar } from '../game/frases';
import { cartasDe, validarEscenario, type Escenario } from '../game/escenarios';
import { callarVoz, decir } from '../audio/voz';

export const MI_ASIENTO = 0;
export const NOMBRES = ['Vos', 'Don Ramón'];
const BOTS = [1];

const NOMBRE_CANTO: Record<string, string> = {
  envido: 'Envido',
  real_envido: 'Real envido',
  falta_envido: 'Falta envido',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_cuatro: 'Vale cuatro',
  flor: 'Flor',
  la_mia_es_flor: 'La mía es flor',
  con_flor_envido: 'Con flor envido',
  contra_flor_al_resto: 'Contra flor al resto',
  me_voy_al_mazo: 'Me voy al mazo',
  echar_los_perros: 'A ley de juego, ¡está todo dicho!',
  quiero: 'Quiero',
  no_quiero: 'No quiero',
};

export function nombreCanto(canto: string): string {
  if (canto.includes(':')) {
    // Respuesta a los perros: "en_ley:no_quiero:quiero" → "En ley se pasa y se quiere"
    const [ley, tanto, truco] = canto.split(':');
    const dice = (r?: string) => (r === 'quiero' ? 'se quiere' : 'se pasa');
    return `${ley === 'en_ley' ? 'En ley' : 'A punto'} ${dice(tanto)} y ${dice(truco)}`;
  }
  return NOMBRE_CANTO[canto] ?? canto;
}

export interface Burbuja {
  id: number;
  jugador: number;
  titulo: string;
  /** Versos de la frase (solo truco, falta envido y flor). */
  versos: string[] | null;
  /** Palabra del canto para resaltar en el último verso. */
  resaltar: string | null;
}

export interface LineaResumen {
  equipo: Equipo;
  puntos: number;
  motivo: MotivoPuntos;
}

/** Lo que se elige al crear la partida. */
export interface OpcionesPartida {
  puntosTotales: number;
  dificultad: Dificultad;
  /** Modo de prueba: primera ronda con cartas y puntajes elegidos. */
  escenario?: Escenario;
}

interface JuegoState {
  partida: Partida | null;
  opciones: OpcionesPartida;
  /** Se incrementa con cada reparto (para reiniciar las animaciones de las cartas). */
  rondaId: number;
  burbujas: Burbuja[];
  resumen: LineaResumen[];
  error: string | null;
  iniciar: (opciones: OpcionesPartida) => void;
  jugar: (accion: Accion) => boolean;
  revancha: () => void;
  salir: () => void;
}

let temporizador: ReturnType<typeof setTimeout> | undefined;
let idBurbuja = 1;

const PAUSA_BOT_MS = 1100;
const PAUSA_VERSO_MS = 3800;
const PAUSA_ENTRE_RONDAS_MS = 3200;

export const useJuego = create<JuegoState>((set, get) => {
  function quitarBurbuja(id: number, ms: number) {
    setTimeout(() => set((s) => ({ burbujas: s.burbujas.filter((b) => b.id !== id) })), ms);
  }

  /** Convierte eventos del motor en globos, resumen de puntos, etc. Devuelve si hubo verso. */
  function procesar(eventos: Evento[]): boolean {
    let huboVerso = false;
    const nuevas: Burbuja[] = [];
    let { resumen, rondaId } = get();
    for (const e of eventos) {
      if (e.tipo === 'reparto') {
        resumen = [];
        rondaId++;
      } else if (e.tipo === 'canto' || e.tipo === 'respuesta') {
        const canto = e.tipo === 'canto' ? e.canto : e.respuesta;
        const versos = fraseAlAzar(canto);
        if (versos) huboVerso = true;
        decir(versos ? versos.join('. ') : nombreCanto(canto));
        nuevas.push({
          id: idBurbuja++,
          jugador: e.jugador,
          titulo: nombreCanto(canto),
          versos,
          resaltar: versos ? nombreCanto(canto).toLowerCase() : null,
        });
      } else if (e.tipo === 'tanto') {
        decir(`${e.valor}${e.tipoTanto === 'flor' ? ' de flor' : ''}`);
        nuevas.push({
          id: idBurbuja++,
          jugador: e.jugador,
          titulo: `${e.valor}${e.tipoTanto === 'flor' ? ' de flor' : ''}`,
          versos: null,
          resaltar: null,
        });
      } else if (e.tipo === 'puntos') {
        resumen = [...resumen, { equipo: e.equipo, puntos: e.puntos, motivo: e.motivo }];
      }
    }
    // Un solo globo por jugador a la vez: el último reemplaza a los anteriores.
    const porJugador = new Map<number, Burbuja>();
    for (const b of nuevas) porJugador.set(b.jugador, b);
    const reemplazos = [...porJugador.values()];
    set((s) => ({
      resumen,
      rondaId,
      burbujas: [...s.burbujas.filter((b) => !porJugador.has(b.jugador)), ...reemplazos],
    }));
    for (const b of reemplazos) quitarBurbuja(b.id, b.versos ? PAUSA_VERSO_MS + 600 : 2200);
    return huboVerso;
  }

  function ejecutar(accion: Accion): boolean {
    const p = get().partida;
    if (!p) return false;
    const r = aplicar(p, accion);
    if (!r.ok) {
      set({ error: r.error });
      return false;
    }
    set({ partida: r.partida, error: null });
    const huboVerso = procesar(r.eventos);
    programar(huboVerso);
    return true;
  }

  /** Decide qué pasa después: repartir, o que juegue un bot. */
  function programar(huboVerso = false) {
    clearTimeout(temporizador);
    const p = get().partida;
    if (!p || p.fase === 'terminada') return;
    if (p.fase === 'esperando_reparto') {
      temporizador = setTimeout(() => ejecutar({ tipo: 'repartir' }), PAUSA_ENTRE_RONDAS_MS);
      return;
    }
    for (const bot of BOTS) {
      const accion = decidirBot(p, bot, get().opciones.dificultad);
      if (accion) {
        const pausa = (huboVerso ? PAUSA_VERSO_MS : PAUSA_BOT_MS) + Math.random() * 500;
        temporizador = setTimeout(() => ejecutar(accion), pausa);
        return;
      }
    }
  }

  return {
    partida: null,
    opciones: { puntosTotales: 30, dificultad: 'medio' },
    rondaId: 0,
    burbujas: [],
    resumen: [],
    error: null,
    iniciar: (opciones) => {
      clearTimeout(temporizador);
      callarVoz();
      const esc = opciones.escenario;
      if (esc && validarEscenario(esc) !== null) {
        set({ error: validarEscenario(esc) });
        return;
      }
      const partida = crearPartida({
        config: { puntosTotales: esc?.puntosTotales ?? opciones.puntosTotales, modo: '1v1' },
        semilla: Math.floor(Math.random() * 2 ** 31),
        // La mano es el de la derecha del que reparte.
        repartidor: esc ? (esc.mano === 'yo' ? 1 : 0) : Math.random() < 0.5 ? 0 : 1,
      });
      set({ partida, opciones, burbujas: [], resumen: [], error: null });
      if (!esc) {
        ejecutar({ tipo: 'repartir' });
        return;
      }
      partida.puntos = [...esc.puntos];
      const r = iniciarRondaConCartas(
        partida,
        [cartasDe(esc.mias), cartasDe(esc.bot)],
        cartasDe([esc.muestra])[0]!,
      );
      set({ partida: r.partida });
      procesar(r.eventos);
      programar();
    },
    jugar: (accion) => ejecutar(accion),
    revancha: () => get().iniciar(get().opciones),
    salir: () => {
      clearTimeout(temporizador);
      callarVoz();
      set({ partida: null, burbujas: [], resumen: [], error: null });
    },
  };
});
