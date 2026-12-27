(() => {
'use strict';
const $ = (s, el=document) => el.querySelector(s);
const main = $('#main');
const money = (value,n=2) => Number.isFinite(value) ? value.toLocaleString('zh-CN',{minimumFractionDigits:n,maximumFractionDigits:n}) : '—';
const price = v => money(v, v>0 && v<10?3:2);
const signed = (v,n=2) => Number.isFinite(v) ? (v>0?'+':'')+money(v,n) : '—';
const pct = v => Number.isFinite(v) ? signed(v)+'%' : '—';
const tone = n => n>0 ? 'up' : n<0 ? 'down' : 'muted';
const e = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bj = t => t ? new Date((t+8*3600)*1000).toISOString().slice(0,19).replace('T',' ') : '';
const at = (t,full=false) => t ? (full?bj(t):bj(t).slice(5,16).replace('-','/')) : '—';
const stamp = (n,full=false) => n.dateOnly ? bj(n.published).slice(0,10)+' · 来源日期' : at(n.published,full)+(full?' 北京时间':'');
const href = (page, args={}) => {
  const q=new URLSearchParams(Object.entries(args).filter(([,v])=>v!=='' && v!=null)).toString();
  return '#'+page+(q?'?'+e(q):'');
};
const paths={
 news:'M3 18V4h14v14a2 2 0 0 0 4 0V8h-4M5 20h14M3 18a2 2 0 0 0 2 2M7 8h6M7 12h6M7 16h3',
 quant:'M5 4v4m0 7v5m-2-5h4V8H3zM12 2v3m0 7v4m-2-4h4V5h-4zM19 8v3m0 7v4m-2-4h4v-7h-4z',
 daily:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 dates:'M6 3v4m12-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 14h2m3 0h1M7 17h2m3 0h1',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
 full:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',exit:'M3 8h5V3M21 8h-5V3M8 21v-5H3m13 5v-5h5',
 refresh:'M20 5v5h-5M4 19v-5h5M20 10a8.3 8.3 0 0 0-15-3m-1 7a8.3 8.3 0 0 0 15 3',
 arrow:'M6 18 18 6M7 6h11v11',back:'M20 12H4m6-6-6 6 6 6',
 timelines:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
 hot:'M13 2 4 14h7l-1 8 10-13h-8z',
 live:'M5 6a9 9 0 0 0 0 12M8 9a5 5 0 0 0 0 6m11-9a9 9 0 0 1 0 12m-3-9a5 5 0 0 1 0 6M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 12h.01',
 star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
};
const icon = (id,size=16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const external = (u,label) => {
  try {
    const safe = new URL(u);
    if (safe.protocol==='https:' && !safe.username && !safe.password)
      return `<a class="source" href="${e(safe.href)}" target="_blank" rel="noreferrer noopener">${e(label)}${icon('arrow',13)}</a>`;
  } catch {}
  return e(label);
};
const empty = t => `<div class="empty">${e(t)}</div>`;
const pill = (s,cls='') => s ? `<span class="pill ${cls}">${e(s)}</span>` : '';
const active = yes => yes?' aria-current="page"':'';
const strongNum = (v,text) => `<b class="${tone(v)}">${text}</b>`;
const select = (id,title,values,v,all='') =>
  `<select aria-label="${e(title)}" id="${id}">${(all?[['',all],...values]:values).map(item=>{
    const [code,label]=Array.isArray(item)?item:[item,item];
    return `<option value="${e(code)}"${code===v?' selected':''}>${e(label)}</option>`;
  }).join('')}</select>`;
const search = (label,v='') => `<label class="search">${icon('search')}<input id="find" type="search" aria-label="${e(label)}" placeholder="${e(label)}" autocomplete="off" value="${e(v)}"><kbd>/</kbd></label>`;
const routes = {news:'市场新闻',quant:'量化分析',daily:'科技日报',dates:'重要日期'};
const clocks = {'1d':'日 K','5m':'5 分','15m':'15 分','1wk':'周 K',line:'分时'};
const mem = new Map();
const readStars = () => {
  try {
    const a=JSON.parse(localStorage.getItem('frontier.public.symbols.v1')||'[]');
    return new Set(Array.isArray(a)?a.filter(x=>typeof x==='string'):[]);
  } catch { return new Set(); }
};
let stars=readStars(), revision=0, fetching=false, toastTimer, snapshot, dataset, groupMap, topicRows, newsById;
let tab='news', args=new URLSearchParams(), chartMode='macd', starsOnly=false;
let chartCleanup=()=>{};
const searchState=new Map();
const mark = () => {
  const mode=document.fullscreenElement?'exit':'full';
  $('#full').innerHTML=icon(mode,18);
  $('#full').setAttribute('aria-label',mode==='full'?'全屏':'退出全屏');
};
function showNotice(s,sticky=false) {
  const n=$('#notice');n.textContent=s;n.hidden=false;
  clearTimeout(toastTimer); if(!sticky)toastTimer=setTimeout(()=>n.hidden=true,3500);
}
// The only remote targets are read-only JSON in this project's public data branch.
const repository='https://raw.githubusercontent.com/playerC0419/quant-desk-mirror/';
const rawRoot=repository+'live/';
const headURL='https://api.github.com/repos/playerC0419/quant-desk-mirror/git/ref/heads/live';
const validCommit=s=>typeof s==='string' && /^[0-9a-f]{40}$/.test(s);
let headSlot=-1, pinnedMeta;
const apiRoot='https://api.github.com/repos/playerC0419/quant-desk-mirror/contents/';
let source='live',fallbackUntil=0;
const validHash=h=>/^[a-f0-9]{14}$/.test(h);
async function readJSON(address,sha,api=false) {
  const control=new AbortController();
  const stop=setTimeout(()=>control.abort(),api==='ref'?7400:api==='clock'?5200:sha?13000:7000);
  try {
    const response=await fetch(address,{cache:sha?'default':'no-cache',credentials:'omit',redirect:'error',
        referrerPolicy:'no-referrer',signal:control.signal,
        headers:api && api!=='clock'?{'Accept':api==='ref'?'application/vnd.github+json':'application/vnd.github.raw+json'}:{}});
    if(!response.ok) {
      if(api && api!=='clock' && (response.status===403||response.status===429))fallbackUntil=Date.now()+300000;
      throw Error('data unavailable');
    }
    const body=await response.arrayBuffer();
    if(body.byteLength>1600000)throw Error('data size');
    if(sha){
      const digest=await crypto.subtle.digest('SHA-256',body);
      const actual=Array.from(new Uint8Array(digest).slice(0,7),v=>v.toString(16).padStart(2,'0')).join('');
      if(sha!==actual)throw Error('edition mismatch');
    }
    return JSON.parse(new TextDecoder().decode(body));
  } finally {clearTimeout(stop);}
}
async function json(path,sha,origin=source,manual=false,ref=snapshot?.ref) {
  if(!/^(manifest|news|dates|symbols|days|day\/20\d\d-\d\d-\d\d|market\/[A-Z0-9.]{1,12})$/.test(path))throw Error('path');
  if(path!=='manifest' && !validHash(sha))throw Error('digest');
  const key=path+':'+sha;
  if(sha && mem.has(key))return mem.get(key);
  const file=path+'.json';
  // Prefer an immutable revision. The branch URL is also available without GitHub API quota.
  const query=sha?'v='+sha:'slot='+(manual?Date.now():Math.floor(Date.now()/30000));
  let data;
  if(origin==='local')data=await readJSON('./data/'+file+(sha?'?v='+sha:''),sha);
  else {
    const root=validCommit(ref)?repository+ref+'/':rawRoot;
    const object=sha && ref==='objects';
    const target=object?'objects/'+sha+'.json':file+(validCommit(ref)?'':'?'+query);
    try {data=await readJSON(root+target,sha);}
    catch (error) {
      if(Date.now()<fallbackUntil)throw error;
      data=await readJSON(apiRoot+file+'?ref='+(validCommit(ref)?ref:'live')+'&'+query,sha,true);
    }
  }
  if(sha) {
    if(mem.size>86)mem.delete(mem.keys().next().value);
    mem.set(key,data);
  }
  return data;
}
async function latest(manual){
  const now=Date.now();
  // These small indexes share one Git blob. Each URL is reused after the CDN TTL.
  // Every payload is fetched by version and verified before the page can change.
  const key=String(Math.floor(now/30000)%20).padStart(2,'0');
  try {
    const current=await readJSON(rawRoot+'clock/'+key+'.json',null,'clock');
    if(current.version===1 && validHash(current.edition) && Number.isSafeInteger(current.published) &&
       (!snapshot || current.published>=snapshot.published) && (!manual || snapshot?.edition!==current.edition))
      return {...current,ref:'objects'};
  } catch { /* Use the commit reference if the public index is unreachable. */ }
  // Check after publication and again mid-cycle. A GitHub branch URL may lag a commit
  // even with a cold query string. Keep this probe well below the anonymous API budget.
  const cycle=Math.floor((now-21000)/150000);
  if(now>=fallbackUntil && (manual || cycle!==headSlot)){
    headSlot=cycle;
    try {
      const head=await readJSON(headURL+'?slot='+(manual?now:cycle),null,'ref');
      const ref=head.object?.sha;
      if(head.ref!=='refs/heads/live'||!validCommit(ref))throw Error('invalid revision');
      if(ref!==pinnedMeta?.ref){
        const indexed=await json('manifest',null,'live',false,ref);
        if(indexed.version!==1||!validHash(indexed.edition)||!Number.isSafeInteger(indexed.published))throw Error('invalid manifest');
        pinnedMeta={...indexed,ref};
      }
      if(!snapshot||pinnedMeta.published>=snapshot.published)return pinnedMeta;
    } catch { /* The public branch still works if this endpoint is unavailable. */ }
  }
  const branch=await json('manifest',null,'live',manual,null);
  if(pinnedMeta && pinnedMeta.published>=branch.published)return pinnedMeta;
  return {...branch,ref:null};
}
async function edition(origin,manual){
  const meta=origin==='live'?await latest(manual):await json('manifest',null,origin,manual,null);
  if(meta.version!==1 || !validHash(meta.edition) || !Number.isSafeInteger(meta.published))throw Error('edition');
  if(snapshot && snapshot.published>meta.published)throw Error('older data');
  if(snapshot?.edition===meta.edition)return {meta,origin};
  const keys=['news','dates','symbols','days'];
  const parts=await Promise.all(keys.map(k=>json(k,meta.files[k],origin,false,meta.ref)));
  if(parts.some((arr,i)=>!Array.isArray(arr)||!arr.length||arr.length!==meta[['stories','events','symbols','days'][i]]))throw Error('partial dataset');
  // Preload the currently selected detail before switching to a new generation.
  const [news,dates,symbols,days]=parts;
  const [route,query]=location.hash.slice(1).split('?'),parameters=new URLSearchParams(query);
  if(route==='quant'){
    const s=symbols.find(d=>d.symbol===parameters.get('sym'))||symbols[0];
    await json('market/'+s.symbol,s.sha,origin,false,meta.ref);
  }else if(route==='daily'){
    const d=days.find(v=>v.date===parameters.get('day'))||days[0];
    await json('day/'+d.date,d.sha,origin,false,meta.ref);
  }
  return {meta,origin,content:{news,dates,symbols,days}};
}
function nextStatus(isOld=false) {
  const el=$('#update'),old=isOld||source==='local';
  el.classList.toggle('stale',old);
  el.textContent=(old?'上次快照 ':'同步 ')+at(snapshot.published);
  el.dataset.edition=snapshot.edition;
  el.dataset.origin=source;
  el.title=(old?'最新数据暂不可用。':'本机每 5 分钟检查并同步变动。')+'快照生成于 '+at(snapshot.published,true)+' 北京时间';
}
async function refresh(manual=false) {
  if(fetching)return;
  fetching=true;
  const b=$('#refresh'); b.disabled=true;
  try {
    let bundle;
    try{bundle=await edition('live',manual);}
    catch(err){
      if(snapshot)throw err;
      bundle=await edition('local',false);
    }
    const {meta,origin,content}=bundle;
    const changing=!!snapshot;
    snapshot=meta;source=origin;
    nextStatus();
    $('#notice').hidden=true;
    if(!content) {
      if(manual){if(main.querySelector(':scope > .empty'))render();showNotice('已是最新发布的快照');}
      return;
    }
    dataset=content;
    newsById=new Map(dataset.news.map(n=>[n.id,n]));
    groupMap=new Map();
    for(const item of dataset.news)for(const t of item.topics){
      const k=t.kind+'·'+t.name;
      if(!groupMap.has(k))groupMap.set(k,{key:k,name:t.name,kind:t.kind,items:[],symbols:new Set()});
      const g=groupMap.get(k);
      if(!g.items.includes(item))g.items.push(item);
      for(const sym of t.symbols)if(dataset.symbols.some(s=>s.symbol===sym))g.symbols.add(sym);
    }
    topicRows=[...groupMap.values()].sort((a,b)=>Number(a.kind==='分类')-Number(b.kind==='分类') || b.items.length-a.items.length);
    const y=window.scrollY,left=$('#symbols')?.scrollLeft,focus=document.activeElement;
    const open=[...main.querySelectorAll('details[open] > summary')].map(a=>a.textContent);
    const restore=focus?.id==='find'?[focus.selectionStart,focus.selectionEnd]:null;
    const loc=location.hash;
    await render(changing);
    if(changing && loc===location.hash) {
      for(const s of main.querySelectorAll('details > summary'))if(open.includes(s.textContent))s.parentElement.open=true;
      if(restore && $('#find')){const field=$('#find');field.focus({preventScroll:true});field.setSelectionRange(...restore);}
      if(left!=null && $('#symbols'))$('#symbols').scrollLeft=left;
      window.scrollTo(0,y);
    }
    if(origin==='local')showNotice('暂时连不上数据分支，当前为网页随附快照。',true);
    else if(manual)showNotice('镜像已更新');
  } catch {
    if(!snapshot){
      main.innerHTML=empty('暂时无法载入快照，请点击右上角刷新重试。');
      main.setAttribute('aria-busy','false');$('#update').textContent='加载失败';
    } else {nextStatus(true);showNotice('新快照未完整载入，继续显示上一版',true);}
  } finally {b.disabled=false;fetching=false;}
}
function spark(values,change,cls='') {
  const a=values.filter(Number.isFinite);
  if(a.length<2)return '';
  const lo=Math.min(...a),hi=Math.max(...a),span=hi-lo;
  const points=a.map((v,i)=>[1+100*i/(a.length-1),span?31-28*(v-lo)/span:17].map(n=>n.toFixed(1)).join(',')).join(' ');
  return `<svg class="spark ${cls||tone(change)}" viewBox="0 0 102 34" aria-hidden="true" preserveAspectRatio="none"><polyline points="${points}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" fill="none"/></svg>`;
}
function quoteLink(sym,label) {
  const r=dataset.symbols.find(s=>s.symbol===sym);
  return r?`<a class="quote-link" href="${href('quant',{sym})}">${e(label||sym)} ${strongNum(r.change,pct(r.change))}${icon('arrow',13)}</a>`:'';
}
function ticker(rows=dataset.symbols.slice(0,4)) {
  return `<div class="ticker">${rows.map(r=>`<a href="${href('quant',{sym:r.symbol})}" title="${e(r.date)} 收盘">
    <span><b>${e(r.symbol)}</b><small>${e(r.name)}</small></span>${spark(r.spark,r.change)}
    <span class="numeric"><b>${price(r.close)}</b>${strongNum(r.change,pct(r.change))}</span></a>`).join('')}</div>`;
}
function split(left,right,focused,extra='') {
  return `<section class="split ${focused?'focused':''} ${extra}"><aside class="panel list">${left}</aside><article class="panel detail">${right}</article></section>`;
}
const back = (page,title='返回列表',params={})=> `<a class="back" href="${href(page,params)}">${icon('back')}${title}</a>`;
function wireSearch(key,html) {
  const el=$('#find');
  const update=()=>{
    const position=el.selectionStart;
    searchState.set(key,{q:el.value,filter:$('#filter')?.value||'',source:$('#source')?.value||''});
    html();
    const next=$('#find');
    if(next && position!=null){next.focus({preventScroll:true});next.setSelectionRange(position,position);}
  };
  if(el) {
    let composing=false;
    el.oncompositionstart=()=>composing=true;
    el.oncompositionend=()=>{composing=false;update();};
    el.oninput=()=>{if(!composing)update();};
  }
  for(const item of [$('#filter'),$('#source')])if(item)item.onchange=update;
}
const saved = key => searchState.get(key)||{q:'',filter:'',source:''};
const match = (q,...fields) => !q.trim()||fields.join(' ').toLocaleLowerCase().includes(q.trim().toLocaleLowerCase());
const distinct = a => [...new Set(a.filter(Boolean))];
const rowScroll=new Map();
function restoreList(k) {
  const list=$('.scroll');
  if(!list)return;
  list.scrollTop=rowScroll.get(k)||0;
  list.onscroll=()=>rowScroll.set(k,list.scrollTop);
}
function headMark(n) {
  return n.priority?pill(n.priority>=3?'头条 · 重点':'头条 · 关注','amber'):'';
}
function assessed(n) {return n.facts.length || n.sectors.length || n.verdict || n.views?.length;}
function judgment(n) {
  if(!n.verdict && !n.views?.length)return '';
  return `<section class="judgment"><div class="meta"><b>AI 研判</b><time>${n.analysisAt?at(n.analysisAt,true)+' 北京时间':''}</time></div>
    ${n.verdict?`<p>${e(n.verdict)}</p>`:''}
    ${(n.views||[]).map(v=>`<details><summary>${pill(v.stance,/涨|多/.test(v.stance)?'gain':/跌|空/.test(v.stance)?'loss':'')} ${e(v.name)} <small>${e(v.horizon)}</small></summary>
      <p>${e(v.reason)}</p>${v.action?`<p class="muted">关注　${e(v.action)}</p>`:''}</details>`).join('')}
    </section>`;
}
function newsStats() {
  const ns=dataset.news,tracks=ns.flatMap(n=>n.tracks).filter(t=>['命中','未命中'].includes(t.result));
  const hits=tracks.filter(x=>x.result==='命中').length;
  const n=ns.filter(assessed).length;
  const aiTrend=Array.from({length:24},(_,i)=>ns.filter(x=>assessed(x)&&Math.floor((snapshot.published-x.published)/3600)===23-i).length);
  const trend=Array.from({length:24},(_,i)=>ns.filter(x=>Math.floor((snapshot.published-x.published)/3600)===23-i).length);
  const date=dataset.dates.filter(t=>t.date>=bj(snapshot.published).slice(0,10)).map(t=>t.date).sort()[0];
  return `<div class="overview">
    <a href="#news"><span>收录新闻<b>${ns.length}</b><small>${topicRows.length} 个专题</small></span>${spark(trend,0,'accent')}</a>
    <a href="#history"><span>AI 研判<b>${n}</b><small>基于公开报道</small></span><div class="bar-mini" aria-hidden="true">${spark(aiTrend,0,'blue')}</div></a>
    <a href="#tracking"><span>方向命中率<b>${tracks.length?money(100*hits/tracks.length,1)+'%':'—'}</b><small>${hits} 命中 / ${tracks.length} 已评估</small></span>
    <svg class="ring amber" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="17"/><circle cx="21" cy="21" r="17" pathLength="100" stroke-dasharray="${tracks.length?100*hits/tracks.length:0} 100"/></svg></a>
    <a href="#dates"><span>重要日期<b>${date?.slice(5).replace('-','/')||'—'}</b><small>下个日程日</small></span>${icon('dates',28)}</a>
  </div>`;
}
function newsNav() {
  const tabs=[['news','live','新闻动态'],['headlines','hot','头条'],['topics','timelines','专题时间线'],['tracking','target','AI 追踪'],['history','daily','历史判断']];
  return `<nav aria-label="新闻视图" class="tabs">${tabs.map(([p,ic,title])=>`<a href="#${p}"${active(p===tab)}>${icon(ic)}${title}${p==='headlines'?pill(dataset.news.filter(n=>n.priority).length):''}</a>`).join('')}</nav>`;
}

function storyRow(n,selected,where=tab,extra={}) {
  const source=distinct(n.sources.map(o=>o.source));
  return `<a class="row" data-story="${e(n.id)}" href="${href(where,{...extra,id:n.id})}"${active(selected)}>
    <div class="meta"><time>${stamp(n)}</time>${headMark(n)}${pill(n.category)}</div>
    <b class="rowtitle">${e(n.title)}</b>
    <div class="meta"><span class="clip">${e(source.slice(0,2).join('、'))}${source.length>2?' 等 '+source.length+' 家':''}</span>
    ${assessed(n)?'<small class="blue">已研判</small>':''}</div></a>`;
}
function topicLink(t) {
  return `<a class="tag" href="${href('topics',{key:t.kind+'·'+t.name})}">${e(t.name)}${icon('arrow',12)}</a>`;
}
function impact(s) {
  const good=/利好|正面|偏多|看涨/.test(s.direction),bad=/利空|负面|偏空|看跌/.test(s.direction);
  return `<section class="impact">
    <h3>${pill(s.direction,good?'gain':bad?'loss':'')}${e(s.name)} <small>${e(s.market)}</small></h3>
    <p>${e(s.mechanism)}</p>${s.condition?`<p class="watch">关注　${e(s.condition)}</p>`:''}</section>`;
}
function trackBody(t) {
  return `<div class="impact"><h3>${e(t.symbol)}　${e(t.direction)}
    ${pill(t.result,t.result==='命中'?'good':'') }${strongNum(t.change,pct(t.change))}</h3>
    <p class="meta">研判 ${at(t.asof)} · ${money(t.start)}　→　${t.checked?'评估 '+at(t.checked)+' · '+money(t.end):'尚未评估'}</p></div>`;
}
function storyDetail(n,withBack=true) {
  const linked=dataset.dates.filter(event=>event.news.includes(n.id));
  const symbols=distinct(n.topics.flatMap(t=>t.symbols));
  return `${withBack?back(tab):''}<div class="meta">${headMark(n)}${pill(n.category,'info')}<time>${stamp(n,true)}</time></div>
    <h1>${e(n.title)}</h1><div class="links">${n.sources.map(s=>external(s.url,s.source)).join('')}</div>
    ${n.facts.map(f=>`<p>${e(f)}</p>`).join('')}
    ${n.topics.length?`<div class="links">${n.topics.map(topicLink).join('')}</div>`:''}
    ${judgment(n)}
    ${n.sectors.length?`<h2>板块影响 <small>AI 研判</small></h2>${n.sectors.map(impact).join('')}`:''}
    ${!assessed(n)?'<p class="muted">本次快照暂无研判，可打开上方新闻来源查看原文。</p>':''}
    ${symbols.length?`<h2>相关行情 <small>最近收盘</small></h2><div class="links">${symbols.map(s=>quoteLink(s)).join('')}</div>`:''}
    ${linked.length?`<h2>重要日期</h2>${linked.map(v=>`<a class="linkrow" href="${href('dates',{id:v.id})}">${e(v.date||'待核实')}　${e(v.title)} ${icon('arrow')}</a>`).join('')}`:''}
    ${n.tracks.length?`<h2>AI 追踪</h2>${n.tracks.map(trackBody).join('')}`:''}`;
}
function feed() {
  const {q,filter,source}=saved(tab);
  const data=dataset.news.filter(n=>tab==='headlines'?n.priority:tab==='history'?assessed(n):true);
  const items=data.filter(n=>(!filter||filter===n.category)&&(!source||n.sources.some(s=>s.source===source)) &&
    match(q,n.title,n.category,...n.topics.flatMap(t=>[t.name,...t.symbols]),...n.sources.map(s=>s.source)));
  const id=args.get('id'),current=items.find(n=>n.id===id) || items[0];
  const controls=search('搜索新闻',q)+select('filter','新闻分类',distinct(data.map(n=>n.category)),filter,'全部分类')+
    select('source','新闻来源',distinct(data.flatMap(n=>n.sources.map(s=>s.source))),source,'全部来源');
  const list=items.map(n=>storyRow(n,current===n)).join('')||empty('没有匹配的报道');
  const left=`<div class="filters">${controls}</div><div class="scroll">${list}</div>`;
  const right=current?storyDetail(current):empty('请调整上方筛选条件');
  main.innerHTML=newsStats()+newsNav()+split(left,right,current && id===current.id);
  wireSearch(tab,()=>{rowScroll.set(tab,0);feed();});
  restoreList(tab);
}
function timelineJudgment(n,group) {
  const view=(n.views||[]).find(x=>x.name===group.name);
  if(view)return `<p>${pill(view.stance,'info')} ${e(view.reason)}</p>${view.action?`<p class="muted">关注　${e(view.action)}</p>`:''}`;
  const sector=n.sectors.find(x=>x.name===group.name);
  if(sector)return `<p>${pill(sector.direction)} ${e(sector.mechanism)}</p>`;
  if(n.verdict)return `<p>${pill('AI 研判','info')} ${e(n.verdict)}</p>`;
  return n.sectors[0]?`<p>${pill(n.sectors[0].direction)} ${e(n.sectors[0].mechanism)}</p>`:n.facts[0]?`<p>${e(n.facts[0])}</p>`:'';
}
function topics() {
  const {q,filter}=saved(tab);
  const groups=topicRows.filter(g=>(!filter||filter===g.kind)&&match(q,g.name,...g.symbols));
  const key=args.get('key');
  const group=groups.find(g=>g.key===key)||groups[0];
  const controls=search('公司、代码或板块',q)+select('filter','专题类型',distinct(topicRows.map(g=>g.kind)),filter,'全部专题');
  const list=groups.map(t=>`<a href="${href('topics',{key:t.key})}" class="row topic"${active(t===group)}>
    <span><b>${e(t.name)}</b><small>${e(t.kind)} · ${at(t.items[0].published)}</small></span><span>${t.items.length} 篇</span></a>`).join('');
  const body=group?`${back('topics','全部专题')}<div class="meta">${pill(group.kind)} ${group.items.length} 篇报道</div>
      <h1>${e(group.name)}</h1>
      <div class="links">${[...group.symbols].map(s=>quoteLink(s)).join('')}</div>
      ${[...group.symbols].length?'<div id="topicTrend"></div>':''}
      <div class="timeline">${group.items.map(n=>`<section>
      <div class="meta"><time>${stamp(n,true)}</time>${headMark(n)}</div>
      <h3><a href="${href('news',{id:n.id})}">${e(n.title)} ${icon('arrow',14)}</a></h3>
      ${timelineJudgment(n,group)}
      <div class="links">${n.sources.map(s=>external(s.url,s.source)).join('')}
      ${[...group.symbols].slice(0,2).map(s=>`<a href="${href('quant',{sym:s,event:n.id})}" class="tag">${e(s)} 事件 K 线</a>`).join('')}</div>
      </section>`).join('')}</div>`:empty('暂无匹配的专题');
  main.innerHTML=newsStats()+newsNav()+split(`<div class="filters">${controls}</div><div class="scroll">${list||empty('没有匹配的专题')}</div>`,body,key===group?.key);
  wireSearch(tab,()=>{rowScroll.set(tab,0);topics();});restoreList(tab);
  const r=dataset.symbols.find(s=>group?.symbols.has(s.symbol));
  const el=$('#topicTrend');
  if(r && el)el.innerHTML=`<a class="trend" href="${href('quant',{sym:r.symbol,event:group.items[0].id})}">
    <span>${e(r.symbol)} · ${e(r.date)} 收盘<b>${price(r.close)}　${strongNum(r.change,pct(r.change))}</b><small>近 ${r.spark.length} 个交易日</small></span>${spark(r.spark,r.change)}</a>`;
}
function tracking() {
  const {q,filter}=saved(tab);
  const t=dataset.news.flatMap(n=>n.tracks.map(item=>({n,item}))).sort((a,b)=>b.item.asof-a.item.asof);
  const items=t.filter(({n,item})=>(!filter||filter===item.result)&&match(q,n.title,item.symbol,item.direction));
  main.innerHTML=newsStats()+newsNav()+`<div class="panel box">
    <div class="rowhead"><h2>研判与复盘 <small>${items.length} 条</small></h2>
    <div class="filters">${search('搜索代码或新闻',q)}${select('filter','评估结果',distinct(t.map(v=>v.item.result)),filter,'全部结果')}</div></div>
    <p class="muted">从研判保存时起算 24 小时，取到期后首根完整 5 分钟 K 线收盘价。仅统计本页有结果的判断。</p>
    <div class="tracks">${items.map(({n,item})=>`<a class="record" href="${href('news',{id:n.id})}"><b>${e(n.title)}</b>${trackBody(item)}</a>`).join('')||empty('暂时没有符合条件的评估')}</div></div>`;
  wireSearch(tab,tracking);
}
function eventDate(r) {
  if(!r.date)return '日期待核实';
  return e([r.date,r.time,r.zone].filter(Boolean).join(' '));
}
function pointText(p) {
  if(!p)return '';
  if(p.utc)return at(p.utc,true)+' 北京时间';
  if(!p.date)return '';
  return [p.date,p.time,p.beijing?'北京时间':p.zone||'来源日期'].filter(Boolean).join(' ');
}
function eventDetail(v) {
  return `${back('dates','返回日程')}<div class="meta">${pill(v.status,'info')}<time>${eventDate(v)}</time></div>
    <h1>${e(v.title)}</h1><div class="links">${external(v.url,v.source)}${v.links.map(o=>external(o.url,o.source)).join('')}</div>
    ${v.assets?`<h2>相关资产</h2><p>${e(v.assets)}</p>`:''}
    ${v.impact_reason?`<h2>为什么重要</h2><p>${e(v.impact_reason)}</p>`:''}
    ${v.impact_watch?`<h2>关注信号</h2><p>${e(v.impact_watch)}</p>`:''}
    ${v.steps.length?`<h2>事件进展</h2><div class="timeline">${v.steps.map(s=>{
      const actual=pointText(s.actual),plan=pointText(s.plan);
      const p=actual?s.actual:s.plan;
      const original=p.utc && p.localTime && p.zone!=='北京时间' ? [p.localDate,p.localTime,p.zone].filter(Boolean).join(' '):'';
      return `<section><h3>${e(s.label)} ${pill(s.state)}</h3>
      ${actual?`<p>已记录　${e(actual)}</p>`:''}
      ${plan&&plan!==actual?`<p class="muted">计划　${e(plan)}</p>`:''}
      ${original?`<small>原时区　${e(original)}</small>`:''}</section>`;
    }).join('')}</div>`:''}
    ${v.news.length?`<h2>相关报道</h2>${v.news.map(id=>newsById.get(id)).filter(Boolean).map(n=>storyRow(n,false,'news')).join('')}`:''}`;
}
function dates() {
  const today=bj(snapshot.published).slice(0,10),id=args.get('id');
  const direct=dataset.dates.find(d=>d.id===id);
  const kind=d=>!d.date?'pending':d.date>=today?'next':'past';
  const {q,filter}=saved('dates');
  const key=filter|| (direct?kind(direct):'next');
  const options=[['next','当天及以后'],['past','已过日期'],['pending','待核实'],['links','视频与发布'],['all','全部日期']];
  const rows=dataset.dates.filter(d=>(key==='all'||(key==='links'?d.links.length:kind(d)===key))&&match(q,d.title,d.assets,d.source));
  const sortKey=d=>(d.date||'9999-99-99')+(d.time||'99:99');
  rows.sort((a,b)=>(key==='past'?-1:1)*sortKey(a).localeCompare(sortKey(b)));
  if(key==='links')rows.sort((a,b)=>(a.date<today)-(b.date<today));
  const v=rows.includes(direct)?direct:rows[0];
  const controls=search('事件、公司或资产',q)+select('filter','日期范围',options,key);
  const list=rows.map(r=>`<a class="row" href="${href('dates',{id:r.id})}"${active(r===v)}>
    <div class="meta"><time>${eventDate(r)}</time>${pill(r.status,r.status==='已公布'?'good':'')}</div>
    <b class="rowtitle">${e(r.title)}</b><small>${e(r.source)}${r.links.length?' · 附发布链接':''}</small></a>`).join('');
  main.innerHTML=`<div class="pagetitle"><h1>重要日期</h1><small>截至 ${today} · ${rows.length} 项</small></div>`+
    split(`<div class="filters">${controls}</div><div class="scroll">${list||empty('未找到记录')}</div>`,
      v?eventDetail(v):empty('当前筛选下没有日程'),v && v===direct,'schedule');
  wireSearch('dates',()=>{rowScroll.set(tab,0);dates();});restoreList('dates');
}

function dailyRow(v) {
  const inMarket=dataset.symbols.some(o=>o.symbol===v.symbol);
  const title=`<b>${e(v.symbol)}</b><small>${e(v.name)}</small>`;
  return `<tr><td>${inMarket?`<a href="${href('quant',{sym:v.symbol})}">${title}</a>`:title}</td>
    <td>${money(v.price)}<small>${e(v.unit)}</small></td><td>${strongNum(v.change,pct(v.change))}</td>
    <td>${strongNum(v.five,pct(v.five))}</td><td>${e(v.why)}</td></tr>`;
}
function table(title,rows) {
  return `<section class="panel box"><h2>${title}</h2>
    <div class="table"><table><thead><tr><th>标的</th><th>收盘</th><th>单日</th><th>5 日</th><th>观察重点</th></tr></thead>
    <tbody>${rows.map(dailyRow).join('')}</tbody></table></div></section>`;
}
function macroRow(m) {
  const digits=Number.isInteger(m.digits)?Math.min(6,Math.max(0,m.digits)):2;
  const last=Number.isFinite(m.value)?money(m.value,digits)+e(m.unit):'—';
  const delta=Number.isFinite(m.change)?signed(m.change,digits)+e(m.change_unit):'—';
  return `<details><summary>
    <span><b>${e(m.name)}</b><small>${e(m.date||'缺少数据')} · ${e(m.source)}</small></span>
    ${spark(m.series.map(x=>x[1]),m.change,'accent') || '<span></span>'}
    <span class="numeric"><b>${last}</b><small>${delta}</small></span>${pill(m.signal||m.group)}</summary>
    <p>${e(m.meaning)}</p><p class="muted">${e(m.why)}</p>
    <div class="links">${m.url?external(m.url,m.source):''}<small>${e(m.rule)}</small></div></details>`;
}
async function daily(id) {
  const day=dataset.days.find(x=>x.date===args.get('day'))||dataset.days[0];
  const r=await json('day/'+day.date,day.sha);
  if(id!==revision)return;
  const macro=r.macro;
  main.innerHTML=`<div class="pagetitle"><h1>科技美股日报</h1>
      <small>交易日 ${e(r.closeDate)} · 北京时间 ${at(r.asof)}</small>
      ${select('day','日报日期',dataset.days.map(x=>x.date),day.date)}</div>
    ${macro.rows.length?`<section class="panel sentiment"><div><small>情绪与宏观</small><h2>${e(macro.title)}</h2></div><p>${e(macro.summary)}</p></section>`:''}
    ${r.opinion?.verdict?`<section class="judgment"><div class="meta"><b>日报 AI 研判</b><time>${at(r.opinion.asof,true)} 北京时间</time></div>
      <p>${e(r.opinion.verdict)}</p>${r.opinion.watch?`<p class="muted">关注　${e(r.opinion.watch)}</p>`:''}
      ${r.opinion.reverse?`<p class="muted">改变判断的条件　${e(r.opinion.reverse)}</p>`:''}</section>`:''}
    <div class="daily-grid">
     <div class="stack">
      ${table('市场基准',r.market)}
      ${table('科技股',r.stocks)}
      ${r.economy.length?`<section class="panel box"><h2>美国经济数据</h2>${r.economy.map(o=>`<div class="impact">
        <h3>${e(o.name)} ${money(o.value)}${e(o.unit)} <small>${e(o.month)}</small></h3>
        <p>${e(o.meaning)}</p><p class="muted">${e(o.why)}　${external(o.url,'数据源')}</p></div>`).join('')}</section>`:''}
     </div>
     <div class="stack">
      ${macro.rows.length?`<section class="panel box macros"><h2>宏观指标 <small>点击查看含义和来源</small></h2>${macro.rows.map(macroRow).join('')}</section>`:''}
      <section class="panel box"><h2>重点消息</h2>${r.news.map(n=>`<div class="impact">
        <div class="meta">${at(n.published)} ${external(n.url,n.source)}</div>
        <h3>${e(n.title)}</h3><p>${e(n.why)}</p>${n.watch?`<p class="muted">${e(n.watch)}</p>`:''}</div>`).join('')||empty('当期未收录新闻')}</section>
     </div>
    </div>`;
  $('#day').onchange=ev=>location.hash=href('daily',{day:ev.target.value});
}
function symbolRows(query,sym) {
  const symbols=dataset.symbols.filter(r=>(!starsOnly||stars.has(r.symbol)) && match(query,r.name,r.symbol,r.currency));
  symbols.sort((a,b)=>Number(stars.has(b.symbol))-Number(stars.has(a.symbol)));
  return symbols.map(r=>`<div class="quote-row${sym===r.symbol?' chosen':''}">
    <button class="favorite${stars.has(r.symbol)?' marked':''}" type="button" data-star="${e(r.symbol)}" aria-pressed="${stars.has(r.symbol)}" aria-label="${stars.has(r.symbol)?'取消星标':'添加星标'} ${e(r.symbol)}">${icon('star',15)}</button>
    <a href="${href('quant',{sym:r.symbol,p:args.get('p')})}"${active(sym===r.symbol)}>
      <span><b>${e(r.symbol)}</b><small>${e(r.name)}</small></span>${spark(r.spark,r.change)}
      <span class="numeric" title="${e(r.quote?.source||r.date)} ${r.quote?at(r.quote.time,true):'收盘'}"><b>${price(r.quote?.price??r.close)}</b>${r.quote&&Number.isFinite(r.quote.change)?strongNum(r.quote.change,pct(r.quote.change)):strongNum(r.change,pct(r.change))}</span>
    </a></div>`).join('')||empty(starsOnly?'本浏览器没有匹配的星标':'未收录该标的');
}
function wireSymbols(sym) {
  const list=$('#symbols'), input=$('#find');
  if(!list || !input)return;
  const draw=()=>list.innerHTML=symbolRows(input.value,sym);
  input.oninput=()=>{searchState.set('quant',{q:input.value});draw();};
  $('#starsOnly').onclick=()=>{
    starsOnly=!starsOnly;$('#starsOnly').setAttribute('aria-pressed',String(starsOnly));draw();
  };
  list.onclick=ev=>{
    const b=ev.target.closest('[data-star]');
    if(!b)return;
    const key=b.dataset.star;
    if(stars.has(key))stars.delete(key);else stars.add(key);
    try{localStorage.setItem('frontier.public.symbols.v1',JSON.stringify([...stars]));}
    catch {showNotice('浏览器无法保存，星标仅在这次浏览期间保留');}
    draw();
  };
  restoreList('quant');
}
function indicatorBlock(period,d) {
  const b=d.bars.at(-1),prev=d.bars.at(-2),s=d.signals||{},m=d.momentum;
  const show=(label,i,dec=3)=>`<div><small>${label}</small><b>${money(b[i],dec)}</b><small>前值 ${money(prev[i],dec)}</small></div>`;
  const block=(key,title,keys,info)=>`<section class="indicator"><h3>${title} ${pill(s[key]?.zone)}</h3>
       <div class="indicator-values">${keys.map(([label,i])=>show(label,i,key==='macd'?3:2)).join('')}</div>
       ${s[key]?`<p>${e(s[key].label)}　${e(s[key].detail)}</p>`:''}
       <details><summary>指标含义</summary><p>${info}</p></details>
     </section>`;
  return `<div class="rowhead"><h2>短线动能</h2>${pill(clocks[period])}</div><small>截至 ${at(d.last,true)} 北京时间</small>
    ${!d.valid?`<p class="amber">行情可能不完整，仅展示历史读数。</p>`:''}
    ${m?`<h2 class="${tone(m.roc)}">${e(m.label)} <small>近 5 根 ${pct(m.roc)}</small></h2><p>${e(m.summary)}</p>
      <details><summary>力度如何划分</summary><p>比较近 5 根 K 线和前 5 根的净变化。净位移的绝对值除以 ATR14，低于 0.75 为弱，达到 1.50 为强，其间为中等。只衡量历史波幅。</p></details>`:empty('缺少连续收盘数据，暂不判定力度')}
    ${block('macd','MACD · 12, 26, 9',[['DIF',8],['DEA',9],['MACD 柱',10]],'DIF 为快、慢两条指数均线之差，DEA 为 DIF 的信号线。柱值为两线差的 2 倍。柱体变长表示两条线的距离扩大。')}
    ${block('kdj','KDJ · 9, 3, 3',[['K',11],['D',12],['J',13]],'K、D 衡量价格在近期高低区间中的相对位置。J = 3K − 2D，变化更敏感，可能超出 0 至 100。')}
    <div class="signal-grid">${[['RSI 14',money(b[14])],['ATR 14',money(m?.atr)],['ADX 14',money(m?.adx)],['通道',d.states?.channel],['回踩',d.states?.pullback],['VCP',d.states?.vcp]].map(([k,v])=>`<div><small>${k}</small><b>${e(v||'—')}</b></div>`).join('')}</div>`;
}
async function quant(id) {
  const selected=dataset.symbols.find(x=>x.symbol===args.get('sym'))||dataset.symbols[0];
  const symbol=selected.symbol;
  const data=await json('market/'+symbol,selected.sha);
  if(id!==revision)return;
  const raw=args.get('p')||'1d',per=(raw==='line'&&data.line?.length)||data.periods[raw]?raw:'1d';
  const p=per==='line'?'1d':per;
  const series=data.periods[p],bar=series.bars.at(-1);
  const q=saved('quant').q;
  const event=newsById.get(args.get('event'));
  const linkParams={sym:symbol,event:event?.id};
  const related=dataset.news.filter(n=>n.topics.some(t=>t.symbols.includes(symbol))).slice(0,6);
  const periods=['line','5m','15m','1d','1wk'].filter(k=>k==='line'?data.line?.length:data.periods[k]);
  const lineLast=data.line?.at(-1);
  const latest=per==='line'?lineLast[1]:bar[4];
  const lastTime=per==='line'?lineLast[0]:bar[15];
  const leg=per==='line'?null:100*(bar[4]/series.bars.at(-2)[4]-1);
  const label=per==='line'?(data.resolution==='5m'?'5 分钟收盘':data.resolution==='1m'?'分钟收盘':'分时末笔'):clocks[per]+' 收盘';
  main.innerHTML=`<section class="terminal">
    <aside class="panel stocklist">
     <div class="rowhead"><b title="优先显示本轮采集的报价，缺少时显示最近收盘">市场行情 <small>${dataset.symbols.length}</small></b><button id="starsOnly" aria-pressed="${starsOnly}" title="星标只保存在此浏览器">${icon('star',14)} 星标</button></div>
     <div class="filters">${search('搜索代码或名称',q)}</div>
     <div class="scroll" id="symbols">${symbolRows(q,symbol)}</div>
    </aside>
    <div class="market">
     <div class="panel board">
      <div class="rowhead quote-title"><div><h1>${e(symbol)} <small>${e(data.name)} · ${e(data.currency)}</small></h1>
       <div class="quote-price"><b>${per==='line'?money(latest,3):price(latest)}</b>${leg!==null?strongNum(leg,pct(leg)):''}<small>${label}</small></div></div>
       <div class="ohlc">${[['开',bar[1]],['高',bar[2]],['低',bar[3]],['日涨跌',selected.change]].map(([k,v])=>`<span><small>${per==='line'&&k!=='日涨跌'?'日':''}${k}</small><b>${k==='日涨跌'?pct(v):price(v)}</b></span>`).join('')}</div>
      </div>
      <div class="meta">${pill('快照','info')}<time>${at(lastTime,true)} 北京时间</time>
       <span>${e(per==='line'?data.tickSource:series.source)}</span>
       ${per!=='line'?e(series.quality):''}${per!==raw?'<small class="amber">所选周期暂无数据，已显示日 K</small>':''}</div>
      ${selected.quote?`<div class="observed"><span>${e(selected.quote.observed||'最近报价')} <b>${price(selected.quote.price)}</b> ${Number.isFinite(selected.quote.change)?strongNum(selected.quote.change,pct(selected.quote.change)):''}</span><time>${at(selected.quote.time,true)} 北京时间</time> ${e(selected.quote.source)}</div>`:''}
      ${event?`<div class="context"><a href="${href('news',{id:event.id})}">${stamp(event,true)}　${e(event.title)}</a><a href="${href('quant',{sym:symbol,p:per})}" aria-label="清除事件标记">×</a></div>`:''}
      <nav class="tabs period" aria-label="图表周期">${periods.map(k=>`<a href="${href('quant',{...linkParams,p:k})}"${active(k===per)}>${clocks[k]}</a>`).join('')}
       ${per!=='line'?select('subchart','副图指标',[['macd','MACD'],['kdj','KDJ'],['volume','成交量']],chartMode):''}</nav>
      <div class="legend">${per==='line'?(data.amount?.length?'分时价格 · 下图为逐分钟成交额':'分时价格'):'<span class="amber">MA5</span><span class="blue">MA20</span>'}<span id="inspect"></span></div>
      <canvas id="plot" role="img" tabindex="0" aria-label="${e(data.name)} ${clocks[per]}。左右方向键逐根查看"></canvas>
      <div class="legend" id="legend"></div>
      ${per==='line'?'<small>时间为北京时间。成交额含量价估算，空缺时段无观测值。</small>':''}
      <p class="muted" id="markerText" hidden></p>
     </div>
     ${related.length?`<section class="panel box related"><h2>关联报道</h2>${related.map(n=>`<a class="linkrow" href="${href('news',{id:n.id})}"><time>${stamp(n)}</time>${e(n.title)}</a>`).join('')}</section>`:''}
    </div>
    <aside class="panel analysis">${indicatorBlock(p,series)}</aside>
  </section>`;
  wireSymbols(symbol);
  const draw=()=>{
    chartCleanup();
    chartCleanup=window.FrontierChart($('#plot'),{data,per,series,mode:chartMode,event,at,money,pct});
  };
  draw();
  if($('#subchart'))$('#subchart').onchange=ev=>{chartMode=ev.target.value;draw();};
}
async function render(preserve=false) {
  if(!dataset)return;
  const id=++revision;
  chartCleanup();chartCleanup=()=>{};
  const [r,query]=location.hash.slice(1).split('?');
  tab=['news','headlines','tracking','history','topics','quant','daily','dates'].includes(r)?r:'news';
  args=new URLSearchParams(query);
  if(args.get('id')||args.get('key')){
    if(![...document.querySelectorAll('a.row')].some(a=>a.hash===location.hash)){
      searchState.delete(tab);rowScroll.set(tab,0);
    }
  }
  const category=Object.hasOwn(routes,tab)?tab:'news';
  document.title=routes[category]+' · 前沿';
  $('#nav').innerHTML=Object.entries(routes).map(([page,name])=>`<a href="#${page}"${active(category===page)}>${icon(page,17)}${name}</a>`).join('');
  main.setAttribute('aria-busy','true');
  main.dataset.page=tab;
  try {
    if(tab==='quant')await quant(id);
    else if(tab==='daily')await daily(id);
    else if(tab==='dates')dates();
    else if(tab==='topics')topics();
    else if(tab==='tracking')tracking();
    else feed();
    if(id===revision && preserve!==true)window.scrollTo(0,0);
  } catch {
    if(id===revision)main.innerHTML=empty('当前板块的快照暂不可用，请刷新重试。');
  } finally {if(id===revision)main.setAttribute('aria-busy','false');}
}
$('#refresh').innerHTML=icon('refresh',17);
$('#refresh').onclick=()=>refresh(true);
if(document.fullscreenEnabled){
  $('#full').hidden=false;mark();
  document.addEventListener('fullscreenchange',mark);
  $('#full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{showNotice('当前浏览器不支持全屏');}
  };
}
window.addEventListener('hashchange',render);
window.addEventListener('keydown',ev=>{
  if(ev.target.closest('input,select,textarea') || ev.ctrlKey || ev.altKey || ev.metaKey)return;
  if(ev.key==='/' && $('#find')){ev.preventDefault();$('#find').focus();}
  if(ev.key.toLowerCase()==='f'&&!$('#full').hidden)$('#full').click();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
setInterval(()=>{if(!document.hidden)refresh();},30000);
refresh();
})();
