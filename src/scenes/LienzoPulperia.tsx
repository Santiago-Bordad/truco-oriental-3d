import { useEffect, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import Mesa from './pulperia/Mesa';
import Fondo from './pulperia/Fondo';
import { PRESETS, useGraficos } from '../store/useGraficos';
import { alActualizarTexturas } from './cartas/texturasCartas';

/** Cuando termina de bajar la imagen de una carta, pide un cuadro nuevo. */
function RefrescoTexturas() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => alActualizarTexturas(() => invalidate()), [invalidate]);
  return null;
}

/** Navegadores que dibujan sin GPU: hay que ir a calidad baja sí o sí. */
const SOFTWARE = /swiftshader|basic render|llvmpipe|software/i;

/** Lámpara colgante: la pantalla se mece, la luz queda fija (sombras estables y baratas). */
function Lampara({ sombras, mapa }: { sombras: boolean; mapa: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.6) * 0.03;
  });
  return (
    <>
      <group ref={ref} position={[0, 3.9, 0]}>
        <mesh position={[0, -0.35, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.7, 4]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        <mesh position={[0, -0.8, 0]}>
          <coneGeometry args={[0.4, 0.3, 24, 1, true]} />
          <meshStandardMaterial
            color="#2f4a3a"
            metalness={0.4}
            roughness={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.88, 0]}>
          <sphereGeometry args={[0.08, 12, 8]} />
          <meshBasicMaterial color="#ffe3b0" toneMapped={false} />
        </mesh>
      </group>
      <spotLight
        position={[0, 3.0, 0]}
        angle={0.95}
        penumbra={0.75}
        intensity={40}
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

export interface Camara {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

/** La pulpería de noche: lienzo 3D con la calidad gráfica elegida, el bar y la mesa. */
export default function LienzoPulperia({
  camara,
  decorado,
  children,
}: {
  camara: Camara;
  decorado: 'menu' | 'juego';
  children?: ReactNode;
}) {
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
      camera={{ position: camara.position, fov: camara.fov }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(...camara.lookAt);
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
      <Mesa decorado={decorado} />
      <RefrescoTexturas />
      {children}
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
