/**
 * 誇張記憶法配圖（23 種多元畫風 × 不重複角色矩陣，含早期浮世繪貼紙風）靜態圖庫索引
 * 圖片採 256×256 WebP 存放於 ./assets/mnemonics/<id>.webp，由 Service Worker 隨看隨快取
 */

export const MNEMONIC_IMAGE_IDS = new Set([
  'd13_v09',
  'd14_v38',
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
  'd15_v13',
  'd15_v14',
  'd15_v15',
  'd15_v16',
  'd15_v17',
  'd15_v18',
  'd15_v19',
  'd15_v20',
  'd15_v21',
  'd15_v22',
  'd15_v23',
  'd15_v24',
  'd15_v25',
  'd15_v26',
  'd15_v27',
  'd15_v28',
  'd15_v29',
  'd15_v30',
  'd15_v31',
  'd15_v32',
  'd15_v33',
  'd15_v34',
  'd15_v35',
  'd15_v36',
  'd15_v37',
  'd15_v38',
]);

export function hasMnemonicImage(vocabId) {
  return Boolean(vocabId && MNEMONIC_IMAGE_IDS.has(vocabId));
}

export function getMnemonicImageUrl(vocabId) {
  return hasMnemonicImage(vocabId) ? `./assets/mnemonics/${vocabId}.webp` : '';
}
