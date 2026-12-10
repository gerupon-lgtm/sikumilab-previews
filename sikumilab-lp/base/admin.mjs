// © 2026 SIKUMI LAB — SITE BASE
import { VERSION, DEFAULT_HERO_IMAGE, readWorkspace, stageSections, stageHeroImage, applyWork, discardWork, describeWork, webUrl, mediaPath } from './catalog.mjs?v=20261211-lp-4';
import { attachReorder } from './reorder.mjs?v=20261211-lp-4';

const get = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);
const field = (name,label,value,options={}) => {
  const common = `name="${name}" ${options.required ? 'required' : ''} maxlength="${options.limit ?? 300}"`;
  const control = options.multiline ? `<textarea ${common}>${escape(value)}</textarea>` : `<input ${common} value="${escape(value)}">`;
  return `<label class="field"><span>${label}</span>${control}</label>`;
};
const checkbox = (name,label,value) => `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${label}</label>`;
const option = (section,id) => `<option value="${escape(section.id)}" ${section.id===id ? 'selected' : ''}>${escape(section.title)}</option>`;
const long = {multiline:true, limit:5000};
const editor = get('editor');
const confirmDialog = get('confirmation');
let workspace, categoryId, activeEdit, initialFields;
const sections = () => workspace.work?.sections ?? workspace.published.sections;
const section = () => sections().find(row => row.id===categoryId);

function message(text) { get('message').textContent=text; }

function render() {
  get('category').innerHTML=sections().map(row=>option(row,categoryId)).join('');
  get('work-title').textContent=workspace.work ? '未反映の変更があります' : 'LPの表示と同じ内容です';
  get('review').disabled=get('discard').disabled=!workspace.work;
  const items=section().items;
  get('catalog').innerHTML=items.map((item,i)=>`
    <article class="item-row" role="listitem" data-index="${i}" data-id="${escape(item.id)}">
      <div><h3>${escape(item.name)}</h3><p>${item.hidden ? '非表示 · ' : ''}${escape(item.state)}</p></div>
      <div class="actions row-controls">
        <button type="button" data-action="edit">編集</button>
        <button type="button" data-action="toggle">${item.hidden ? '再表示' : '非表示'}</button>
        <button type="button" data-action="up" aria-label="${escape(item.name)}を上へ" ${i===0 ? 'disabled' : ''}>↑</button>
        <button type="button" data-action="down" aria-label="${escape(item.name)}を下へ" ${i===items.length-1 ? 'disabled' : ''}>↓</button>
      </div>
    </article>`).join('') || '<p>この分類に作品はありません。</p>';
}

function renderHeroForm() {
  const {heroImage} = workspace.work ?? workspace.published;
  get('hero-image').value=heroImage===DEFAULT_HERO_IMAGE ? '' : heroImage;
}

function stage(next) {
  workspace=stageSections(workspace,next);
  render();
  message(workspace.work ? '作業一覧に保存しました。' : '反映済みの内容と同じになりました。');
}

function changeOrder(from,to) {
  const next=structuredClone(sections());
  const items=next.find(row=>row.id===categoryId).items;
  if (from<0 || to<0 || from>=items.length || to>=items.length || from===to) return;
  const [item]=items.splice(from,1);
  items.splice(to,0,item);
  stage(next);
  const row=get('catalog').children[to];
  row.querySelector('button').focus({preventScroll:true});
}

function openEditor(item) {
  activeEdit=item;
  get('editor-title').textContent=item ? '制作記録を編集' : '作品を追加';
  get('editor-error').textContent='';
  const old=item ?? {};
  const record=old.record ?? {};
  const video=old.video ?? {};
  get('fields').innerHTML=`<div class="fields">
    ${field('name','作品名',old.name,{required:true,limit:160})}
    <label>分類<select name="category">${sections().map(row=>option(row,categoryId)).join('')}</select></label>
    ${field('state','作品の状態',old.state,{required:true})}
    ${checkbox('live','状態ラベルを強調する',old.live)}
    ${checkbox('hidden','LPの一覧で非表示にする',old.hidden)}
    ${field('url','作品URL（任意）',old.url,{limit:2000})}
    ${field('lede','紹介文',old.lede,{...long,required:true})}
    ${field('tech','使用技術',old.tech,{limit:1000})}
  </div>
  <details><summary>制作の経緯</summary><div class="fields">
    ${field('q','気になったこと',record.q,long)}
    ${field('mLabel','「つくったもの」の見出し（任意）',record.mLabel)}
    ${field('m','つくったもの',record.m,long)}
    ${field('wLabel','「ぶつかったこと」の見出し（任意）',record.wLabel)}
    ${field('w','ぶつかったこと',record.w,long)}
    ${field('aLabel','「どうしたか」の見出し（任意）',record.aLabel)}
    ${field('a','どうしたか',record.a,long)}
    ${field('notice','補足',record.notice,long)}
    ${field('formerName','旧名称',old.formerName)}
    ${field('origin','名前の由来',old.origin,long)}
  </div></details>
  <details><summary>画像と動画</summary><div class="fields">
    <p class="muted">保存済みの img/ のパス、または HTTPS のURLを入力します。</p>
    ${field('image','代表画像（任意）',old.image,{limit:2000})}
    ${checkbox('wide','横長の画像向け表示を使う',old.wide)}
    ${field('sub','詳細の画像（1行に1件）',[].concat(old.sub ?? []).join('\n'),long)}
    ${field('video','MP4動画（任意）',video.src,{limit:2000})}
    ${field('poster','動画のサムネイル',video.poster,{limit:2000})}
    ${field('caption','動画の説明',video.caption,long)}
  </div></details>`;
  initialFields=JSON.stringify([...new FormData(get('editor-form'))]);
  editor.showModal();
}

function optional(target,key,value) {
  if(value) target[key]=value;
  else delete target[key];
}

function saveEditor(event) {
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  const value=key=>String(form.get(key) ?? '').trim();
  try {
    const name=value('name'), lede=value('lede'), state=value('state');
    if (!name || !lede || !state) throw new Error('作品名、状態、紹介文を入力してください。');
    const old=activeEdit ?? {};
    const item={ ...old, id:old.id ?? crypto.randomUUID(), name, state, lede, tech:value('tech'),
      live:form.has('live'), url:webUrl(value('url'),'作品URL'), image:mediaPath(value('image'),'代表画像') };
    if (old.sourceName || (old.name && old.name!==name)) item.sourceName=old.sourceName ?? old.name;
    optional(item,'hidden',form.has('hidden'));
    optional(item,'wide',form.has('wide'));
    optional(item,'formerName',value('formerName'));
    optional(item,'origin',value('origin'));
    const extra=value('sub').split(/\r?\n/).map(line=>mediaPath(line,'詳細の画像')).filter(Boolean);
    optional(item,'sub',extra.length ? extra : null);
    const record={...old.record};
    for(const key of ['q','m','w','a']) record[key]=value(key);
    for(const key of ['mLabel','wLabel','aLabel','notice']) optional(record,key,value(key));
    item.record=record;
    const video=mediaPath(value('video'),'動画');
    optional(item,'video',video && { ...old.video, src:video, poster:mediaPath(value('poster'),'動画のサムネイル'), caption:value('caption') });
    if (video && !item.video.poster) delete item.video.poster;
    const next=structuredClone(sections());
    const source=next.find(row=>row.id===categoryId);
    const destination=next.find(row=>row.id===value('category'));
    const index=source.items.findIndex(row=>row.id===item.id);
    if (index>=0 && source===destination) source.items[index]=item;
    else {
      if(index>=0) source.items.splice(index,1);
      destination.items.push(item);
    }
    stage(next);
    categoryId=destination.id;
    render();
    editor.close();
    (get('catalog').querySelector(`[data-id="${CSS.escape(item.id)}"] [data-action="edit"]`) ?? get('add')).focus();
  } catch(error) { get('editor-error').textContent=error.message; }
}

function closeEditor() {
  const current=JSON.stringify([...new FormData(get('editor-form'))]);
  if (current===initialFields || window.confirm('入力途中の変更を取り消して閉じますか？')) editor.close();
}

get('build-version').textContent=`検証版 ${VERSION}`;
try {
  workspace=readWorkspace();
  categoryId=sections()[0].id;
  get('category').disabled=get('add').disabled=get('stage-hero').disabled=false;
  renderHeroForm();
  render();
} catch(error) { message(error.message); }

get('hero-form').onsubmit=async event=>{
  event.preventDefault();
  const input=get('hero-image');
  const button=get('stage-hero');
  button.disabled=true;
  input.readOnly=true;
  const value=input.value.trim();
  const previous=workspace;
  try {
    const path=mediaPath(value,'トップの写真');
    if(path){
      const image=new Image();
      image.src=path.startsWith('img/') ? `${path}?v=${VERSION}` : path;
      await image.decode().catch(()=>{throw new Error('写真を読み込めません。画像のパスまたはURLを確認してください。');});
    }
    workspace=stageHeroImage(previous,value);
    renderHeroForm();
    render();
    message(workspace.work ? '写真を作業一覧に保存しました。' : '反映済みの写真と同じです。');
  } catch(error) { message(error.message); }
  finally { button.disabled=false; input.readOnly=false; }
};

get('category').onchange=event=>{ categoryId=event.target.value; render(); };
get('add').onclick=()=>openEditor(null);
get('catalog').onclick=event=>{
  const button=event.target.closest('[data-action]');
  if(!button) return;
  const index=Number(button.closest('[data-index]').dataset.index);
  const action=button.dataset.action;
  try {
    if(action==='edit') openEditor(section().items[index]);
    else if(action==='up' || action==='down') changeOrder(index,index+(action==='up' ? -1 : 1));
    else {
      const next=structuredClone(sections());
      const item=next.find(row=>row.id===categoryId).items[index];
      optional(item,'hidden',!item.hidden);
      stage(next);
      get('catalog').children[index].querySelector('[data-action="toggle"]').focus();
    }
  } catch(error) { message(error.message); }
};
attachReorder(get('catalog'),(from,to)=>{
  try { changeOrder(from,to); } catch(error) { message(error.message); }
});
get('editor-form').onsubmit=saveEditor;
editor.querySelector('[data-close]').onclick=closeEditor;
editor.addEventListener('cancel',event=>{event.preventDefault();closeEditor();});
confirmDialog.querySelector('[data-close]').onclick=()=>confirmDialog.close();
get('review').onclick=()=>{
  const changes=describeWork(workspace);
  get('changes').innerHTML=changes.map(change=>`<section class="change"><h3>${escape(change.name)}</h3><ul>${change.details.map(detail=>`<li>${escape(detail)}</li>`).join('')}</ul></section>`).join('') || '<p>作品の保存情報を更新します。</p>';
  get('confirm-error').textContent='';
  confirmDialog.showModal();
};
confirmDialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  try {
    workspace=applyWork(workspace);
    confirmDialog.close();
    render();
    message('このブラウザのLPに反映しました。');
  } catch(error) { get('confirm-error').textContent=error.message; }
};
get('discard').onclick=()=>{
  if (!window.confirm('未反映の変更をすべて取り消しますか？')) return;
  try { workspace=discardWork(workspace);renderHeroForm();render();message('未反映の変更を取り消しました。'); }
  catch(error) { message(error.message); }
};
