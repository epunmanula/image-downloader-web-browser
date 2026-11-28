// Generates crisp PNG extension icons (16, 32, 48, 128) in public/icons/
import { mkdirSync, writeFileSync } from 'fs';
import { deflateSync } from 'zlib';
import { join } from 'path';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roundedBoxSDF(px, py, cx, cy, halfW, halfH, radius) {
  const qx = Math.abs(px - cx) - (halfW - radius);
  const qy = Math.abs(py - cy) - (halfH - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      // 4x4 supersampling for anti-aliased crisp edges
      let rAcc = 0, gAcc = 0, bAcc = 0, aAcc = 0;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const nx = ((x + (sx + 0.5) / 4) / s) * 36;
          const ny = ((y + (sy + 0.5) / 4) / s) * 36;

          const bgDist = roundedBoxSDF(nx, ny, 18, 18, 16, 16, 8);
          if (bgDist > 0.4) continue;

          const bgAlpha = Math.max(0, Math.min(1, 0.5 - bgDist));
          // Gradient teal (#0D9488) -> sky (#0EA5E9)
          const t = Math.max(0, Math.min(1, (nx + ny - 4) / 64));
          let r = 13 + (14 - 13) * t;
          let g = 148 + (165 - 148) * t;
          let b = 136 + (233 - 136) * t;

          // Subtle inner frame
          const frameDist = Math.abs(roundedBoxSDF(nx, ny, 18, 18, 11.5, 11.5, 5));
          if (frameDist < 0.75) {
            const fa = (1 - frameDist / 0.75) * 0.32;
            r = r * (1 - fa) + 255 * fa;
            g = g * (1 - fa) + 255 * fa;
            b = b * (1 - fa) + 255 * fa;
          }

          // White arrow shaft, head, and tray bar
          const dShaft = distToSegment(nx, ny, 18, 10.5, 18, 20.5);
          const dLeft = distToSegment(nx, ny, 18, 20.5, 13.75, 16.25);
          const dRight = distToSegment(nx, ny, 18, 20.5, 22.25, 16.25);
          const dBase = distToSegment(nx, ny, 11.5, 24.5, 24.5, 24.5);
          const strokeDist = Math.min(dShaft, dLeft, dRight, dBase) - 1.25;

          if (strokeDist < 0.5) {
            const wa = Math.max(0, Math.min(1, 0.5 - strokeDist));
            r = r * (1 - wa) + 255 * wa;
            g = g * (1 - wa) + 255 * wa;
            b = b * (1 - wa) + 255 * wa;
          }

          rAcc += r * bgAlpha;
          gAcc += g * bgAlpha;
          bAcc += b * bgAlpha;
          aAcc += bgAlpha;
        }
      }

      const idx = (y * s + x) * 4;
      if (aAcc > 0) {
        rgba[idx] = Math.round(rAcc / aAcc);
        rgba[idx + 1] = Math.round(gAcc / aAcc);
        rgba[idx + 2] = Math.round(bAcc / aAcc);
        rgba[idx + 3] = Math.round((aAcc / 16) * 255);
      }
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = join(process.cwd(), 'public', 'icons');
mkdirSync(outDir, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const png = renderIcon(size);
  writeFileSync(join(outDir, `icon${size}.png`), png);
  console.log(`Generated icon${size}.png (${png.length} bytes)`);
}
