// Adapted from dsh-novel-character/lib/import/zip-safe.mjs (MIT, same workspace).
import { fail } from "../core/errors.mjs";

export const ZIP_LIMITS = {
  maxEntries: 5000,
  maxEntryBytes: 100 * 1024 * 1024,
  maxTotalBytes: 200 * 1024 * 1024,
};

/**
 * Read the ZIP central directory before expanding anything. This blocks
 * "small archive, huge expansion" payloads without trusting the compressed size.
 * ZIP64 (sizes 0xFFFFFFFF / 0xFFFF entries) is rejected for now.
 * @param {Uint8Array} input
 * @param {{ maxEntries?: number; maxEntryBytes?: number; maxTotalBytes?: number }} [limits]
 */
export function assertZipSafe(input, limits = {}) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  const maxEntries = limits.maxEntries ?? ZIP_LIMITS.maxEntries;
  const maxEntryBytes = limits.maxEntryBytes ?? ZIP_LIMITS.maxEntryBytes;
  const maxTotalBytes = limits.maxTotalBytes ?? ZIP_LIMITS.maxTotalBytes;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const eocd = findEocd(view);
  if (eocd < 0) fail("unsupported-format", "不是有效的 ZIP/EPUB/DOCX 文件。");
  const diskEntries = view.getUint16(eocd + 8, true);
  const entries = view.getUint16(eocd + 10, true);
  if (diskEntries !== entries) fail("unsupported-format", "ZIP 分卷/条目计数不一致。");
  if (entries === 0xffff) fail("unsupported-format", "暂不支持 ZIP64。");
  if (entries > maxEntries) fail("import-too-large", `压缩包条目太多（${entries}），上限 ${maxEntries}。`);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (centralOffset === 0xffffffff || centralOffset >= data.byteLength) fail("unsupported-format", "ZIP 中央目录无效。");
  let offset = centralOffset;
  let total = 0;
  let max = 0;
  let count = 0;
  const localOffsets = new Set();
  while (offset + 46 <= data.byteLength) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const compressed = view.getUint32(offset + 20, true);
    const uncompressed = view.getUint32(offset + 24, true);
    if (compressed === 0xffffffff || uncompressed === 0xffffffff) fail("unsupported-format", "暂不支持 ZIP64 条目。");
    const localOffset = view.getUint32(offset + 42, true);
    if (localOffset === 0xffffffff || localOffset + 30 > data.byteLength || view.getUint32(localOffset, true) !== 0x04034b50) {
      fail("unsupported-format", "ZIP 条目的本地文件头无效。");
    }
    localOffsets.add(localOffset);
    if (uncompressed > maxEntryBytes) {
      fail("import-too-large", `压缩包内单个文件太大（${(uncompressed / 1024 / 1024).toFixed(1)} MB）。`);
    }
    total += uncompressed;
    max = Math.max(max, uncompressed);
    if (total > maxTotalBytes) {
      fail("import-too-large", `压缩包解压后太大（>${(maxTotalBytes / 1024 / 1024).toFixed(0)} MB）。`);
    }
    count += 1;
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    offset += 46 + nameLen + extraLen + commentLen;
  }
  if (count !== entries) fail("unsupported-format", "ZIP 中央目录不完整。");
  // Some malformed archives carry extra local headers that a permissive
  // unpacker may still expand. Count the local-header chain as well when the
  // sizes are known (no data descriptor).
  let localOffset = 0;
  let localCount = 0;
  while (localOffset + 30 <= data.byteLength && view.getUint32(localOffset, true) === 0x04034b50) {
    localCount += 1;
    const flags = view.getUint16(localOffset + 6, true);
    const compressed = view.getUint32(localOffset + 18, true);
    const nameLen = view.getUint16(localOffset + 26, true);
    const extraLen = view.getUint16(localOffset + 28, true);
    if ((flags & 0x08) !== 0 || compressed === 0) break;
    localOffset += 30 + nameLen + extraLen + compressed;
  }
  if (localCount && localCount !== entries) fail("unsupported-format", "ZIP 本地文件头数量与中央目录不一致。");
  return { entries, totalBytes: total, maxEntryBytes: max, localCount, localOffsets: localOffsets.size };
}

/** @param {DataView} view */
function findEocd(view) {
  const min = Math.max(0, view.byteLength - 65557);
  for (let offset = view.byteLength - 22; offset >= min; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) return offset;
  }
  return -1;
}
