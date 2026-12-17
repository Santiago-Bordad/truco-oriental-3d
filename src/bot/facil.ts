import { calcularEnvido, calcularFlor, idCarta, type Accion, type Partida } from '../engine';
import { elegirCarta, fuerzaMano, prepararDecision, responder } from './comun';

/**
 * Bot Fácil: juega casi al azar y canta poco. Ideal para aprender.
 */
export function decidirFacil(
  partida: Partida,
  yo: number,
  azar: () => number = Math.random,
): Accion | null {
  const ctx = prepararDecision(partida, yo);
  if (!ctx) return null;
  const { r, pend, validas, puede } = ctx;
  const mias = r.iniciales[yo]!;
  const envido = calcularEnvido(mias, r.muestra);
  const flor = calcularFlor(mias, r.muestra, {
    florSinPiezaSuma20: partida.config.florSinPiezaSuma20,
  });
  const fuerza = fuerzaMano(r, yo);

  if (pend) {
    switch (pend.tipo) {
      case 'perros':
        return {
          tipo: 'responder_perros',
          jugador: yo,
          tanto: (flor ?? envido) >= 32 ? 'quiero' : 'no_quiero',
          truco: fuerza >= 0.6 ? 'quiero' : 'no_quiero',
        };
      case 'flor':
        return (
          puede((a) => a.tipo === 'cantar_flor' && a.canto === 'la_mia_es_flor') ??
          responder(yo, (flor ?? 0) >= 36 || azar() < 0.3)
        );
      case 'envido':
        return responder(yo, envido >= 27 || azar() < 0.25);
      case 'truco':
        return responder(yo, fuerza >= 0.5 || azar() < 0.3);
    }
  }

  const cantarEnvido = puede((a) => a.tipo === 'cantar_envido' && a.canto === 'envido');
  if (cantarEnvido && envido >= 31 && azar() < 0.35) return cantarEnvido;
  const gritar = puede((a) => a.tipo === 'cantar_truco');
  if (gritar && fuerza >= 0.85 && azar() < 0.25) return gritar;

  const cartas = validas.filter((a) => a.tipo === 'jugar_carta');
  if (cartas.length > 0 && azar() < 0.55) {
    return cartas[Math.floor(azar() * cartas.length)]!;
  }
  const carta = elegirCarta(r, yo);
  return carta ? { tipo: 'jugar_carta', jugador: yo, carta: idCarta(carta) } : null;
}
