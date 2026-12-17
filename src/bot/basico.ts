import {
  calcularEnvido,
  calcularFlor,
  equipoDe,
  esCantoEnvidoValido,
  idCarta,
  type Accion,
  type Partida,
} from '../engine';
import { elegirCarta, fuerzaMano, prepararDecision, responder } from './comun';

/**
 * Bot del nivel Medio: heurísticas simples y algo de azar.
 * Decide con lo que sabe un jugador: sus cartas, las jugadas y los cantos.
 */
export function decidirBasico(
  partida: Partida,
  yo: number,
  azar: () => number = Math.random,
): Accion | null {
  const ctx = prepararDecision(partida, yo);
  if (!ctx) return null;
  const { r, pend, puede } = ctx;
  const mias = r.iniciales[yo]!;
  const envido = calcularEnvido(mias, r.muestra);
  const flor = calcularFlor(mias, r.muestra, {
    florSinPiezaSuma20: partida.config.florSinPiezaSuma20,
  });
  const fuerza = fuerzaMano(r, yo);

  // ── Contestar ──
  if (pend && pend.equipo === equipoDe(yo)) {
    switch (pend.tipo) {
      case 'perros':
        return {
          tipo: 'responder_perros',
          jugador: yo,
          tanto:
            flor !== null
              ? flor >= 36
                ? 'quiero'
                : 'no_quiero'
              : envido >= 30
                ? 'quiero'
                : 'no_quiero',
          truco: fuerza >= 0.55 ? 'quiero' : 'no_quiero',
        };
      case 'flor': {
        const f = flor ?? 0;
        if (r.flor.ultimoCanto === 'flor') {
          if (f >= 44) return { tipo: 'cantar_flor', jugador: yo, canto: 'contra_flor_al_resto' };
          if (f >= 37) return { tipo: 'cantar_flor', jugador: yo, canto: 'con_flor_envido' };
          return { tipo: 'cantar_flor', jugador: yo, canto: 'la_mia_es_flor' };
        }
        if (r.flor.ultimoCanto === 'con_flor_envido' && f >= 44) {
          return { tipo: 'cantar_flor', jugador: yo, canto: 'contra_flor_al_resto' };
        }
        return responder(yo, f >= (r.flor.ultimoCanto === 'contra_flor_al_resto' ? 42 : 34));
      }
      case 'envido': {
        const cadena = r.envido.cantos.map((c) => c.canto);
        const hayFalta = cadena.includes('falta_envido');
        if (
          !hayFalta &&
          envido >= 33 &&
          esCantoEnvidoValido(cadena, 'real_envido') &&
          azar() < 0.5
        ) {
          return { tipo: 'cantar_envido', jugador: yo, canto: 'real_envido' };
        }
        return responder(yo, envido >= (hayFalta ? 31 : 27));
      }
      case 'truco': {
        // El envido está primero.
        const conEnvido = puede((a) => a.tipo === 'cantar_envido' && a.canto === 'envido');
        if (conEnvido && envido >= 29) return conEnvido;
        const subir = puede((a) => a.tipo === 'cantar_truco');
        if (subir && fuerza >= 0.78 && azar() < 0.6) return subir;
        if (fuerza >= 0.45 || (fuerza >= 0.3 && azar() < 0.25)) return responder(yo, true);
        return responder(yo, false);
      }
    }
  }
  if (pend || r.turno !== yo) return null;

  // ── En mi turno ──
  const cantarEnvido = puede((a) => a.tipo === 'cantar_envido');
  if (cantarEnvido && envido >= 28 && azar() < 0.75) {
    const canto = envido >= 33 && azar() < 0.4 ? 'real_envido' : 'envido';
    return { tipo: 'cantar_envido', jugador: yo, canto };
  }
  const gritar = puede((a) => a.tipo === 'cantar_truco');
  if (gritar && r.truco.nivel === 0 && fuerza >= 0.7 && azar() < 0.45) return gritar;
  if (gritar && r.truco.nivel > 0 && fuerza >= 0.85 && azar() < 0.35) return gritar;

  const carta = elegirCarta(r, yo);
  return carta ? { tipo: 'jugar_carta', jugador: yo, carta: idCarta(carta) } : null;
}
