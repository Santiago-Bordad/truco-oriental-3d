import * as THREE from 'three';
import { ALTO, ANCHO, type Pose, type Vec3 } from './Carta3D';

/**
 * Dónde va cada cosa en la mesa según la forma de la pantalla.
 * La mano propia se calcula desde la cámara: siempre entera, mirando hacia vos y en abanico.
 */

export interface Camara {
  pos: Vec3;
  mirar: Vec3;
  fov: number;
}

export const PLANO_ARRIBA = -Math.PI / 2;

export function camaraPara(aspecto: number): Camara {
  // Calculadas para que entren Don Ramón, las dos filas de cartas jugadas, el mazo y tu mano.
  if (aspecto < 0.8) return { pos: [0, 3.2, 0.9], mirar: [0, -0.6, -0.3], fov: 78 }; // celular parado
  if (aspecto < 1.45) return { pos: [0, 2.85, 2.1], mirar: [0, -0.5, -0.3], fov: 58 }; // 4:3
  return { pos: [0, 2.95, 2.65], mirar: [0, -0.4, -0.3], fov: 50 }; // pantalla ancha
}

/** Escala de las cartas del medio (más grandes que en la mano, para leerlas bien). */
export function escalaJugada(aspecto: number): number {
  return aspecto < 0.8 ? 1.12 : 1.3;
}
/** El mazo, cruzado sobre la mitad de abajo de la muestra. */
export const MAZO: Pose = { p: [0.95, 0.045, 0.2], r: [0, Math.PI / 2 + 0.04, 0] };
/** De dónde salen las cartas al repartir (boca abajo, desde arriba del mazo). */
export const SALIDA_MAZO: Pose = { p: [0.95, 0.09, 0.2], r: [Math.PI / 2, 0, Math.PI / 2] };
/**
 * La muestra va boca arriba debajo del mazo, como se pone en Uruguay. Queda derecha (la punta
 * de arriba hacia el fondo), así lo que asoma es la esquina con el número y el palo, al derecho.
 */
export const MUESTRA: Pose = { p: [0.95, 0.012, 0.0], r: [PLANO_ARRIBA, 0, 0.03] };
export const ESCALA_MUESTRA = 1.3;

const cam = new THREE.PerspectiveCamera();
const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const giro = new THREE.Quaternion();
const eje = new THREE.Vector3(0, 0, 1);
const euler = new THREE.Euler();

/** Pose de la carta i (de n) en la mano propia. */
export function poseMano(c: Camara, aspecto: number, i: number, n: number): Pose {
  cam.fov = c.fov;
  cam.aspect = aspecto;
  cam.position.set(...c.pos);
  cam.lookAt(...c.mirar);
  cam.updateMatrixWorld();

  const tan = Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
  const paso = ANCHO * 0.95;
  const anchoMano = paso * 2 + ANCHO * 1.1; // siempre se reserva lugar para 3
  // Distancia a la que la carta ocupa ~24 % del alto de la pantalla, sin pasarse de ancho.
  const fraccion = aspecto < 0.8 ? 0.17 : 0.24;
  const dAlto = ALTO / (2 * fraccion * tan);
  const dAncho = anchoMano / (1.8 * tan * aspecto);
  const d = Math.max(dAlto, dAncho);
  const altoNdc = ALTO / (d * tan); // alto real de la carta en coordenadas de pantalla (-1..1)
  // Abajo queda lugar para los botones (en el celular van en dos filas).
  const reservaBotones = aspecto < 0.8 ? 0.4 : 0.2;
  const centroY = -1 + reservaBotones + altoNdc / 2 + 0.02;

  const k = i - (n - 1) / 2;
  const x = k * paso;
  const y = centroY * d * tan - Math.abs(k) * 0.025;
  pos.set(x, y, -d - Math.abs(k) * 0.01 + k * 0.004).applyMatrix4(cam.matrixWorld);
  giro.setFromAxisAngle(eje, -k * 0.14);
  quat.copy(cam.quaternion).multiply(giro);
  euler.setFromQuaternion(quat);
  return { p: [pos.x, pos.y, pos.z], r: [euler.x, euler.y, euler.z] };
}

/** Cartas del rival: en abanico frente a él, separadas en profundidad para que no titilen. */
export function poseRival(i: number, n: number): Pose {
  const k = i - (n - 1) / 2;
  return {
    p: [k * 0.17, 0.48 - Math.abs(k) * 0.02, -1.1 + i * 0.025],
    r: [0.25, Math.PI, k * 0.25],
  };
}

/** Carta jugada: plana, derecha hacia vos, delante de quien la tiró. */
export function poseJugada(baza: number, mia: boolean, id: string, aspecto: number): Pose {
  const vertical = aspecto < 0.8;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const giroLeve = ((h % 100) / 100) * 0.12 - 0.06;
  return {
    p: [(baza - 1) * 0.44, 0.014 + baza * 0.004, mia ? (vertical ? 0.18 : 0.3) : -0.42],
    r: [PLANO_ARRIBA, 0, giroLeve],
  };
}
