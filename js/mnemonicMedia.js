/**
 * 誇張記憶法配圖（風格 C：浮世繪×現代搞笑貼紙風）靜態圖庫索引
 * 圖片採 256×256 WebP 存放於 ./assets/mnemonics/<id>.webp，由 Service Worker 隨看隨快取
 */

export const MNEMONIC_IMAGE_IDS = new Set([
  'd13_v09',
  'd15_v01',
  'd15_v02',
  'd15_v03',
  'd15_v04',
  'd15_v05',
  'd15_v06',
  'd15_v07',
  'd15_v08',
  'd15_v09',
  'd15_v10',
  'd15_v11',
  'd15_v12',
]);

export function hasMnemonicImage(vocabId) {
  return Boolean(vocabId && MNEMONIC_IMAGE_IDS.has(vocabId));
}

export function getMnemonicImageUrl(vocabId) {
  return hasMnemonicImage(vocabId) ? `./assets/mnemonics/${vocabId}.webp` : '';
}
