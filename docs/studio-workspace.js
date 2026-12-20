// 桌面海報工作區。與手機共用畫布、物件、選擇、復原、範本及輸出控制項。
(() => {
  'use strict';
  const get=id=>document.getElementById(id), body=document.body;
  const desktop=matchMedia('(min-width:901px)');
  const active=()=>desktop.matches && body.dataset.tool==='poster';
  const el=(tag,id,text)=>{
    const node=document.createElement(tag);
    if(id)node.id=id;
    if(text)node.textContent=text;
    if(tag==='button')node.type='button';
    return node;
  };
  const main=get('main'),panel=get('pg-poster'),scroll=get('sb-scroll'),props=get('pp'),field=get('pm-text');
  const rail=el('nav','desk-rail');
  rail.setAttribute('aria-label','海報工具');
  const icons={
    add:'M5 5h14v14H5z M12 8v8 M8 12h8',
    templates:'M3 4h18v16H3z M3 10h18 M10 10v10',
    canvas:'M4 4h16v16H4z M1 8h6 M8 1v6 M17 16h6 M16 17v6',
    layers:'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
    edit:'M3 6h5m4 0h9 M3 12h11m4 0h3 M3 18h3m4 0h11 M8 4h4v4H8z M14 10h4v4h-4z M6 16h4v4H6z',
    guide:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
    export:'M12 3v12 M7 10l5 5 5-5 M4 14v6h16v-6',
    collapse:'M15 6l-6 6 6 6'
  };
  const svg=key=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
  const tools=[
    ['add','新增','poster-add-tools','新增物件'],['templates','範本','tpl-panel','範本與院內素材'],
    ['canvas','畫布','pg-poster','畫布與背景'],['layers','圖層','layer-panel','管理圖層'],
    ['edit','屬性','pp','編輯選取物件'],['export','下載','dlbar','下載作品']
  ];
  const buttons={};
  let current='add',previous='add',lastId=null;
  for(const [key,name,target,title] of tools){
    const b=buttons[key]=el('button',key==='export'?'desk-download':'desk-'+key);
    b.dataset.desk=key;
    b.title=title;
    b.setAttribute('aria-controls',target);
    b.innerHTML=svg(key)+name;
    b.onclick=()=>open(current===key?'closed':key);
    rail.append(b);
  }
  const guide=el('button','desk-guide');
  guide.innerHTML=svg('guide')+'指南';
  guide.title='共編指南與品牌素材';guide.onclick=()=>canvaGuideOpen();
  rail.append(guide);
  main.prepend(rail);
  const head=el('div','desk-head'),heading=el('h2','desk-title'),fold=el('button','desk-fold');
  fold.setAttribute('aria-label','收合工具區');fold.innerHTML=svg('collapse');fold.title='收合工具區';
  fold.onclick=()=>{const last=buttons[current];open('closed');last?.focus()};
  head.append(heading,fold);
  get('sb').prepend(head);
  const top=document.querySelector('#ca-main .catop');
  const save=el('button','desk-save');
  save.innerHTML=svg('export')+'下載作品';
  save.setAttribute('aria-controls','dlbar');save.onclick=()=>buttons.export.click();
  top.append(save);
  const deselect=top.querySelector('[onclick="desel(true)"]');
  const clean=top.querySelector('[onclick="clearCanvas()"]');
  clean.id='desk-clear';deselect.id='desk-deselect';
  const size=get('sz-lbl');
  for(const [id,label] of [['tool-v','選取'],['tool-h','移動畫布'],['tool-pen','鋼筆'],['inW','畫布寬度（px）'],['inH','畫布高度（px）'],['tpl-cat-sel','選擇範本分類']]){
    get(id).setAttribute('aria-label',label);
  }
  top.querySelector('[onclick="zm(1)"]').setAttribute('aria-label','放大畫布');
  top.querySelector('[onclick="zm(-1)"]').setAttribute('aria-label','縮小畫布');
  const sizeTitle=panel.firstElementChild;
  sizeTitle.id='desk-size-title';
  const layerTitle=get('layer-panel').previousElementSibling;
  layerTitle.id='desk-layer-title';
  const layers=get('layer-list');
  const hint=el('p','desk-layer-help','拖曳可調整堆疊順序，點選物件可編輯屬性。');
  layers.before(hint);
  const back=el('button','desk-layer-back','返回圖層');
  back.onclick=()=>open('layers');
  get('pm-field').before(back);
  const info=el('p','desk-output-help');
  get('dlbar').prepend(info);
  for(const [id,text] of [['dl-btn','目前這一頁，適合螢幕或社群分享'],['dl-pdf-btn','所有頁面合併成一份文件'],['dl-svg-btn','目前這一頁，供向量軟體編輯']]){
    const p=el('p','',text);p.className='desk-caption';get(id).after(p);
  }
  const pages=el('div','desk-pages','頁面');
  get('pages-panel').prepend(pages);
  const newPage=get('pages-panel-footer').querySelector('button');
  newPage.title='新增一頁';newPage.setAttribute('aria-label','新增一頁');
  const resetText=()=>{
    const obj=getObj(S.selId);
    if(obj?.type==='txt' && field.value!==obj.text)field.value=obj.text;
  };
  const selectable=node=>{
    node.tabIndex=0;node.setAttribute('role','button');
    node.addEventListener('keydown',e=>{
      if(e.target===node && (e.key==='Enter'||e.key===' ')){e.preventDefault();node.click()}
    });
  };
  for(const sc of panel.querySelectorAll('.sc'))selectable(sc);
  for(const title of [get('ci-sec-title'),layerTitle,panel.querySelector('[onclick="toggleGradBg()"]')])selectable(title);

  function status(){
    if(!active())return;
    const obj=getObj(S.selId);
    buttons.edit.disabled=!obj;
    buttons.edit.title=obj?'編輯選取物件':'請先選取文字、圖片或圖形';
    body.dataset.deskType=obj?.type||'';
    deselect.hidden=!obj;
    clean.disabled=!S.objs.length;
    hint.hidden=!S.objs.length;
    back.hidden=previous!=='layers';
    if(current==='export'){
      info.textContent='目前第 '+(S.pageIdx+1)+' 頁，共 '+S.pages.length+' 頁。'+size.textContent;
    }
    if(current==='edit'){
      if(obj)resetText();
      else open(previous);
    }
  }
  function open(key){
    if(key==='edit'&&!getObj(S.selId))key=previous;
    const changed=current!==key;
    if(key==='edit'&&changed)previous=current;
    current=key;
    main.dataset.deskPane=key;
    for(const [name,b] of Object.entries(buttons)){
      const selected=String(name===key);
      b.setAttribute('aria-expanded',selected);b.setAttribute('aria-pressed',selected);
    }
    save.setAttribute('aria-expanded',String(key==='export'));
    heading.textContent=tools.find(t=>t[0]===key)?.[3]||'';
    if(key==='layers'&&get('layer-panel').style.display==='none')toggleLayerPanel();
    if(changed)scroll.scrollTop=0;
    status();
  }
  function inspect(obj){
    if(!active())return;
    if(obj.id!==lastId)scroll.scrollTop=0;
    lastId=obj.id;
    if(current!=='edit')open('edit');
    else status();
  }
  function switchTool(){
    if(!active())return;
    if(getObj(S.selId)&&props.style.display==='none')showPP(S.selId);
    else if(current==='edit'&&!getObj(S.selId))open(previous);
    else status();
  }
  for(const target of [props,layers,get('pages-list')]){
    new MutationObserver(status).observe(target,{childList:true,attributes:target===props,attributeFilter:target===props?['style']:undefined});
  }
  get('ol').addEventListener('input',()=>{if(active())resetText()});
  get('poster-add-tools').addEventListener('click',e=>{
    if(!active()||!e.target.closest('[onclick^="addTxt"]'))return;
    if(getObj(S.selId)?.type==='txt'){field.focus({preventScroll:true});field.select()}
  });
  window.studioDesktop={inspect,active,switchTool};
  desktop.addEventListener('change',switchTool);
  open('add');
})();
