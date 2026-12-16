import { useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Carta } from '../../engine/cartas';
import { texturaCara, texturaDorso } from '../cartas/texturasCartas';

export const ANCHO = 0.34;
export const ALTO = 0.51;

export type Vec3 = [number, number, number];
export interface Pose {
  p: Vec3;
  r: Vec3;
}

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();

/**
 * Carta 3D que se mueve sola (con suavizado) hasta su pose de destino.
 * Así salen gratis las animaciones de reparto, de jugar al centro y de darse vuelta.
 */
export default function Carta3D({
  carta,
  destino,
  desde,
  retraso = 0,
  onClick,
  interactiva = false,
  apagada = false,
}: {
  /** null: carta que no se puede ver (solo dorso). */
  carta: Carta | null;
  destino: Pose;
  desde?: Pose;
  /** Segundos antes de empezar a moverse (para repartir de a una). */
  retraso?: number;
  onClick?: () => void;
  interactiva?: boolean;
  apagada?: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const inicio = useRef<number | null>(null);
  const [hover, setHover] = useState(false);
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    const g = ref.current!;
    const pose = desde ?? destino;
    g.position.set(...pose.p);
    g.rotation.set(...pose.r);
    // Solo al montar: después la carta viaja hacia `destino`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    inicio.current ??= clock.getElapsedTime();
    if (clock.getElapsedTime() - inicio.current < retraso) {
      invalidate();
      return;
    }
    const levantar = interactiva && hover ? 0.07 : 0;
    v.set(destino.p[0], destino.p[1] + levantar, destino.p[2] + levantar * 0.6);
    e.set(...destino.r);
    q.setFromEuler(e);
    const k = 1 - Math.exp(-dt * 9);
    g.position.lerp(v, k);
    g.quaternion.slerp(q, k);
    if (g.position.distanceToSquared(v) > 1e-7 || g.quaternion.angleTo(q) > 1e-4) invalidate();
  });

  const frente = carta ? texturaCara(carta) : texturaDorso();
  const tinte = apagada ? '#8a8a8a' : '#ffffff';

  return (
    <group
      ref={ref}
      onClick={
        onClick
          ? (ev) => {
              ev.stopPropagation();
              onClick();
            }
          : undefined
      }
      onPointerOver={
        interactiva
          ? (ev) => {
              ev.stopPropagation();
              setHover(true);
              document.body.style.cursor = 'pointer';
            }
          : undefined
      }
      onPointerOut={
        interactiva
          ? () => {
              setHover(false);
              document.body.style.cursor = '';
            }
          : undefined
      }
    >
      <mesh castShadow>
        <planeGeometry args={[ANCHO, ALTO]} />
        <meshStandardMaterial map={frente} color={tinte} roughness={0.55} alphaTest={0.5} />
      </mesh>
      <mesh rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[ANCHO, ALTO]} />
        <meshStandardMaterial map={texturaDorso()} roughness={0.55} alphaTest={0.5} />
      </mesh>
    </group>
  );
}
