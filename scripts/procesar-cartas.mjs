// Convierte las imágenes de la baraja (Fournier 1878, dominio público) al formato del juego:
// 600 px de ancho, esquinas redondeadas con transparencia, WebP.
// Uso: node scripts/procesar-cartas.mjs <carpeta-con-los-png-originales>
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const origen = process.argv[2];
if (!origen) throw new Error('Falta la carpeta de origen');
const ANCHO = 600;
const ALTO = Math.round(ANCHO * (2023 / 1280));
const RADIO = 28;
const mascara = Buffer.from(
  `<svg width="${ANCHO}" height="${ALTO}"><rect width="${ANCHO}" height="${ALTO}" rx="${RADIO}" ry="${RADIO}" fill="#fff"/></svg>`,
);

for (const archivo of readdirSync(origen).filter((f) => f.endsWith('.png'))) {
  const id = archivo.replace('.png', '');
  await sharp(join(origen, archivo))
    .trim({ threshold: 20 })
    .resize(ANCHO, ALTO, { fit: 'fill' })
    .composite([{ input: mascara, blend: 'dest-in' }])
    .webp({ quality: 86, alphaQuality: 90 })
    .toFile(join('public/cards', `${id}.webp`));
}
console.log('listo', ALTO);
