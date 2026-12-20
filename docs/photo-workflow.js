// 圖片編輯、批次浮水印、拼貼共用的操作提示。沿用原本的選檔、預覽及匯出流程。
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const within=(id,selector)=>get(id).querySelector(selector);
  const all=(id,selector)=>get(id).querySelectorAll(selector);
  function observe(ids,fn,options={childList:true}){
    const observer=new MutationObserver(fn);
    ids.forEach(id=>observer.observe(get(id),options));
  }
  function label(el,value){if(el.textContent!==value)el.textContent=value}
  function status(id){
    const p=document.createElement('p');
    p.id=id;p.setAttribute('role','status');
    return p;
  }
  function picker(id,input,text){
    const b=document.createElement('button');
    b.type='button';b.id=id;b.className='btn';b.textContent=text;
    b.addEventListener('click',()=>get(input).click());
    return b;
  }
  function makeButton(el,name,pressed){
    el.tabIndex=0;el.setAttribute('role','button');
    el.setAttribute('aria-label',name);
    if(pressed!==undefined)el.setAttribute('aria-pressed',String(pressed));
  }
  for(const id of ['logo-slots','cl-controls']){
    get(id).addEventListener('keydown',e=>{
      if(!e.target.matches('[role="button"]')||!['Enter',' '].includes(e.key))return;
      e.preventDefault();
      e.target.click();
    });
  }

  // 修圖。單張與批次各自對應原始選檔器，避免單張載入流程吃掉其他檔案。
  const single=get('ie-mobile-open');
  single.after(picker('ie-open-batch','ie-batch-inp','一次選多張'));
  get('ie-tools-nav').setAttribute('role','navigation');
  within('ie-zoom-bar','[onclick="ieZm(-1)"]').setAttribute('aria-label','縮小圖片');
  within('ie-zoom-bar','[onclick="ieZm(1)"]').setAttribute('aria-label','放大圖片');
  const batchActions=all('pg-ie','button[onclick="ieBatchClear()"],button[onclick="ieBatchApply()"],button[onclick="ieBatchToWM()"]');
  function editorState(){
    const pending=get('ie-to-poster').disabled;
    const empty=!IE.batchImgs.length;
    get('pg-ie').classList.toggle('no-batch',empty);
    for(const b of batchActions)b.disabled=empty||pending;
    for(const b of all('ie-controls','[onclick^="ieDownload"]'))b.disabled=!IE.origCanvas||pending;
  }
  observe(['ie-batch-count'],editorState);
  observe(['ie-to-poster'],editorState,{attributes:true,attributeFilter:['disabled','hidden']});
  editorState();

  // 浮水印。空白時保留原始預覽容器寬度，供 refreshWmPreview 在照片載入後直接繪製。
  const start=document.createElement('div');
  start.id='wm-start';
  const title=document.createElement('h2'), hint=document.createElement('p');
  title.textContent='替照片加上 Logo';
  hint.textContent='可以一次選多張照片，再逐張檢查浮水印的位置。';
  const icon=within('ie-upload-hint','svg').cloneNode(true);
  icon.setAttribute('aria-hidden','true');
  start.append(icon,title,picker('wm-open-photos','wmImgInp','選取照片'),hint);
  get('wm-mobile-preview').append(start);
  const direct=within('pg-wm','[onclick="handleDl()"]');
  const preview=within('pg-wm','[onclick="previewAll()"]');
  const clear=within('pg-wm','[onclick="clearWmImgs()"]');
  const output=direct.closest('.sec'), step=status('wm-next-step');
  output.id='wm-export-area';
  output.prepend(step);
  get('pg-wm').append(output);
  direct.id='wm-download';preview.id='wm-preview-all';
  const downloadLabel=document.createElement('span');
  direct.replaceChildren(direct.querySelector('svg'),downloadLabel);
  const waiting=new WeakSet();
  function watermarkState(){
    const {imgs,logos}=S.wm;
    const count=imgs.length,active=logos.filter(slot=>slot.imgEl);
    // 從批次修圖送來的圖片可能仍在解碼。避免已啟用的下載鍵產生空白檔案。
    let loading=false,failed=false;
    for(const {imgEl} of imgs){
      if(imgEl.complete){if(!imgEl.naturalWidth)failed=true;continue}
      loading=true;
      if(waiting.has(imgEl))continue;
      waiting.add(imgEl);
      imgEl.addEventListener('load',watermarkState,{once:true});
      imgEl.addEventListener('error',watermarkState,{once:true});
    }
    let issue='';
    if(!count)issue=active.length?'請選取要加上 Logo 的照片。':'先選取照片，再從清單選擇 Logo。';
    else if(loading)issue='正在讀取照片…';
    else if(failed)issue='有照片無法讀取，請清除後重新選取。';
    else if(!active.length)issue='請選擇光田 Logo 或自行上傳。';
    else if(!active.some(slot=>slot.opacity>0&&slot.sizeRatio>0))issue='浮水印未顯示，請調高寬度或透明度。';
    clear.disabled=!count;
    preview.disabled=direct.disabled=!!issue;
    label(downloadLabel,count>1?'打包下載 '+count+' 張':count?'下載照片':'下載');
    label(step,issue||'已選 '+count+' 張照片，套用 '+active.length+' 個 Logo。');
  }
  const positions=['左上','中上','右上','左下','中下','右下'];
  const seen=new WeakSet();
  function logoChoices(){
    for(const slot of S.wm.logos){
      if(!seen.has(slot)){
        seen.add(slot);
        if(!slot.imgEl&&!slot._open){expandSlot(slot.id);return}
      }
      const wrap=get('slot'+slot.id);
      if(!wrap) continue;
      const name=wrap.querySelector('.slot-name');
      if(!slot.imgEl)label(name,'選擇或上傳 Logo');
      makeButton(name,name.textContent);
      name.setAttribute('aria-expanded',String(!!slot._open));
      wrap.querySelector('.layer-del').setAttribute('aria-label','移除 Logo '+slot.name);
      wrap.querySelectorAll('[onclick^="loadPresetLogo"]').forEach(el=>makeButton(el,el.title,slot.name===el.title));
      wrap.querySelectorAll('.pc[onclick]').forEach((el,i)=>makeButton(el,positions[i],el.classList.contains('on')));
      for(const row of wrap.querySelectorAll('.inp-row')){
        const text=row.querySelector('.inp-label')?.textContent;
        if(text)row.querySelectorAll('input').forEach(input=>input.setAttribute('aria-label',text));
      }
    }
    watermarkState();
  }
  observe(['wm-count'],watermarkState);
  observe(['logo-slots'],logoChoices);
  get('logo-slots').addEventListener('input',watermarkState);
  logoChoices();

  // 拼貼與證件照。以畫布上已解碼的照片計數，排隊中或讀取中的檔案不算完成。
  const summary=status('cl-workflow-status');
  get('cl-actions').after(summary);
  const select=within('cl-actions','button:first-child');
  const zoom=all('cl-actions','[onclick^="Collage.zoomPhoto"]');
  const exports=all('cl-controls','[onclick="Collage.exportPNG()"]');
  const replace=within('cl-controls','[onclick="Collage.replaceSelCell()"]');
  const portraitTools=all('cl-controls','[onclick="Collage.autoAlignHead()"],#cl-align-btn,[onclick="Collage.exportSingle()"]');
  const ready=img=>!!img?.naturalWidth;
  function collageState(){
    if(!Collage.inited)return;
    const {mode,cells,sel,idImg,pending}=Collage;
    const portrait=mode==='idphoto',selected=ready(cells[sel]?.img);
    const filled=cells.filter(c=>ready(c.img)).length;
    const loading=!portrait&&cells.some(c=>c.img&&!ready(c.img));
    let canExport=portrait?ready(idImg):filled>0&&!loading;
    let text;
    if(portrait){
      const grid=Collage._idGrid(),capacity=grid.cols*grid.rows;
      if(grid.ox<0||grid.oy<0){
        text='證件照超出相紙，請縮小照片尺寸或換大張相紙。';
        canExport=false;
      }else if(!ready(idImg))text='選取一張大頭照，可排 '+capacity+' 張。';
      else if(Collage.copies>capacity)text='這張相紙最多可排 '+capacity+' 張，超過的份數不會匯出。';
      else text='排入 '+(Collage.copies>0?Math.ceil(Collage.copies):capacity)+' 張，拖曳照片可調整位置。';
    }else if(loading) text='正在讀取照片…';
    else if(!filled)text='可一次選多張，或點畫布的「＋」逐格加入。';
    else if(pending.length)text='已排 '+filled+' 張，另有 '+pending.length+' 張待排。';
    else if(filled<cells.length)text='已填 '+filled+' / '+cells.length+' 格，空格會保留淺灰底。';
    else text=selected?'已選第 '+(sel+1)+' 格，可拖曳移動或縮放照片。':'已填滿 '+filled+' 格。點選照片可調整位置與大小。';
    label(summary,text);
    label(select,portrait?(ready(idImg)?'更換大頭照':'選取大頭照'):(filled?'加入照片':'選取照片'));
    for(const b of exports)b.disabled=!canExport;
    for(const b of zoom)b.disabled=portrait?!ready(idImg):!selected;
    for(const b of portraitTools)b.disabled=!ready(idImg);
    replace.disabled=sel<0||!cells[sel];
    get('cl-guide').checked=Collage.headGuide;
    get('cl-mode-id').setAttribute('aria-pressed',String(portrait));
    get('cl-mode-collage').setAttribute('aria-pressed',String(!portrait));
  }
  function collageChoices(){
    all('cl-controls','.cl-chip,.cl-lay').forEach(el=>{
      const tile=el.classList.contains('cl-lay');
      const n=Array.prototype.indexOf.call(el.parentElement.children,el);
      if(el.parentElement.id==='cl-id-sizes'){
        const preset=Collage.ID_SIZES[n];
        el.classList.toggle('on',preset.w===Collage.idW_cm&&preset.h===Collage.idH_cm);
      }
      makeButton(el,tile?'拼貼版面 '+(n+1):el.textContent,el.classList.contains('on'));
    });
    all('cl-count','.cl-num').forEach(el=>el.setAttribute('aria-pressed',String(el.classList.contains('on'))));
  }
  observe(['cl-canvas'],collageState,{attributes:true,attributeFilter:['width','height']});
  observe(['cl-layouts','cl-id-sizes','cl-paper','cl-size-presets'],collageChoices);
  get('cl-controls').addEventListener('click',collageChoices);
  collageState();collageChoices();
})();
