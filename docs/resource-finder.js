// 延用素材清單與原有外部連結。切換工具後沿用同一頁的關鍵字及分類。
(() => {
  'use strict';
  const page=document.getElementById('pg-res');
  const list=document.getElementById('res-links-container');
  const search=document.getElementById('res-search');
  if(!page||!list||!search||typeof window.renderResLinks!=='function'||page.classList.contains('has-finder'))return;

  // 沿用資料來源產生的卡片，查詢時只換節點，避免重建連結或插入使用者文字。
  window.renderResLinks();
  const normalize=value=>value.normalize('NFKC').toLowerCase().trim()
    .replaceAll('字型','字體').replaceAll('圖標','圖示').replaceAll('插畫','插圖')
    .replaceAll('底圖','背景').replaceAll('範本','模板').replace(/色票|配色/g,'顏色');
  const groups=Array.from(list.querySelectorAll('.res-section-title'),title=>{
    const name=title.textContent.trim(),grid=title.nextElementSibling;
    const section=document.createElement('section');
    const heading=document.createElement('h2');
    heading.className='res-section-title';
    const count=document.createElement('span');
    heading.append(name,count);
    grid.removeAttribute('style');
    grid.className='rf-grid';
    section.append(heading,grid);
    const cards=Array.from(grid.querySelectorAll('.res-card'),card=>{
      const icon=card.querySelector('.res-card-icon');
      if(typeof resIcon==='function')icon.innerHTML=resIcon(icon.textContent);
      icon.setAttribute('aria-hidden','true');
      card.querySelector('.res-card-arrow').setAttribute('aria-hidden','true');
      const text=Array.from(card.querySelectorAll('.res-card-name,.res-card-desc,.res-card-tag'),el=>el.textContent);
      return {card,match:normalize([name,...text].join(' '))};
    });
    return {name,section,count,grid,cards};
  });
  if(!groups.length)return;
  // 優先顯示院內常用的醫療素材，其他分類維持原順序。
  groups.sort((a,b)=>Number(b.name==='醫療素材')-Number(a.name==='醫療素材'));
  const total=groups.reduce((n,g)=>n+g.cards.length,0);
  const wrap=document.createElement('div');
  wrap.className='rf-wrap';
  wrap.innerHTML=[
    '<div class="rf-tools" role="search" aria-label="素材資源">',
      '<header class="rf-heading"><h1 id="res-heading">設計素材資源庫</h1>',
      '<p>連結會在新分頁開啟。請勿上傳病人資料，使用素材前請確認授權。</p></header>',
      '<div class="rf-search">',
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>',
        '<button type="button" id="res-clear" aria-label="清除搜尋文字" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18"/></svg></button>',
      '</div>',
      '<select id="res-category" aria-label="素材分類" aria-controls="res-links-container"></select>',
      '<div id="res-filters" role="group" aria-label="素材分類"></div>',
      '<div class="rf-summary">',
        '<p role="status" aria-atomic="true" id="res-status"></p>',
        '<button type="button" id="res-reset" hidden>清除篩選</button>',
      '</div>',
    '</div>',
    '<div id="res-empty" hidden><h2>找不到符合條件的資源</h2>',
      '<p>換個關鍵字試試，或清除篩選查看全部資源。</p>',
      '<button type="button" id="res-show-all">查看全部資源</button>',
    '</div>'
  ].join('');
  const get=id=>wrap.querySelector('#res-'+id);
  const filters=get('filters'),select=get('category'),clear=get('clear'),reset=get('reset');
  const empty=get('empty'),status=get('status');
  const count=document.getElementById('res-count');
  search.removeAttribute('style');
  search.placeholder='搜尋名稱、分類或用途，例如去背、字型';
  search.setAttribute('aria-label','搜尋素材名稱、分類或用途');
  search.setAttribute('aria-controls',list.id);
  search.autocomplete='off';
  clear.before(search);
  wrap.append(list);
  page.replaceChildren(wrap);
  page.classList.add('has-finder');
  page.setAttribute('aria-labelledby','res-heading');

  let category='',lastCategory,lastQuery;
  for(const name of ['',...groups.map(g=>g.name)]){
    const label=name||'全部';
    const button=document.createElement('button');
    button.type='button';
    button.dataset.cat=name;
    button.textContent=label;
    button.setAttribute('aria-controls',list.id);
    filters.append(button);
    select.add(new Option(name||'全部分類',name));
  }

  function render(keyword=search.value){
    if(keyword!==search.value)search.value=keyword||'';
    if(lastCategory===category && lastQuery===search.value)return;
    lastCategory=category;
    lastQuery=search.value;
    const tokens=normalize(search.value).split(/\s+/).filter(Boolean);
    const filtered=!!category||!!tokens.length;
    let shown=0;
    const result=document.createDocumentFragment();
    for(const group of groups){
      if(category&&category!==group.name)continue;
      const matches=group.cards.filter(item=>tokens.every(t=>item.match.includes(t)));
      if(!matches.length)continue;
      group.count.textContent=matches.length;
      group.grid.replaceChildren(...matches.map(item=>item.card));
      result.append(group.section);
      shown+=matches.length;
    }
    list.replaceChildren(result);
    select.value=category;
    for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.cat===category));
    count.textContent=filtered?shown+'/'+total:String(total);
    status.replaceChildren(filtered?'顯示 ':'共 ',count,' 筆');
    clear.hidden=!search.value;
    reset.hidden=!filtered;
    empty.hidden=!!shown;
    // 將新結果的第一列留在搜尋列下方，避免停在長清單中段。
    if(page.scrollTop)page.scrollTop=0;
  }
  function changeCategory(name){
    category=name;
    render();
  }
  function clearSearch(){
    render('');
    search.focus({preventScroll:true});
  }
  filters.addEventListener('click',e=>{
    const target=e.target.closest('button[data-cat]');
    if(target)changeCategory(target.dataset.cat);
  });
  select.addEventListener('change',()=>changeCategory(select.value));
  clear.addEventListener('click',clearSearch);
  reset.addEventListener('click',()=>{category='';clearSearch()});
  get('show-all').addEventListener('click',()=>reset.click());
  search.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.isComposing&&search.value){
      e.preventDefault();
      clearSearch();
    }
  });
  // switchTab('res') 和既有搜尋欄 oninput 均透過這個入口。
  window.renderResLinks=render;
  render();
})();
