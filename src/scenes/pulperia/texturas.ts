import * as THREE from 'three';

/** Generador pseudoaleatorio con semilla: las texturas salen siempre iguales. */
function rng(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lienzo(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function aTextura(canvas: HTMLCanvasElement, repetir?: [number, number]) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repetir) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repetir);
  }
  return tex;
}

const cache = new Map<string, THREE.Texture>();
function memo(clave: string, crear: () => THREE.Texture) {
  let t = cache.get(clave);
  if (!t) {
    t = crear();
    cache.set(clave, t);
  }
  return t;
}

/** Tablones de madera con vetas, nudos y desgaste. */
export function texturaMadera(
  clave: string,
  opciones: {
    base: string;
    oscuro: string;
    claro: string;
    tablones?: number;
    repetir?: [number, number];
    semilla?: number;
  },
) {
  return memo(`madera-${clave}`, () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = lienzo(W, H);
    const r = rng(opciones.semilla ?? 7);
    const n = opciones.tablones ?? 4;
    const alto = H / n;

    for (let t = 0; t < n; t++) {
      const y0 = t * alto;
      ctx.fillStyle = opciones.base;
      ctx.fillRect(0, y0, W, alto);
      // Variación de tono por tablón
      ctx.fillStyle = `rgba(0,0,0,${r() * 0.18})`;
      ctx.fillRect(0, y0, W, alto);

      // Vetas
      const fase = r() * 100;
      for (let i = 0; i < 70; i++) {
        const yy = y0 + r() * alto;
        ctx.strokeStyle = r() > 0.5 ? opciones.oscuro : opciones.claro;
        ctx.globalAlpha = 0.08 + r() * 0.22;
        ctx.lineWidth = 0.5 + r() * 1.8;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const ondula = Math.sin((x + fase * 13) * 0.012 + i) * (2 + r() * 1.5);
          if (x === 0) ctx.moveTo(x, yy + ondula);
          else ctx.lineTo(x, yy + ondula);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Nudos
      if (r() > 0.4) {
        const nx = r() * W;
        const ny = y0 + alto * (0.3 + r() * 0.4);
        for (let k = 6; k > 0; k--) {
          ctx.strokeStyle = opciones.oscuro;
          ctx.globalAlpha = 0.12 + (6 - k) * 0.05;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(nx, ny, k * 4.5, k * 1.6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Junta entre tablones
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, y0, W, 2);
    }

    // Raspones y desgaste
    for (let i = 0; i < 120; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(255,230,190,0.07)' : 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 0.6;
      const x = r() * W;
      const y = r() * H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 8);
      ctx.stroke();
    }
    return aTextura(canvas, opciones.repetir);
  });
}

/** Paño verde con fibra y un leve desgaste en el centro. */
export function texturaPano() {
  return memo('pano', () => {
    const S = 512;
    const { canvas, ctx } = lienzo(S, S);
    const r = rng(42);
    ctx.fillStyle = '#1d5534';
    ctx.fillRect(0, 0, S, S);
    const img = ctx.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (r() - 0.5) * 22;
      img.data[i] = Math.max(0, img.data[i]! + n);
      img.data[i + 1] = Math.max(0, img.data[i + 1]! + n);
      img.data[i + 2] = Math.max(0, img.data[i + 2]! + n);
    }
    ctx.putImageData(img, 0, 0);
    // Zona gastada donde se tiran las cartas
    const g = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.45);
    g.addColorStop(0, 'rgba(160,190,120,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    // Viñeta en los bordes
    const v = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, S, S);
    return aTextura(canvas);
  });
}

/** Pared de adobe encalado, con manchas y grietas. */
export function texturaAdobe() {
  return memo('adobe', () => {
    const S = 512;
    const { canvas, ctx } = lienzo(S, S);
    const r = rng(11);
    ctx.fillStyle = '#b8a283';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 6 + r() * 40;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const oscuro = r() > 0.45;
      g.addColorStop(0, oscuro ? 'rgba(90,65,40,0.12)' : 'rgba(240,225,200,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Grietas
    ctx.strokeStyle = 'rgba(60,40,25,0.35)';
    for (let i = 0; i < 9; i++) {
      let x = r() * S;
      let y = r() * S;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (r() - 0.5) * 30;
        y += r() * 18;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return aTextura(canvas, [3, 1.5]);
  });
}

/** Etiqueta simple para botellas. */
export function texturaEtiqueta(color: string, semilla: number) {
  return memo(`etiqueta-${color}-${semilla}`, () => {
    const { canvas, ctx } = lienzo(64, 64);
    const r = rng(semilla);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(40,20,10,0.8)';
    for (let i = 0; i < 3; i++) ctx.fillRect(10, 18 + i * 10, 20 + r() * 30, 3);
    ctx.strokeStyle = 'rgba(120,80,30,0.9)';
    ctx.strokeRect(4, 4, 56, 56);
    return aTextura(canvas);
  });
}
