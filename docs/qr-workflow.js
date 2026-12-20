// 保留六種原表單及其事件，僅調整操作順序、標籤和預覽狀態。
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const page=get('pg-qr'), fields=get('qr-fields'), preview=get('qr-preview-box');
  if(!page||page.classList.contains('qr-workflow'))return;
  const make=(tag,id,value)=>{
    const node=document.createElement(tag);
    node.id=id;
    if(value)node.textContent=value;
    return node;
  };
  const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
  const types=[...page.querySelectorAll('.qr-type-btn')];
  const typeGroup=types[0].parentElement;
  typeGroup.id='qr-types';
  typeGroup.setAttribute('role','group');
  typeGroup.setAttribute('aria-label','QR 碼類型');
  get('qrt-sms').lastChild.textContent='簡訊';
  const url=get('qri-url');
  url.inputMode='url';
  url.autocapitalize='off';
  url.spellcheck=false;
  url.placeholder='https://…';
  const urlHelp=make('p','qr-url-help','貼上活動報名表或網頁的完整網址，需包含 https:// 或 http://。');
  url.after(urlHelp);
  url.setAttribute('aria-describedby','qr-url-help qr-info');

  // 使用原有欄位。數值步進器、顏色同步與載入標誌時的下載保護仍交由編碼模組控制。
  function options(id,title,label){
    const details=make('details',id);
    const summary=document.createElement('summary');
    const value=make('span',id+'-value');
    summary.append(document.createTextNode(label),value);
    const group=document.createElement('div');
    details.append(summary,group);
    title.before(details);
    while(title.nextElementSibling&&!title.nextElementSibling.classList.contains('qr-sec-title')){
      group.append(title.nextElementSibling);
    }
    title.remove();
    return value;
  }
  const size=get('qr-size');
  const styleValue=options('qr-appearance',size.closest('.inp-row').previousElementSibling,'尺寸、配色與留白');
  const logoInput=get('qr-logo-inp');
  const logoValue=options('qr-branding',logoInput.previousElementSibling.previousElementSibling,'中央 Logo');
  const logoStatus=get('qr-logo-status');
  const logoButtons=logoInput.previousElementSibling;
  logoButtons.id='qr-logo-choices';
  const [upload,preset,remove]=logoButtons.querySelectorAll('button');
  upload.lastChild.textContent='上傳圖片';
  preset.textContent='光田 Logo';
  remove.setAttribute('aria-label','移除中央 Logo');
  get('qr-margin').closest('.inp-row').querySelector('.inp-label').textContent='周圍留白';
  get('qr-preview-img').title='預覽會依螢幕縮放。請確認周圍留白並用手機試掃。';
  for(const [id,name] of Object.entries({
    'qri-text':'文字內容','qri-email':'電子郵件','qri-email-sub':'郵件主旨（選填）','qri-phone':'電話號碼',
    'qri-sms-phone':'簡訊號碼','qri-sms-msg':'簡訊內容（選填）','qri-wifi-ssid':'網路名稱',
    'qri-wifi-pass':'無線網路密碼','qri-wifi-enc':'加密方式','qr-size':'輸出邊長（像素）',
    'qr-color':'前景色','qr-color-hex':'前景色碼','qr-bg':'背景色','qr-bg-hex':'背景色碼',
    'qr-ecl':'容錯率','qr-margin':'周圍留白（模組）','qr-logo-size':'Logo 寬度（百分比）'
  }))get(id).setAttribute('aria-label',name);
  function labelSteppers(){
    fields.querySelectorAll('.stp input').forEach(number=>{
      const range=number.closest('.stp').previousElementSibling;
      if(range?.getAttribute('aria-label'))number.setAttribute('aria-label',range.getAttribute('aria-label'));
    });
  }
  if(document.readyState==='complete')labelSteppers();
  else window.addEventListener('load',labelSteppers,{once:true});

  // 下載只保留一組按鈕，預覽、訊息與下載共用同一張卡片。
  const header=preview.firstElementChild;
  header.id='qr-preview-header';
  const state=make('span','qr-preview-state');
  const actions=get('qr-export'),info=get('qr-info');
  const target=get('qr-target'),png=get('qr-download-png');
  const retry=actions.querySelector('button');
  retry.id='qr-retry';retry.textContent='重新產生';
  header.append(state,retry);
  const meta=make('div','qr-preview-meta');
  meta.append(target,info);
  const formatHelp=make('p','qr-format-help','PNG 適合簡報與社群貼文，SVG 適合放大印刷。');
  actions.append(formatHelp);
  preview.append(meta,actions);
  const placeholder=get('qr-placeholder').querySelector('div');
  const phases={empty:'待輸入',busy:'產生中',ready:'可下載',error:'請檢查'};
  function update(){
    const message=info.textContent;
    const busy=get('qr-loading').style.display==='flex'||message.startsWith('正在載入');
    const error=/無法產生|載入失敗|請確認輸入內容/.test(message);
    const phase=!png.disabled?'ready':busy?'busy':error?'error':'empty';
    page.dataset.qrPhase=phase;
    text(state,phases[phase]);
    retry.hidden=phase!=='error';
    preview.setAttribute('aria-busy',String(phase==='busy'));
    for(const type of types)type.setAttribute('aria-pressed',String(type.classList.contains('on')));
    const isUrl=get('qrt-url').classList.contains('on');
    text(placeholder,phase==='error'?'修正設定後自動更新':isUrl?'貼上網址後自動預覽':'輸入內容後自動預覽');
    url.setAttribute('aria-invalid',String(isUrl&&error&&message.includes('完整網址')));
    text(styleValue,size.value+' px');
    const logo=logoStatus.textContent;
    remove.disabled=logo==='未選擇 Logo';
    text(logoValue,remove.disabled?'未加入':logo.includes('失敗')?'未載入':logo.startsWith('正在')?'載入中':'已加入');
  }
  const updates=new MutationObserver(update);
  for(const el of [info,logoStatus])updates.observe(el,{childList:true});
  updates.observe(png,{attributes:true,attributeFilter:['disabled']});
  size.addEventListener('input',update);
  page.classList.add('qr-workflow');
  update();
})();
