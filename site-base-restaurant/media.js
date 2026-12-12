// © 2026 SIKUMI LAB — Store draft videos separately from site text and settings.
const localVideo=/^local-video:[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;
const servedVideo=/^\/media\/[\da-f]{64}$/;
const sampleVideo=/^\.\/assets\/(?:restaurant|shop)-sample\.mp4$/;
const store='videos';
const objectUrls=new WeakMap();
let database;

function openDatabase(){
  database??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('site-base-video-v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore(store);
    request.onsuccess=()=>{
      request.result.onversionchange=()=>{request.result.close();database=null;};
      resolve(request.result);
    };
    request.onerror=()=>reject(new Error('このブラウザでは動画の保存先を開けません。'));
  }).catch(error=>{database=null;throw error;});
  return database;
}

async function accessVideo(mode,operation){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction(store,mode);
    const request=operation(transaction.objectStore(store));
    transaction.oncomplete=()=>resolve(request.result);
    transaction.onabort=()=>reject(new Error('動画を保存または読み込みできませんでした。ブラウザの空き容量と保存設定をご確認ください。'));
  });
}

export function validateVideoFile(file){
  if(!['video/mp4','video/webm'].includes(file.type)||!file.size)throw new Error('MP4またはWebMの動画を選んでください。');
  if(file.size>20*1024*1024)throw new Error('動画は20MB以下で選んでください。');
}

export async function saveLocalVideo(file){
  validateVideoFile(file);
  const ref=`local-video:${crypto.randomUUID()}`;
  const bytes=await file.arrayBuffer();
  await accessVideo('readwrite',videos=>videos.add({bytes,type:file.type},ref));
  return ref;
}

export async function getLocalVideo(ref){
  if(!localVideo.test(ref))throw new Error('ブラウザに保存した動画を確認できませんでした。');
  const saved=await accessVideo('readonly',videos=>videos.get(ref));
  if(!saved)throw new Error('動画の元データがこのブラウザにありません。動画を選び直してください。');
  return saved instanceof Blob?saved:new Blob([saved.bytes],{type:saved.type});
}

export function resetVideo(player){
  if(!player)return;
  const url=objectUrls.get(player);
  objectUrls.delete(player);
  player.onerror=null;
  player.pause();
  if(player.hasAttribute('src')){player.removeAttribute('src');player.load();}
  if(typeof url==='string')URL.revokeObjectURL(url);
}

async function loadVideo(player,ref,error){
  resetVideo(player);
  const token=Symbol();
  objectUrls.set(player,token);
  player.onerror=()=>error('動画を再生できませんでした。対応する形式かご確認ください。');
  try{
    if(localVideo.test(ref)){
      const file=await getLocalVideo(ref);
      if(objectUrls.get(player)!==token||!player.isConnected)return;
      const url=URL.createObjectURL(file);
      objectUrls.set(player,url);
      player.src=url;
    }else if(servedVideo.test(ref)||sampleVideo.test(ref))player.src=ref;
    else throw new Error('動画を読み込めませんでした。');
  }catch(cause){if(objectUrls.get(player)===token&&player.isConnected)error(cause.message);}
}

export function detailVideo(ref){
  return ref?'<div class="entry-video"><video controls playsinline preload="metadata" aria-label="掲載動画"></video><p class="small muted" role="status" hidden></p></div>':'';
}

export function loadDetailVideo(container,ref){
  const player=container.querySelector('.entry-video video');
  if(!player)return;
  const status=player.nextElementSibling;
  return loadVideo(player,ref,message=>{status.textContent=message;status.hidden=false;});
}

export function previewVideo(player,ref,onError){
  player.hidden=!ref;
  if(ref instanceof Blob){
    resetVideo(player);
    const url=URL.createObjectURL(ref);
    objectUrls.set(player,url);
    player.onerror=()=>onError('このブラウザで動画を再生できません。MP4（H.264）またはWebMの動画をお試しください。');
    player.src=url;
    return;
  }
  if(ref)return loadVideo(player,ref,onError);
  resetVideo(player);
}
