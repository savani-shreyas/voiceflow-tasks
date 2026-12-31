// Pure Node PNG icon generator (zero native dependencies)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function lerp(a, b, t) {
  return Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function generatePng(size, outPath) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const s = size / 512;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const px = x / s;
      const py = y / s;

      // Rounded rect alpha
      const rCorner = 112;
      const qx = Math.max(Math.abs(px - 256) - (256 - rCorner), 0);
      const qy = Math.max(Math.abs(py - 256) - (256 - rCorner), 0);
      const rectDist = Math.hypot(qx, qy) - rCorner;
      let alpha = rectDist <= -1 ? 1 : rectDist >= 1 ? 0 : 0.5 - rectDist * 0.5;

      // Background gradient (indigo-950 -> indigo-800 -> slate-950)
      const gT = (px + py) / 1024;
      let r = gT < 0.5 ? lerp(30, 55, gT * 2) : lerp(55, 11, (gT - 0.5) * 2);
      let g = gT < 0.5 ? lerp(27, 48, gT * 2) : lerp(48, 15, (gT - 0.5) * 2);
      let b = gT < 0.5 ? lerp(75, 163, gT * 2) : lerp(163, 26, (gT - 0.5) * 2);

      const blend = (cr, cg, cb, ca) => {
        if (ca <= 0) return;
        const a = Math.max(0, Math.min(1, ca));
        r = Math.round(cr * a + r * (1 - a));
        g = Math.round(cg * a + g * (1 - a));
        b = Math.round(cb * a + b * (1 - a));
      };

      // Subtle dashed ring
      const ringD = Math.abs(Math.hypot(px - 256, py - 246) - 168);
      if (ringD < 5) {
        const ang = Math.atan2(py - 246, px - 256);
        if (Math.sin(ang * 12) > -0.1) blend(199, 210, 254, 0.28);
      }

      // Microphone capsule (rounded vertical bar)
      const micD = distToSegment(px, py, 256, 160, 256, 228) - 52;
      if (micD < 1.5) {
        const mt = (py - 108) / 172;
        const mr = lerp(167, 56, mt);
        const mg = lerp(139, 189, mt);
        const mb = lerp(250, 248, mt);
        blend(mr, mg, mb, micD <= -1 ? 1 : (1 - micD) / 2);
      }

      // Mic cradle arc
      const arcDist = Math.abs(Math.hypot(px - 256, py - 238) - 100);
      if (py >= 234 && arcDist < 12.5) {
        blend(224, 231, 255, arcDist <= 10.5 ? 1 : (12.5 - arcDist) / 2);
      }
      // Stem & base
      const stemD = distToSegment(px, py, 256, 338, 256, 398);
      if (stemD < 12.5) blend(224, 231, 255, stemD <= 10.5 ? 1 : (12.5 - stemD) / 2);
      const baseD = distToSegment(px, py, 200, 398, 312, 398);
      if (baseD < 12.5) blend(224, 231, 255, baseD <= 10.5 ? 1 : (12.5 - baseD) / 2);

      // Amber check badge
      const badgeD = Math.hypot(px - 356, py - 148) - 38;
      if (badgeD < 1.5) blend(245, 158, 11, badgeD <= -1 ? 1 : (1 - badgeD) / 2);
      const ck1 = distToSegment(px, py, 338, 149, 350, 161);
      const ck2 = distToSegment(px, py, 350, 161, 375, 136);
      const ckD = Math.min(ck1, ck2);
      if (ckD < 7) blend(11, 15, 26, ckD <= 5.5 ? 1 : (7 - ckD) / 1.5);

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = Math.round(alpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${size}x${size}, ${png.length} bytes)`);
}

const publicDir = path.join(__dirname, '..', 'public');
generatePng(192, path.join(publicDir, 'icon-192.png'));
generatePng(512, path.join(publicDir, 'icon-512.png'));
