// © 2026 SIKUMI LAB — SITE BASE
import { INITIAL_CATALOG } from './initial-catalog.mjs?v=20261212-lp-7';
import { INITIAL_TERMS } from './initial-terms.mjs?v=20261212-lp-7';
import { isUpload } from './media.mjs?v=20261212-lp-7';

export const VERSION = '20261212-lp-7';
export const STORAGE_KEY = 'sikumilab-lp-site-base-catalog-v1';
export const DEFAULT_HERO_IMAGE = 'img/hero-notebook.webp';
export const CATEGORY_TITLE_LIMIT = 50;
const format = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23'
});
export const formatUpdatedAt = time => format.format(new Date(time));

function snapshot() {
  return { revision: 'initial', updatedAt: null, sections: structuredClone(INITIAL_CATALOG), terms: structuredClone(INITIAL_TERMS), heroImage: DEFAULT_HERO_IMAGE };
}

// 旧版の保存済み一覧と下書きに今回の追加分だけを補う。移動・非表示も保持する。
const receiptReader = INITIAL_CATALOG.find(s => s.id === 'requested').items.find(item => item.id === 'c80b2c2357b19e1a');
function includeReceiptReader({sections}) {
  if (sections.some(s => s.items.some(item => item.id === receiptReader.id))) return;
  sections.find(s => s.id === 'requested')?.items.unshift(structuredClone(receiptReader));
}

export function readWorkspace(storage = localStorage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return { published: snapshot(), work: null };
  const workspace = JSON.parse(raw);
  if (!Array.isArray(workspace?.published?.sections) || !workspace.published.revision ||
      (workspace.work && (!Array.isArray(workspace.work.sections) || !workspace.work.baseRevision))) {
    throw new Error('保存データを読み込めませんでした。');
  }
  includeReceiptReader(workspace.published);
  workspace.published.terms ??= structuredClone(INITIAL_TERMS);
  workspace.published.heroImage ??= DEFAULT_HERO_IMAGE;
  if (workspace.work) {
    includeReceiptReader(workspace.work);
    workspace.work.terms ??= workspace.published.terms;
    workspace.work.heroImage ??= workspace.published.heroImage;
  }
  return workspace;
}

export function readPublished(storage) {
  try { return readWorkspace(storage).published; }
  catch { return snapshot(); }
}

export function publicSections({ sections }) {
  return sections
    .map(section => ({ ...section, items: section.items.filter(item => !item.hidden) }))
    .filter(section => section.items.length > 0);
}

export function stageSections(workspace, sections, storage = localStorage) {
  const current = workspace.work ?? workspace.published;
  return stage(workspace,{...current,sections},storage);
}

export function stageCategories(workspace, categories, storage = localStorage) {
  const current = workspace.work ?? workspace.published;
  const existing = new Map(current.sections.map(section => [section.id,section]));
  const ids = new Set(), titles = new Set();
  const sections = categories.map(({id,title}) => {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(id) || ids.has(id)) {
      throw new Error('カテゴリの識別情報が重複しているか、形式が正しくありません。');
    }
    title = typeof title === 'string' ? title.trim() : '';
    if (!title) throw new Error('カテゴリ名を入力してください。');
    if (title.length > CATEGORY_TITLE_LIMIT) {
      throw new Error(`カテゴリ名は${CATEGORY_TITLE_LIMIT}文字以内で入力してください。`);
    }
    const normalized = title.normalize('NFKC').toLocaleLowerCase('ja');
    if (titles.has(normalized)) throw new Error('同じ名前のカテゴリがあります。');
    ids.add(id);
    titles.add(normalized);
    const section = existing.get(id);
    return section ? {...section,title} : {id,title,note:'',items:[]};
  });
  if (current.sections.some(section => !ids.has(section.id))) {
    throw new Error('カテゴリを削除することはできません。');
  }
  return stageSections(workspace,sections,storage);
}

export function stageTerms(workspace, terms, storage = localStorage) {
  const current = workspace.work ?? workspace.published;
  return stage(workspace,{...current,terms},storage);
}

export function stageHeroImage(workspace,input,storage = localStorage) {
  const current = workspace.work ?? workspace.published;
  const heroImage = mediaReference(input,'トップの写真') ?? DEFAULT_HERO_IMAGE;
  return stage(workspace,{...current,heroImage},storage);
}

export function discardWork(workspace,storage = localStorage) {
  return stage(workspace,workspace.published,storage);
}

function stage(workspace,{sections,terms,heroImage},storage) {
  checkCurrent(workspace, storage);
  const same = JSON.stringify(workspace.published.sections) === JSON.stringify(sections) &&
    JSON.stringify(workspace.published.terms) === JSON.stringify(terms) && workspace.published.heroImage === heroImage;
  const work = same ? null : { baseRevision: workspace.work?.baseRevision ?? workspace.published.revision, sections, terms, heroImage };
  return writeWorkspace({ published: workspace.published, work },storage);
}

export function applyWork(workspace, storage = localStorage) {
  checkCurrent(workspace, storage);
  if (!workspace.work || workspace.work.baseRevision !== workspace.published.revision) {
    throw new Error('確定できる作業がありません。');
  }
  const {sections,terms,heroImage} = workspace.work;
  const published = { revision: crypto.randomUUID(), updatedAt: new Date().toISOString(), sections, terms, heroImage };
  return writeWorkspace({ published, work: null },storage);
}

export function describeWork(workspace) {
  const {published,work}=workspace;
  const changes=changeSummary(published.sections,work.sections);
  if (published.heroImage!==work.heroImage) {
    changes.push({name:'トップの写真',details:[`変更前 · ${mediaLabel(published.heroImage)}`,`変更後 · ${mediaLabel(work.heroImage)}`]});
  }
  const before=new Map(published.terms.map(row=>[row.word,row]));
  const after=new Map(work.terms.map(row=>[row.word,row]));
  for (const [word,row] of after) {
    const old=before.get(word), enabled=row.enabled!==false, details=[];
    if (!old) details.push(`追加（${enabled ? '有効' : '無効'}） · ${row.description}`);
    else {
      if ((old.enabled!==false)!==enabled) details.push(enabled ? '有効にする' : '無効にする');
      if (old.description!==row.description) details.push(`変更前 · ${old.description}`,`変更後 · ${row.description}`);
    }
    if(details.length) changes.push({name:`用語 · ${word}`,details});
  }
  for (const [word] of before) if (!after.has(word)) changes.push({name:`用語 · ${word}`,details:['削除']});
  return changes;
}

export function termIndex(rows) {
  const definitions=Object.create(null);
  const disabled=[];
  for (const row of rows) {
    if(row.enabled===false) disabled.push(row.word);
    else definitions[row.word]=row.description;
  }
  return {definitions,disabled};
}

function writeWorkspace(next,storage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

function checkCurrent(workspace,storage) {
  const saved = readWorkspace(storage);
  if (saved.published.revision !== workspace.published.revision ||
      JSON.stringify(saved.work) !== JSON.stringify(workspace.work)) {
    throw new Error('別の画面で作業が更新されました。入力を控え、再読み込みしてください。');
  }
}

export function webUrl(input, label, secure = false) {
  const value = input.trim();
  if (!value) return null;
  let url;
  try { url = new URL(value); } catch { throw new Error(`${label}はURLを入力してください。`); }
  if (!(secure ? ['https:'] : ['https:', 'http:']).includes(url.protocol) || url.username || url.password) {
    throw new Error(`${label}は${secure ? 'HTTPS' : 'HTTPまたはHTTPS'}のURLを入力してください。`);
  }
  return value;
}

export function mediaPath(input, label) {
  const value = input.trim();
  if (/^img\/[a-zA-Z0-9_./-]+$/.test(value) && value.split('/').every(part => part && part !== '.' && part !== '..')) return value;
  return webUrl(value,label,true);
}

const mediaLabel = value => isUpload(value) ? '端末から選んだ画像' : value;

export function mediaReference(input,label) {
  return isUpload(input) ? input : mediaPath(input,label);
}

export function changeSummary(before, after) {
  const previousCategories = new Map(before.map(section => [section.id,section]));
  const nextCategories = new Set(after.map(section => section.id));
  const changes = [];
  for (const [index,section] of after.entries()) {
    const old = previousCategories.get(section.id);
    if (!old) {
      changes.push({name:`カテゴリ · ${section.title}`,details:[`追加 · ${index + 1}番目`]});
    } else if (old.title !== section.title) {
      changes.push({name:`カテゴリ · ${section.title}`,details:[`名称変更 · ${old.title} → ${section.title}`]});
    }
  }
  const oldOrder = before.filter(section => nextCategories.has(section.id));
  const newOrder = after.filter(section => previousCategories.has(section.id));
  if (oldOrder.some((section,index) => section.id !== newOrder[index]?.id)) {
    changes.push({name:'カテゴリの表示順',details:[
      `変更前 · ${before.map(section => section.title).join(' → ')}`,
      `変更後 · ${after.map(section => section.title).join(' → ')}`
    ]});
  }

  const entries = sections => new Map(sections.flatMap(section => section.items.map((item,index) =>
    [item.id, { item, section, index }])));
  const prior = entries(before), next = entries(after);
  for (const [id, entry] of next) {
    const old = prior.get(id);
    const { item, section, index } = entry;
    if (!old) {
      const details = [`追加 · ${section.title}の${index+1}番目`];
      if (item.hidden) details.push('非表示');
      if (item.image || item.sub?.length) details.push('画像を追加');
      if (item.video) details.push('動画を追加');
      changes.push({name:item.name,details});
      continue;
    }
    const details = [];
    if (section.id !== old.section.id) details.push(`分類 · ${old.section.title} → ${section.title}`);
    if (item.name !== old.item.name) details.push(`作品名 · ${old.item.name} → ${item.name}`);
    if (Boolean(item.hidden) !== Boolean(old.item.hidden)) details.push(item.hidden ? '非表示にする' : '再表示する');
    if (item.state !== old.item.state) details.push(`状態 · ${old.item.state} → ${item.state}`);
    if (item.url !== old.item.url) details.push(`作品URL · ${old.item.url || 'なし'} → ${item.url || 'なし'}`);
    for (const [keys,label] of [
      [['live'], '状態ラベルの強調'], [['lede','tech','formerName','origin'], '紹介・補足'],
      [['record'], '制作の経緯'], [['image','sub','wide'], '画像'], [['video'], '動画']
    ]) {
      if (keys.some(key => JSON.stringify(item[key]) !== JSON.stringify(old.item[key]))) details.push(`${label}を変更`);
    }
    if (details.length) changes.push({ name:item.name, details });
  }
  for (const section of after) {
    const old = previousCategories.get(section.id);
    if (!old) continue;
    const currentIds = new Set(section.items.map(item=>item.id));
    const oldIds = new Set(old.items.map(item=>item.id));
    const oldOrder = old.items.filter(item=>currentIds.has(item.id));
    const order = section.items.filter(item=>oldIds.has(item.id));
    if (oldOrder.some((item,i)=>item.id!==order[i]?.id)) changes.push({ name:section.title, details:[`表示順 · ${order.map(item=>item.name).join(' → ')}`] });
  }
  return changes;
}
