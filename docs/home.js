// 首頁只保存工具代號。內容、搜尋詞與最近草稿各有自己的生命週期。
(() => {
  const el=id=>document.getElementById(id);
  const home=el('pg-home'), search=el('home-search');
  const rows=el('home-sections').querySelectorAll('.hub-section,.hub-family');
  const filters=new Map(Array.from(el('hub-filters').children,button=>[button.dataset.filter,button]));
  let selected='all';
  const tools=new Map(Array.from(home.querySelectorAll('[data-tool]'),button=>[button.id,button]));
  const key='kt_recent_tools_v1';
  const allowed=ids=>[...new Set(Array.isArray(ids)?ids:[])].filter(id=>tools.has(id)).slice(0,5);
  function readHistory(){
    try{return allowed(JSON.parse(localStorage.getItem(key)))}
    catch{return []}
  }
  let recent=readHistory();
  function showHistory(){
    const chips=recent.filter(id=>!tools.get(id).disabled).map(id=>{
      const target=tools.get(id),chip=document.createElement('button');
      chip.type='button';
      chip.dataset.recent=id;
      chip.textContent=target.dataset.recentLabel||target.querySelector('b').textContent;
      if(target.download)chip.textContent+=' ↓';
      chip.addEventListener('click',()=>target.click());
      return chip;
    });
    el('recent-tools').replaceChildren(...chips);
    el('clear-recent').hidden=!chips.length;
    el('recent-empty').hidden=!!chips.length;
  }
  function setHistory(ids){
    recent=allowed(ids);
    try{
      if(recent.length)localStorage.setItem(key,JSON.stringify(recent));
      else localStorage.removeItem(key);
    }catch{/* Safari 關閉本機儲存時，在目前分頁仍可用。 */}
    showHistory();
  }
  el('clear-recent').onclick=()=>setHistory([]);
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null){recent=readHistory();showHistory()}
  });

  // 尺寸保留寬高順序，例如「1080 × 1920」只搜尋直式；其餘空格仍可組合多個關鍵字。
  const normalize=s=>s.normalize('NFKC').trim().toLowerCase().replace(/[×*]/g,'x').replace(/(\d)\s*x\s*(?=\d)/g,'$1x');
  const index=new Map();
  function indexLabels(){
    for(const button of tools.values()){
      const title=filters.get(button.dataset.group)?.textContent||'';
      const terms=[title,button.textContent,button.dataset.recentLabel,button.dataset.keywords];
      index.set(button,normalize(terms.join(' ')).replace(/\s+/g,''));
    }
  }
  let matches=[];
  function filter(){
    const words=normalize(search.value).split(/\s+/).filter(Boolean);
    const active=words.length>0;
    home.classList.toggle('hub-searching',active);
    home.classList.toggle('hub-filtered',active||selected!=='all');
    for(const [name,tab] of filters)tab.setAttribute('aria-pressed',String(name===selected));
    el('home-reset').hidden=!search.value;
    el('hub-results').hidden=!active;
    matches=[];
    for(const button of tools.values()){
      const inGroup=selected==='all'||button.dataset.group===selected||button.classList.contains('hub-action');
      const hit=inGroup&&!button.hasAttribute('data-unavailable')&&words.every(term=>index.get(button).includes(term));
      button.hidden=!hit;
      if(hit&&!button.disabled)matches.push(button);
    }
    for(const row of rows)row.hidden=!row.querySelector('[data-tool]:not([hidden])');
    for(const sample of el('home-sections').querySelectorAll('.hub-family [data-preview]')){
      const button=sample.closest('.hub-family').querySelector('[data-tpl="'+sample.dataset.preview+'"]');
      sample.hidden=!button||button.hidden;
    }
    el('home-count').textContent=active?'找到 '+matches.length+' 個功能':'';
    el('home-empty').hidden=!active||!!matches.length||!!home.querySelector('[data-tool]:disabled:not([hidden])');
  }
  function reset(focus=true,group='all'){
    selected=group;
    search.value='';
    filter();
    home.scrollTop=0;
    if(focus)search.focus();
  }
  el('home-reset').onclick=el('home-all').onclick=()=>reset();
  const shortcut=search.nextElementSibling;
  shortcut.textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey||
       !(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=='k')return;
    if(!document.body.classList.contains('on-home')||document.querySelector('dialog[open]')||
       el('tos-overlay').offsetHeight||el('canva-overlay').offsetHeight)return;
    event.preventDefault();
    search.focus();
    search.select();
  });
  search.addEventListener('input',()=>{selected='all';filter();home.scrollTop=0});
  search.addEventListener('keydown',event=>{
    if(event.isComposing||event.keyCode===229)return;
    if(event.key==='Escape'){event.preventDefault();reset(false);search.blur()}
    if(event.key==='Enter'&&search.value.trim()&&matches.length===1){
      event.preventDefault();
      const button=matches[0];
      // 下載留給使用者點選，避免按下搜尋就存檔。
      if(button.download)button.focus();
      else button.click();
    }
  });
  home.addEventListener('click',event=>{
    const button=event.target.closest('[data-tool]');
    if(!button||button.disabled||tools.get(button.id)!==button)return;
    setHistory([button.id,...recent]);
    if(search.value)reset(false);
  },true);
  // 從編輯器上方工具列切換功能也算一次，不把程式自動切頁記成操作。
  el('nav').addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(button?.matches('.logo,#ntab-home'))reset(false);
    const id=button?.id.replace(/^(ntab|nav)-/,'home-');
    if(tools.has(id))setHistory([id,...recent]);
  });
  el('nav-select').addEventListener('change',event=>{
    const id='home-'+event.target.value;
    if(tools.has(id))setHistory([id,...recent]);
  },true);
  for(const [name,tab] of filters)tab.onclick=()=>reset(false,name);
  function refresh(){indexLabels();filter();showHistory()}
  home.addEventListener('catalog-ready',refresh);
  refresh();
})();
