import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { crearDorsoClasico, crearFrenteEjemplo } from './cardTextures';
import Mesa from './pulperia/Mesa';
import Fondo from './pulperia/Fondo';
import { PRESETS, useGraficos } from '../store/useGraficos';

const ANCHO_CARTA = 0.5;
const ALTO_CARTA = 0.75;

/** Navegadores que dibujan sin GPU: hay que ir a calidad baja sí o sí. */
const SOFTWARE = /swiftshader|basic render|llvmpipe|software/i;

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

/** Lámpara colgante: la pantalla se mece, la luz queda fija (sombras estables y baratas). */
function Lampara({ sombras, mapa }: { sombras: boolean; mapa: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.6) * 0.03;
  });
  return (
    <>
      <group ref={ref} position={[0, 3.9, 0]}>
        <mesh position={[0, -0.6, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 1.2, 4]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        <mesh position={[0, -1.3, 0]}>
          <coneGeometry args={[0.4, 0.3, 24, 1, true]} />
          <meshStandardMaterial
            color="#2f4a3a"
            metalness={0.4}
            roughness={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -1.38, 0]}>
          <sphereGeometry args={[0.08, 12, 8]} />
          <meshBasicMaterial color="#ffe3b0" toneMapped={false} />
        </mesh>
      </group>
      <spotLight
        position={[0, 2.52, 0]}
        angle={1.0}
        penumbra={0.75}
        intensity={30}
        distance={9}
        decay={1.5}
        color="#ffc77d"
        castShadow={sombras}
        shadow-mapSize={[mapa, mapa]}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={5}
      />
      {/* Relleno cálido para que el ambiente no quede negro */}
      <pointLight position={[0, 2.4, 0]} intensity={4} distance={10} decay={1.4} color="#ff9e4f" />
    </>
  );
}

export default function HolaMundoScene() {
  const calidad = useGraficos((s) => s.calidad);
  const bajarAuto = useGraficos((s) => s.bajarAuto);
  const preset = PRESETS[calidad];

  return (
    <Canvas
      // Cambiar de calidad recrea el lienzo con la configuración nueva.
      key={calidad}
      shadows={preset.sombras ? 'percentage' : false}
      dpr={preset.dpr}
      frameloop={preset.animar ? 'always' : 'demand'}
      gl={{ powerPreference: 'high-performance', antialias: calidad !== 'baja' }}
      camera={{ position: [0, 1.55, 3.6], fov: 48 }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0.5, -0.6);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        const ctx = gl.getContext();
        const ext = ctx.getExtension('WEBGL_debug_renderer_info');
        const renderer = String(
          ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER),
        );
        if (SOFTWARE.test(renderer)) {
          useGraficos.getState().setRenderSoftware(true);
          useGraficos.getState().fijarAuto('baja');
        }
      }}
    >
      {preset.animar && <PerformanceMonitor onDecline={bajarAuto} flipflops={3} />}
      <color attach="background" args={['#0d0805']} />
      <fog attach="fog" args={['#120a05', 6, 15]} />
      <hemisphereLight args={['#7a8fc0', '#3a2010', 0.35]} />
      <ambientLight intensity={0.12} color="#ffb36b" />
      <Lampara sombras={preset.sombras} mapa={preset.mapa} />
      <Fondo />
      <Mesa />
      <CartaGirando />
      {preset.particulas > 0 && (
        <Sparkles
          count={preset.particulas}
          scale={[3.5, 2.5, 3]}
          position={[0, 1.4, 0]}
          size={1.2}
          speed={0.15}
          color="#ffd9a0"
          opacity={0.35}
        />
      )}
    </Canvas>
  );
}
