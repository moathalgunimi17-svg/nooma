#!/usr/bin/env node
/**
 * Cut a product drawing out of its plain background.
 *
 *   node tools/cutout.mjs <source image> <mask> <CODE>   →  src/assets/products/<CODE>.png
 *
 * <mask> is a greyscale matte the same size as the image (white = figure), made
 * with rembg's isnet-anime model:  rembg i -m isnet-anime -om <image> <mask>
 * A colour flood fill alone isn't enough for these drawings: light gingham leaks
 * through gaps in the outline, and page colour is trapped between hair strands.
 *
 * Here the matte is cleaned up: page colour still left inside it is cleared, the
 * page colour is un-mixed from soft edges (no white fringe on a coloured
 * background), and the result is trimmed to the figure with a small margin.
 */
import sharp from 'sharp';
import { resolve } from 'node:path';

const [src, maskFile, code] = process.argv.slice(2);
if (!src || !maskFile || !/^[A-Z]{2}\d{3}(-\d+)?$/.test(code ?? '')) {
  console.error('usage: node tools/cutout.mjs <image> <mask> <CODE>   (e.g. PJ004)');
  process.exit(1);
}

const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const mask = await sharp(maskFile).greyscale().resize(w, h, { fit: 'fill' }).raw().toBuffer();
const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];

// Page colour = median of the border pixels.
const border = [];
for (let x = 0; x < w; x++) border.push(px(x), px((h - 1) * w + x));
for (let y = 0; y < h; y++) border.push(px(y * w), px(y * w + w - 1));
const bg = [0, 1, 2].map((c) => border.map((p) => p[c]).sort((a, b) => a - b)[border.length >> 1]);
const dist = (i) => Math.max(...px(i).map((v, c) => Math.abs(v - bg[c])));

// Pixels that are page colour (within JPEG noise) are see-through even where the
// matte is generous, but only in sizeable patches — tiny highlights in eyes,
// lace or prints stay. Patches are found as connected runs of page colour.
const NEAR = 7;
const MIN_PATCH = Math.round(w * h * 0.0004);
const clear = new Uint8Array(w * h);
const seen = new Uint8Array(w * h);
const stack = new Int32Array(w * h);
for (let s = 0; s < w * h; s++) {
  if (seen[s] || dist(s) > NEAR) continue;
  const patch = [];
  let top = 0;
  stack[top++] = s;
  seen[s] = 1;
  while (top) {
    const i = stack[--top];
    patch.push(i);
    const x = i % w;
    for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (n < 0 || n >= w * h || seen[n] || dist(n) > NEAR) continue;
      seen[n] = 1;
      stack[top++] = n;
    }
  }
  if (patch.length >= MIN_PATCH) for (const i of patch) clear[i] = 1;
}

const out = Buffer.alloc(w * h * 4);
let minX = w, minY = h, maxX = -1, maxY = -1;
for (let i = 0; i < w * h; i++) {
  // Where the matte is unsure (soft edges, wisps of hair), page-coloured pixels fade out too.
  const byColour = Math.max(0, Math.min(255, Math.round(((dist(i) - 4) / 24) * 255)));
  const a8 = clear[i] ? 0 : mask[i] >= 250 ? mask[i] : Math.min(mask[i], byColour);
  const a = a8 / 255;
  const p = px(i);
  for (let c = 0; c < 3; c++) {
    // Un-mix the page colour from partly transparent edge pixels.
    out[i * 4 + c] = a > 0 && a < 1 ? Math.max(0, Math.min(255, Math.round((p[c] - (1 - a) * bg[c]) / a))) : p[c];
  }
  out[i * 4 + 3] = a8;
  if (a8 > 24) {
    const x = i % w, y = (i / w) | 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
}
if (maxX < 0) throw new Error('nothing left after removing the background');

const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.02);
const left = Math.max(0, minX - pad);
const top = Math.max(0, minY - pad);
const dest = resolve('src/assets/products', `${code}.png`);
await sharp(out, { raw: { width: w, height: h, channels: 4 } })
  .extract({ left, top, width: Math.min(w, maxX + pad + 1) - left, height: Math.min(h, maxY + pad + 1) - top })
  .png({ compressionLevel: 9 })
  .toFile(dest);
console.log(`${code}: page colour rgb(${bg.join(',')}) → ${dest}`);
