// © 2026 SIKUMI LAB — SITE BASE
import {detailImage} from './item-details.js?v=20261212-3';
import {detailVideo,loadDetailVideo,resetVideo} from './media.js?v=20261212-3';
export function newsList(news,esc,renderBadges) {
  return news.map(n=>`<article class="news-card ${n.featured?'featured':''}"><h3><button class="news-title" data-news="${esc(n.id)}" aria-expanded="false" aria-controls="news-detail"><span class="news-title-label"><span>${esc(n.name)}</span>${n.featured?'<span class="badge">ピックアップ</span>':''}${renderBadges(n)}</span><span class="news-open-icon" aria-hidden="true">＋</span></button></h3></article>`).join('')||'<p>現在掲載中のお知らせはありません。</p>';
}

export const newsDetailShell = '<section id="news-detail" class="news-detail" role="dialog" aria-labelledby="news-detail-title" hidden><div class="news-detail-top"><h2 id="news-detail-title"></h2><button type="button" class="news-detail-close" aria-label="お知らせの詳細を閉じる">閉じる</button></div><div class="news-detail-content"></div></section>';

let activeTrigger=null;
export function closeNewsDetail(restoreFocus=false) {
  const panel=document.querySelector('#news-detail');
  resetVideo(panel?.querySelector('.entry-video video'));
  panel?.setAttribute('hidden','');
  activeTrigger?.setAttribute('aria-expanded','false');
  if(restoreFocus&&activeTrigger?.isConnected)activeTrigger.focus({preventScroll:true});
  activeTrigger=null;
}

export function bindNewsDetails(news,{esc,lines,imgSrc,badges,displayDate,imageFit,openMedia}) {
  const panel=document.querySelector('#news-detail');
  panel.querySelector('.news-detail-close').onclick=()=>closeNewsDetail(true);
  document.querySelectorAll('[data-news]').forEach(trigger=>trigger.onclick=()=>{
    if(activeTrigger===trigger){closeNewsDetail(true);return;}
    const article=news.find(n=>n.id===trigger.dataset.news);
    if(!article)return;
    closeNewsDetail();activeTrigger=trigger;
    panel.querySelector('h2').textContent=article.name;
    const body=panel.querySelector('.news-detail-content');
    const expand=imageFit(article)==='contain';
    body.innerHTML=`<div class="news-detail-meta"><time>${displayDate(article.articleAt)}</time>${article.featured?'<span>ピックアップ</span>':''}${badges(article)}</div><div class="detail-layout${article.image?' has-media':''}">${detailImage(article,{esc,imgSrc,expand,className:expand?'full-media':''})}<div class="detail-copy"><p class="pre">${lines(article.body)}</p></div></div>${detailVideo(article.videoSrc)}`;
    const mediaButton=body.querySelector('[data-expand-media]');
    if(mediaButton)mediaButton.onclick=()=>openMedia(mediaButton);
    panel.hidden=false;trigger.setAttribute('aria-expanded','true');
    loadDetailVideo(body,article.videoSrc);
    body.tabIndex=0;
    body.scrollTop=0;
    panel.querySelector('.news-detail-close').focus({preventScroll:true});
  });
}

function closeFromOutside(event){
  if(activeTrigger&&!event.target.closest('#news-detail,#media-viewer,[data-news]')&&!document.querySelector('#media-viewer')?.open)closeNewsDetail();
}
document.addEventListener('pointerdown',closeFromOutside);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&activeTrigger&&!document.querySelector('#media-viewer')?.open){event.preventDefault();closeNewsDetail(true);}
});
document.addEventListener('focusin',closeFromOutside);
