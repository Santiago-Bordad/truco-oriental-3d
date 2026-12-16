import * as THREE from 'three';

/** Dorso clásico generado por código (sin imágenes externas). */
export function crearDorsoClasico(): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Esquinas redondeadas (lo de afuera queda transparente).
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 18);
  ctx.clip();
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8e1b1b';
  ctx.fillRect(14, 14, w - 28, h - 28);

  // Trama de rombos
  ctx.strokeStyle = 'rgba(244, 236, 216, 0.55)';
  ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += 18) {
    ctx.beginPath();
    ctx.moveTo(i, 14);
    ctx.lineTo(i + h, h + 14);
    ctx.moveTo(i, h - 14);
    ctx.lineTo(i + h, -h - 14);
    ctx.stroke();
  }

  // Sol central
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = '#f2c14e';
  for (let r = 0; r < 16; r++) {
    ctx.rotate(Math.PI / 8);
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(7, -30);
    ctx.lineTo(-7, -30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8e1b1b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
