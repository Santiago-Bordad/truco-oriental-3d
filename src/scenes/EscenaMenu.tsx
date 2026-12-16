import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import LienzoPulperia from './LienzoPulperia';
import { texturaCara, texturaDorso } from './cartas/texturasCartas';
import { parseCarta } from '../engine/cartas';

const ANCHO_CARTA = 0.5;
const ALTO_CARTA = 0.75;

function CartaGirando() {
  const ref = useRef<THREE.Group>(null);
  const [frente, dorso] = useMemo(() => [texturaCara(parseCarta('1e')), texturaDorso()], []);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.rotation.y = t * 0.7;
    g.position.y = 0.62 + Math.sin(t * 1.3) * 0.04;
  });

  return (
    <group ref={ref} position={[0, 0.62, 0]}>
      <mesh castShadow>
        <planeGeometry args={[ANCHO_CARTA, ALTO_CARTA]} />
        <meshStandardMaterial map={frente} roughness={0.55} emissive="#3a2a18" alphaTest={0.5} />
      </mesh>
      <mesh castShadow rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[ANCHO_CARTA, ALTO_CARTA]} />
        <meshStandardMaterial map={dorso} roughness={0.55} emissive="#2a1208" alphaTest={0.5} />
      </mesh>
    </group>
  );
}

export default function EscenaMenu() {
  return (
    <LienzoPulperia
      decorado="menu"
      camara={{ position: [0, 1.55, 3.6], lookAt: [0, 0.5, -0.6], fov: 48 }}
    >
      <CartaGirando />
    </LienzoPulperia>
  );
}
