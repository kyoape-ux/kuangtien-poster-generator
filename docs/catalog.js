// 公版由固定 ID 選出。舊稿、共用活動和個人另存的版型各自保留，不改寫雲端資料。
const layoutCatalog=(()=>{
  const byId=id=>document.getElementById(id);
  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    if(tag==='button')el.type='button';
    return el;
  };
  const television=['canva-h','canva-v'],common=[...television,'a2'],invite='canva-invite';
  const invitations=['invite-speaker','invite-ceremony'];
  const sections={common:'常用公版',invites:'公版邀請函',activity:'活動版型',personal:'我的範本',legacy:'舊版範本'};
  const header=byId('gallery-filters'),host=byId('library-list'),search=byId('gallery-search');
  const editorSelect=byId('tpl-cat-sel');
  const library=byId('home-library');
  let tab='activity';
  function groupFor(t){
    if(t.isCustom)return t.localOnly===false?'activity':'personal';
    if(invitations.includes(t.id))return 'invites';
    return common.includes(t.id)?'common':t.id===invite?'activity':'legacy';
  }
  function lists(){
    const deleted=new Set(loadBuiltinDeleted()),overrides=loadBuiltinOverrides();
    const groups={common:[],invites:[],activity:[],personal:[],legacy:[]};
    for(const base of TEMPLATES){
      if(deleted.has(base.id))continue;
      const t={...base,...overrides[base.id],id:base.id,isCustom:false};
      groups[groupFor(t)].push(t);
    }
    groups.common.sort((a,b)=>common.indexOf(a.id)-common.indexOf(b.id));
    for(const saved of loadCustomTemplates()){
      const item={...saved,isCustom:true};
      groups[groupFor(item)].push(item);
    }
    return groups;
  }
  function init(){
    editorSelect.replaceChildren(...Object.entries(sections).map(([key,label])=>new Option(label,key)));
    byId('save-tpl-cat').replaceChildren(new Option('活動設計','activity'),new Option('公播電視','tv'),
      new Option('A2 公告','a2'),new Option('邀請卡','invite'));
  }
  function pptLink(){
    const a=make('a','ppt-side');
    a.href='./assets/ktgh-medical-master.pptx';
    a.download='115年光田醫院簡報公版-醫療永續版.pptx';
    a.title='醫療永續版，含封面、內頁和 11 種版面配置';
    const img=new Image();img.src='./assets/ktgh-master-cover.jpg';img.alt='';
    const info=make('span','library-info');
    info.append(make('b','','PPT 模板'),make('small','','醫療永續版 · 16:9'),make('span','library-action','下載 .pptx ↓'));
    a.append(info,img);
    return a;
  }
  function image(t){
    if(!t.thumbDataUrl)return genTplThumb(t,true);
    const img=new Image();img.alt='';img.src=t.thumbDataUrl;return img;
  }
  const normalize=q=>q.normalize('NFKC').trim().toLowerCase().replace(/[×＊*]/g,'x').replace(/\s*x\s*(?=\d)/g,'x');
  function renderHome(groups){
    const tv=groups.common.filter(t=>television.includes(t.id));
    // 首頁與表單沿用同一份範本，當公版被更新或隱藏時同步刷新預覽。
    const items=new Map([...groups.common,...groups.invites].map(t=>[t.id,t]));
    const previews=(id,entries)=>{
      const host=byId(id).querySelector('.hub-preview');
      host.replaceChildren(...entries.map(t=>{
        const sample=image(t);
        sample.dataset.preview=t.id;
        return sample;
      }));
    };
    previews('home-tv',tv);
    previews('home-a2',groups.common.filter(t=>t.id==='a2'));
    previews('home-invitations',invitations.map(id=>items.get(id)).filter(Boolean));
    for(const button of byId('home-sections').querySelectorAll('[data-tpl]')){
      const item=button.id==='home-tv'?tv[0]:items.get(button.dataset.tpl);
      button.toggleAttribute('data-unavailable',!item);
      button.disabled=!item;
      button.onclick=item?()=>launch(item,true):null;
      if(button.id==='home-tv'&&item){
        button.dataset.tpl=item.id;
        button.querySelector('small').textContent=tv.length===2?'歡迎圖卡 · 橫式與直式':item.w+' × '+item.h+' px';
      }
    }
    byId('home-offline').hidden=!!TEMPLATES.length;
    byId('pg-home').dispatchEvent(new Event('catalog-ready'));
    if(library.open)renderLibrary(groups);
  }
  function openLibrary(group){
    tab=group;
    search.value='';
    renderLibrary();
    library.showModal();
  }
  function renderLibrary(groups=lists()){
    for(const b of header.children)b.setAttribute('aria-pressed',String(b.dataset.category===tab));
    host.replaceChildren();
    host.scrollTop=0;
    const terms=normalize(search.value).split(/\s+/).filter(Boolean);
    for(const t of groups[tab]){
      const size=getSzLabel(t.w,t.h,t.name);
      const haystack=normalize([t.name,t.w+'x'+t.h,size,t.w>t.h?'橫式':t.w<t.h?'直式':'方形',t.category==='invite'?'邀請卡':''].join(' '));
      if(!terms.every(s=>haystack.includes(s)))continue;
      const btn=make('button','h-tpl');
      btn.dataset.tpl=t.id;
      const preview=make('span','h-preview');preview.setAttribute('aria-hidden','true');
      preview.append(image(t));
      btn.append(preview,make('b','',t.name),make('small','',size));
      btn.onclick=()=>{library.close();launch(t,true)};
      host.append(btn);
    }
    if(!host.children.length){
      const msg=make('p','h-empty',terms.length?'沒有符合的版型。':emptyText(tab));
      if(terms.length){
        const clear=make('button','','清除搜尋');clear.id='gallery-reset';
        clear.onclick=()=>{search.value='';renderLibrary();search.focus()};
        msg.append(clear);
      }
      host.append(msg);
    }
  }
  function emptyText(group){
    return group==='personal'?'在海報編輯選「另存目前頁為範本」，就能在這台裝置重複使用。':'此分類尚無版型。';
  }
  function render(){
    if(!homeTemplatesReady)return;
    const groups=lists();
    renderHome(groups);
    const grid=byId('tpl-grid'),group=editorSelect.value||'common',overrides=loadBuiltinOverrides();
    grid.replaceChildren();
    for(const t of groups[group])grid.append(buildTplCard(t,t.isCustom,!!overrides[t.id]));
    if(group==='common')grid.append(pptLink());
    if(!grid.children.length)grid.append(make('p','catalog-empty',emptyText(group)));
    byId('restore-builtin-btn').style.display=loadBuiltinDeleted().length?'block':'none';
  }
  byId('home-activity').onclick=()=>openLibrary('activity');
  byId('home-personal').onclick=()=>openLibrary('personal');
  byId('library-close').onclick=()=>library.close();
  library.addEventListener('close',()=>{if(!library.open)host.replaceChildren()});
  for(const btn of header.children)btn.onclick=()=>{
    if(tab===btn.dataset.category)return;
    tab=btn.dataset.category;search.value='';renderLibrary();
  };
  search.addEventListener('input',()=>renderLibrary());
  search.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&search.value&&!e.isComposing){e.preventDefault();search.value='';renderLibrary()}
  });
  // 只有採用固定底圖、含可填欄位的公版進入表單。個人作品及管理員覆寫仍沿用原有的套版方式。
  const form=byId('layout-form'),fields=byId('layout-fields'),formats=byId('layout-switch');
  const preview=byId('layout-preview'),message=byId('layout-message'),apply=byId('layout-apply');
  const memories=new Map();
  const canFill=t=>t&&!t.isCustom&&(common.includes(t.id)||invitations.includes(t.id)||t.id===invite)&&t.objs?.length&&t.objs.every(o=>o.type==='txt'&&o.fieldLabel);
  let template,fromHome,picture,output,busy=false,revision=0;
  const family=t=>television.includes(t.id)?'tv':t.id;
  const hint=t=>t.id==='a2'?'A2 直式 · 420 × 594 mm · 建議匯出 PDF':t.w+' × '+t.h+' px · 建議下載原尺寸 PNG';
  const prefix=o=>o.text.match(/^[^｜\n]{1,7}｜/)?.[0]||'';
  function launch(t,home){
    if(!canFill(t))return home?startFromTemplate(t):applyTemplate(t.id);
    fromHome=home;
    formats.replaceChildren();
    if(family(t)==='tv'){
      for(const v of lists().common.filter(v=>family(v)==='tv'&&canFill(v))){
        const b=make('button','',v.w>v.h?'橫式 16:9':'直式 9:16');
        b.dataset.format=v.id;
        b.onclick=()=>{if(!busy&&template.id!==v.id)choose(v)};
        formats.append(b);
      }
    }
    formats.hidden=formats.children.length<2;
    apply.textContent=home?'帶入海報編輯':'套用至目前頁';
    form.showModal();
    choose(t);
    form.querySelector('.layout-entries').scrollTop=0;
    form.querySelector('.layout-body').scrollTop=0;
  }
  function populate(){
    const values=memories.get(family(template));
    fields.replaceChildren();
    for(const obj of template.objs){
      const label=make('label','',obj.fieldLabel);
      const multiline=obj.text.includes('\n')||obj.h>=obj.size*2.7;
      const field=make(multiline?'textarea':'input');
      if(multiline)field.rows=obj.h>obj.size*5?5:2;
      field.dataset.field=obj.fieldLabel;
      field.autocomplete='off';
      const base=obj.text.startsWith(prefix(obj))?obj.text.slice(prefix(obj).length):obj.text;
      field.value=values?.get(obj.fieldLabel)??base;
      field.placeholder=base;
      field.addEventListener('focus',()=>{if(field.value===base)field.select()});
      label.append(field);
      fields.append(label);
    }
  }
  async function choose(t){
    const ticket=++revision;
    template=t;picture=null;output=null;apply.disabled=true;
    byId('layout-title').textContent=family(t)==='tv'?'公播電視・歡迎圖卡':t.name;
    byId('layout-size').textContent=hint(t);
    for(const b of formats.children)b.setAttribute('aria-pressed',String(b.dataset.format===t.id));
    populate();
    const scale=Math.min(1,1440/Math.max(t.w,t.h));
    preview.width=Math.round(t.w*scale);preview.height=Math.round(t.h*scale);
    preview.setAttribute('aria-label',t.name+' 預覽');
    message.textContent='正在載入版型…';
    try{
      const img=await projectImage(t.bgImgDataUrl||t.bgImgUrl);
      if(ticket!==revision||!form.open)return;
      picture=img;refresh();
    }catch{
      if(ticket===revision)message.textContent='底圖載入失敗，請重新開啟版型。';
    }
  }
  // 尺寸與主編輯器共用換行規則。維持中心基準，過長時停止套用，不裁掉文字。
  function fit(ctx,o,value){
    const single=o.h<o.size*2.7,minimum=Math.max(14,Math.floor(o.size*(single ? .38 : .68)));
    for(let size=o.size;size>=minimum;size--){
      ctx.font=o.weight+' '+size+'px '+_txtFontStack(o.fontFamily);
      const lines=single?[value]:_wrapCanvasLines(ctx,value,o.w*.98);
      const height=lines.length*size*1.4;
      if(height>o.h+0.6||lines.some(l=>ctx.measureText(l).width>o.w*.99))continue;
      const y=o.y+(single?Math.max(0,(o.h-height)/2):0);
      return {...o,text:lines.join('\n'),size,y,h:o.y+o.h-y};
    }
    return null;
  }
  function refresh(){
    if(!form.open||!picture)return;
    const t=template,ctx=preview.getContext('2d');
    ctx.setTransform(preview.width/t.w,0,0,preview.height/t.h,0,0);
    ctx.fillStyle=t.bg;ctx.fillRect(0,0,t.w,t.h);
    ctx.drawImage(picture,t.bgOffsetX||0,t.bgOffsetY||0,picture.naturalWidth*(t.bgScale||1),picture.naturalHeight*(t.bgScale||1));
    let problem='',smaller=false;
    const objs=[];
    for(const [i,field] of Array.from(fields.querySelectorAll('[data-field]')).entries()){
      const obj=t.objs[i];
      const value=field.value.trimEnd();
      field.removeAttribute('aria-invalid');
      if(!value.trim())continue;
      const placed=value.length<=1200&&fit(ctx,obj,prefix(obj)+value);
      if(!placed){
        field.setAttribute('aria-invalid','true');
        if(!problem)problem='「'+obj.fieldLabel+'」太長，請縮短後再套用。';
        continue;
      }
      objs.push(placed);
      if(placed.size<obj.size)smaller=true;
      ctx.fillStyle=placed.color;ctx.textAlign=placed.align;ctx.textBaseline='top';
      const x=placed.x+(placed.align==='center'?placed.w/2:placed.align==='right'?placed.w:0);
      placed.text.split('\n').forEach((line,row)=>ctx.fillText(line,x,placed.y+placed.size*(.2+1.4*row)));
    }
    if(!problem&&!objs.length)problem='請至少填寫一個欄位。';
    message.textContent=problem||(smaller?'已依文字長度縮小字級，請確認預覽。':'不需要的欄位可留白。');
    message.classList.toggle('invalid',!!problem);
    output=problem?null:{...t,objs};
    apply.disabled=!output||busy;
  }
  fields.oninput=()=>{
    memories.set(family(template),new Map(Array.from(fields.querySelectorAll('[data-field]'),x=>[x.dataset.field,x.value])));
    refresh();
  };
  byId('layout-reset').onclick=()=>{memories.delete(family(template));populate();refresh()};
  byId('layout-close').onclick=()=>form.close();
  form.addEventListener('keydown',e=>e.stopPropagation());
  form.addEventListener('close',()=>{if(form.open)return;revision++;picture=null;output=null;fields.replaceChildren();preview.width=1});
  document.fonts?.addEventListener('loadingdone',refresh);
  form.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    if(!output||busy)return;
    const next=output;
    busy=true;apply.disabled=true;
    try{
      const ok=fromHome?await startFromTemplate(next):await applyTemplateObj(next);
      if(ok)form.close();
    }finally{busy=false;apply.disabled=!output}
  };
  function openLinked(){
    const id=new URLSearchParams(location.search).get('layout');
    if(!id)return;
    const t=Object.values(lists()).flat().find(item=>item.id===id&&canFill(item));
    if(t)launch(t,true);
  }
  return {init,render,groupFor,launch,openLinked};
})();
function initTplCategories(){layoutCatalog.init()}
function renderTemplates(){layoutCatalog.render()}
