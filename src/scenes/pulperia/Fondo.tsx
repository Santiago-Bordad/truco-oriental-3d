import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { texturaAdobe, texturaMadera } from './texturas';
import { MESA } from './medidas';

const PISO_Y = -MESA.alto;
const PARED_Z = -5;
const ALTO = 5.5;

const MADERA_OSCURA = { base: '#4a2e1a', oscuro: '#1e110a', claro: '#7d5536' };

/** El ambiente del boliche: piso, paredes, estantería con botellas, mostrador, ventana y guitarra. */
export default function Fondo() {
  const piso = useMemo(
    () =>
      texturaMadera('piso', {
        base: '#3b2414',
        oscuro: '#170c05',
        claro: '#6a4527',
        tablones: 6,
        repetir: [3, 3],
        semilla: 5,
      }),
    [],
  );
  const adobe = texturaAdobe();
  const zocalo = useMemo(
    () => texturaMadera('zocalo', { ...MADERA_OSCURA, tablones: 2, repetir: [4, 1], semilla: 9 }),
    [],
  );

  return (
    <group>
      {/* Piso */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, PISO_Y, -1]} receiveShadow>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial map={piso} roughness={0.85} />
      </mesh>

      {/* Pared del fondo y laterales */}
      <mesh position={[0, PISO_Y + ALTO / 2, PARED_Z]}>
        <planeGeometry args={[16, ALTO]} />
        <meshStandardMaterial map={adobe} roughness={1} />
      </mesh>
      {[-1, 1].map((lado) => (
        <mesh
          key={lado}
          position={[lado * 6.5, PISO_Y + ALTO / 2, 0]}
          rotation={[0, -lado * (Math.PI / 2), 0]}
        >
          <planeGeometry args={[14, ALTO]} />
          <meshStandardMaterial map={adobe} roughness={1} color="#d8c8b0" />
        </mesh>
      ))}

      {/* Zócalo de madera */}
      <mesh position={[0, PISO_Y + 0.6, PARED_Z + 0.02]}>
        <planeGeometry args={[16, 1.2]} />
        <meshStandardMaterial map={zocalo} roughness={0.8} />
      </mesh>
      <mesh position={[0, PISO_Y + 1.22, PARED_Z + 0.05]}>
        <boxGeometry args={[16, 0.06, 0.08]} />
        <meshStandardMaterial color="#2c190d" roughness={0.7} />
      </mesh>

      {/* Vigas del techo */}
      {[-3, -1, 1, 3].map((z) => (
        <mesh key={z} position={[0, PISO_Y + ALTO - 0.15, z]}>
          <boxGeometry args={[14, 0.25, 0.22]} />
          <meshStandardMaterial color="#24150b" roughness={0.9} />
        </mesh>
      ))}

      <Estanteria />
      <Mostrador />
      <Ventana />
      <Guitarra />
      <Silla x={-2.1} z={0.1} rot={Math.PI / 2} />
      <Silla x={2.1} z={0.1} rot={-Math.PI / 2} />
    </group>
  );
}

/** Une varias geometrías en una sola, pintando cada parte con su color (1 draw call). */
function unirConColores(partes: { geo: THREE.BufferGeometry; color: string }[]) {
  const c = new THREE.Color();
  const geos = partes.map(({ geo, color }) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    c.set(color);
    const n = g.getAttribute('position').count;
    const colores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colores.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colores, 3));
    g.deleteAttribute('uv');
    return g;
  });
  const unida = mergeGeometries(geos)!;
  geos.forEach((g) => g.dispose());
  return unida;
}

function Estanteria() {
  const madera = useMemo(
    () => texturaMadera('estante', { ...MADERA_OSCURA, tablones: 1, semilla: 13 }),
    [],
  );

  // Todas las botellas en una sola malla.
  const botellas = useMemo(() => {
    const colores = ['#1f4d2b', '#5a1a14', '#6b4a12', '#2a3d52', '#3d2a14', '#7a6a2a'];
    const partes: { geo: THREE.BufferGeometry; color: string }[] = [];
    const m = new THREE.Matrix4();
    let seed = 1;
    [0.75, 1.55, 2.35].forEach((y, fila) => {
      for (let x = 0.0; x < 3.9; x += 0.28 + ((seed * 37) % 10) / 100) {
        seed++;
        if ((seed * 13 + fila) % 7 === 0) continue; // huecos
        const h = 0.38 + ((seed * 17) % 10) / 50;
        const r = 0.06 + ((seed * 7) % 4) / 100;
        const vidrio = colores[(seed * 5 + fila) % colores.length]!;
        const etiqueta = seed % 2 ? '#8a7a60' : '#7a6a48';
        const bx = 0.3 + x;
        const bz = (seed % 3) * 0.05 - 0.05;
        const pieza = (geo: THREE.BufferGeometry, py: number, color: string, pz = 0) => {
          geo.applyMatrix4(m.makeTranslation(bx, y + py, bz + pz));
          partes.push({ geo, color });
        };
        pieza(new THREE.CylinderGeometry(r, r, h * 0.7, 10), h * 0.35, vidrio);
        pieza(new THREE.PlaneGeometry(r * 1.3, h * 0.3), h * 0.35, etiqueta, r * 0.98);
        pieza(new THREE.CylinderGeometry(r * 0.32, r, h * 0.14, 10), h * 0.76, vidrio);
        pieza(new THREE.CylinderGeometry(r * 0.3, r * 0.3, h * 0.16, 8), h * 0.9, vidrio);
        pieza(new THREE.CylinderGeometry(r * 0.32, r * 0.32, 0.03, 8), h, '#8b6a3e');
      }
    });
    return unirConColores(partes);
  }, []);

  return (
    <group position={[-0.6, PISO_Y + 0.4, PARED_Z + 0.25]}>
      {[0.75, 1.55, 2.35].map((y) => (
        <group key={y}>
          <mesh position={[2.1, y - 0.03, 0]} receiveShadow>
            <boxGeometry args={[4.4, 0.06, 0.4]} />
            <meshStandardMaterial map={madera} roughness={0.8} />
          </mesh>
          {/* Ménsulas */}
          {[0.2, 4.0].map((x) => (
            <mesh key={x} position={[x, y - 0.16, -0.08]}>
              <boxGeometry args={[0.05, 0.22, 0.2]} />
              <meshStandardMaterial color="#2a180c" />
            </mesh>
          ))}
        </group>
      ))}
      <mesh geometry={botellas}>
        <meshStandardMaterial vertexColors roughness={0.2} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Mostrador() {
  const madera = useMemo(
    () => texturaMadera('mostrador', { ...MADERA_OSCURA, tablones: 5, semilla: 17 }),
    [],
  );
  return (
    <group position={[1.4, PISO_Y, PARED_Z + 1.6]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[5, 1.1, 0.7]} />
        <meshStandardMaterial map={madera} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.13, 0.03]} castShadow receiveShadow>
        <boxGeometry args={[5.2, 0.07, 0.85]} />
        <meshStandardMaterial color="#3a2212" roughness={0.4} />
      </mesh>
      {/* Paneles */}
      {[-1.8, -0.6, 0.6, 1.8].map((x) => (
        <mesh key={x} position={[x, 0.55, 0.36]}>
          <boxGeometry args={[1.0, 0.75, 0.02]} />
          <meshStandardMaterial color="#2e1a0d" roughness={0.8} />
        </mesh>
      ))}
      {/* Damajuana sobre el mostrador */}
      <mesh position={[-1.9, 1.38, 0]} scale={[1, 1.1, 1]}>
        <sphereGeometry args={[0.2, 20, 16]} />
        <meshStandardMaterial color="#2c4a2a" roughness={0.15} />
      </mesh>
      <mesh position={[-1.9, 1.62, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 0.14, 12]} />
        <meshStandardMaterial color="#2c4a2a" roughness={0.15} />
      </mesh>
    </group>
  );
}

function Ventana() {
  return (
    <group position={[-4.2, PISO_Y + 2.7, PARED_Z + 0.03]}>
      {/* Noche */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[1.4, 1.6]} />
        <meshBasicMaterial color="#0c1830" />
      </mesh>
      {/* Luna */}
      <mesh position={[0.3, 0.38, 0]}>
        <circleGeometry args={[0.16, 32]} />
        <meshBasicMaterial color="#f3ecd0" toneMapped={false} />
      </mesh>
      <mesh position={[0.3, 0.38, -0.005]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color="#3a4c70" transparent opacity={0.35} />
      </mesh>
      {/* Marco y cruz */}
      {[
        [0, 0.83, 1.6, 0.08],
        [0, -0.83, 1.6, 0.1],
        [0.74, 0, 0.08, 1.74],
        [-0.74, 0, 0.08, 1.74],
        [0, 0, 1.4, 0.05],
        [0, 0, 0.05, 1.6],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x!, y!, 0.02]}>
          <boxGeometry args={[w!, h!, 0.08]} />
          <meshStandardMaterial color="#2a1a0e" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Guitarra() {
  const cuerpo = useMemo(() => {
    // Silueta de guitarra criolla
    const s = new THREE.Shape();
    s.moveTo(0, -0.55);
    s.bezierCurveTo(0.36, -0.55, 0.42, -0.2, 0.26, -0.05);
    s.bezierCurveTo(0.2, 0.02, 0.2, 0.08, 0.26, 0.15);
    s.bezierCurveTo(0.36, 0.3, 0.26, 0.45, 0, 0.45);
    s.bezierCurveTo(-0.26, 0.45, -0.36, 0.3, -0.26, 0.15);
    s.bezierCurveTo(-0.2, 0.08, -0.2, 0.02, -0.26, -0.05);
    s.bezierCurveTo(-0.42, -0.2, -0.36, -0.55, 0, -0.55);
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
    });
  }, []);
  return (
    <group position={[4.4, PISO_Y + 2.4, PARED_Z + 0.1]} rotation={[0, 0, 0.18]} scale={0.9}>
      <mesh geometry={cuerpo}>
        <meshStandardMaterial color="#a0652d" roughness={0.45} />
      </mesh>
      <mesh position={[0, -0.12, 0.115]}>
        <circleGeometry args={[0.09, 24]} />
        <meshBasicMaterial color="#120a05" />
      </mesh>
      <mesh position={[0, 0.85, 0.06]}>
        <boxGeometry args={[0.09, 0.85, 0.05]} />
        <meshStandardMaterial color="#3b2112" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.36, 0.06]}>
        <boxGeometry args={[0.13, 0.2, 0.05]} />
        <meshStandardMaterial color="#2a170b" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.38, 0.115]}>
        <boxGeometry args={[0.22, 0.04, 0.02]} />
        <meshStandardMaterial color="#2a170b" />
      </mesh>
      {/* Clavo y cordón */}
      <mesh position={[0, 1.55, 0.02]}>
        <cylinderGeometry args={[0.004, 0.004, 0.4]} />
        <meshBasicMaterial color="#1a1a1a" />
      </mesh>
    </group>
  );
}

function Silla({ x, z, rot }: { x: number; z: number; rot: number }) {
  const madera = useMemo(
    () => texturaMadera('silla', { ...MADERA_OSCURA, tablones: 2, semilla: 23 }),
    [],
  );
  const yAs = -0.62; // altura del asiento
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {/* Asiento de esterilla */}
      <mesh position={[0, yAs, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.85, 0.07, 0.8]} />
        <meshStandardMaterial color="#9c7a44" roughness={1} />
      </mesh>
      {/* Patas */}
      {[
        [0.38, 0.36],
        [-0.38, 0.36],
        [0.38, -0.36],
        [-0.38, -0.36],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px!, (PISO_Y + yAs) / 2, pz!]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, yAs - PISO_Y, 8]} />
          <meshStandardMaterial map={madera} roughness={0.8} />
        </mesh>
      ))}
      {/* Respaldo */}
      {[0.38, -0.38].map((px) => (
        <mesh key={px} position={[px, yAs + 0.6, 0.36]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 1.2, 8]} />
          <meshStandardMaterial map={madera} roughness={0.8} />
        </mesh>
      ))}
      {[0.4, 0.75, 1.1].map((y) => (
        <mesh key={y} position={[0, yAs + y, 0.36]} castShadow>
          <boxGeometry args={[0.76, 0.1, 0.04]} />
          <meshStandardMaterial map={madera} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}
