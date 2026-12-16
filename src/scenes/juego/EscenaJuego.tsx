import { useEffect, useMemo, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import LienzoPulperia from '../LienzoPulperia';
import Carta3D, { ANCHO, ALTO, type Pose, type Vec3 } from './Carta3D';
import Rival from './Rival';
import { texturaDorso } from '../cartas/texturasCartas';
import { accionesValidas, idCarta, pendiente, type Carta } from '../../engine';
import { MI_ASIENTO, NOMBRES, useJuego } from '../../store/useJuego';
import Globo from '../../ui/juego/Globo';

const RIVAL = 1;
const PLANO_ARRIBA: Vec3 = [-Math.PI / 2, 0, 0];
const PLANO_ABAJO: Vec3 = [Math.PI / 2, 0, 0];
const MAZO: Pose = { p: [1.12, 0.07, -0.3], r: [PLANO_ABAJO[0], 0, 0.15] };
const MUESTRA: Pose = { p: [0.86, 0.012, 0.02], r: [PLANO_ARRIBA[0], 0, Math.PI / 2 + 0.25] };

/** Giro chico y fijo por carta, para que no queden perfectamente alineadas. */
function jitter(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ((h % 100) / 100) * 0.16;
}

function poseMano(i: number, n: number): Pose {
  const x = (i - (n - 1) / 2) * 0.36;
  return { p: [x, 0.3 - Math.abs(x) * 0.06, 0.98], r: [-0.95, 0, -x * 0.3] };
}

function poseRival(i: number, n: number): Pose {
  const x = (i - (n - 1) / 2) * 0.16;
  return { p: [x, 0.5, -1.1], r: [0.25, Math.PI, x * 0.6] };
}

function poseJugada(baza: number, mia: boolean, id: string): Pose {
  return {
    p: [(baza - 1) * 0.55, 0.014 + baza * 0.003, mia ? 0.28 : -0.28],
    r: [PLANO_ARRIBA[0], 0, jitter(id) - 0.08],
  };
}

const objetivo = new THREE.Vector3();

/** Cámara en primera persona desde tu silla, con un leve movimiento al mover el mouse. */
function CamaraJugador() {
  const size = useThree((s) => s.size);
  const animada = useThree((s) => s.frameloop) === 'always';
  const invalidate = useThree((s) => s.invalidate);
  const vertical = size.width / size.height < 1;
  const base = useMemo(
    () => (vertical ? new THREE.Vector3(0, 2.2, 2.9) : new THREE.Vector3(0, 1.5, 2.35)),
    [vertical],
  );
  const mirar = useMemo(() => new THREE.Vector3(0, 0, -0.3), []);
  // En modo "demanda" (calidad baja) hay que pedir un cuadro al cambiar de orientación.
  useEffect(() => invalidate(), [vertical, invalidate]);
  useFrame(({ camera, pointer }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const fov = vertical ? 68 : 50;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    objetivo.copy(base);
    if (animada) {
      objetivo.x += pointer.x * 0.08;
      objetivo.y += pointer.y * 0.04;
    }
    cam.position.lerp(objetivo, animada ? 0.05 : 1);
    cam.lookAt(mirar);
  });
  return null;
}

function Mazo() {
  return (
    <group position={[MAZO.p[0], 0.035, MAZO.p[2]]} rotation={[0, 0.15, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[ANCHO, 0.06, ALTO]} />
        <meshStandardMaterial color="#e9e0c8" roughness={0.9} />
      </mesh>
      <mesh rotation={PLANO_ARRIBA} position={[0, 0.031, 0]}>
        <planeGeometry args={[ANCHO, ALTO]} />
        <meshStandardMaterial map={texturaDorso()} roughness={0.6} alphaTest={0.5} />
      </mesh>
    </group>
  );
}

function CartasEnMesa() {
  const partida = useJuego((s) => s.partida);
  const rondaId = useJuego((s) => s.rondaId);
  const jugar = useJuego((s) => s.jugar);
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
        desde={MAZO}
        retraso={reparto(k * 2 + 1)}
        destino={poseMano(i, mias.length)}
        interactiva={jugables.has(id)}
        apagada={!jugables.has(id) && !r.terminada}
        onClick={
          jugables.has(id)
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
        desde={MAZO}
        retraso={reparto(k * 2)}
        destino={poseRival(k, nRival)}
      />,
    );
  }

  // Cartas jugadas
  r.bazas.forEach((b, i) => {
    for (const { jugador, carta } of b.jugadas) {
      const id = idCarta(carta);
      const mia = jugador === MI_ASIENTO;
      elementos.push(
        <Carta3D
          key={`${rondaId}-${id}`}
          carta={carta}
          desde={mia ? undefined : poseRival(Math.max(0, nRival), nRival + 1)}
          destino={poseJugada(i, mia, id)}
        />,
      );
    }
  });

  // Muestra
  elementos.push(
    <Carta3D
      key={`${rondaId}-muestra`}
      carta={r.muestra as Carta}
      desde={MAZO}
      retraso={reparto(6)}
      destino={MUESTRA}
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
    <Rival posicion={[0, 0.25, -1.75]} nombre={NOMBRES[RIVAL]!} enTurno={enTurno}>
      {burbuja && <Globo burbuja={burbuja} lado="izquierda" />}
    </Rival>
  );
}

export default function EscenaJuego() {
  return (
    <LienzoPulperia
      decorado="juego"
      camara={{ position: [0, 1.5, 2.35], lookAt: [0, 0, -0.3], fov: 50 }}
    >
      <CamaraJugador />
      <Mazo />
      <CartasEnMesa />
      <RivalConGlobo />
    </LienzoPulperia>
  );
}
