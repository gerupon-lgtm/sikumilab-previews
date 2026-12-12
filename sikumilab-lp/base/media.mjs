// © 2026 SIKUMI LAB — SITE BASE
const databaseName = 'sikumilab-lp-media-v1';
const storeName = 'files';
const imageTypes = ['image/jpeg','image/png','image/webp'];
const MiB = 1024 * 1024;
export const isUpload = value => /^upload:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value ?? '');

// SITE BASEの写真選択と同じ形式・容量・最大辺を使う。
async function optimizePhoto(file) {
  if (!imageTypes.includes(file.type) || file.size > 8 * MiB) {
    throw new Error('画像は8MB以下のJPEG・PNG・WebPを選んでください。');
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('画像を読み込めません。別のファイルを選んでください。');
  });
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width,bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width * scale));
    canvas.height = Math.max(1,Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/webp',.8));
    if (!blob) throw new Error('画像の容量を整えられませんでした。');
    return blob;
  } finally { bitmap.close(); }
}

async function prepareVideo(file) {
  if (file.size > 50 * MiB || !/\.mp4$/i.test(file.name)) {
    throw new Error('動画は50MB以下のMP4を選んでください。');
  }
  const header = new TextDecoder().decode(await file.slice(4,8).arrayBuffer());
  if (header !== 'ftyp') throw new Error('MP4動画を読み込めません。別のファイルを選んでください。');
  return file.slice(0,file.size,'video/mp4');
}

export async function prepareUpload(file,kind) {
  const blob = kind === 'video' ? await prepareVideo(file) : await optimizePhoto(file);
  return { id:`upload:${crypto.randomUUID()}`, name:file.name, kind, blob };
}

async function inStore(mode,operation) {
  const database = await new Promise((resolve,reject) => {
    const request = indexedDB.open(databaseName,1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName,{keyPath:'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const tx = database.transaction(storeName,mode);
    return await new Promise((resolve,reject) => {
      let request;
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error ?? new Error('ファイルの保存を完了できませんでした。'));
      try { request = operation(tx.objectStore(storeName)); }
      catch (error) { tx.abort(); reject(error); }
    });
  } finally { database.close(); }
}

export async function getUpload(id) {
  const record = await inStore('readonly',store => store.get(id));
  if (!record) return null;
  const { bytes, type, ...metadata } = record;
  return { ...metadata, blob:new Blob([bytes],{type}) };
}

export async function storeUploads(uploads,stage) {
  if (!uploads.length) return stage();
  try {
    const records = [];
    for (const {blob,...metadata} of uploads) {
      records.push({ ...metadata, type:blob.type, bytes:await blob.arrayBuffer() });
    }
    await inStore('readwrite',store => { for (const record of records) store.add(record); });
  } catch (error) {
    if (error.name === 'QuotaExceededError') throw new Error('ブラウザの保存容量が足りません。小さいファイルでお試しください。');
    throw error;
  }
  try { return stage(); }
  catch (error) {
    // この操作で保存された未参照のファイルだけを片付ける。
    await inStore('readwrite',store => { for (const {id} of uploads) store.delete(id); }).catch(() => {});
    throw error;
  }
}
