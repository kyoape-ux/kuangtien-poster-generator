// 現成紅包袋與信封。物件中心以紙面左上角為原點，單位 mm，旋轉在輸出時統一套用。
(() => {
  'use strict';
  const kp=id=>document.getElementById('kp-'+id), env=id=>document.getElementById('env-'+id);
  const dialog=kp('print'), canvas=kp('canvas'), fields=kp('fields');
  const privacyText=kp('private').textContent;
  const presets={
    red:['紅包袋',88,178],red90:['紅包袋',90,180],short:['紅包袋',90,170],
    dl:['DL 信封',220,110],c5:['C5 信封',229,162],c6:['C6 信封',162,114]
  };
  const round=v=>Math.round(v*10)/10;
  const inside=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
  const textAt=(x,y)=>({type:'text',value:'',pt:24,color:'#161616',font:'sans',vertical:true,bold:false,x,y});
  const fresh=()=>({preset:'red',w:88,h:178,angle:0,layers:[textAt(44,89)],active:0});
  let model=fresh(), listeners, drag, scene, busy=false, loading=false, loadId=0;
  const selected=()=>model.layers[model.active];
  const measure=document.createElement('canvas').getContext('2d');
  const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-Hant',{granularity:'grapheme'}):null;
  const characters=s=>graphemes?Array.from(graphemes.segment(s),v=>v.segment):Array.from(s);
  const families={
    sans:'"PingFang TC","Microsoft JhengHei","Noto Sans CJK TC",sans-serif',
    serif:'"Songti TC","PMingLiU","Noto Serif CJK TC",serif'
  };
  const markup=[
    '<div class="env-row env-sizes"><label class="kp-field">紙張尺寸（寬 × 高，mm）<select id="env-preset"></select></label>',
    '<label class="kp-field">進紙方向<select id="env-rotation"><option value="0">原方向</option><option value="90">向右 90°</option><option value="180">倒轉 180°</option><option value="270">向左 90°</option></select></label></div>',
    '<div class="env-row" id="env-custom"><label class="kp-field">寬度（mm）<input type="number" min="40" max="360" step=".1" id="env-width"></label>',
    '<label class="kp-field">高度（mm）<input type="number" min="40" max="360" step=".1" id="env-height"></label></div>',
    '<div class="env-row env-add"><button id="env-add-text">＋ 新增文字</button><button id="env-upload">＋ 加入圖片</button>',
    '<input type="file" id="env-file" accept="image/png,image/jpeg,image/webp" hidden></div>',
    '<div class="env-row env-stack" id="env-stack"><select id="env-layer" aria-label="選取圖文"></select><button id="env-front">移至最上層</button><button id="env-remove">刪除</button></div>',
    '<div id="env-writing"><label class="kp-field">套印文字<textarea id="env-text" rows="2" placeholder="輸入收件人、地址或祝福語，可換行" maxlength="600" spellcheck="false" autocomplete="off"></textarea></label>',
    '<div class="env-row env-type"><label class="kp-field">字型<select id="env-font"><option value="sans">黑體</option><option value="serif">明體</option></select></label>',
    '<label class="kp-field">字級（pt）<input type="number" id="env-pt" min="5" max="180" step=".5"></label>',
    '<label class="kp-field">排列<select id="env-dir"><option value="v">直排</option><option value="h">橫排</option></select></label></div>',
    '<div class="env-inline"><label class="kp-check"><input type="color" id="env-color"> 文字顏色</label><label class="kp-check"><input id="env-bold" type="checkbox"> 粗體</label></div></div>',
    '<div class="env-row" id="env-picture"><label class="kp-field">圖片寬度（mm）<input type="number" id="env-img-width" min="1" max="360" step=".1"></label>',
    '<p id="env-image-size"></p></div>',
    '<div id="env-position"><div class="env-row env-coords"><label class="kp-field">中心 X（mm）<input type="number" step=".1" id="env-x"></label>',
    '<label class="kp-field">中心 Y（mm）<input type="number" step=".1" id="env-y"></label><button id="env-center">置中</button></div>',
    '<p>原稿左上角為零點。可拖曳圖文，用方向鍵微調。</p></div>'
  ].join('');

  function notice(message=''){
    kp('alert').textContent=message;
    kp('private').hidden=!!message;
  }
  function setPosition(){
    env('x').value=selected().x;
    env('y').value=selected().y;
  }
  function description(layer,i){
    const label=layer.type==='image'?'圖片':layer.value.trim().slice(0,18)||'空白文字';
    return (i+1)+' · '+label;
  }
  function edit(i){
    model.active=i;
    const obj=selected(), text=obj.type==='text';
    env('layer').replaceChildren(...model.layers.map((l,n)=>new Option(description(l,n),String(n))));
    env('layer').value=String(i);
    env('stack').hidden=model.layers.length===1 && text;
    env('front').hidden=model.layers.length===1;
    env('front').disabled=i===model.layers.length-1;
    env('writing').hidden=!text;
    env('picture').hidden=text;
    if(text){
      env('text').value=obj.value;
      env('pt').value=obj.pt;
      env('dir').value=obj.vertical?'v':'h';
      env('font').value=obj.font;
      env('color').value=obj.color;
      env('bold').checked=obj.bold;
    }else env('img-width').value=obj.width;
    setPosition();
    update();
  }
  function panel(){
    fields.innerHTML=markup;
    for(const [key,[name,w,h]] of Object.entries(presets))env('preset').add(new Option(name+'　'+w+' × '+h,key));
    env('preset').add(new Option('自訂尺寸','custom'));
    env('preset').value=model.preset;
    env('custom').hidden=model.preset!=='custom';
    env('width').value=model.w;
    env('height').value=model.h;
    env('rotation').value=String(model.angle);
    edit(model.active);
    dialog.querySelector('.kp-form').scrollTop=0;
  }
  function resize(w,h){
    if(!inside(w,40,360)||!inside(h,40,360))return;
    if(model.w===w&&model.h===h)return;
    for(const l of model.layers){
      l.x=round(l.x*w/model.w);
      l.y=round(l.y*h/model.h);
    }
    model.w=w;model.h=h;
    setPosition();
  }
  function change(e){
    const el=e.target,obj=selected(),v=el.value,n=el.valueAsNumber;
    switch(el.id){
      case 'env-preset':
        model.preset=v;
        env('custom').hidden=v!=='custom';
        if(presets[v])resize(...presets[v].slice(1));
        env('width').value=model.w;env('height').value=model.h;
        break;
      case 'env-width':case 'env-height':
        resize(env('width').valueAsNumber,env('height').valueAsNumber);
        break;
      case 'env-rotation':model.angle=Number(v);break;
      case 'env-text':
        obj.value=v;
        env('layer').options[model.active].text=description(obj,model.active);
        break;
      case 'env-font':obj.font=v;break;
      case 'env-pt':obj.pt=n;break;
      case 'env-bold':obj.bold=el.checked;break;
      case 'env-dir':obj.vertical=v==='v';break;
      case 'env-color':obj.color=v;break;
      case 'env-img-width':obj.width=n;break;
      case 'env-x':obj.x=n;break;
      case 'env-y':obj.y=n;break;
      case 'env-layer':return edit(Number(v));
      default:return;
    }
    update();
  }
  function newPosition(forText=false){
    const {layers,w,h}=model;
    const occupied=layers.filter(l=>l.type==='image'||l.value.trim());
    const prev=scene?.items.find(o=>o.layer===selected());
    // 直排文字向左另起一欄，避免新文字接在原欄下方而重疊。
    if(forText && prev?.layer.vertical){
      const left=prev.layer.x-prev.w/2-10;
      if(left>=11)return [round(left),prev.layer.y];
    }
    const y=prev?prev.layer.y+prev.h/2+10:h/2+occupied.length*14;
    return [round(w/2),round(!occupied.length?h/2:y<=h-10?y:h*.2)];
  }
  function click(e){
    const {layers,active,w,h}=model;
    switch(e.target.id){
      case 'env-add-text':
        if(selected().type!=='text'||selected().value.trim()){
          layers.push(textAt(...newPosition(true)));
          edit(layers.length-1);
        }
        env('text').focus();
        break;
      case 'env-upload':env('file').click();break;
      case 'env-remove':
        layers.splice(active,1);
        if(!layers.length)layers.push(textAt(round(w/2),round(h/2)));
        edit(Math.min(active,layers.length-1));
        break;
      case 'env-front':layers.push(...layers.splice(active,1));edit(layers.length-1);break;
      case 'env-center':
        Object.assign(selected(),{x:round(w/2),y:round(h/2)});
        setPosition();update();break;
    }
  }
  async function addImage(file){
    if(!file||loading||busy)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))return notice('請使用 PNG、JPG 或 WebP 圖片。');
    const ticket=++loadId,url=URL.createObjectURL(file);
    loading=true;
    update();
    try{
      const img=new Image();
      img.src=url;
      await img.decode();
      if(ticket!==loadId)return;
      const ratio=img.naturalHeight/img.naturalWidth;
      if(!Number.isFinite(ratio)||ratio<=0)throw new Error();
      // 固定擷取一幀，讓動態 WebP 的預覽與列印一致。
      const source=document.createElement('canvas');
      const scale=Math.min(1,4252/Math.max(img.naturalWidth,img.naturalHeight));
      source.width=Math.max(1,Math.round(img.naturalWidth*scale));
      source.height=Math.max(1,Math.round(img.naturalHeight*scale));
      source.getContext('2d').drawImage(img,0,0,source.width,source.height);
      const width=round(Math.min(40,model.w*.6,model.h*.45/ratio));
      const [x,y]=newPosition();
      const image={type:'image',source,ratio,width,x,y:round(Math.min(y,model.h-6-width*ratio/2))};
      if(model.layers.length===1&&selected().type==='text'&&!selected().value.trim())model.layers.length=0;
      model.layers.push(image);
      loading=false;
      edit(model.layers.length-1);
    }catch{
      if(ticket!==loadId)return;
      loading=false;update();notice('圖片無法讀取，請換一張 PNG、JPG 或 WebP。');
    }finally{URL.revokeObjectURL(url)}
  }

  // 用相同的文字度量計算預覽、點選範圍、紙張邊界和實際列印。
  function geometry(layer,i){
    const {x,y}=layer;
    if(!Number.isFinite(x)||!Number.isFinite(y))throw new Error('請填寫第 '+(i+1)+' 項的中心位置。');
    if(layer.type==='image'){
      if(!inside(layer.width,1,360))throw new Error('請將圖片寬度設為 1 至 360 mm。');
      return {layer,i,w:layer.width,h:layer.width*layer.ratio};
    }
    if(!inside(layer.pt,5,180))throw new Error('請將第 '+(i+1)+' 項字級設為 5 至 180 pt。');
    if(!layer.value.trim())return null;
    const font=(layer.bold?'700':'400')+' 100px '+families[layer.font];
    const scale=layer.pt*25.4/7200;
    measure.font=font;measure.textBaseline='alphabetic';measure.textAlign='center';
    const lines=layer.value.split('\n'), runs=[];
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    function add(s,u,v){
      if(!s.trim())return;
      const m=measure.measureText(s);
      left=Math.min(left,u-m.actualBoundingBoxLeft);
      right=Math.max(right,u+m.actualBoundingBoxRight);
      top=Math.min(top,v-m.actualBoundingBoxAscent);
      bottom=Math.max(bottom,v+m.actualBoundingBoxDescent);
      runs.push({s,u,v});
    }
    lines.forEach((s,n)=>{
      if(layer.vertical)characters(s).forEach((c,j)=>add(c,-130*n,114*j));
      else add(s,0,134*n);
    });
    return {layer,i,font,scale,runs,cx:(left+right)/2,cy:(top+bottom)/2,
      w:(right-left)*scale,h:(bottom-top)*scale};
  }
  function layout(){
    const {w,h,angle,layers}=model;
    if(model.preset==='custom'&&['width','height'].some(id=>!env(id).validity.valid||!env(id).value))
      throw new Error('請輸入寬、高各 40 至 360 mm，最多一位小數。');
    const items=layers.map(geometry).filter(Boolean);
    const plan={items,w,h,angle,W:angle%180?h:w,H:angle%180?w:h};
    let edge=false;
    for(const item of items){
      const {x,y}=item.layer, gap=Math.min(x-item.w/2,y-item.h/2,w-x-item.w/2,h-y-item.h/2);
      if(gap<0){
        item.out=true;
        plan.error='第 '+(item.i+1)+' 項超出紙張，請移動或縮小圖文。';
      }
      if(gap<6)edge=true;
    }
    plan.edge=edge;
    return plan;
  }
  function paint(c,job,mode){
    const {w,h,angle,W,H,items}=job;
    const preview=mode==='preview',test=mode==='a4';
    const flip=test&&W>198, paperW=test?210:W,paperH=test?297:H;
    const density=preview?Math.min(7,1800/Math.max(w,h)):300/25.4;
    const cw=Math.round(paperW*density),ch=Math.round(paperH*density);
    if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
    const ctx=c.getContext('2d');
    if(!ctx)throw new Error('無法建立畫布，請縮小紙張或圖片。');
    ctx.save();
    ctx.setTransform(cw/paperW,0,0,ch/paperH,0,0);
    ctx.fillStyle='white';ctx.fillRect(0,0,paperW,paperH);
    ctx.translate(paperW/2,paperH/2);
    ctx.rotate((angle+(flip?90:0))*Math.PI/180);
    ctx.translate(-w/2,-h/2);
    if(test){
      ctx.strokeStyle='#818c96';ctx.lineWidth=.15;
      ctx.strokeRect(0,0,w,h);
    }
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    ctx.imageSmoothingQuality='high';
    for(const item of items){
      const {layer}=item;
      ctx.save();
      ctx.translate(layer.x,layer.y);
      if(layer.type==='image')ctx.drawImage(layer.source,-item.w/2,-item.h/2,item.w,item.h);
      else{
        ctx.scale(item.scale,item.scale);
        ctx.font=item.font;ctx.textBaseline='alphabetic';ctx.textAlign='center';
        ctx.fillStyle=layer.color;
        for(const r of item.runs)ctx.fillText(r.s,r.u-item.cx,r.v-item.cy);
      }
      ctx.restore();
    }
    if(preview&&items.length&&!job.error&&items.every(o=>o.layer.type==='image'||o.layer.color==='#ffffff')){
      // 掃描乾淨的縮圖，允許白字疊在圖上，避免全白或全透明的空稿送印。
      const rgb=ctx.getImageData(0,0,cw,ch).data;
      let blank=true;
      for(let p=0;p<rgb.length;p+=4){
        if(rgb[p]!==255||rgb[p+1]!==255||rgb[p+2]!==255){blank=false;break}
      }
      if(blank)job.error='畫面全白，請檢查文字顏色或圖片透明度。';
    }
    if(preview){
      const unit=Math.max(w,h)/430;
      ctx.setLineDash([unit*5,unit*4]);ctx.strokeStyle=job.edge?'#c37c2c':'#b6c9d4';ctx.lineWidth=unit;
      ctx.strokeRect(6,6,w-12,h-12);
      ctx.setLineDash([]);
      const a=items.find(t=>t.i===model.active);
      if(a){
        ctx.lineWidth=unit*1.4;ctx.strokeStyle=a.out?'#c03e31':'#00867b';
        const padding=unit*4;
        ctx.strokeRect(a.layer.x-a.w/2-padding,a.layer.y-a.h/2-padding,a.w+2*padding,a.h+2*padding);
      }
    }
    ctx.restore();
    return {canvas:c,w:paperW,h:paperH};
  }

  function update(){
    scene=null;
    const proof=env('proof'), print=kp('print-now'), pdf=kp('download');
    proof.disabled=print.disabled=pdf.disabled=true;
    const obj=selected();
    env('upload').disabled=loading;
    env('upload').textContent=loading?'讀取中…':'＋ 加入圖片';
    if(obj.type==='image')env('image-size').textContent=inside(obj.width,1,360)?
      '等比例高度 '+round(obj.width*obj.ratio)+' mm':'保留圖片比例';
    try{
      const job=layout();
      paint(canvas,job,'preview');
      scene=job;
      const dims=job.W+' × '+job.H+' mm';
      kp('size').textContent='紙張 '+dims;
      kp('private').textContent=job.items.length?'套印選 '+dims+'，試印選 A4。縮放 100%，取消「列印標頭和註腳」。':privacyText;
      canvas.hidden=false;kp('state').hidden=true;
      kp('caption').textContent=job.edge?'圖文距紙邊不足 6 mm，請確認印表機可印範圍。':
        '虛線為 6 mm 留邊參考。套印時只印你放入的圖文。';
      notice(job.error);
      const disabled=busy||loading||!!job.error||!job.items.length;
      print.disabled=pdf.disabled=disabled;
      const fits=(job.W<=198&&job.H<=285)||(job.W<=285&&job.H<=198);
      proof.disabled=disabled||!fits;
      proof.title=fits?'選 A4 紙張及 100% 縮放，關閉標頭和註腳，確認預覽只有一頁':'尺寸超出 A4 試印範圍';
    }catch(err){
      kp('size').textContent='檢查尺寸與圖文';
      kp('state').textContent=err.message;kp('state').hidden=false;
      canvas.hidden=true;notice(err.message);
    }
  }

  // 螢幕座標逆轉回原稿，旋轉後仍可沿指尖拖曳。
  function point(e){
    const r=canvas.getBoundingClientRect();
    const u=((e.clientX-r.left)/r.width-.5)*scene.W;
    const v=((e.clientY-r.top)/r.height-.5)*scene.H;
    const rad=scene.angle*Math.PI/180;
    return {x:scene.w/2+Math.cos(rad)*u+Math.sin(rad)*v,y:scene.h/2-Math.sin(rad)*u+Math.cos(rad)*v};
  }
  function down(e){
    if(!scene||busy||drag||e.button!==0)return;
    const {x,y}=point(e);
    const hit=[...scene.items].reverse().find(o=>Math.abs(x-o.layer.x)<=o.w/2+1&&Math.abs(y-o.layer.y)<=o.h/2+1);
    if(!hit)return;
    if(hit.i!==model.active)edit(hit.i);
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,dx:x-selected().x,dy:y-selected().y};
    e.preventDefault();
  }
  function place(x,y){
    const obj=selected();
    const item=scene.items.find(o=>o.layer===obj);
    if(!item)return;
    const clamp=(v,max,size)=>{
      const gap=Math.min(Math.ceil(size*5)/10,max/2);
      return round(Math.max(gap,Math.min(max-gap,v)));
    };
    obj.x=clamp(x,model.w,item.w);obj.y=clamp(y,model.h,item.h);
    setPosition();update();
  }
  function move(e){
    if(!scene||drag?.id!==e.pointerId||busy)return;
    const {x,y}=point(e);
    place(x-drag.dx,y-drag.dy);
  }
  function nudge(e){
    if(!scene||busy)return;
    const dir=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].indexOf(e.key);
    if(dir<0)return;
    e.preventDefault();
    const rad=dir*Math.PI/2-scene.angle*Math.PI/180;
    const step=e.shiftKey?1:.1;
    place(selected().x+step*Math.cos(rad),selected().y+step*Math.sin(rad));
  }

  // A4 試印另畫輪廓，正式列印和 PDF 只使用白底上的圖文。
  function output(mode){
    if(!listeners||busy||loading)return;
    update();
    if(!scene||kp('print-now').disabled||(mode==='a4'&&env('proof').disabled))return;
    return paint(document.createElement('canvas'),scene,mode);
  }
  function print(mode){
    try{
      const sheet=output(mode);
      if(sheet)window.officePrinter.print(sheet.canvas,sheet.w,sheet.h);
    }catch(err){notice(err.message)}
  }
  async function download(){
    let sheet;
    try{sheet=output('pdf')}catch(err){notice(err.message);return}
    if(!sheet)return;
    busy=true;
    const controls=[...dialog.querySelectorAll('input,button,select,textarea')].filter(el=>!el.disabled);
    controls.forEach(el=>el.disabled=true);
    kp('download').textContent='製作中…';
    let error;
    try{
      const blob=await window.officePDF.envelope(sheet.canvas,sheet.w,sheet.h);
      const link=document.createElement('a');
      link.download='套印_'+sheet.w+'x'+sheet.h+'mm.pdf';
      link.href=URL.createObjectURL(blob);
      link.hidden=true;dialog.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    }catch(e){error=e.message}
    finally{
      sheet.canvas.width=sheet.canvas.height=1;
      busy=false;
      controls.forEach(el=>el.disabled=false);
      kp('download').textContent='原尺寸 PDF';
      update();if(error)notice(error);
    }
  }
  function enter(){
    listeners=new AbortController();
    const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:listeners.signal});
    kp('guide').classList.remove('draft');
    kp('guide').textContent='量好紅包袋或信封的寬和高（不含封口摺片），再加入文字或圖片。';
    kp('help').textContent='先用 A4 白紙試印，對齊外框核對位置。正式套印請選相同紙張尺寸、單面、100% 實際大小，關閉標頭和註腳。Mac 找不到尺寸時，在「紙張大小」選「管理自訂大小」。請先確認紙材適用於印表機。';
    kp('print-now').hidden=false;
    kp('download').textContent='原尺寸 PDF';
    const proof=document.createElement('button');
    proof.id='env-proof';proof.textContent='A4 白紙試印';
    dialog.querySelector('.kp-pages').append(proof);
    canvas.tabIndex=0;
    panel();
    on(fields,'input',change);
    on(fields,'click',click);
    on(fields,'change',e=>{
      if(e.target.id==='env-file'){
        const file=e.target.files[0];
        e.target.value='';
        addImage(file);
      }
    });
    on(dialog,'paste',e=>{
      const f=e.clipboardData?.files[0];
      if(f?.type.startsWith('image/')){e.preventDefault();addImage(f)}
    });
    on(dialog,'dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
    on(dialog,'drop',e=>{
      if(e.dataTransfer.files.length){e.preventDefault();addImage(e.dataTransfer.files[0])}
    });
    on(canvas,'pointerdown',down);on(canvas,'pointermove',move);
    on(canvas,'pointerup',e=>{
      if(drag?.id===e.pointerId){move(e);drag=null}
    });
    for(const name of ['pointercancel','lostpointercapture'])on(canvas,name,e=>{if(drag?.id===e.pointerId)drag=null});
    on(canvas,'keydown',nudge);
    on(kp('print-now'),'click',()=>print('final'));
    on(proof,'click',()=>print('a4'));
  }
  function exit(){
    if(!listeners)return;
    listeners.abort();listeners=null;loadId++;loading=false;
    drag=scene=null;
    env('proof')?.remove();
    canvas.removeAttribute('tabindex');
    kp('print-now').hidden=true;kp('print-now').disabled=true;
    kp('download').disabled=true;kp('private').textContent=privacyText;notice();
  }
  function clear(){
    if(!confirm('清除這份套印的全部圖文，並還原紙張尺寸？'))return;
    model=fresh();drag=null;loadId++;loading=false;
    if(dialog.classList.contains('zoomed'))kp('zoom').click();
    panel();
  }
  window.officeEnvelope=Object.freeze({enter,exit,clear,download,get busy(){return busy}});
})();
