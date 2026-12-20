// 共用填表、預覽、頁序及下載。資料僅留於本頁記憶體，切換公版不寫入海報或瀏覽器草稿。
(() => {
  'use strict';
  const get=id=>document.getElementById('kp-'+id);
  const dialog=get('print'),canvas=get('canvas'),fields=get('fields');
  const card=window.officeCard, eventTools=window.officeEvent, pdf=window.officePDF;
  const tent=eventTools.tentLayout;
  const roster={mode:'single',name:'',dept:'',title:'',list:'',event:''};
  const values={
    card:{name:'',english:'',dept:'',title:'',phone:'',ext:'',mail:'',address:'',style:'classic',marks:false},
    tent:{style:'classic'}, badge:{style:'classic'}
  };
  const styles=[['classic','寧靜靛'],['jade','沉穩綠']];
  const types={
    card:{name:'名片',draft:card.layout.draft,capacity:1,styles,
      size:card.layout.w+' × '+card.layout.h+' mm · CMYK',
      guide:'測試版，待套用正式名片。暫用 '+card.layout.w+' × '+card.layout.h+' mm，四邊各加 '+card.layout.bleed+' mm 出血。',
      help:'名片使用 CMYK 向量 PDF，文字已轉外框。請等正式版型與印刷廠規格確認後再送印。',
      caption:'虛線為裁切位置，只在預覽顯示。螢幕色彩僅供參考。'},
    tent:{name:'三角桌牌',draft:tent.draft,capacity:1,styles,size:'A4 直式 · 每頁 1 張',
      guide:'試摺版，待套用正式桌牌。暫用每面 '+tent.width+' × '+tent.faceHeight+' mm，兩面方向相反，摺起後都能正讀。',
      help:tent.steps.join(' '),caption:'單面彩色列印，選實際大小 100%。底座校正線應為 100 mm。'},
    badge:{name:'活動識別證',capacity:eventTools.capacity,styles,size:'A4 直式 · 每頁 8 張',
      guide:'成品 90 × 60 mm。選「貼上名單」可和三角桌牌共用姓名、單位及職稱。',
      help:'每頁 2 欄、4 列，超過 8 人自動分頁。請先核對識別證套內尺寸，再沿四角裁切標記裁下。',
      caption:'單面彩色列印，請選實際大小 100%。'},
  };
  let kind='card',page=0,revision=0,timer=null,plan=null,working=false,imagesPromise,fontScript;
  const shared=()=>kind==='tent'||kind==='badge';
  const msg=e=>e instanceof Error?e.message:String(e);
  function showError(message=''){
    get('alert').textContent=message;
    get('private').hidden=!!message;
  }
  function input(key,label,placeholder,options={}){
    const wrap=document.createElement('label'),span=document.createElement('span');
    const state=options.shared?roster:values[kind];
    const control=document.createElement(options.items?'select':options.list?'textarea':'input');
    wrap.className='kp-field'+(options.half?'':' kp-wide');
    span.textContent=label;
    control.id='kp-'+key;control.name=key;control.autocomplete='off';control.spellcheck=false;
    if(options.items)for(const [value,text] of options.items)control.add(new Option(text,value));
    else if(options.check)control.type='checkbox';
    else if(options.type)control.type=options.type;
    if(options.check){
      wrap.className='kp-check kp-wide';control.checked=!!state[key];wrap.append(control,span);
    }else{
      control.value=state[key]||'';control.placeholder=placeholder||'';
      wrap.append(span,control);
    }
    control.addEventListener('input',()=>{
      state[key]=options.check?control.checked:control.value;
      page=0;
      if(key==='mode'){form();get('mode').focus()}
      refresh();
    });
    fields.append(wrap);
  }
  function form(){
    const spec=types[kind];
    get('guide').textContent=spec.guide;get('guide').classList.toggle('draft',!!spec.draft);
    get('caption').textContent=spec.caption;get('help').textContent=spec.help;get('size').textContent=spec.size;
    fields.replaceChildren();
    if(kind==='card'){
      input('name','姓名（必填）','請輸入姓名',{half:true});
      input('english','英文姓名','選填',{half:true});
      input('dept','單位','科別或部門',{half:true});input('title','職稱','選填',{half:true});
      input('phone','電話','含區碼',{half:true,type:'tel'});input('ext','分機','選填',{half:true,type:'tel'});
      input('mail','電子信箱','選填',{type:'email'});input('address','地址','選填');
    }else if(shared()){
      input('event','活動名稱','選填，例如院務會議',{shared:true});
      input('mode','人員資料','',{shared:true,items:[['single','單人填寫'],['list','貼上名單（Excel）']]});
      if(roster.mode==='list'){
        input('list','名單（每列一人）','姓名　單位　職稱',{list:true,shared:true});
        const note=document.createElement('p');note.className='kp-wide';
        note.textContent='依序從 Excel 複製「姓名、單位、職稱」三欄，或每行貼一個姓名。支援 Tab 或逗號分隔，最多 50 人。';
        fields.append(note);
      }else{
        input('name','姓名（必填）','請輸入姓名',{shared:true});
        input('dept','單位','選填',{shared:true,half:true});
        input('title','職稱','選填',{shared:true,half:true});
      }
    }
    input('style','配色','',{items:spec.styles});
    if(kind==='card')input('marks','在出血區外加裁切標記','',{check:true});
  }

  // 僅解析文字，不執行試算表公式。保留空欄，以免職稱錯位。
  function parseList(text){
    const result=[];
    for(const [i,line] of text.replace(/\r\n?/g,'\n').split('\n').entries()){
      if(!line.trim())continue;
      const parts=line.split(line.includes('\t')?'\t':/[,，]/).map(s=>s.trim());
      const [name,dept='',title='']=parts;
      if(!result.length&&name==='姓名'&&(!dept||['部門','單位','科別'].includes(dept)))continue;
      if(!name||parts.slice(3).some(Boolean))throw new Error('名單第 '+(i+1)+' 列請依序填姓名、單位、職稱。');
      result.push({name,dept,title});
    }
    if(result.length>50)throw new Error('一次最多 50 人，請分批貼上。');
    return result;
  }
  function current(){
    const spec=types[kind],v=values[kind];
    const list=shared()&&roster.mode==='list';
    const source=shared()?roster:v;
    let people=list?parseList(roster.list):[Object.fromEntries(Object.entries(source).map(([k,val])=>[k,typeof val==='string'?val.trim():val]))];
    const empty=(!people.length||!people[0].name);
    if(empty)people=[{...people[0],name:'姓名'}];
    if(kind==='card'&&v.mail.trim()&&!get('mail').validity.valid)throw new Error('請確認電子信箱格式。');
    const options={style:v.style,marks:v.marks,event:(source.event||'').trim()};
    return {kind,spec,people,options,empty,count:Math.ceil(people.length/spec.capacity)};
  }
  function image(src){
    const img=new Image();
    img.src=src;return img.decode().then(()=>img);
  }
  function images(){
    if(!imagesPromise)imagesPromise=Promise.all([image('./logos/logo-h-normal.png'),image('./logos/logo-solo.png')])
      .then(([logo,solo])=>({logo,solo})).catch(()=>{imagesPromise=null;throw new Error('無法讀取 Logo，請重新開啟列印工具。')});
    return imagesPromise;
  }
  function loadFontEngine(){
    if(window.opentype)return Promise.resolve();
    if(!fontScript)fontScript=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='./print-assets/opentype-1.3.4.min.js';
      s.onload=resolve;s.onerror=()=>{fontScript=null;reject(new Error('字型模組暫時無法使用。'))};
      document.head.append(s);
    });
    return fontScript;
  }
  function drawOffice(ctx,job,n){
    const {kind:type,options,people,spec}=job;
    if(type==='tent')eventTools.drawTent(ctx,people[n],options);
    else if(type==='badge')eventTools.drawBadges(ctx,people.slice(n*spec.capacity,(n+1)*spec.capacity),options);
    else throw new Error('此格式不適用於辦公室彩印。');
  }
  function nav(total){
    get('count').textContent=(page+1)+' / '+total;
    for(const id of ['count','next','prev'])get(id).hidden=total<=1;
    get('next').disabled=page>=total-1;get('prev').disabled=page===0;
  }
  function refresh(){
    const ticket=++revision;
    clearTimeout(timer);plan=null;showError();nav(1);
    canvas.hidden=true;get('state').hidden=false;get('state').textContent=kind==='card'?'準備向量字型與 Logo…':'準備列印預覽…';
    get('download').disabled=true;
    get('download').textContent=types[kind].draft?'下載測試 PDF':'下載 PDF';
    timer=setTimeout(async()=>{
      try{
        const job=current();
        page=Math.min(page,job.count-1);nav(job.count);
        if(kind==='card'){
          await loadFontEngine();
          const fonts=await card.assets();
          if(ticket!==revision)return;
          job.scene=card.create(job.people[0],job.options,fonts);
          card.preview(canvas,job.scene);
        }else{
          const art=await images();
          if(ticket!==revision)return;
          Object.assign(job.options,art);
          const paint=()=>{
            canvas.width=1176;canvas.height=1663;
            const ctx=canvas.getContext('2d');
            ctx.setTransform(canvas.width/210,0,0,canvas.height/297,0,0);
            drawOffice(ctx,job,page);
          };
          paint();
          await document.fonts.ready;
          if(ticket!==revision)return;
          paint();
        }
        canvas.hidden=false;get('state').hidden=true;
        if(job.empty)showError(shared()&&roster.mode==='list'?'貼上名單後即可下載。':'填寫姓名後即可下載。');
        else{
          plan=job;
          get('download').disabled=false;
          if(job.count>1)get('download').textContent=(job.spec.draft?'下載測試 PDF':'下載 PDF')+'（'+job.count+' 頁）';
        }
      }catch(e){
        if(ticket!==revision)return;
        const reason=msg(e);
        showError(reason);get('state').textContent='預覽暫停，請檢查輸入內容。';
      }
    },95);
  }
  function zoom(on){
    dialog.classList.toggle('zoomed',on);
    get('zoom').textContent=on?'返回填寫':'放大預覽';
    get('zoom').setAttribute('aria-pressed',String(on));
    dialog.querySelector('.kp-main').scrollTop=0;
  }
  function open(type){
    if(working || officeEnvelope.busy)return;
    if(kind==='envelope')officeEnvelope.exit();
    kind=type;page=0;zoom(false);
    for(const b of dialog.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===type));
    ++revision;clearTimeout(timer);plan=null;
    dialog.dataset.kind=kind;
    if(!dialog.open)dialog.showModal();
    if(kind==='envelope'){
      showError();nav(1);
      officeEnvelope.enter();
      return;
    }
    form();
    dialog.querySelector('.kp-form').scrollTop=0;
    refresh();
  }
  function clear(){
    if(kind==='envelope')return officeEnvelope.clear();
    const group=shared()?roster:values[kind];
    if(!confirm(shared()?'清空桌牌和識別證共用的人員資料與名單？':'清空這份表單的輸入資料？'))return;
    for(const key of Object.keys(group))if(!['mode','style','marks'].includes(key))group[key]='';
    open(kind);
  }
  async function download(){
    if(kind==='envelope')return officeEnvelope.download();
    if(working||!plan)return;
    const job=plan;
    working=true;showError();
    const controls=[...dialog.querySelectorAll('button,input,textarea,select')].filter(el=>!el.disabled);
    controls.forEach(el=>el.disabled=true);
    const button=get('download'),old=button.textContent;
    try{
      const blob=job.kind==='card'?pdf.card(job.scene):await pdf.office(job.count,
        (ctx,n)=>drawOffice(ctx,job,n),(n,total)=>button.textContent='製作中 '+n+' / '+total);
      const a=document.createElement('a');
      a.download='光田_'+job.spec.name+(job.spec.draft?'_版型測試':'')+(job.kind==='card'?'_CMYK':'_A4')+'.pdf';
      a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch(e){showError(msg(e))}
    finally{working=false;controls.forEach(el=>el.disabled=false);button.textContent=old}
  }
  for(const b of document.querySelectorAll('#pg-home [data-print]'))b.onclick=()=>open(b.dataset.print);
  for(const b of dialog.querySelectorAll('[data-kind]'))b.onclick=()=>open(b.dataset.kind);
  get('close').onclick=()=>dialog.close();
  dialog.addEventListener('cancel',e=>{if(working||officeEnvelope.busy)e.preventDefault()});
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    revision++;clearTimeout(timer);plan=null;
    if(kind==='envelope')officeEnvelope.exit();
  });
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  get('prev').onclick=()=>{page--;refresh()};
  get('next').onclick=()=>{page++;refresh()};
  get('zoom').onclick=()=>zoom(!dialog.classList.contains('zoomed'));
  get('reset').onclick=clear;
  get('download').onclick=download;
})();
