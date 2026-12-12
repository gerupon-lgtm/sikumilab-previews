// © 2026 SIKUMI LAB — SITE BASE
import {detailVideo,loadDetailVideo,resetVideo} from './media.js?v=20261212-3';

export function itemCards(items,{esc,imgSrc,badges,imageFit,heading='h3'}) {
  return items.map(item=>`<article class="item-card${item.image?' has-photo':''}" data-item-card="${esc(item.id)}">${item.image?`<div class="image-box"><img class="${imageFit(item)==='contain'?'full-media':''}" src="${imgSrc(item.image)}" alt="${esc(item.name)}" loading="lazy"></div>`:''}<div class="item-copy"><${heading}>${esc(item.name)}</${heading}><div class="item-badges">${badges(item)}</div><div class="item-bottom">${item.price?`<p class="price">${esc(item.price)}</p>`:''}<button type="button" class="item-open" data-item="${esc(item.id)}" aria-label="${esc(item.name)}の詳細を見る" aria-haspopup="dialog" aria-controls="item-detail" aria-expanded="false">詳細を見る <span aria-hidden="true">›</span></button></div></div></article>`).join('')||'<p>現在掲載中の案内はありません。</p>';
}

export const itemDetailShell='<dialog id="item-detail" class="item-detail" aria-labelledby="item-detail-title"><div class="item-detail-top"><h2 id="item-detail-title"></h2><button type="button" class="item-detail-close" aria-label="商品の詳細を閉じる">閉じる</button></div><div class="item-detail-content"></div></dialog>';

export const mediaViewerShell='<dialog id="media-viewer" class="media-viewer" aria-labelledby="media-viewer-title"><div class="media-viewer-top"><h2 id="media-viewer-title">画像</h2><button type="button" data-media-zoom aria-pressed="false">拡大する</button><button type="button" data-media-close aria-label="拡大表示を閉じる">閉じる</button></div><div class="media-viewer-body" tabindex="0" role="region" aria-label="画像の表示範囲"><img alt=""></div></dialog>';
export function detailImage(entry,{esc,imgSrc,expand,className}){
  if(!entry.image)return '';
  const img=`<img class="${className}" src="${imgSrc(entry.image)}" alt="${esc(entry.name)}">`;
  return expand?`<div class="detail-media">${img}<button type="button" data-expand-media aria-haspopup="dialog" aria-controls="media-viewer">拡大表示</button></div>`:img;
}
export function bindMediaViewer(){
  const viewer=document.querySelector('#media-viewer'),photo=viewer.querySelector('img');
  const body=viewer.querySelector('.media-viewer-body'),zoom=viewer.querySelector('[data-media-zoom]'),close=viewer.querySelector('[data-media-close]');
  let opener;
  const setZoom=expanded=>{
    body.classList.toggle('is-zoomed',expanded);
    zoom.setAttribute('aria-pressed',String(expanded));
    zoom.textContent=expanded?'全体を表示':'拡大する';
    body.scrollTo(0,0);
  };
  zoom.onclick=()=>setZoom(zoom.getAttribute('aria-pressed')!=='true');
  close.onclick=()=>viewer.close();
  viewer.addEventListener('click',event=>{
    if(event.target!==viewer)return;
    const rect=viewer.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)viewer.close();
  });
  viewer.addEventListener('close',()=>{
    if(viewer.open)return;
    photo.removeAttribute('src');
    if(opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
  });
  return trigger=>{
    const image=trigger.closest('.detail-media').querySelector('img');
    opener=trigger;
    photo.src=image.src;photo.alt=image.alt;
    viewer.querySelector('h2').textContent=image.alt||'画像';
    setZoom(false);
    viewer.showModal();
    close.focus({preventScroll:true});
  };
}

let activePanel=null,activeTrigger=null,previousOverflow=null;
export function closeItemDetail(restoreFocus=false) {
  const panel=activePanel,trigger=activeTrigger;
  activePanel=null;activeTrigger=null;
  resetVideo(panel?.querySelector('.entry-video video'));
  if(panel?.open)panel.close();
  trigger?.setAttribute('aria-expanded','false');
  if(previousOverflow!==null){document.body.style.overflow=previousOverflow;previousOverflow=null;}
  if(restoreFocus&&trigger?.isConnected)trigger.focus({preventScroll:true});
}

export function bindItemDetails(items,{esc,lines,imgSrc,badges,onOpen,imageFit,openMedia}) {
  const panel=document.querySelector('#item-detail');
  panel.querySelector('.item-detail-close').onclick=()=>closeItemDetail(true);
  panel.addEventListener('cancel',event=>{event.preventDefault();closeItemDetail(true);});
  panel.addEventListener('close',()=>{if(activePanel===panel)closeItemDetail(true);});
  panel.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const controls=[...panel.querySelectorAll('button,a[href],input,select,textarea,video[controls],[tabindex]:not([tabindex="-1"])')].filter(el=>!el.disabled&&el.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(!first)return;
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  panel.addEventListener('click',event=>{
    if(event.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeItemDetail(true);
  });
  document.querySelectorAll('[data-item]').forEach(trigger=>trigger.onclick=()=>{
    const item=items.find(item=>item.id===trigger.dataset.item);
    if(!item)return;
    closeItemDetail();onOpen?.();activePanel=panel;activeTrigger=trigger;
    panel.querySelector('#item-detail-title').textContent=item.name;
    const body=panel.querySelector('.item-detail-content');
    const showFullImage=imageFit(item)==='contain';
    const photoClass=showFullImage?'item-detail-photo full-media':'item-detail-photo';
    body.innerHTML=`<div class="detail-layout${item.image?' has-media':''}">${detailImage(item,{esc,imgSrc,expand:showFullImage,className:photoClass})}<div class="detail-copy"><div class="item-detail-badges">${badges(item)}</div>${item.body?`<p class="pre item-detail-description">${lines(item.body)}</p>`:''}${item.price?`<p class="price">${esc(item.price)}</p>`:''}</div></div>${detailVideo(item.videoSrc)}`;
    const mediaButton=body.querySelector('[data-expand-media]');
    if(mediaButton)mediaButton.onclick=()=>openMedia(mediaButton);
    body.scrollTop=0;
    previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
    trigger.setAttribute('aria-expanded','true');panel.showModal();
    loadDetailVideo(body,item.videoSrc);
    body.tabIndex=body.scrollHeight>body.clientHeight+1?0:-1;
    panel.querySelector('.item-detail-close').focus({preventScroll:true});
  });
}
