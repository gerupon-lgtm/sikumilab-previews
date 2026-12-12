// © 2026 SIKUMI LAB — SITE BASE
export const VERSION = '20261212-3';
import {PAGE_IMAGE_SLOTS,BADGE_OPTIONS,CUSTOM_BADGE_LIMIT,ITEM_CATEGORIES} from './site-config.js?v=20261212-3';
export const PROFILES = { shop: '小さなお店', school: '教室', service: 'サービス業', restaurant: '飲食店', zakka: '雑貨店' };
export const STORAGE_KEY = 'site-base-display-sample-v1';
export const CATEGORY_NAME_LIMIT = 50;
export const CATEGORY_LIMIT = 100;
const demoCategories = {
  restaurant:[{id:'set-meals',name:'定食'},{id:'noodles',name:'麺類'},{id:'sushi',name:'寿司'},{id:'sides',name:'おつまみ'},{id:'drinks',name:'飲み物'}],
  zakka:[{id:'tableware',name:'食器'},{id:'interior',name:'インテリア'},{id:'stationery',name:'文具'},{id:'fabrics',name:'布小物'}],
};
const day = 86400000;
export const clone = value => structuredClone(value);
const badgeSegments=new Intl.Segmenter('ja',{granularity:'grapheme'});
export const badgeLength = text => [...badgeSegments.segment(String(text??''))].length;
export function itemCategoriesEnabled(profile) {
  return ITEM_CATEGORIES.enabled===true||ITEM_CATEGORIES.demo?.[profile]===true;
}
export function categoryName(input) {
  const value=typeof input==='string'?input.trim().normalize('NFC'):'';
  if(!value)throw new Error('カテゴリ名を入力してください。');
  if([...value].length>CATEGORY_NAME_LIMIT)throw new Error(`カテゴリ名は${CATEGORY_NAME_LIMIT}文字以内で入力してください。`);
  if(/[\p{Cc}\p{Cf}]/u.test(value))throw new Error('カテゴリ名は改行せず入力してください。');
  return value;
}
export function validateCategories(categories) {
  if(!Array.isArray(categories)||categories.length>CATEGORY_LIMIT)throw new Error(`カテゴリは${CATEGORY_LIMIT}件まで登録できます。`);
  const ids=new Set(),names=new Set();
  return categories.map(category=>{
    const id=category?.id;
    if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||ids.has(id))throw new Error('カテゴリの識別情報を確認してください。');
    const name=categoryName(category.name);
    const normalized=name.normalize('NFKC').toLocaleLowerCase('ja');
    if(names.has(normalized))throw new Error('同じ名前のカテゴリがあります。');
    ids.add(id);names.add(normalized);
    return {id,name};
  });
}
export function categoriesOf(content) {
  if(Array.isArray(content.categories))return content.categories;
  const initial=ITEM_CATEGORIES.enabled!==true&&ITEM_CATEGORIES.demo?.[content.profile]===true?
    demoCategories[content.profile]??ITEM_CATEGORIES.initial:ITEM_CATEGORIES.initial;
  return validateCategories(initial);
}
export function validateItemCategories(items,categories) {
  const categoryIds=new Set(categories.map(category=>category.id));
  for(const item of items){
    if(item.categoryId!=null&&item.categoryId!==''&&!categoryIds.has(item.categoryId)){
      throw new Error(`${item.name}のカテゴリを確認してください。`);
    }
  }
}
export function itemGroups(content,items) {
  if(!itemCategoriesEnabled(content.profile))return [{id:null,name:'',items}];
  const groups=new Map(categoriesOf(content).map(category=>[category.id,{...category,items:[]}]));
  const unassigned={id:null,name:'その他',items:[]};
  for(const item of items)(groups.get(item.categoryId)??unassigned).items.push(item);
  return [...groups.values(),unassigned].filter(group=>group.items.length);
}
export function categoryChanges(before=[],after=[]) {
  const prior=new Map(before.map(category=>[category.id,category]));
  const next=new Map(after.map(category=>[category.id,category]));
  const added=after.filter(category=>!prior.has(category.id));
  const removed=before.filter(category=>!next.has(category.id));
  const renamed=after.filter(({id,name})=>prior.has(id)&&prior.get(id).name!==name)
    .map(({id,name})=>({id,before:prior.get(id).name,after:name}));
  const previousOrder=before.filter(category=>next.has(category.id));
  const nextOrder=after.filter(category=>prior.has(category.id));
  const reordered=previousOrder.some(({id},index)=>nextOrder[index].id!==id);
  return {added,removed,renamed,reordered};
}
export function badgeIds(item={}) {
  const selected=Array.isArray(item.badges)?item.badges:item.kind==='キャンペーン'?['campaign']:[];
  return BADGE_OPTIONS.filter(option=>selected.includes(option.id)).map(option=>option.id);
}
export function customBadgeText(text) {
  const value=String(text??'').trim().normalize('NFC');
  if(badgeLength(value)>CUSTOM_BADGE_LIMIT)throw new Error(`自由入力バッジは全角${CUSTOM_BADGE_LIMIT}文字までにしてください。`);
  if(/[\p{Cc}\p{Cf}]/u.test(value.replaceAll('\u200d','')))throw new Error('自由入力バッジは改行せず入力してください。');
  return value;
}
export function badgeLabels(item={}) {
  const labels=BADGE_OPTIONS.filter(option=>badgeIds(item).includes(option.id)).map(option=>option.label);
  if(item.customBadgeEnabled){try{const text=customBadgeText(item.customBadge);if(text)labels.push(text);}catch{}}
  return labels;
}
function normalizeBadges(item) {
  let customBadge='';try{customBadge=customBadgeText(item.customBadge);}catch{}
  return {...item,badges:badgeIds(item),customBadge,customBadgeEnabled:Boolean(item.customBadgeEnabled&&customBadge)};
}
export function pagePhotos(saved={},legacyHero){
  return Object.fromEntries(PAGE_IMAGE_SLOTS.map(slot=>[slot.id,{
    src:typeof saved?.[slot.id]?.src==='string'?saved[slot.id].src:(slot.id==='hero'&&legacyHero)||slot.defaultSrc,
    alt:typeof saved?.[slot.id]?.alt==='string'?saved[slot.id].alt:slot.defaultAlt,
  }]));
}
export function dateInput(time) { const d=new Date(Number(time)); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16); }
export function displayDate(time, withTime=false) { return new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'long',day:'numeric',...(withTime?{hour:'2-digit',minute:'2-digit'}:{})}).format(new Date(Number(time))); }
export function stateOf(item, time) {
  if (item.hidden) return '非表示';
  if (!item.published) return '下書き';
  if (item.startAt && time < item.startAt) return '公開待ち';
  if (item.endAt && time >= item.endAt) return '終了';
  return '公開中';
}
export function hasNew(item, time, days) {
  return item.newEnabled && stateOf(item,time)==='公開中' && (item.newMode==='manual' || (item.newStartedAt && time>=item.newStartedAt && time < item.newStartedAt+days*day));
}
const pickupFirst=(a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured));
export function newsDateOrder(news) {
  return news.slice().sort((a,b)=>pickupFirst(a,b)||b.articleAt-a.articleAt);
}
export function orderedNews(content) {
  // Existing saved sites retain their date order until an explicit news edit.
  return content.newsOrderMode==='manual'?content.news.slice().sort(pickupFirst):newsDateOrder(content.news);
}
export function publishedNews(content,time) {
  return orderedNews(content).filter(n=>stateOf(n,time)==='公開中').slice(0,10);
}
export function seed(profile='shop', now=Date.now()) {
  const themes = {
    restaurant: {name:'食事処 こもれび',kind:'飲食店の見本',intro:'季節のごはんを、\nゆっくりと。',description:'定食から晩酌まで。\nその日の気分に合わせてお選びいただけます。',itemsLabel:'お品書き',category:'お食事・お飲み物',hours:'11:30〜14:30 / 17:00〜21:00',closed:'水曜日',names:['焼き魚定食','きつねうどん','握り寿司盛り合わせ','だし巻き卵','冷たい緑茶'],prices:['1,280円','780円','1,450円','520円','350円'],notes:['焼き魚にごはん、味噌汁、小鉢を添えて。','おだしを含んだ油揚げをのせたうどんです。','握り寿司を盛り合わせました。','おだしの香りを生かして焼き上げます。','お食事と一緒にどうぞ。']},
    zakka: {name:'暮らしの雑貨 こもれび',kind:'雑貨店の見本',intro:'毎日に、\n小さなお気に入りを。',description:'食卓の器から、手紙を書く道具まで。\n日々の暮らしになじむ雑貨を集めました。',itemsLabel:'商品一覧',category:'暮らしの雑貨',hours:'火〜日 11:00〜18:00',closed:'月曜日',names:['朝のマグカップ','季節の花器','便箋と封筒','リネンのポーチ'],prices:['2,800円','3,200円','680円','1,500円'],notes:['手に馴染む、やわらかな丸み。','一輪を飾る時間を、暮らしに。','短い手紙に使いやすい便箋と封筒のセットです。','やわらかなリネンで仕立てた、小物入れです。']},
    shop: {name:'器と暮らし こもれび',kind:'小さなお店の見本',intro:'日々の暮らしに、\nひとつの好きなもの。',description:'毎日使うものだから、手に馴染むものを。\n器と暮らしの小さな道具を、ゆっくり選べるお店です。',itemsLabel:'器と道具',category:'暮らしの道具',hours:'火〜日 11:00〜18:00',closed:'月曜日',names:['朝のマグカップ','小さな取り皿','季節の花器'],prices:['2,800円','1,600円','3,200円'],notes:['手に馴染む、やわらかな丸み。','お菓子にも、副菜にも。','一輪を飾る時間を、暮らしに。']},
    school: {name:'暮らしのアトリエ こもれび',kind:'教室の見本',intro:'つくる時間を、\n暮らしの楽しみに。',description:'初めてでも、久しぶりでも。\n自分の手でつくる楽しさを、少人数の教室で。',itemsLabel:'レッスン',category:'教室のご案内',hours:'火〜土 10:00〜17:00',closed:'日曜日・月曜日',names:['はじめての器づくり','季節の花あしらい','暮らしの道具をつくる'],prices:['4,500円 / 回','3,500円 / 回','5,000円 / 回'],notes:['道具はすべて教室で用意します。','季節の素材に触れる、ゆったりした時間。','自分だけの道具を、じっくりと。']},
    service: {name:'暮らしの相談室 こもれび',kind:'サービス業の見本',intro:'暮らしを整える、\n小さなきっかけ。',description:'片づけや模様替え、毎日の使い心地。\n一人ひとりの暮らしに合わせて、一緒に考えます。',itemsLabel:'サービス',category:'ご相談のご案内',hours:'平日 10:00〜18:00',closed:'土曜日・日曜日',names:['はじめての暮らし相談','お部屋の見直し','継続サポート'],prices:['3,000円 / 60分','12,000円から','料金はご相談ください'],notes:['今のお困りごとをお聞きします。','使いやすさを一緒に見直します。','ご都合に合わせて、無理のないペースで。']}
  };
  const t=themes[profile];
  const restaurant=profile==='restaurant';
  const zakka=profile==='zakka';
  const common={published:true,hidden:false,startAt:now-day,endAt:null,firstPublishedAt:now-day,newStartedAt:now-day,newMode:'auto',newEnabled:true,updatedAt:now-day,badges:[],customBadge:'',customBadgeEnabled:false};
  const categories=categoriesOf({profile});
  const items=t.names.map((name,i)=>{
    const categoryId=demoCategories[profile]?.[i]?.id;
    const image=restaurant?(i===1?'./assets/restaurant-menu.png':''):zakka?['./assets/cup.svg','./assets/vase.svg','',''][i]:`./assets/${i===1?'bowl':i===2?'vase':'cup'}.svg`;
    const videoSrc=restaurant&&i===1?'./assets/restaurant-sample.mp4':zakka&&i===0?'./assets/shop-sample.mp4':'';
    return {
      ...common,id:`item-${i}`,name,price:t.prices[i],body:t.notes[i],
      image,...(videoSrc?{videoSrc}:{}),
      ...(restaurant&&i===1?{imageFit:'contain'}:{}),
      ...(categories.some(category=>category.id===categoryId)?{categoryId}:{}),
      newEnabled:i!==2,newMode:i===1?'manual':'auto',badges:i===0?['recommended']:i===1?['limited-quantity']:[],
    };
  });
  return { profile,newsOrderMode:'manual',photos:pagePhotos(),sampleNewsRevision:2,days:14,lastUpdated:now-day,shop:{...t,address:'三重県（住所はサンプルです）',hero:'./assets/atelier.svg'},categories,items,news:[{...common,id:'news-0',name:'秋の暮らしを楽しむ、小さなご案内',body:'季節を楽しむひとときをご用意しました。\n詳しい内容は、お気軽にお問い合わせください。',kind:'お知らせ',articleAt:now-day,image:'./assets/atelier.svg',featured:true,price:''},{...common,id:'news-2',name:'今月の営業・受付時間について',body:'今月も通常の営業時間・受付時間でお待ちしています。\n臨時のお休みや時間の変更がある場合は、このお知らせでご案内します。',kind:'お知らせ',articleAt:now-2*day,image:'./assets/cup.svg',featured:false,price:''},{...common,id:'news-3',name:'季節のおすすめを追加しました',body:'暮らしを楽しむ、季節のおすすめを追加しました。\n掲載内容の一覧でご覧いただけます。気になるものがあれば、お気軽にお問い合わせください。',kind:'お知らせ',articleAt:now-3*day,image:'./assets/vase.svg',featured:false,price:''},{...common,id:'news-1',name:'来週から始まる期間限定のご案内',body:'公開予約の見本です。設定画面で表示確認時刻を進めると、ご案内が表示されます。',kind:'キャンペーン',badges:['limited-time','campaign'],articleAt:now+7*day,startAt:now+7*day,endAt:now+14*day,firstPublishedAt:now+7*day,newStartedAt:now+7*day,image:'./assets/vase.svg',featured:false,price:''}],inquiries:[{id:'inquiry-0',name:'デモのお問い合わせ',email:'sample@example.com',body:'掲載されている内容について、詳しく知りたいです。（架空の相談です）',receivedAt:now-day,status:'未対応',memo:'',notification:'メール通知の表示見本'}]};
}
export function readAll() {
  try { const v=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}'); return v&&typeof v==='object'&&!Array.isArray(v)?v:{}; } catch { return {}; }
}
export function read(profile) {
  const v=readAll()[profile];
  if(!v||!Array.isArray(v.items)||!Array.isArray(v.news)||!Array.isArray(v.inquiries)||!v.shop)return seed(profile);
  const next=clone(v);
  if(v.sampleNewsRevision!==2){
    for(const article of seed(profile).news.filter(n=>['news-2','news-3'].includes(n.id))){
      if(next.news.length<20&&!next.news.some(n=>n.id===article.id))next.news.push(article);
    }
    next.sampleNewsRevision=2;
  }
  next.photos=pagePhotos(next.photos,next.shop.hero);
  next.categories=categoriesOf(next);
  next.items=next.items.map(normalizeBadges);
  next.news=next.news.map(normalizeBadges);
  return next;
}
export function save(content) { const all=readAll();all[content.profile]=content;localStorage.setItem(STORAGE_KEY,JSON.stringify(all)); }
export function preparePublication(before,draft,reapply,now) {
  const next=clone(draft);
  if (!next.startAt) next.startAt=now;
  if (next.endAt && next.endAt<=next.startAt) throw new Error('終了日時は公開日時より後にしてください。');
  next.published=true;
  if (!before?.firstPublishedAt) { next.firstPublishedAt=next.startAt; next.newStartedAt=next.startAt; }
  else {next.firstPublishedAt=before.firstPublishedAt;next.newStartedAt=reapply?Math.max(now,next.startAt):before.newStartedAt;}
  next.updatedAt=now; return next;
}

// Editing work is stored separately and is never read by the public renderer.
export const WORK_KEY='site-base-display-work-v1';
export const publicPart=c=>({shop:c.shop,photos:c.photos,categories:categoriesOf(c),items:c.items,news:c.news,days:c.days,newsOrderMode:c.newsOrderMode??'date'});
export const workChanged=(base,draft)=>JSON.stringify(publicPart(base))!==JSON.stringify(publicPart(draft));
export function readWork(profile){
  try{
    const work=JSON.parse(localStorage.getItem(WORK_KEY)||'{}')[profile];
    if(work?.base?.profile!==profile||work?.draft?.profile!==profile||!Array.isArray(work.base.items)||!Array.isArray(work.draft.items)||!Array.isArray(work.draft.news)||!work.draft.photos||!work.draft.shop)return null;
    work.base.categories=categoriesOf(work.base);work.draft.categories=categoriesOf(work.draft);
    return work;
  }catch{return null;}
}
export function saveWork(profile,work){
  let all;try{all=JSON.parse(localStorage.getItem(WORK_KEY)||'{}');}catch{all={};}
  if(!all||typeof all!=='object'||Array.isArray(all))all={};
  if(work)all[profile]=work;else delete all[profile];
  if(Object.keys(all).length)localStorage.setItem(WORK_KEY,JSON.stringify(all));else localStorage.removeItem(WORK_KEY);
}
export function prepareWork(base,draft,current,time){
  if(workChanged(base,current))throw new Error('別の画面で公開内容が更新されています。作業内容は残しています。更新内容を確認してから編集をやり直してください。');
  const next={...clone(current),...clone(publicPart(draft))};
  next.categories=validateCategories(next.categories);
  validateItemCategories(next.items,next.categories);
  for(const key of ['items','news'])next[key]=next[key].map(item=>{
    const before=base[key].find(i=>i.id===item.id);
    if(before&&JSON.stringify(before)===JSON.stringify(item))return clone(before);
    const final=item.published?preparePublication(before,item,!!item.reapplyNew&&item.newEnabled,time):{...clone(item),updatedAt:time};
    if(final.endAt&&final.endAt<=(final.startAt||time))throw new Error(`${item.name}：終了日時は公開日時より後にしてください。`);
    delete final.reapplyNew;return final;
  });
  next.lastUpdated=time;return next;
}
