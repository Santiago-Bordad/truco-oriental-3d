import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

/** Avatar low-poly de un gaucho sentado del otro lado de la mesa. */
export default function Rival({
  posicion,
  poncho = '#7a2a1c',
  nombre,
  enTurno,
  children,
}: {
  posicion: [number, number, number];
  poncho?: string;
  nombre: string;
  enTurno: boolean;
  /** Globo de diálogo (HTML) sobre la cabeza. */
  children?: ReactNode;
}) {
  const torso = useRef<THREE.Group>(null);
  // El <Html> de drei necesita que el lienzo ya esté en la página al montarse.
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setListo(true), 50);
    return () => clearTimeout(t);
  }, []);
  useFrame(({ clock }) => {
    // Respira apenas
    if (torso.current) torso.current.scale.y = 1 + Math.sin(clock.getElapsedTime() * 1.6) * 0.012;
  });

  return (
    <group position={posicion} rotation={[0, 0, 0]}>
      {/* Silla */}
      <mesh position={[0, -0.6, -0.15]}>
        <boxGeometry args={[0.85, 0.07, 0.75]} />
        <meshStandardMaterial color="#5a3a22" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.05, -0.5]}>
        <boxGeometry args={[0.8, 1.3, 0.06]} />
        <meshStandardMaterial color="#4a2e1a" roughness={0.9} />
      </mesh>

      <group ref={torso}>
        {/* Poncho */}
        <mesh position={[0, -0.12, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.46, 0.95, 8]} />
          <meshStandardMaterial color={poncho} roughness={0.95} flatShading />
        </mesh>
        {/* Guarda del poncho */}
        <mesh position={[0, -0.45, 0]}>
          <cylinderGeometry args={[0.39, 0.42, 0.08, 8]} />
          <meshStandardMaterial color="#e8d8b0" roughness={0.95} flatShading />
        </mesh>
        {/* Pañuelo */}
        <mesh position={[0, 0.36, 0.06]} rotation={[0.3, 0, 0]}>
          <coneGeometry args={[0.13, 0.16, 6]} />
          <meshStandardMaterial color="#e6d9b8" flatShading />
        </mesh>
        {/* Cabeza */}
        <mesh position={[0, 0.58, 0]} castShadow>
          <icosahedronGeometry args={[0.17, 1]} />
          <meshStandardMaterial color="#c99a6e" roughness={0.8} flatShading />
        </mesh>
        {/* Bigote */}
        <mesh position={[0, 0.53, 0.155]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.018, 0.12, 2, 6]} />
          <meshStandardMaterial color="#2a1a10" />
        </mesh>
        {/* Ojos */}
        {[-0.06, 0.06].map((x) => (
          <mesh key={x} position={[x, 0.61, 0.15]}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshBasicMaterial color="#1a100a" />
          </mesh>
        ))}
        {/* Sombrero */}
        <mesh position={[0, 0.71, 0]} castShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.025, 16]} />
          <meshStandardMaterial color="#1e1612" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.8, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.17, 12]} />
          <meshStandardMaterial color="#1e1612" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.735, 0]}>
          <cylinderGeometry args={[0.172, 0.172, 0.03, 12]} />
          <meshStandardMaterial color="#8a2a1c" />
        </mesh>
        {/* Brazos hacia la mesa */}
        {[-1, 1].map((lado) => (
          <mesh
            key={lado}
            position={[lado * 0.3, 0.05, 0.3]}
            rotation={[1.2, 0, lado * -0.35]}
            castShadow
          >
            <capsuleGeometry args={[0.065, 0.45, 2, 6]} />
            <meshStandardMaterial color={poncho} roughness={0.95} flatShading />
          </mesh>
        ))}
      </group>

      {listo && (
        <Html position={[-0.62, 0.62, 0]} center zIndexRange={[20, 0]}>
          <div className={enTurno ? 'cartel-nombre en-turno' : 'cartel-nombre'}>{nombre}</div>
        </Html>
      )}
      {children && (
        <Html
          position={[0.62, 0.72, 0]}
          zIndexRange={[30, 0]}
          style={{ transform: 'translateY(-50%)' }}
        >
          {children}
        </Html>
      )}
    </group>
  );
}
