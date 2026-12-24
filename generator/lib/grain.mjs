// The grain texture: a grey+alpha PNG tile whose noise comes from the seed, written beside the
// pages and laid over panels. Pure (zlib only): build.mjs writes the bytes.
import zlib from 'node:zlib';
import { rng } from './colour.mjs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
export function grainPng(seed, size) {
  const r = rng(seed ^ 0x9e3779b9), raw = Buffer.alloc(size * (size * 2 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = y * (size * 2 + 1) + 1 + x * 2, v = r();
    raw[o] = v > 0.5 ? 255 : 0; raw[o + 1] = Math.floor(Math.abs(v - 0.5) * 2 * 110);
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 4;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
