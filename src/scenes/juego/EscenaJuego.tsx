import { useEffect, useMemo, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import LienzoPulperia from '../LienzoPulperia';
import Carta3D, { ANCHO, ALTO } from './Carta3D';
import Rival from './Rival';
import {
  camaraPara,
  escalaJugada,
  ESCALA_MUESTRA,
  MAZO,
  MUESTRA,
  SALIDA_MAZO,
  PLANO_ARRIBA,
  poseJugada,
  poseMano,
  poseRival,
} from './disposicion';
import { fijarAnisotropia, precargarCartas, texturaDorso } from '../cartas/texturasCartas';
import { accionesValidas, equipoDe, idCarta, pendiente, poder, type Carta } from '../../engine';
import { MI_ASIENTO, NOMBRES, useJuego } from '../../store/useJuego';
import Globo from '../../ui/juego/Globo';

const RIVAL = 1;

/** Forma actual de la pantalla y la cámara que le corresponde. */
function useCamara() {
  const size = useThree((s) => s.size);
  const aspecto = size.width / Math.max(1, size.height);
  return { aspecto, camara: useMemo(() => camaraPara(aspecto), [aspecto]) };
}

const objetivo = new THREE.Vector3();
const mirar = new THREE.Vector3();

/** Cámara en primera persona desde tu silla, con un leve movimiento al mover el mouse. */
function CamaraJugador() {
  const animada = useThree((s) => s.frameloop) === 'always';
  const invalidate = useThree((s) => s.invalidate);
  const { camara } = useCamara();
  // En modo "demanda" (calidad baja) hay que pedir un cuadro al cambiar de forma.
  useEffect(() => invalidate(), [camara, invalidate]);
  useFrame(({ camera, pointer }) => {
    const cam = camera as THREE.PerspectiveCamera;
    if (cam.fov !== camara.fov) {
      cam.fov = camara.fov;
      cam.updateProjectionMatrix();
    }
    objetivo.set(...camara.pos);
    if (animada) {
      objetivo.x += pointer.x * 0.05;
      objetivo.y += pointer.y * 0.03;
    }
    cam.position.lerp(objetivo, animada ? 0.05 : 1);
    cam.lookAt(mirar.set(...camara.mirar));
  });
  return null;
}

function Mazo() {
  return (
    <group position={MAZO.p} rotation={MAZO.r}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[ANCHO, 0.06, ALTO]} />
        <meshStandardMaterial color="#e9e0c8" roughness={0.9} />
      </mesh>
      <mesh rotation={[PLANO_ARRIBA, 0, 0]} position={[0, 0.031, 0]}>
        <planeGeometry args={[ANCHO, ALTO]} />
        <meshBasicMaterial
          map={texturaDorso()}
          color="#f2f2f2"
          alphaTest={0.5}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function CartasEnMesa() {
  const partida = useJuego((s) => s.partida);
  const rondaId = useJuego((s) => s.rondaId);
  const jugar = useJuego((s) => s.jugar);
  const esperando = useJuego((s) => s.esperando);
  const { aspecto, camara } = useCamara();
  const r = partida?.ronda;

  const jugables = useMemo(() => {
    if (!partida) return new Set<string>();
    return new Set(
      accionesValidas(partida, MI_ASIENTO).flatMap((a) =>
        a.tipo === 'jugar_carta' ? [a.carta] : [],
      ),
    );
  }, [partida]);

  if (!r) return null;
  const elementos: ReactNode[] = [];
  const reparto = (k: number) => 0.15 + k * 0.12;

  // Mis cartas en la mano
  const mias = r.manos[MI_ASIENTO]!;
  mias.forEach((c, i) => {
    const id = idCarta(c);
    const k = r.iniciales[MI_ASIENTO]!.findIndex((x) => idCarta(x) === id);
    elementos.push(
      <Carta3D
        key={`${rondaId}-${id}`}
        carta={c}
        desde={SALIDA_MAZO}
        retraso={reparto(k * 2 + 1)}
        destino={poseMano(camara, aspecto, i, mias.length)}
        interactiva={jugables.has(id) && !esperando}
        apagada={!jugables.has(id) && !r.terminada}
        onClick={
          jugables.has(id) && !esperando
            ? () => jugar({ tipo: 'jugar_carta', jugador: MI_ASIENTO, carta: id })
            : undefined
        }
      />,
    );
  });

  // Cartas del rival (solo se ve el dorso)
  const nRival = r.manos[RIVAL]!.length;
  for (let k = 0; k < nRival; k++) {
    elementos.push(
      <Carta3D
        key={`${rondaId}-rival-${k}`}
        carta={null}
        desde={SALIDA_MAZO}
        retraso={reparto(k * 2)}
        destino={poseRival(k, nRival)}
      />,
    );
  }

  // Cartas jugadas
  r.bazas.forEach((b, i) => {
    // La carta que ganó la mano (la más alta del equipo ganador; nada si fue parda).
    let ganadora: string | null = null;
    if (b.resultado !== undefined && b.resultado !== 'parda') {
      const delGanador = b.jugadas.filter((j) => equipoDe(j.jugador) === b.resultado);
      const mejor = delGanador.reduce<(typeof delGanador)[number] | null>(
        (m, j) => (!m || poder(j.carta, r.muestra) > poder(m.carta, r.muestra) ? j : m),
        null,
      );
      ganadora = mejor ? idCarta(mejor.carta) : null;
    }
    for (const { jugador, carta } of b.jugadas) {
      const id = idCarta(carta);
      const mia = jugador === MI_ASIENTO;
      elementos.push(
        <Carta3D
          key={`${rondaId}-${id}`}
          carta={carta}
          desde={mia ? undefined : poseRival(Math.max(0, nRival), nRival + 1)}
          destino={poseJugada(i, mia, id, aspecto)}
          escala={escalaJugada(aspecto)}
          destacada={id === ganadora}
        />,
      );
    }
  });

  // Muestra
  elementos.push(
    <Carta3D
      key={`${rondaId}-muestra`}
      carta={r.muestra as Carta}
      desde={SALIDA_MAZO}
      retraso={reparto(6)}
      destino={MUESTRA}
      escala={ESCALA_MUESTRA}
    />,
  );

  return <>{elementos}</>;
}

function RivalConGlobo() {
  const burbuja = useJuego((s) => s.burbujas.find((b) => b.jugador === RIVAL));
  const partida = useJuego((s) => s.partida);
  const r = partida?.ronda;
  const pend = r && !r.terminada ? pendiente(r) : null;
  const enTurno = !!r && !r.terminada && (pend ? pend.equipo === 1 : r.turno === RIVAL);
  return (
    <Rival posicion={[0, 0.05, -1.6]} nombre={NOMBRES[RIVAL]!} enTurno={enTurno}>
      {burbuja && <Globo burbuja={burbuja} lado="izquierda" />}
    </Rival>
  );
}

/** Sube el filtrado anisotrópico de las cartas al máximo que permita la placa. */
function FiltradoCartas() {
  const gl = useThree((s) => s.gl);
  useEffect(() => fijarAnisotropia(gl.capabilities.getMaxAnisotropy()), [gl]);
  return null;
}

export default function EscenaJuego() {
  useEffect(() => precargarCartas(), []);
  return (
    <LienzoPulperia
      decorado="juego"
      camara={{ position: [0, 2.95, 2.65], lookAt: [0, -0.4, -0.3], fov: 50 }}
    >
      <CamaraJugador />
      <FiltradoCartas />
      <Mazo />
      <CartasEnMesa />
      <RivalConGlobo />
    </LienzoPulperia>
  );
}
