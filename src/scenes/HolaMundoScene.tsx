import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { crearDorsoClasico, crearFrenteEjemplo } from './cardTextures';
import Mesa from './pulperia/Mesa';
import Fondo from './pulperia/Fondo';

const ANCHO_CARTA = 0.5;
const ALTO_CARTA = 0.75;

function CartaGirando() {
  const ref = useRef<THREE.Group>(null);
  const [dorso, frente] = useMemo(() => [crearDorsoClasico(), crearFrenteEjemplo()], []);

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
        <meshStandardMaterial map={frente} roughness={0.55} emissive="#3a2a18" />
      </mesh>
      <mesh castShadow rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[ANCHO_CARTA, ALTO_CARTA]} />
        <meshStandardMaterial map={dorso} roughness={0.55} emissive="#2a1208" />
      </mesh>
    </group>
  );
}

/** Lámpara colgante que se mece apenas. */
function Lampara() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.6) * 0.03;
  });
  return (
    <group ref={ref} position={[0, 3.9, 0]}>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 1.2]} />
        <meshBasicMaterial color="#111" />
      </mesh>
      <mesh position={[0, -1.3, 0]}>
        <coneGeometry args={[0.4, 0.3, 32, 1, true]} />
        <meshStandardMaterial
          color="#2f4a3a"
          metalness={0.4}
          roughness={0.5}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -1.38, 0]}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshBasicMaterial color="#ffe3b0" toneMapped={false} />
      </mesh>
      <spotLight
        position={[0, -1.38, 0]}
        angle={1.0}
        penumbra={0.75}
        intensity={30}
        distance={9}
        decay={1.5}
        color="#ffc77d"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      {/* Relleno cálido para que el ambiente no quede negro */}
      <pointLight position={[0, -1.5, 0]} intensity={4} distance={10} decay={1.4} color="#ff9e4f" />
    </group>
  );
}

export default function HolaMundoScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 1.55, 3.6], fov: 48 }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0.5, -0.6);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <color attach="background" args={['#0d0805']} />
      <fog attach="fog" args={['#120a05', 6, 15]} />
      <ambientLight intensity={0.12} color="#ffb36b" />
      {/* Luz tenue de la estantería */}
      <pointLight
        position={[1.4, 1.2, -3.8]}
        intensity={3}
        distance={5}
        decay={1.6}
        color="#ffaa55"
      />
      <Lampara />
      <Fondo />
      <Mesa />
      <CartaGirando />
      <Sparkles
        count={18}
        scale={[3.5, 2.5, 3]}
        position={[0, 1.4, 0]}
        size={1.2}
        speed={0.15}
        color="#ffd9a0"
        opacity={0.35}
      />
    </Canvas>
  );
}
