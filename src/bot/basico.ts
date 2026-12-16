import {
  accionesValidas,
  calcularEnvido,
  calcularFlor,
  equipoDe,
  esCantoEnvidoValido,
  idCarta,
  pendiente,
  poder,
  type Accion,
  type Carta,
  type Partida,
  type Ronda,
} from '../engine';

/**
 * Bot básico (base del nivel "Medio" de la Fase 4): heurísticas simples y algo de azar.
 * Decide con lo que sabe un jugador: sus cartas, las jugadas y los cantos.
 */
export function decidirBasico(
  partida: Partida,
  yo: number,
  azar: () => number = Math.random,
): Accion | null {
  const r = partida.ronda;
  if (partida.fase !== 'en_ronda' || !r || r.terminada || !r.participantes.includes(yo))
    return null;
  // Si no me toca contestar ni jugar, no hay nada que pensar.
  const pend = pendiente(r);
  if (pend ? pend.equipo !== equipoDe(yo) : r.turno !== yo) return null;
  const validas = accionesValidas(partida, yo);
  if (validas.length === 0) return null;
  const puede = (pred: (a: Accion) => boolean) => validas.find(pred) ?? null;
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

function responder(jugador: number, si: boolean): Accion {
  return { tipo: 'responder', jugador, respuesta: si ? 'quiero' : 'no_quiero' };
}

/** 0 a 1: qué tan buena es la mano para el truco, contando las manos ya ganadas. */
export function fuerzaMano(r: Ronda, yo: number): number {
  const valor = (c: Carta) => {
    const p = poder(c, r.muestra);
    if (p >= 96) return 1; // pieza
    if (p >= 87) return 0.85; // mata
    return Math.max(0, (p - 40) / 14); // 3 ≈ 0.7 … 4 ≈ 0.07
  };
  const cartas = r.manos[yo]!;
  const eq = equipoDe(yo);
  const ganadas = r.bazas.filter((b) => b.resultado === eq).length;
  const perdidas = r.bazas.filter(
    (b) => b.resultado !== undefined && b.resultado !== 'parda' && b.resultado !== eq,
  ).length;
  if (cartas.length === 0) return ganadas > perdidas ? 1 : 0;
  const mejor = Math.max(...cartas.map(valor));
  const promedio = cartas.reduce((s, c) => s + valor(c), 0) / cartas.length;
  return Math.min(1, Math.max(0, mejor * 0.6 + promedio * 0.4 + (ganadas - perdidas) * 0.2));
}

/** La carta justa: la más baja que gana la mano; si no se puede ganar, la más baja. */
function elegirCarta(r: Ronda, yo: number): Carta | null {
  const mano = [...r.manos[yo]!].sort((a, b) => poder(a, r.muestra) - poder(b, r.muestra));
  if (mano.length === 0) return null;
  const baza = r.bazas.at(-1)!;
  const eq = equipoDe(yo);
  const rivales = baza.jugadas.filter((j) => equipoDe(j.jugador) !== eq);
  const companeros = baza.jugadas.filter((j) => equipoDe(j.jugador) === eq);

  if (rivales.length > 0) {
    const mejorRival = Math.max(...rivales.map((j) => poder(j.carta, r.muestra)));
    const mejorMio = Math.max(0, ...companeros.map((j) => poder(j.carta, r.muestra)));
    if (mejorMio > mejorRival) return mano[0]!; // ya gana el compañero
    return mano.find((c) => poder(c, r.muestra) > mejorRival) ?? mano[0]!;
  }
  // Abro la mano
  const perdiPrimera =
    r.bazas[0]?.resultado !== undefined &&
    r.bazas[0].resultado !== eq &&
    r.bazas[0].resultado !== 'parda';
  if (perdiPrimera) return mano.at(-1)!; // obligado a ganar
  if (r.bazas.length === 1 && mano.length === 3) return mano[1]!; // en primera, la del medio
  return mano.at(-1)!;
}
