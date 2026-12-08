import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

// Minimal pure-Node PNG generator using built-in zlib
function createPNG(width, height, getPixel) {
  // Raw scanlines: each row starts with filter byte 0, followed by RGBA bytes
  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = getPixel(x, y, width, height);
      const pxOffset = rowOffset + 1 + x * 4;
      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(rawData);

  // PNG Signature
  const signature = Buffer.from([138, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR Chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // Bit depth: 8
  ihdr[9] = 6; // Color type: 6 (RGBA)
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // IDAT Chunk
  const idatChunk = makeChunk('IDAT', compressed);

  // IEND Chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function crc32(buf) {
  let table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const toCrc = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(toCrc), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

// Icon drawing helper
function drawSandeshIcon(x, y, w, h, isMaskable = false) {
  // Normalize to [-1, 1]
  const nx = (x / w) * 2 - 1;
  const ny = (y / h) * 2 - 1;
  const dist = Math.sqrt(nx * nx + ny * ny);

  // Background
  let bgR = 0x00, bgG = 0xa8, bgB = 0x84; // #00a884 emerald
  // Subtle gradient: darker at bottom
  const grad = (ny + 1) / 2;
  bgR = Math.round(0x00 * (1 - grad * 0.2));
  bgG = Math.round(0xa8 - grad * 25);
  bgB = Math.round(0x84 - grad * 15);

  if (isMaskable) {
    // Solid full bleed background
    // Scale logo down into central safe zone (~60% of size)
    const scale = 1.6;
    const sx = nx * scale;
    const sy = ny * scale;
    const inLogo = checkLogo(sx, sy);
    if (inLogo) {
      return [255, 255, 255, 255];
    }
    return [bgR, bgG, bgB, 255];
  } else {
    // Rounded squircle / circular icon
    const cornerRadius = 0.88;
    // Superellipse distance: |nx|^3.5 + |ny|^3.5 <= 1
    const superDist = Math.pow(Math.abs(nx), 3.5) + Math.pow(Math.abs(ny), 3.5);
    if (superDist > 0.95) {
      // Outside squircle
      return [0, 0, 0, 0];
    }

    const scale = 1.35;
    const sx = nx * scale;
    const sy = ny * scale;
    const inLogo = checkLogo(sx, sy);
    if (inLogo) {
      return [255, 255, 255, 255];
    }
    return [bgR, bgG, bgB, 255];
  }
}

function checkLogo(x, y) {
  // Speech bubble body: circle centered at (0, -0.05) with radius 0.58
  const cx = 0;
  const cy = -0.05;
  const dCircle = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
  
  // Tail on bottom-left: triangle around (-0.3, 0.4)
  const inTail = (x < -0.15 && x > -0.55 && y > 0.15 && y < 0.6 && (y - 0.15) > -(x + 0.15) * 1.1);

  const inBubble = (dCircle <= 0.56) || inTail;
  if (!inBubble) return false;

  // Hollow inside or white solid? A solid white bubble with an inner green chat shape or phone
  // Let's create the classic WhatsApp / Sandesh phone handset inside!
  // Inner handset:
  const hx = x - 0.02;
  const hy = y + 0.05;
  // Handset arc
  const handDist = Math.sqrt(hx * hx + hy * hy);
  if (handDist < 0.38 && handDist > 0.22 && hx > -0.25 && hy > -0.28) {
    // check angle
    const angle = Math.atan2(hy, hx);
    if (angle > -2.2 && angle < 0.8) {
      return false; // green cut out
    }
  }
  // Ear piece cut
  if (Math.sqrt((hx - 0.2) * (hx - 0.2) + (hy + 0.18) * (hy + 0.18)) < 0.1) return false;
  // Mouth piece cut
  if (Math.sqrt((hx + 0.18) * (hx + 0.18) + (hy - 0.2) * (hy - 0.2)) < 0.1) return false;

  return true;
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

console.log('Generating PWA icons...');

// 192x192
const icon192 = createPNG(192, 192, (x, y, w, h) => drawSandeshIcon(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), icon192);

// 512x512
const icon512 = createPNG(512, 512, (x, y, w, h) => drawSandeshIcon(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), icon512);

// Maskable 512x512
const maskable512 = createPNG(512, 512, (x, y, w, h) => drawSandeshIcon(x, y, w, h, true));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), maskable512);

// Apple touch icon 180x180
const appleTouch = createPNG(180, 180, (x, y, w, h) => drawSandeshIcon(x, y, w, h, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleTouch);

console.log('PWA icons generated successfully!');
