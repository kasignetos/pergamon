import { type IRSite } from '../ir.js';
/**
 * Binary 只是 JSON human interface 的压缩缓存/传输格式。
 * 结构：KIR1 | format version uint8 | uncompressed length uint32be | raw deflate JSON
 */
export declare function encodeIRBinary(site: IRSite): Uint8Array;
export declare function decodeIRBinary(input: Uint8Array): IRSite;
export declare function binaryToBase64(input: Uint8Array): string;
export declare function base64ToBinary(input: string): Uint8Array;
