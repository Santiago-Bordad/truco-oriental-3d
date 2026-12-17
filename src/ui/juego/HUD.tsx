import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  accionesValidas,
  calcularFlor,
  nombreCarta,
  pendiente,
  puntosDeMalas,
  type Accion,
  type MotivoPuntos,
  type Respuesta,
} from '../../engine';
import { MI_ASIENTO, NOMBRES, nombreCanto, useJuego } from '../../store/useJuego';
import { useOpciones } from '../../store/useOpciones';
import { callarVoz } from '../../audio/voz';
import { DIFICULTADES } from '../../bot';
import Contador from './Contador';
import Globo from './Globo';

const NIVEL = ['', 'Truco', 'Retruco', 'Vale cuatro'];
const EQUIPOS = ['Nosotros', 'Ellos'];
const MOTIVO: Record<MotivoPuntos, string> = {
  envido: 'Envido',
  envido_no_querido: 'Envido no querido',
  flor: 'Flor',
  con_flor_envido: 'Con flor envido',
  contra_flor_al_resto: 'Contra flor al resto',
  flor_negada: 'Flor negada (no la cantó)',
  falta_envido_perros: 'Falta envido (perros)',
  truco: 'Ronda',
  truco_no_querido: 'Truco no querido',
  mazo: 'Se fue al mazo',
};

function PanelPerros({
  enLey,
  onResponder,
}: {
  enLey: boolean;
  onResponder: (t: Respuesta, tr: Respuesta) => void;
}) {
  const [tanto, setTanto] = useState<Respuesta>('no_quiero');
  const [truco, setTruco] = useState<Respuesta>('quiero');
  const opcion = (
    valor: Respuesta,
    actual: Respuesta,
    set: (r: Respuesta) => void,
    texto: string,
  ) => (
    <button type="button" className={actual === valor ? 'activo' : ''} onClick={() => set(valor)}>
      {texto}
    </button>
  );
  return (
    <div className="panel-perros">
      <h3>¡Te echaron los perros!</h3>
      <p className="panel-perros-ley">
        {enLey ? 'En ley (tenés flor)' : 'A punto (no tenés flor)'}
      </p>
      <div className="fila">
        <span>{enLey ? 'Contra flor al resto' : 'Falta envido'}</span>
        {opcion('quiero', tanto, setTanto, 'Quiero')}
        {opcion('no_quiero', tanto, setTanto, 'Paso')}
      </div>
      <div className="fila">
        <span>Truco</span>
        {opcion('quiero', truco, setTruco, 'Quiero')}
        {opcion('no_quiero', truco, setTruco, 'Paso')}
      </div>
      <button type="button" className="primario" onClick={() => onResponder(tanto, truco)}>
        {nombreCanto(`${enLey ? 'en_ley' : 'a_punto'}:${tanto}:${truco}`)}
      </button>
    </div>
  );
}

export default function HUD({ onMenu, onSalir }: { onMenu: () => void; onSalir: () => void }) {
  const esperando = useJuego((s) => s.esperando);
  const opciones = useJuego((s) => s.opciones);
  const musica = useOpciones((s) => s.musica);
  const voz = useOpciones((s) => s.voz);
  const cambiar = useOpciones((s) => s.cambiar);
  const conSonido = musica || voz;
  const partida = useJuego((s) => s.partida);
  const resumen = useJuego((s) => s.resumen);
  const burbuja = useJuego((s) => s.burbujas.find((b) => b.jugador === MI_ASIENTO));
  const jugar = useJuego((s) => s.jugar);
  const revancha = useJuego((s) => s.revancha);

  // Mientras Don Ramón habla o piensa no se muestran botones.
  const validas = useMemo(
    () => (partida && !esperando ? accionesValidas(partida, MI_ASIENTO) : []),
    [partida, esperando],
  );
  if (!partida) return null;
  const r = partida.ronda;
  const pend = r && !r.terminada ? pendiente(r) : null;
  const total = partida.config.puntosTotales;
  const hay = (pred: (a: Accion) => boolean) => validas.find(pred);
  const hacer = (a: Accion) => {
    jugar(a);
  };

  // Estado en palabras
  let estado = '';
  if (partida.fase === 'en_ronda' && r) {
    if (esperando) estado = r.turno === MI_ASIENTO && !pend ? '' : `Juega ${NOMBRES[1]}…`;
    else if (pend?.equipo === 0) estado = '¿Qué contestás?';
    else if (pend) estado = `Esperando a ${NOMBRES[1]}…`;
    else if (r.turno === MI_ASIENTO) estado = 'Te toca';
    else estado = `Juega ${NOMBRES[1]}…`;
  }

  const botones: { accion: Accion; texto: string; clase?: string }[] = [];
  for (const a of validas) {
    switch (a.tipo) {
      case 'responder':
        botones.push({
          accion: a,
          texto: a.respuesta === 'quiero' ? 'Quiero' : 'No quiero',
          clase: a.respuesta === 'quiero' ? 'primario' : '',
        });
        break;
      case 'cantar_flor':
        botones.push({ accion: a, texto: nombreCanto(a.canto), clase: 'flor' });
        break;
      case 'cantar_truco': {
        const nivel = (r?.truco.propuesta?.nivel ?? r?.truco.nivel ?? 0) + 1;
        botones.push({ accion: a, texto: NIVEL[nivel] ?? 'Truco', clase: 'truco' });
        break;
      }
      case 'cantar_envido':
        botones.push({ accion: a, texto: nombreCanto(a.canto), clase: 'envido' });
        break;
    }
  }
  const mazo = hay((a) => a.tipo === 'irse_al_mazo');
  const perros = hay((a) => a.tipo === 'echar_perros');
  const debePerros = !esperando && pend?.tipo === 'perros' && pend.equipo === 0;
  const enLey = !!r && calcularFlor(r.iniciales[MI_ASIENTO]!, r.muestra) !== null;

  const ganoRonda = r?.terminada ? r.ganador : null;

  return (
    <div className="hud">
      <div className="hud-arriba">
        <div className="marcador">
          <Contador nombre={EQUIPOS[0]!} puntos={partida.puntos[0]} total={total} propio />
          <Contador nombre={EQUIPOS[1]!} puntos={partida.puntos[1]} total={total} propio={false} />
          <div className="marcador-pie">
            A {total} · malas y buenas de {puntosDeMalas(total)} ·{' '}
            {DIFICULTADES.find((d) => d.id === opciones.dificultad)?.nombre}
            {opciones.escenario ? ' · prueba' : ''}
          </div>
        </div>
        <div className="hud-derecha">
          <div className="fila">
            <button
              type="button"
              className="boton-icono"
              aria-label={conSonido ? 'Silenciar' : 'Activar sonido'}
              title={conSonido ? 'Silenciar' : 'Activar sonido'}
              onClick={() => {
                if (conSonido) callarVoz();
                cambiar({ musica: !conSonido, voz: !conSonido });
              }}
            >
              {conSonido ? '🔊' : '🔇'}
            </button>
            <button
              type="button"
              className="boton-icono"
              aria-label="Menú (Esc)"
              title="Menú (Esc)"
              onClick={onMenu}
            >
              ☰
            </button>
          </div>
          {r && (
            <div className="chip-muestra" title="La muestra">
              Muestra: <strong>{nombreCarta(r.muestra)}</strong>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {partida.fase === 'esperando_reparto' && ganoRonda !== null && ganoRonda !== undefined && (
          <motion.div
            className="resumen-ronda"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <h3>Ronda para {EQUIPOS[ganoRonda]}</h3>
            {resumen.map((l, i) => (
              <p key={i} className={l.equipo === 0 ? 'nuestro' : 'de-ellos'}>
                +{l.puntos} {EQUIPOS[l.equipo]} · {MOTIVO[l.motivo]}
              </p>
            ))}
            <div className="fila">
              {perros && (
                <button type="button" className="perros" onClick={() => hacer(perros)}>
                  Echar los perros
                </button>
              )}
              {opciones.escenario && (
                <>
                  <button type="button" className="primario" onClick={revancha}>
                    Repetir la mano
                  </button>
                  <button type="button" onClick={() => hacer({ tipo: 'repartir' })}>
                    Siguiente ronda
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="hud-abajo">
        <AnimatePresence>
          {burbuja && <Globo key={burbuja.id} burbuja={burbuja} lado="abajo" />}
        </AnimatePresence>
        {estado && <div className="estado-juego">{estado}</div>}
        {debePerros && (
          <PanelPerros
            enLey={enLey}
            onResponder={(tanto, truco) =>
              hacer({ tipo: 'responder_perros', jugador: MI_ASIENTO, tanto, truco })
            }
          />
        )}
        <div className="acciones">
          {botones.map(({ accion, texto, clase }) => (
            <button key={texto} type="button" className={clase} onClick={() => hacer(accion)}>
              {texto}
            </button>
          ))}
          {mazo && (
            <button type="button" className="mazo" onClick={() => hacer(mazo)}>
              Me voy al mazo
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {partida.fase === 'terminada' && (
          <motion.div className="fin-partida" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="fin-tarjeta">
              <h2>{partida.ganador === 0 ? '¡Ganaste!' : 'Perdiste'}</h2>
              <p>
                {partida.puntos[0]} a {partida.puntos[1]}
              </p>
              <div className="fila">
                <button type="button" className="primario" onClick={revancha}>
                  {opciones.escenario ? 'Repetir la mano' : 'Revancha'}
                </button>
                <button type="button" onClick={onSalir}>
                  Volver al menú
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
