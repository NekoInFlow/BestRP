const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

// Minimal valid 1x1 transparent PNG used when exporting a card without a custom avatar image
const MINIMAL_1X1_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0b, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

export function extractPngTextChunks(bytes: Uint8Array): Record<string, string> {
  if (!hasPngSignature(bytes)) {
    throw new Error('Invalid PNG file: missing PNG signature');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('latin1');
  const result: Record<string, string> = {};
  let offset = 8;

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false);
    const type = decoder.decode(bytes.subarray(offset + 4, offset + 8));
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) break;

    if (type === 'tEXt') {
      const chunkData = bytes.subarray(dataStart, dataEnd);
      const sepIdx = chunkData.indexOf(0);
      if (sepIdx > 0) {
        const keyword = decoder.decode(chunkData.subarray(0, sepIdx));
        const value = decoder.decode(chunkData.subarray(sepIdx + 1));
        result[keyword] = value;
      }
    }

    offset = dataEnd + 4;
    if (type === 'IEND') break;
  }

  return result;
}

function buildTextChunk(keyword: string, value: string): Uint8Array {
  const enc = new TextEncoder();
  const keyBytes = enc.encode(keyword);
  const valBytes = enc.encode(value);
  const dataLen = keyBytes.length + 1 + valBytes.length;

  const chunk = new Uint8Array(12 + dataLen);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, dataLen, false);
  chunk.set([0x74, 0x45, 0x58, 0x74], 4); // 'tEXt'
  chunk.set(keyBytes, 8);
  chunk[8 + keyBytes.length] = 0;
  chunk.set(valBytes, 8 + keyBytes.length + 1);

  const checksum = crc32(chunk.subarray(4, 8 + dataLen));
  view.setUint32(8 + dataLen, checksum, false);
  return chunk;
}

/**
 * Replaces existing `ccv3`/`chara` tEXt chunks and injects fresh base64-encoded metadata before IEND.
 */
export function writePngTextChunks(
  basePng: Uint8Array | undefined,
  entries: Record<string, string>,
): Uint8Array {
  const source = basePng && hasPngSignature(basePng) ? basePng : MINIMAL_1X1_PNG;
  const view = new DataView(source.buffer, source.byteOffset, source.byteLength);
  const decoder = new TextDecoder('latin1');

  const keptChunks: Uint8Array[] = [PNG_SIGNATURE];
  let iendChunk: Uint8Array | null = null;
  let offset = 8;

  while (offset + 12 <= source.length) {
    const length = view.getUint32(offset, false);
    const type = decoder.decode(source.subarray(offset + 4, offset + 8));
    const totalLen = 12 + length;
    if (offset + totalLen > source.length) break;

    const fullChunk = source.subarray(offset, offset + totalLen);
    if (type === 'IEND') {
      iendChunk = fullChunk;
      break;
    }

    let skip = false;
    if (type === 'tEXt') {
      const data = source.subarray(offset + 8, offset + 8 + length);
      const sep = data.indexOf(0);
      if (sep > 0) {
        const kw = decoder.decode(data.subarray(0, sep));
        if (kw in entries || kw === 'ccv3' || kw === 'chara') skip = true;
      }
    }

    if (!skip) keptChunks.push(fullChunk);
    offset += totalLen;
  }

  for (const [k, v] of Object.entries(entries)) {
    keptChunks.push(buildTextChunk(k, v));
  }
  if (iendChunk) keptChunks.push(iendChunk);

  const totalBytes = keptChunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalBytes);
  let pos = 0;
  for (const c of keptChunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
