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
import { callarVoz, decir, pausarVoz, vozOcupada } from '../audio/voz';
import { sonidoCarta, sonidoPuntos, sonidoReparto } from '../audio/efectos';
import { useOpciones } from './useOpciones';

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
  /** Se está mostrando lo último que pasó (voz, globos, animación): todavía no se puede jugar. */
  esperando: boolean;
  /** Menú de pausa abierto: el juego se detiene. */
  pausado: boolean;
  pausar: (pausado: boolean) => void;
  iniciar: (opciones: OpcionesPartida) => void;
  jugar: (accion: Accion) => boolean;
  revancha: () => void;
  salir: () => void;
}

let temporizador: ReturnType<typeof setTimeout> | undefined;
let idBurbuja = 1;

const PAUSA_BOT_MS = 700;
const PAUSA_ENTRE_RONDAS_MS = 2600;
/** Cuánto se espera, como mínimo, para que se vea lo que pasó (con y sin voz). */
const MINIMO_MS = {
  verso: { conVoz: 900, sinVoz: 3200 },
  canto: { conVoz: 400, sinVoz: 1100 },
  carta: 650,
  reparto: 1300,
  nada: 250,
};
const MAXIMO_VOZ_MS = 20000;

interface Presentacion {
  verso: boolean;
  canto: boolean;
  carta: boolean;
  reparto: boolean;
}

/** Tareas esperando a que se cierre el menú de pausa. */
let pendientesPausa: (() => void)[] = [];
let generacion = 0;

export const useJuego = create<JuegoState>((set, get) => {
  function quitarBurbuja(id: number, ms: number) {
    setTimeout(() => set((s) => ({ burbujas: s.burbujas.filter((b) => b.id !== id) })), ms);
  }

  /** Corre `fn` dentro de `ms`, salvo que el juego esté en pausa (entonces, al reanudar). */
  function diferir(fn: () => void, ms: number) {
    const gen = generacion;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => {
      if (gen !== generacion) return;
      if (get().pausado) pendientesPausa.push(fn);
      else fn();
    }, ms);
  }

  /** Convierte eventos del motor en globos, resumen de puntos, voz y sonidos. */
  function procesar(eventos: Evento[]): Presentacion {
    const info: Presentacion = { verso: false, canto: false, carta: false, reparto: false };
    let huboPuntos = false;
    const nuevas: Burbuja[] = [];
    let { resumen, rondaId } = get();
    for (const e of eventos) {
      if (e.tipo === 'reparto') {
        resumen = [];
        rondaId++;
        info.reparto = true;
        sonidoReparto();
      } else if (e.tipo === 'carta') {
        info.carta = true;
        sonidoCarta();
      } else if (e.tipo === 'canto' || e.tipo === 'respuesta') {
        const canto = e.tipo === 'canto' ? e.canto : e.respuesta;
        const versos = fraseAlAzar(canto);
        if (versos) info.verso = true;
        info.canto = true;
        decir(versos ? versos.join('. ') : nombreCanto(canto));
        nuevas.push({
          id: idBurbuja++,
          jugador: e.jugador,
          titulo: nombreCanto(canto),
          versos,
          resaltar: versos ? nombreCanto(canto).toLowerCase() : null,
        });
      } else if (e.tipo === 'tanto') {
        info.canto = true;
        decir(`${e.valor}${e.tipoTanto === 'flor' ? ' de flor' : ''}`);
        nuevas.push({
          id: idBurbuja++,
          jugador: e.jugador,
          titulo: `${e.valor}${e.tipoTanto === 'flor' ? ' de flor' : ''}`,
          versos: null,
          resaltar: null,
        });
      } else if (e.tipo === 'flor_negada') {
        info.canto = true;
        decir(
          e.jugador === MI_ASIENTO
            ? 'Tenías flor y no la cantaste.'
            : `${NOMBRES[e.jugador]} tenía flor y no la cantó.`,
        );
        nuevas.push({
          id: idBurbuja++,
          jugador: e.jugador,
          titulo: `¡${e.valor} de flor sin cantar!`,
          versos: null,
          resaltar: null,
        });
      } else if (e.tipo === 'puntos') {
        resumen = [...resumen, { equipo: e.equipo, puntos: e.puntos, motivo: e.motivo }];
        huboPuntos = true;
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
    for (const b of reemplazos) quitarBurbuja(b.id, b.versos ? 4400 : 2200);
    if (huboPuntos) sonidoPuntos();
    return info;
  }

  /**
   * Espera a que termine de verse y de oírse lo que pasó (animación y voz) y recién
   * entonces sigue: así los botones aparecen cuando Don Ramón terminó de hablar.
   */
  function presentar(info: Presentacion) {
    set({ esperando: true });
    const conVoz = useOpciones.getState().voz;
    const minimo = info.verso
      ? MINIMO_MS.verso[conVoz ? 'conVoz' : 'sinVoz']
      : info.canto
        ? MINIMO_MS.canto[conVoz ? 'conVoz' : 'sinVoz']
        : info.reparto
          ? MINIMO_MS.reparto
          : info.carta
            ? MINIMO_MS.carta
            : MINIMO_MS.nada;
    const limite = Date.now() + minimo + MAXIMO_VOZ_MS;
    const revisar = () => {
      if (vozOcupada() && Date.now() < limite) {
        diferir(revisar, 120);
        return;
      }
      set({ esperando: false });
      programar();
    };
    diferir(revisar, minimo);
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
    presentar(procesar(r.eventos));
    return true;
  }

  /** Decide qué pasa después: repartir, o que juegue un bot. */
  function programar() {
    clearTimeout(temporizador);
    const p = get().partida;
    if (!p || p.fase === 'terminada') return;
    if (p.fase === 'esperando_reparto') {
      // En el modo de prueba no se reparte solo: se elige repetir la mano o seguir.
      if (get().opciones.escenario) return;
      diferir(() => ejecutar({ tipo: 'repartir' }), PAUSA_ENTRE_RONDAS_MS);
      return;
    }
    for (const bot of BOTS) {
      const accion = decidirBot(p, bot, get().opciones.dificultad);
      if (accion) {
        // Don Ramón "piensa" un ratito; mientras tanto no se muestran botones.
        set({ esperando: true });
        diferir(() => ejecutar(accion), PAUSA_BOT_MS + Math.random() * 400);
        return;
      }
    }
  }

  function cortar() {
    clearTimeout(temporizador);
    generacion++;
    pendientesPausa = [];
    callarVoz();
  }

  return {
    partida: null,
    opciones: { puntosTotales: 30, dificultad: 'medio' },
    rondaId: 0,
    burbujas: [],
    resumen: [],
    error: null,
    esperando: false,
    pausado: false,
    pausar: (pausado) => {
      if (pausado === get().pausado) return;
      set({ pausado });
      pausarVoz(pausado);
      if (!pausado) {
        const tareas = pendientesPausa;
        pendientesPausa = [];
        tareas.forEach((fn) => fn());
      }
    },
    iniciar: (opciones) => {
      cortar();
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
      set({
        partida,
        opciones,
        burbujas: [],
        resumen: [],
        error: null,
        esperando: false,
        pausado: false,
      });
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
      presentar(procesar(r.eventos));
    },
    jugar: (accion) => {
      const { esperando, pausado } = get();
      if (esperando || pausado) return false;
      return ejecutar(accion);
    },
    revancha: () => get().iniciar(get().opciones),
    salir: () => {
      cortar();
      set({
        partida: null,
        burbujas: [],
        resumen: [],
        error: null,
        esperando: false,
        pausado: false,
      });
    },
  };
});
