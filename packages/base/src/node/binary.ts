import { Buffer } from 'node:buffer';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { IR_VERSION, parseIRJSON, stringifyIR, type IRSite } from '../ir.ts';

const MAGIC = Buffer.from('KIR1', 'ascii');
const FORMAT_VERSION = 1;
const HEADER_SIZE = MAGIC.length + 1 + 4;

/**
 * Binary 只是 JSON human interface 的压缩缓存/传输格式。
 * 结构：KIR1 | format version uint8 | uncompressed length uint32be | raw deflate JSON
 */
export function encodeIRBinary(site: IRSite): Uint8Array {
  const json = Buffer.from(stringifyIR(site), 'utf8');
  const compressed = deflateRawSync(json, { level: 9 });
  const header = Buffer.alloc(HEADER_SIZE);
  MAGIC.copy(header, 0);
  header.writeUInt8(FORMAT_VERSION, MAGIC.length);
  header.writeUInt32BE(json.byteLength, MAGIC.length + 1);
  return new Uint8Array(Buffer.concat([header, compressed]));
}

export function decodeIRBinary(input: Uint8Array): IRSite {
  const buffer = Buffer.from(input);
  if (buffer.byteLength < HEADER_SIZE) throw new Error('Invalid IR binary: too short');
  if (buffer.subarray(0, MAGIC.length).toString('ascii') !== 'KIR1') {
    throw new Error('Invalid IR binary: bad magic');
  }
  const formatVersion = buffer.readUInt8(MAGIC.length);
  if (formatVersion !== FORMAT_VERSION) {
    throw new Error(`Invalid IR binary: unsupported format ${formatVersion}`);
  }
  const length = buffer.readUInt32BE(MAGIC.length + 1);
  if (length > 64 * 1024 * 1024) throw new Error('Invalid IR binary: too large');
  const inflated = inflateRawSync(buffer.subarray(HEADER_SIZE));
  if (inflated.byteLength !== length) throw new Error('Invalid IR binary: length mismatch');
  const site = parseIRJSON(inflated.toString('utf8'));
  if (site.irVersion !== IR_VERSION) throw new Error('Invalid IR binary: IR version mismatch');
  return site;
}

export function binaryToBase64(input: Uint8Array): string {
  return Buffer.from(input).toString('base64');
}

export function base64ToBinary(input: string): Uint8Array {
  return new Uint8Array(Buffer.from(input, 'base64'));
}
