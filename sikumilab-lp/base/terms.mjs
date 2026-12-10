// © 2026 SIKUMI LAB — SITE BASE
import { VERSION, readWorkspace, stageTerms, discardWork, describeWork, applyWork } from './catalog.mjs?v=20261211-lp-3';

const get=id=>document.getElementById(id);
const form=get('editor-form'), editor=get('editor'), confirmation=get('confirmation');
let workspace, originalWord, originalValues;
const terms=()=>workspace.work?.terms ?? workspace.published.terms;
const values=()=>JSON.stringify([...new FormData(form)]);
const message=text=>{get('message').textContent=text;};

function render() {
  const rows=terms();
  const query=get('search').value.trim().toLocaleLowerCase('ja');
  const visible=rows.filter(row=>row.word.toLocaleLowerCase('ja').includes(query));
  get('work-title').textContent=workspace.work ? '未反映の変更があります' : 'LPの表示と同じ内容です';
  get('review').disabled=get('discard').disabled=!workspace.work;
  get('term-count').textContent=`${visible.length}件表示／全${rows.length}件`;
  get('terms').replaceChildren(...visible.map(row=>{
    const li=document.createElement('li'), info=document.createElement('div'), title=document.createElement('h2');
    const status=document.createElement('small'), description=document.createElement('p'), button=document.createElement('button');
    title.textContent=row.word;
    status.textContent=row.enabled===false ? '無効' : '有効';
    description.textContent=row.description;
    button.type='button';button.textContent='編集';button.setAttribute('aria-label',`${row.word}を編集`);
    button.onclick=()=>open(row);
    info.append(title,status,description);li.append(info,button);
    return li;
  }));
}

function open(row) {
  originalWord=row?.word;
  get('editor-title').textContent=row ? '用語を編集' : '用語を追加';
  get('editor-error').textContent='';
  form.elements.word.value=row?.word ?? '';
  form.elements.description.value=row?.description ?? '';
  form.elements.enabled.value=row?.enabled===false ? 'no' : 'yes';
  originalValues=values();
  editor.showModal();
}

function close() {
  if(values()===originalValues || window.confirm('入力途中の変更を取り消して閉じますか？')) editor.close();
}

get('build-version').textContent=`検証版 ${VERSION}`;
try { workspace=readWorkspace();render();get('add').disabled=false; }
catch(error) { message(error.message);get('search').disabled=true; }
get('search').oninput=render;
get('add').onclick=()=>open();
form.onsubmit=event=>{
  event.preventDefault();
  try {
    const word=form.elements.word.value.trim(), description=form.elements.description.value.trim();
    if(!word || !description) throw Error('検索用ワードと説明文を入力してください。');
    if(terms().some(row=>row.word===word && row.word!==originalWord)) throw Error('同じ検索用ワードが登録されています。');
    const updated={word,description};
    if(form.elements.enabled.value==='no') updated.enabled=false;
    const next=terms().slice();
    const index=next.findIndex(row=>row.word===originalWord);
    if(index===-1) next.unshift(updated);else next[index]=updated;
    workspace=stageTerms(workspace,next);get('search').value=word;render();editor.close();
    message('用語を作業一覧に保存しました。');
  } catch(error) { get('editor-error').textContent=error.message; }
};
editor.querySelector('[data-close]').onclick=close;
editor.addEventListener('cancel',event=>{event.preventDefault();close();});
get('review').onclick=()=>{
  get('changes').replaceChildren(...describeWork(workspace).map(({name,details})=>{
    const card=document.createElement('section'), title=document.createElement('h3');
    card.className='change';title.textContent=name;card.append(title);
    for(const detail of details) {const line=document.createElement('p');line.textContent=detail;card.append(line);}
    return card;
  }));
  get('confirm-error').textContent='';confirmation.showModal();
};
confirmation.querySelector('[data-close]').onclick=()=>confirmation.close();
confirmation.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  try { workspace=applyWork(workspace);confirmation.close();render();message('このブラウザのLPに反映しました。'); }
  catch(error) { get('confirm-error').textContent=error.message; }
};
get('discard').onclick=()=>{
  if(!window.confirm('未反映の変更をすべて取り消しますか？')) return;
  try { workspace=discardWork(workspace);render();message('未反映の変更を取り消しました。'); }
  catch(error) { message(error.message); }
};
