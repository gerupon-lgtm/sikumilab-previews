// © 2026 SIKUMI LAB — SITE BASE
import { VERSION, DEFAULT_HERO_IMAGE, CATEGORY_TITLE_LIMIT, readWorkspace, stageSections, stageCategories, stageHeroImage, applyWork, discardWork, describeWork, webUrl, mediaPath } from './catalog.mjs?v=20261212-lp-3';
import { getUpload, isUpload, prepareUpload, storeUploads } from './media.mjs?v=20261212-lp-3';
import { attachReorder } from './reorder.mjs?v=20261212-lp-3';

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
const categoryEditor = get('category-editor');
const confirmDialog = get('confirmation');
let workspace, categoryId, activeEdit, initialFields;
let editingCategoryId;
let heroField, workMedia = {};
const sections = () => workspace.work?.sections ?? workspace.published.sections;
const section = () => sections().find(row => row.id===categoryId);

function message(text) { get('message').textContent=text; }

function attachMediaField({host,input,id,label,kind='image',multiple=false,initial=[],error,onBusy}) {
  const selected = new Map(initial.filter(isUpload).map(id=>[id,null]));
  const sources = initial.filter(path=>!isUpload(path));
  const filePositions = new Map();
  let sourceCount=0;
  for (const path of initial) {
    if (isUpload(path)) filePositions.set(path,sourceCount);
    else sourceCount++;
  }
  input.value=sources.join('\n');
  host.innerHTML=`<div class="media-field">
    <label class="file-picker">${label}<input id="${id}" type="file" accept="${kind==='video' ? 'video/mp4,.mp4' : 'image/jpeg,image/png,image/webp'}" ${multiple ? 'multiple' : ''}></label>
    <div class="media-files" aria-live="polite"></div>
  </div>`;
  const fileInput=get(id);
  const list=host.querySelector('.media-files');
  let loading=false, disposed=false, revision=0;
  const urls=[];
  function releasePreviews() {
    for (const url of urls.splice(0)) URL.revokeObjectURL(url);
  }
  async function show() {
    const current=++revision;
    releasePreviews();
    const entries=await Promise.all([...selected].map(async ([id,pending])=>
      [id,pending ?? await getUpload(id).catch(()=>null)]
    ));
    if (current!==revision) return;
    const rows=entries.map(([id,asset])=>{
      const row=document.createElement('div');
      row.className='media-selection';
      if (asset?.kind==='image') {
        const image=document.createElement('img');
        image.alt='';
        image.src=URL.createObjectURL(asset.blob);
        urls.push(image.src);
        row.append(image);
      }
      const name=document.createElement('span');
      name.textContent=asset?.name ?? '保存したファイルが見つかりません';
      row.append(name);
      if (asset?.kind==='video') {
        const preview=document.createElement('a');
        preview.href=URL.createObjectURL(asset.blob);
        urls.push(preview.href);
        preview.target='_blank';
        preview.rel='noopener';
        preview.textContent='動画を確認 ↗';
        row.append(preview);
      }
      const remove=document.createElement('button');
      remove.type='button';
      remove.textContent='外す';
      remove.setAttribute('aria-label',`${asset?.name ?? label}を外す`);
      remove.onclick=()=>{selected.delete(id);show();fileInput.focus();};
      row.append(remove);
      return row;
    });
    list.replaceChildren(...rows);
  }
  input.oninput=() => {
    if (multiple || !input.value.trim() || !selected.size) return;
    selected.clear();
    show();
  };
  fileInput.onchange=async()=>{
    const files=Array.from(fileInput.files);
    fileInput.value='';
    if (!files.length || loading) return;
    loading=true;
    fileInput.disabled=true;
    onBusy();
    error('ファイルを確認しています…');
    try {
      const prepared=[];
      for (const file of files) prepared.push(await prepareUpload(file,kind));
      if (disposed) return;
      if (!multiple) {
        selected.clear();
        input.value='';
      }
      for(const asset of prepared) selected.set(asset.id,asset);
      await show();
      if (!disposed) error('');
    } catch(reason) { if (!disposed) error(reason.message); }
    finally {
      loading=false;
      if (!disposed) {
        fileInput.disabled=false;
        onBusy();
      }
    }
  };
  show();
  return {
    get loading(){return loading;},
    get refs(){return [...selected.keys()];},
    get pending(){return [...selected.values()].filter(Boolean);},
    values() {
      const paths=input.value.split(/\r?\n/).map(line=>mediaPath(line,label)).filter(Boolean);
      const result=[...paths];
      let inserted=0;
      for (const id of selected.keys()) {
        const position=filePositions.get(id) ?? paths.length;
        result.splice(Math.min(position,paths.length) + inserted,0,id);
        inserted++;
      }
      return result;
    },
    dispose(){disposed=true;revision++;releasePreviews();}
  };
}

function render() {
  const rows=sections();
  if (!section()) categoryId=rows[0].id;
  get('category').innerHTML=rows.map(row=>option(row,categoryId)).join('');
  renderCategories(rows);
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

function renderCategories(rows) {
  get('category-list').innerHTML=rows.map(({id,title,items},index)=>`
    <article class="item-row category-row" data-id="${escape(id)}" data-index="${index}" role="listitem">
      <div><h3>${escape(title)}</h3><p>${items.length}件</p></div>
      <div class="actions row-controls">
        <button type="button" data-category-action="edit" aria-label="${escape(title)}の名前を変える">改名</button>
        <button type="button" data-category-action="up" aria-label="${escape(title)}を上へ" ${index===0 ? 'disabled' : ''}>↑</button>
        <button type="button" data-category-action="down" aria-label="${escape(title)}を下へ" ${index===rows.length-1 ? 'disabled' : ''}>↓</button>
      </div>
    </article>`).join('');
}

function stageCategoryChanges(next) {
  workspace=stageCategories(workspace,next);
  render();
  message(workspace.work ? 'カテゴリの変更を作業一覧に保存しました。' : '反映済みの内容と同じになりました。');
}

function openCategoryEditor(category) {
  editingCategoryId=category?.id;
  get('category-editor-title').textContent=category ? 'カテゴリ名を変更' : 'カテゴリを追加';
  get('category-error').textContent='';
  get('category-form').elements.title.value=category?.title ?? '';
  categoryEditor.showModal();
  get('category-form').elements.title.focus();
}

function reorderCategories(from,to) {
  const next=sections().slice();
  if (from<0 || to<0 || from>=next.length || to>=next.length || from===to) return;
  const [category]=next.splice(from,1);
  next.splice(to,0,category);
  stageCategoryChanges(next);
  const row=get('category-list').children[to];
  const button=row.querySelector(`[data-category-action="${to>from ? 'down' : 'up'}"]:enabled`);
  (button ?? row.querySelector('[data-category-action="edit"]')).focus({preventScroll:true});
}

function renderHeroForm() {
  const {heroImage} = workspace.work ?? workspace.published;
  heroField?.dispose();
  heroField=attachMediaField({
    host:get('hero-file-field'),input:get('hero-image'),id:'hero-file',label:'端末からトップ写真を選ぶ',
    initial:heroImage===DEFAULT_HERO_IMAGE ? [] : [heroImage],error:message,
    onBusy:()=>{get('stage-hero').disabled=heroField.loading;}
  });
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
  for (const field of Object.values(workMedia)) field.dispose();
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
    <p class="muted media-help">端末の画像（JPEG・PNG・WebP、各8MBまで）やMP4（50MBまで）を選べます。保存済みの img/ のパスやHTTPSのURLも指定できます。</p>
    ${field('image','代表画像（任意）',old.image,{limit:2000})}
    <div id="work-image-field"></div>
    <p class="muted">作品カードでは縦横比を保って全体を表示します。</p>
    ${field('sub','詳細の画像（1行に1件）',[].concat(old.sub ?? []).join('\n'),long)}
    <div id="work-sub-field"></div>
    ${field('video','MP4動画（任意）',video.src,{limit:2000})}
    <div id="work-video-field"></div>
    ${field('poster','動画のサムネイル',video.poster,{limit:2000})}
    <div id="work-poster-field"></div>
    ${field('caption','動画の説明',video.caption,long)}
  </div></details>`;
  for (const [key,initial,label] of [
    ['image',old.image,'端末から代表画像を選ぶ'],['sub',old.sub,'端末から詳細画像を選ぶ（複数可）'],
    ['video',video.src,'端末からMP4を選ぶ'],['poster',video.poster,'端末から動画のサムネイルを選ぶ']
  ]) {
    workMedia[key]=attachMediaField({
      host:get(`work-${key}-field`),input:get('editor-form').elements[key],id:`work-${key==='sub' ? 'sub-files' : `${key}-file`}`,
      label,initial:initial ? [].concat(initial) : [],kind:key==='video' ? 'video' : 'image',multiple:key==='sub',
      error:text=>{get('editor-error').textContent=text;},
      onBusy:()=>{get('editor-form').querySelector('[type=submit]').disabled=mediaBusy();}
    });
  }
  initialFields=editorValues();
  editor.showModal();
}

function optional(target,key,value) {
  if(value) target[key]=value;
  else delete target[key];
}

async function saveEditor(event) {
  event.preventDefault();
  if (mediaBusy()) return;
  const submit=event.submitter ?? get('editor-form').querySelector('[type=submit]');
  if (submit.disabled) return;
  get('editor-error').textContent='';
  const form=new FormData(event.currentTarget);
  const value=key=>String(form.get(key) ?? '').trim();
  try {
    const name=value('name'), lede=value('lede'), state=value('state');
    if (!name || !lede || !state) throw new Error('作品名、状態、紹介文を入力してください。');
    const old=activeEdit ?? {};
    const item={ ...old, id:old.id ?? crypto.randomUUID(), name, state, lede, tech:value('tech'),
      live:form.has('live'), url:webUrl(value('url'),'作品URL'), image:workMedia.image.values()[0] ?? null };
    if (old.sourceName || (old.name && old.name!==name)) item.sourceName=old.sourceName ?? old.name;
    optional(item,'hidden',form.has('hidden'));
    optional(item,'formerName',value('formerName'));
    optional(item,'origin',value('origin'));
    const extra=workMedia.sub.values();
    optional(item,'sub',extra.length ? extra : null);
    const record={...old.record};
    for(const key of ['q','m','w','a']) record[key]=value(key);
    for(const key of ['mLabel','wLabel','aLabel','notice']) optional(record,key,value(key));
    item.record=record;
    const video=workMedia.video.values()[0];
    const poster=workMedia.poster.values()[0];
    if (poster && !video && workMedia.poster.pending.length) throw new Error('サムネイルを使うMP4動画を指定してください。');
    optional(item,'video',video && { ...old.video, src:video, poster, caption:value('caption') });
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
    const previous=workspace;
    submit.disabled=true;
    for (const control of event.currentTarget.elements) {
      if (control.type==='file') control.disabled=true;
    }
    await storeUploads([
      ...workMedia.image.pending,...workMedia.sub.pending,
      ...(video ? [...workMedia.video.pending,...workMedia.poster.pending] : [])
    ],()=>{workspace=stageSections(previous,next);});
    message(workspace.work ? '作業一覧に保存しました。' : '反映済みの内容と同じになりました。');
    categoryId=destination.id;
    render();
    editor.close();
    (get('catalog').querySelector(`[data-id="${CSS.escape(item.id)}"] [data-action="edit"]`) ?? get('add')).focus();
  } catch(error) { get('editor-error').textContent=error.message; }
  finally {
    submit.disabled=false;
    for (const control of get('editor-form').elements) {
      if (control.type==='file') control.disabled=false;
    }
  }
}

const mediaBusy = () => Object.values(workMedia).some(field=>field.loading);
const editorValues = () => JSON.stringify([
  ...new FormData(get('editor-form')),
  ...Object.values(workMedia).map(field=>field.refs)
]);
function closeEditor() {
  if (mediaBusy() || get('editor-form').querySelector('[type=submit]').disabled) return;
  const current=editorValues();
  if (current===initialFields || window.confirm('入力途中の変更を取り消して閉じますか？')) editor.close();
}

get('build-version').textContent=`検証版 ${VERSION}`;
get('category-form').elements.title.maxLength=CATEGORY_TITLE_LIMIT;
try {
  workspace=readWorkspace();
  categoryId=sections()[0].id;
  get('category').disabled=get('add').disabled=get('stage-hero').disabled=get('category-add').disabled=false;
  renderHeroForm();
  render();
} catch(error) { message(error.message); }

get('hero-form').onsubmit=async event=>{
  event.preventDefault();
  if (!heroField || heroField.loading || get('stage-hero').disabled) return;
  const input=get('hero-image');
  const button=get('stage-hero');
  button.disabled=true;
  input.readOnly=true;
  const field=heroField;
  const previous=workspace;
  get('hero-file').disabled=true;
  try {
    const path=field.values()[0];
    if(path && !isUpload(path)){
      const image=new Image();
      image.src=path.startsWith('img/') ? `${path}?v=${VERSION}` : path;
      await image.decode().catch(()=>{throw new Error('写真を読み込めません。画像のパスまたはURLを確認してください。');});
    }
    await storeUploads(field.pending,()=>{workspace=stageHeroImage(previous,path ?? '');});
    renderHeroForm();
    render();
    message(workspace.work ? '写真を作業一覧に保存しました。' : '反映済みの写真と同じです。');
  } catch(error) { message(error.message); }
  finally { button.disabled=false; input.readOnly=false; get('hero-file').disabled=false; }
};

get('category').onchange=event=>{ categoryId=event.target.value; render(); };
get('category-add').onclick=()=>openCategoryEditor();
categoryEditor.querySelector('[data-close]').onclick=()=>categoryEditor.close();
get('category-form').onsubmit=event=>{
  event.preventDefault();
  const title=event.currentTarget.elements.title.value;
  const id=editingCategoryId ?? crypto.randomUUID();
  const next=editingCategoryId
    ? sections().map(row=>row.id===id ? {...row,title} : row)
    : [...sections(),{id,title}];
  try {
    stageCategoryChanges(next);
    categoryEditor.close();
    const row=get('category-list').querySelector(`[data-id="${CSS.escape(id)}"]`);
    row?.querySelector('[data-category-action="edit"]').focus({preventScroll:true});
  } catch(error) {get('category-error').textContent=error.message;}
};
get('category-list').onclick=event=>{
  const button=event.target.closest('[data-category-action]');
  if (!button) return;
  const index=Number(button.closest('[data-index]').dataset.index);
  const action=button.dataset.categoryAction;
  try {
    if (action==='edit') openCategoryEditor(sections()[index]);
    else reorderCategories(index,index+(action==='up' ? -1 : 1));
  } catch(error) {message(error.message);}
};
attachReorder(get('category-list'),(from,to)=>{
  try { reorderCategories(from,to); } catch(error) {message(error.message);}
});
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
editor.addEventListener('close',()=>{
  if (!editor.open) for (const field of Object.values(workMedia)) field.dispose();
});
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
