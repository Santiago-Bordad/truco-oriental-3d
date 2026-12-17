import { useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Carta } from '../../engine/cartas';
import { PROPORCION_CARTA, texturaCara, texturaDorso } from '../cartas/texturasCartas';

export const ANCHO = 0.34;
export const ALTO = ANCHO * PROPORCION_CARTA;

export type Vec3 = [number, number, number];
export interface Pose {
  p: Vec3;
  r: Vec3;
}

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const DURACION_SALTO = 0.5;

/**
 * Carta 3D que se mueve sola (con suavizado) hasta su pose de destino.
 * Así salen gratis las animaciones de reparto, de jugar al centro y de darse vuelta.
 */
export default function Carta3D({
  carta,
  destino,
  desde,
  retraso = 0,
  escala = 1,
  onClick,
  interactiva = false,
  apagada = false,
  destacada = false,
}: {
  /** null: carta que no se puede ver (solo dorso). */
  carta: Carta | null;
  destino: Pose;
  desde?: Pose;
  /** Segundos antes de empezar a moverse (para repartir de a una). */
  retraso?: number;
  escala?: number;
  onClick?: () => void;
  interactiva?: boolean;
  apagada?: boolean;
  /** La carta que ganó la mano: brilla y pega un saltito. */
  destacada?: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const brillo = useRef<THREE.Mesh>(null);
  const inicio = useRef<number | null>(null);
  const salto = useRef<number | null>(null);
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

  useLayoutEffect(() => {
    salto.current = destacada ? -1 : null; // -1: arranca en el próximo cuadro
    invalidate();
  }, [destacada, invalidate]);

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    const ahora = clock.getElapsedTime();
    inicio.current ??= ahora;
    if (ahora - inicio.current < retraso) {
      invalidate();
      return;
    }
    let alto = interactiva && hover ? 0.07 : 0;
    if (salto.current === -1) salto.current = ahora;
    if (salto.current !== null) {
      const t = (ahora - salto.current) / DURACION_SALTO;
      if (t < 1) {
        alto += Math.sin(Math.PI * t) * 0.09;
        invalidate();
      }
      if (brillo.current) {
        // Pulso suave del brillo dorado
        const m = brillo.current.material as THREE.MeshBasicMaterial;
        m.opacity = 0.55 + Math.sin(ahora * 3) * 0.2;
        invalidate();
      }
    }
    v.set(destino.p[0], destino.p[1] + alto, destino.p[2] + (interactiva && hover ? 0.04 : 0));
    e.set(...destino.r);
    q.setFromEuler(e);
    const k = 1 - Math.exp(-dt * 9);
    g.position.lerp(v, k);
    g.quaternion.slerp(q, k);
    if (g.position.distanceToSquared(v) > 1e-7 || g.quaternion.angleTo(q) > 1e-4) invalidate();
  });

  const frente = carta ? texturaCara(carta) : texturaDorso();
  // Las caras no usan la luz de la escena: se ven con sus colores reales, sin brillos ni sombras.
  const tinte = apagada ? '#9c9c9c' : '#ffffff';

  return (
    <group
      ref={ref}
      scale={escala}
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
        <meshBasicMaterial map={frente} color={tinte} alphaTest={0.5} toneMapped={false} />
      </mesh>
      <mesh rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[ANCHO, ALTO]} />
        <meshBasicMaterial
          map={texturaDorso()}
          color={apagada ? '#9c9c9c' : '#f2f2f2'}
          alphaTest={0.5}
          toneMapped={false}
        />
      </mesh>
      {destacada && (
        <mesh ref={brillo} position={[0, 0, -0.002]} scale={[1.12, 1.08, 1]}>
          <planeGeometry args={[ANCHO, ALTO]} />
          <meshBasicMaterial
            color="#ffd36b"
            transparent
            opacity={0.6}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}
