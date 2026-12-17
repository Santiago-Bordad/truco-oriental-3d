import * as THREE from 'three';
import { idCarta, mazoCompleto, type Carta, type Palo } from '../../engine/cartas';
import { crearDorsoClasico } from '../cardTextures';
import { urlCarta } from '../../game/imagenes';

/**
 * Caras de las cartas.
 * Se usan las imágenes de la baraja española de Heraclio Fournier (1878, dominio público,
 * ver public/cards/fuentes.json). Mientras cargan, o si alguna falla, se muestra una cara
 * dibujada por código (diseño propio; marco con "cortes" según el palo: oros sin corte,
 * copas 1, espadas 2, bastos 3).
 */

/** Proporción de las imágenes de la baraja (600 × 948). */
export const PROPORCION_CARTA = 948 / 600;

const W = 256;
const H = Math.round(W * PROPORCION_CARTA);

export const COLOR_PALO: Record<Palo, string> = {
  oro: '#b8860b',
  copa: '#b3262e',
  espada: '#2b5d9c',
  basto: '#3f7a2e',
};

const CORTES: Record<Palo, number> = { oro: 0, copa: 1, espada: 2, basto: 3 };

// ───────────── Símbolos de los palos ─────────────

export function dibujarPalo(
  ctx: CanvasRenderingContext2D,
  palo: Palo,
  x: number,
  y: number,
  s: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  ctx.lineJoin = 'round';
  switch (palo) {
    case 'oro':
      dibujarOro(ctx);
      break;
    case 'copa':
      dibujarCopa(ctx);
      break;
    case 'espada':
      dibujarEspada(ctx);
      break;
    case 'basto':
      dibujarBasto(ctx);
      break;
  }
  ctx.restore();
}

function dibujarOro(ctx: CanvasRenderingContext2D) {
  const g = ctx.createRadialGradient(-12, -14, 4, 0, 0, 48);
  g.addColorStop(0, '#fff0b0');
  g.addColorStop(0.5, '#f2c14e');
  g.addColorStop(1, '#b8860b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5206';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Estrella de 8 puntas
  ctx.fillStyle = '#a8740a';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 22 : 9;
    const a = (i * Math.PI) / 8;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function dibujarCopa(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#c9302c';
  ctx.strokeStyle = '#6e1414';
  ctx.lineWidth = 3.5;
  // Cáliz
  ctx.beginPath();
  ctx.moveTo(-36, -40);
  ctx.quadraticCurveTo(-38, 8, -8, 14);
  ctx.lineTo(8, 14);
  ctx.quadraticCurveTo(38, 8, 36, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Borde dorado
  ctx.fillStyle = '#e0b040';
  ctx.beginPath();
  ctx.ellipse(0, -40, 36, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pie
  ctx.fillStyle = '#e0b040';
  ctx.fillRect(-6, 14, 12, 18);
  ctx.strokeRect(-6, 14, 12, 18);
  ctx.beginPath();
  ctx.ellipse(0, 36, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function dibujarEspada(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = '#1b2d48';
  ctx.lineWidth = 3;
  // Hoja
  const g = ctx.createLinearGradient(-8, 0, 8, 0);
  g.addColorStop(0, '#9fb3c8');
  g.addColorStop(0.5, '#e8f0f8');
  g.addColorStop(1, '#7f94ab');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(8, -38);
  ctx.lineTo(7, 22);
  ctx.lineTo(-7, 22);
  ctx.lineTo(-8, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Guarda
  ctx.fillStyle = '#2b5d9c';
  ctx.beginPath();
  ctx.moveTo(-26, 22);
  ctx.quadraticCurveTo(0, 30, 26, 22);
  ctx.lineTo(26, 30);
  ctx.quadraticCurveTo(0, 38, -26, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Empuñadura y pomo
  ctx.fillStyle = '#c8962e';
  ctx.fillRect(-5, 32, 10, 16);
  ctx.strokeRect(-5, 32, 10, 16);
  ctx.beginPath();
  ctx.arc(0, 52, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function dibujarBasto(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = '#3b2410';
  ctx.lineWidth = 3;
  const g = ctx.createLinearGradient(-14, 0, 14, 0);
  g.addColorStop(0, '#6b4220');
  g.addColorStop(0.5, '#a5703c');
  g.addColorStop(1, '#5a361a');
  ctx.fillStyle = g;
  // Garrote que se ensancha hacia arriba
  ctx.beginPath();
  ctx.moveTo(-7, 50);
  ctx.quadraticCurveTo(-10, 0, -17, -36);
  ctx.quadraticCurveTo(0, -56, 17, -36);
  ctx.quadraticCurveTo(10, 0, 7, 50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Nudos
  ctx.fillStyle = '#4a2c12';
  for (const [x, y] of [
    [-6, -24],
    [5, -6],
    [-3, 14],
    [4, 32],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, 4, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hojitas
  ctx.fillStyle = '#3f7a2e';
  for (const [x, y, rot] of [
    [-16, -40, -0.8],
    [16, -38, 0.8],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, -8, 5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ───────────── Cartas ─────────────

/** Posiciones de los símbolos (en fracciones del área central) para 1 a 7. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.5, 0.2],
    [0.5, 0.8],
  ],
  3: [
    [0.5, 0.15],
    [0.5, 0.5],
    [0.5, 0.85],
  ],
  4: [
    [0.28, 0.2],
    [0.72, 0.2],
    [0.28, 0.8],
    [0.72, 0.8],
  ],
  5: [
    [0.28, 0.18],
    [0.72, 0.18],
    [0.5, 0.5],
    [0.28, 0.82],
    [0.72, 0.82],
  ],
  6: [
    [0.28, 0.15],
    [0.72, 0.15],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.85],
    [0.72, 0.85],
  ],
  7: [
    [0.28, 0.12],
    [0.72, 0.12],
    [0.5, 0.33],
    [0.28, 0.55],
    [0.72, 0.55],
    [0.28, 0.88],
    [0.72, 0.88],
  ],
};

function redondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function marco(ctx: CanvasRenderingContext2D, palo: Palo) {
  const color = COLOR_PALO[palo];
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  redondeado(ctx, 12, 12, W - 24, H - 24, 12);
  ctx.stroke();
  // Cortes del marco (arriba y abajo)
  const n = CORTES[palo];
  ctx.fillStyle = '#fbf6ea';
  for (let i = 0; i < n; i++) {
    const x = W / 2 - (n - 1) * 14 + i * 28 - 6;
    ctx.fillRect(x, 8, 12, 9);
    ctx.fillRect(x, H - 17, 12, 9);
  }
}

function indice(ctx: CanvasRenderingContext2D, c: Carta) {
  ctx.fillStyle = COLOR_PALO[c.palo];
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(c.numero), 38, 44);
  ctx.save();
  ctx.translate(W - 38, H - 44);
  ctx.rotate(Math.PI);
  ctx.fillText(String(c.numero), 0, 0);
  ctx.restore();
}

/** Figura (10 sota, 11 caballo, 12 rey), estilizada y original. */
function figura(ctx: CanvasRenderingContext2D, c: Carta) {
  const color = COLOR_PALO[c.palo];
  const cx = W / 2;
  // Fondo del retrato
  ctx.fillStyle = '#f1e6cc';
  redondeado(ctx, 46, 64, W - 92, H - 128, 10);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (c.numero === 11) {
    // Caballo: cuerpo, cuello y cabeza
    ctx.fillStyle = '#8a5a32';
    ctx.strokeStyle = '#3b2410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, 250, 58, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 34, 236);
    ctx.lineTo(cx + 54, 188);
    ctx.lineTo(cx + 76, 196);
    ctx.lineTo(cx + 58, 244);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const lx of [-40, -20, 24, 44]) {
      ctx.fillRect(cx + lx, 268, 7, 34);
    }
  }

  const baseY = c.numero === 11 ? 222 : 300;
  const alto = c.numero === 11 ? 110 : 160;
  // Túnica
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2a1a0e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 34, baseY);
  ctx.lineTo(cx - 22, baseY - alto + 40);
  ctx.lineTo(cx + 22, baseY - alto + 40);
  ctx.lineTo(cx + 34, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cinturón
  ctx.fillStyle = '#e0b040';
  ctx.fillRect(cx - 28, baseY - alto / 2 + 10, 56, 7);
  // Cara
  const caraY = baseY - alto + 22;
  ctx.fillStyle = '#e9c39b';
  ctx.beginPath();
  ctx.arc(cx, caraY, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2a1a0e';
  ctx.fillRect(cx - 7, caraY - 3, 3, 3);
  ctx.fillRect(cx + 4, caraY - 3, 3, 3);
  // Sombrero o corona
  if (c.numero === 12) {
    ctx.fillStyle = '#e0b040';
    ctx.beginPath();
    ctx.moveTo(cx - 18, caraY - 14);
    ctx.lineTo(cx - 18, caraY - 34);
    ctx.lineTo(cx - 9, caraY - 22);
    ctx.lineTo(cx, caraY - 38);
    ctx.lineTo(cx + 9, caraY - 22);
    ctx.lineTo(cx + 18, caraY - 34);
    ctx.lineTo(cx + 18, caraY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2a1a0e';
    ctx.beginPath();
    ctx.ellipse(cx, caraY - 15, 28, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 14, caraY - 32, 28, 17);
  }
  // Símbolo del palo en la mano
  dibujarPalo(ctx, c.palo, cx + 48, baseY - alto / 2 - 6, 44);
}

function lienzoCarta() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  // Esquinas redondeadas: fuera de la carta queda transparente.
  ctx.save();
  redondeado(ctx, 0, 0, W, H, 18);
  ctx.clip();
  return { canvas, ctx };
}

export function dibujarCara(ctx: CanvasRenderingContext2D, c: Carta) {
  ctx.fillStyle = '#fbf6ea';
  ctx.fillRect(0, 0, W, H);
  marco(ctx, c.palo);
  indice(ctx, c);
  if (c.numero >= 10) {
    figura(ctx, c);
    return;
  }
  const area = { x: 52, y: 70, w: W - 104, h: H - 140 };
  const tam = c.numero === 1 ? 120 : c.numero <= 3 ? 70 : 58;
  for (const [fx, fy] of PIPS[c.numero]!) {
    dibujarPalo(ctx, c.palo, area.x + fx * area.w, area.y + fy * area.h, tam);
  }
}

const cache = new Map<string, THREE.Texture>();
let anisotropia = 8;

/** Filtrado nítido: mipmaps + el máximo anisotrópico que dé la placa de video. */
function afinar(tex: THREE.Texture) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropia;
}

/** Se llama con el renderer listo: sube el anisotrópico al máximo disponible. */
export function fijarAnisotropia(max: number) {
  if (max === anisotropia) return;
  anisotropia = max;
  for (const t of cache.values()) {
    t.anisotropy = max;
    t.needsUpdate = true;
  }
  if (dorso) {
    dorso.anisotropy = max;
    dorso.needsUpdate = true;
  }
}
const oyentes = new Set<() => void>();

/** Avisa cuando una textura cambió (para redibujar en modo "a demanda"). */
export function alActualizarTexturas(fn: () => void): () => void {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export function texturaCara(c: Carta): THREE.Texture {
  const id = idCarta(c);
  let t = cache.get(id);
  if (!t) {
    const { canvas, ctx } = lienzoCarta();
    dibujarCara(ctx, c); // respaldo mientras carga la imagen (o si no carga)
    const tex = new THREE.CanvasTexture(canvas);
    afinar(tex);
    cache.set(id, tex);
    t = tex;

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      tex.needsUpdate = true;
      oyentes.forEach((fn) => fn());
    };
    img.onerror = () => console.warn(`No cargó la imagen de la carta ${id}: queda la dibujada.`);
    img.src = urlCarta(id);
  }
  return t;
}

/** Empieza a bajar las 40 imágenes (al arrancar una partida). */
export function precargarCartas() {
  for (const c of mazoCompleto()) texturaCara(c);
}

let dorso: THREE.Texture | null = null;
export function texturaDorso(): THREE.Texture {
  if (!dorso) {
    dorso = crearDorsoClasico();
    afinar(dorso);
  }
  return dorso;
}
