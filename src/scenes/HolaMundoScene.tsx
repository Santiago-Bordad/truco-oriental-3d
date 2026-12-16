import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { crearDorsoClasico, crearFrenteEjemplo } from './cardTextures';

const ANCHO_CARTA = 0.64;
const ALTO_CARTA = 0.96;

function CartaGirando() {
  const ref = useRef<THREE.Group>(null);
  const [dorso, frente] = useMemo(() => [crearDorsoClasico(), crearFrenteEjemplo()], []);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.rotation.y = t * 0.8;
    g.position.y = 0.75 + Math.sin(t * 1.4) * 0.05;
  });

  return (
    <group ref={ref} position={[0, 0.75, 0]}>
      <mesh castShadow>
        <planeGeometry args={[ANCHO_CARTA, ALTO_CARTA]} />
        <meshStandardMaterial map={frente} roughness={0.6} side={THREE.FrontSide} />
      </mesh>
      <mesh castShadow rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[ANCHO_CARTA, ALTO_CARTA]} />
        <meshStandardMaterial map={dorso} roughness={0.6} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}

function Lampara() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.7) * 0.04;
  });
  return (
    <group ref={ref} position={[0, 3.2, 0]}>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[0.005, 0.005, 1.2]} />
        <meshBasicMaterial color="#222" />
      </mesh>
      <mesh position={[0, -1.25, 0]}>
        <coneGeometry args={[0.32, 0.25, 24, 1, true]} />
        <meshStandardMaterial color="#3b2a1a" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -1.3, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#ffd99a" />
      </mesh>
      <spotLight
        position={[0, -1.3, 0]}
        angle={0.9}
        penumbra={0.6}
        intensity={18}
        distance={6}
        decay={1.6}
        color="#ffcf8a"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
    </group>
  );
}

function Mesa() {
  return (
    <group>
      {/* Paño */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.6, 48]} />
        <meshStandardMaterial color="#1f5a35" roughness={0.95} />
      </mesh>
      {/* Borde de madera */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[1.6, 1.85, 48]} />
        <meshStandardMaterial color="#5a3a22" roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[1.85, 1.85, 0.15, 48]} />
        <meshStandardMaterial color="#4a2f1b" roughness={0.85} />
      </mesh>
    </group>
  );
}

export default function HolaMundoScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 1.9, 3.1], fov: 45 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.5, 0)}
    >
      <color attach="background" args={['#120b07']} />
      <fog attach="fog" args={['#120b07', 4, 9]} />
      <ambientLight intensity={0.15} color="#ffb36b" />
      <Lampara />
      <Mesa />
      <CartaGirando />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.5} scale={4} blur={2.5} far={1.5} />
      <Sparkles
        count={60}
        scale={[3, 2.5, 3]}
        position={[0, 1.4, 0]}
        size={1.6}
        speed={0.2}
        color="#ffd9a0"
        opacity={0.5}
      />
    </Canvas>
  );
}
