// Genera los íconos PNG de la PWA a partir de public/favicon.svg.
// Uso: npm run icons
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

await sharp(svg).resize(192, 192).png().toFile(out('pwa-192x192.png'));
await sharp(svg).resize(512, 512).png().toFile(out('pwa-512x512.png'));
await sharp(svg).resize(180, 180).png().toFile(out('apple-touch-icon.png'));

// Maskable: el ícono con margen de seguridad sobre fondo lleno.
const interior = await sharp(svg).resize(360, 360).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#1b120c' } })
  .composite([{ input: interior, gravity: 'center' }])
  .png()
  .toFile(out('maskable-512x512.png'));

console.log('Íconos generados en /public');
