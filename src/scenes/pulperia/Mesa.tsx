import { useMemo } from 'react';
import * as THREE from 'three';
import { texturaMadera, texturaPano } from './texturas';
import { MESA } from './medidas';
import { crearDorsoClasico } from '../cardTextures';

const MADERA_MESA = { base: '#6b4226', oscuro: '#2e1a0e', claro: '#a8744a' };

function useMaderaMesa(rotada = false) {
  return useMemo(() => {
    const t = texturaMadera(rotada ? 'mesa-r' : 'mesa', {
      ...MADERA_MESA,
      tablones: 3,
      semilla: rotada ? 21 : 3,
    }).clone();
    t.needsUpdate = true;
    if (rotada) {
      t.center.set(0.5, 0.5);
      t.rotation = Math.PI / 2;
    }
    return t;
  }, [rotada]);
}

/** Pata torneada (perfil de revolución). */
function Pata({ x, z }: { x: number; z: number }) {
  const map = useMaderaMesa(true);
  const geo = useMemo(() => {
    const h = MESA.alto - MESA.grosor;
    const perfil: [number, number][] = [
      [0.05, 0],
      [0.065, 0.04],
      [0.045, 0.1],
      [0.05, 0.35],
      [0.075, 0.45],
      [0.05, 0.55],
      [0.06, 0.8],
      [0.085, 0.88],
      [0.06, 0.95],
      [0.07, h - 0.2],
      [0.08, h - 0.18],
      [0.08, h],
    ];
    return new THREE.LatheGeometry(
      perfil.map(([r, y]) => new THREE.Vector2(r, y)),
      14,
    );
  }, []);
  return (
    <mesh geometry={geo} position={[x, -MESA.alto, z]} castShadow receiveShadow>
      <meshStandardMaterial map={map} color="#8a6040" roughness={0.75} />
    </mesh>
  );
}

/** decorado 'juego': sin mazo ni porotos de adorno (la partida pone los suyos). */
export default function Mesa({ decorado = 'menu' }: { decorado?: 'menu' | 'juego' }) {
  const madera = useMaderaMesa();
  const maderaR = useMaderaMesa(true);
  const pano = texturaPano();
  const { ancho, fondo, grosor, marco } = MESA;
  const panoW = ancho - marco * 2;
  const panoD = fondo - marco * 2;
  const mx = ancho / 2 - 0.22;
  const mz = fondo / 2 - 0.22;

  return (
    <group>
      {/* Tapa */}
      <mesh position={[0, -grosor / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[ancho, grosor, fondo]} />
        <meshStandardMaterial map={madera} roughness={0.7} />
      </mesh>

      {/* Paño embutido */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[panoW, panoD]} />
        <meshStandardMaterial map={pano} roughness={1} />
      </mesh>

      {/* Marco elevado con canto redondeado */}
      {[
        { pos: [0, 0.025, fondo / 2 - marco / 2], size: [ancho, 0.05, marco], r: false },
        { pos: [0, 0.025, -fondo / 2 + marco / 2], size: [ancho, 0.05, marco], r: false },
        { pos: [ancho / 2 - marco / 2, 0.025, 0], size: [marco, 0.05, fondo - marco * 2], r: true },
        {
          pos: [-ancho / 2 + marco / 2, 0.025, 0],
          size: [marco, 0.05, fondo - marco * 2],
          r: true,
        },
      ].map((b, i) => (
        <mesh key={i} position={b.pos as [number, number, number]} castShadow receiveShadow>
          <boxGeometry args={b.size as [number, number, number]} />
          <meshStandardMaterial map={b.r ? maderaR : madera} roughness={0.55} />
        </mesh>
      ))}

      {/* Filete de bronce entre paño y marco */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <planeGeometry args={[panoW + 0.012, panoD + 0.012]} />
        <meshStandardMaterial color="#b08a3e" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* Faldón */}
      {[
        { pos: [0, -grosor - 0.09, mz], size: [mx * 2, 0.18, 0.04] },
        { pos: [0, -grosor - 0.09, -mz], size: [mx * 2, 0.18, 0.04] },
        { pos: [mx, -grosor - 0.09, 0], size: [0.04, 0.18, mz * 2] },
        { pos: [-mx, -grosor - 0.09, 0], size: [0.04, 0.18, mz * 2] },
      ].map((b, i) => (
        <mesh key={i} position={b.pos as [number, number, number]} castShadow>
          <boxGeometry args={b.size as [number, number, number]} />
          <meshStandardMaterial map={madera} color="#7a5233" roughness={0.8} />
        </mesh>
      ))}

      <Pata x={mx} z={mz} />
      <Pata x={-mx} z={mz} />
      <Pata x={mx} z={-mz} />
      <Pata x={-mx} z={-mz} />

      <Utileria conMazo={decorado === 'menu'} />
    </group>
  );
}

/** Mate, vaso de vino, mazo y porotos sobre la mesa. */
function Utileria({ conMazo }: { conMazo: boolean }) {
  const dorso = useMemo(() => crearDorsoClasico(), []);
  const mate = useMemo(() => {
    const p: [number, number][] = [
      [0, 0],
      [0.06, 0.005],
      [0.1, 0.04],
      [0.115, 0.09],
      [0.105, 0.14],
      [0.08, 0.175],
      [0.07, 0.19],
      [0.072, 0.2],
    ];
    return new THREE.LatheGeometry(
      p.map(([r, y]) => new THREE.Vector2(r, y)),
      24,
    );
  }, []);

  const porotos = useMemo(() => {
    const r = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    return Array.from({ length: 9 }, (_, i) => ({
      x: -0.95 + (i % 5) * 0.06 + r(i) * 0.02,
      z: 0.62 + Math.floor(i / 5) * 0.06 + r(i + 3) * 0.02,
      rot: r(i + 7) * Math.PI,
    }));
  }, []);

  return (
    <group>
      {/* Mate con bombilla */}
      <group position={[1.0, 0.0, -0.55]}>
        <mesh geometry={mate} castShadow>
          <meshStandardMaterial color="#5c3b1e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.07, 20]} />
          <meshStandardMaterial color="#4f6b2a" roughness={1} />
        </mesh>
        <mesh position={[0.025, 0.28, 0]} rotation={[0, 0, -0.25]} castShadow>
          <cylinderGeometry args={[0.006, 0.006, 0.26, 8]} />
          <meshStandardMaterial color="#c9c9c9" metalness={0.9} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.198, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.072, 0.008, 8, 24]} />
          <meshStandardMaterial color="#c9a54a" metalness={0.85} roughness={0.3} />
        </mesh>
      </group>

      {/* Vaso de vino tinto */}
      <group position={[-1.0, 0, -0.6]}>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.055, 0.05, 0.12, 20]} />
          <meshStandardMaterial color="#5a0e17" roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.062, 0.055, 0.16, 20, 1, true]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.22}
            roughness={0.1}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Mazo de cartas y porotos de adorno (solo en el menú) */}
      {conMazo && (
        <>
          <group position={[0.85, 0.03, 0.55]} rotation={[0, 0.3, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.3, 0.06, 0.44]} />
              <meshStandardMaterial color="#e9e0c8" roughness={0.9} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.031, 0]}>
              <planeGeometry args={[0.3, 0.44]} />
              <meshStandardMaterial map={dorso} roughness={0.6} />
            </mesh>
          </group>

          {/* Porotos para contar los tantos */}
          {porotos.map((p, i) => (
            <mesh
              key={i}
              position={[p.x, 0.012, p.z]}
              rotation={[0, p.rot, 0]}
              scale={[1, 0.55, 0.7]}
              castShadow
            >
              <sphereGeometry args={[0.022, 10, 8]} />
              <meshStandardMaterial color="#efe6d2" roughness={0.5} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}
