// 名片使用 DeviceCMYK 向量指令，A4 彩雷稿與現成信封使用 300 dpi 影像。
// 面板、版型、畫面預覽皆以毫米為單位，僅在 PDF 邊界轉換為 points。
(() => {
  'use strict';
  const pt=72/25.4;
  const number=n=>{
    if(!Number.isFinite(n))throw new Error('印刷版面有無效的座標，請檢查尺寸。');
    return String(Math.round(n*100000)/100000);
  };
  const nums=a=>a.map(number).join(' ');
  const encode=s=>new TextEncoder().encode(s);
  const ref=id=>id+' 0 R';
  class PDF {
    constructor(){
      this.chunks=[]; this.bytes=0; this.offsets=[0]; this.pages=[];
      this.write('%PDF-1.6\n%');this.write(new Uint8Array([226,227,207,211,10]));
      this.obj(1,'<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>');
      this.next=3;
    }
    write(a){
      const data=typeof a==='string'?encode(a):a;
      this.chunks.push(data); this.bytes+=data.length;
    }
    obj(id,dict){
      this.offsets[id]=this.bytes;
      this.write(id+' 0 obj\n'+dict+'\nendobj\n');
    }
    stream(dict,bytes){
      const id=this.next++;
      this.offsets[id]=this.bytes;
      this.write(id+' 0 obj\n<< '+dict+' /Length '+bytes.length+' >>\nstream\n');
      this.write(bytes);this.write('\nendstream\nendobj\n');
      return id;
    }
    page(width,height,ops,resources='',extra=''){
      const stream=this.stream('',encode(ops));
      const id=this.next++;
      this.pages.push(ref(id));
      this.obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+nums([width*pt,height*pt])+'] '+
        extra+' /Resources << '+resources+' >> /Contents '+ref(stream)+' >>');
    }
    finish(){
      if(!this.pages.length)throw new Error('請先填寫資料。');
      this.obj(2,'<< /Type /Pages /Kids ['+this.pages.join(' ')+'] /Count '+this.pages.length+' >>');
      const pos=this.bytes;
      this.write('xref\n0 '+this.next+'\n0000000000 65535 f \n');
      for(let i=1;i<this.next;i++)this.write(String(this.offsets[i]).padStart(10,'0')+' 00000 n \n');
      this.write('trailer\n<< /Size '+this.next+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n');
      return new Blob(this.chunks,{type:'application/pdf'});
    }
  }

  function card(scene){
    const {w,h,bleed,margin,paths}=scene;
    const pad=bleed+margin,width=w+2*pad,height=h+2*pad;
    const box=d=>'['+nums([d,d,width-d,height-d].map(n=>n*pt))+']';
    const pdf=new PDF();
    // 左上原點，裁切線外為負值。所有畫圖指令前都指定四色油墨比例。
    const ops=['q',nums([pt,0,0,-pt,pad*pt,(h+pad)*pt])+' cm','1 j'];
    for(const item of paths){
      const inks=item.ink;
      if(inks.length!==4 || inks.some(n=>!Number.isFinite(n)||n<0||n>100))throw new Error('名片存在非 CMYK 的物件。');
      const c=nums(inks.map(n=>n/100));
      ops.push(c+' k');
      if(item.width)ops.push(c+' K',number(item.width)+' w');
      for(const [cmd,...args] of item.d){
        if(cmd==='Z')ops.push('h');
        else {
          if(!['M','L','C'].includes(cmd))throw new Error('尚未支援的名片向量指令。');
          ops.push(nums(args)+' '+cmd.toLowerCase());
        }
      }
      ops.push(item.width?(item.strokeOnly?'S':'B'):(item.evenOdd?'f*':'f'));
    }
    ops.push('Q');
    pdf.page(width,height,ops.join('\n'),'','/TrimBox '+box(pad)+' /BleedBox '+box(margin));
    return pdf.finish();
  }

  async function office(count,render,progress){
    const pdf=new PDF();
    const c=document.createElement('canvas');
    c.width=Math.round(210*300/25.4); c.height=Math.round(297*300/25.4);
    try{
      for(let page=0;page<count;page++){
        progress(page+1,count);
        const ctx=c.getContext('2d',{alpha:false});
        ctx.setTransform(c.width/210,0,0,c.height/297,0,0);
        ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,210,297);
        try{render(ctx,page)}catch(e){throw new Error('第 '+(page+1)+' 頁：'+e.message)}
        const jpeg=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.98));
        if(!jpeg)throw new Error('無法產生印刷影像，請縮小批次後重試。');
        const img=pdf.stream('/Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',new Uint8Array(await jpeg.arrayBuffer()));
        pdf.page(210,297,'q\n'+nums([210*pt,0,0,297*pt,0,0])+' cm\n/Sheet Do\nQ',
          '/XObject << /Sheet '+ref(img)+' >>');
      }
      return pdf.finish();
    }finally{c.width=c.height=1}
  }
  // 現成信封依實際長寬建立一頁，不加出血、裁切線、A4 底紙或預覽標記。
  async function envelope(canvas,w,h){
    if(![w,h].every(n=>Number.isFinite(n)&&n>0))throw new Error('請確認信封的寬度與高度。');
    const ctx=canvas?.getContext?.('2d');
    if(!ctx || !canvas.width || !canvas.height)throw new Error('無法讀取信封內容。');
    const {width,height}=canvas;
    const pixels=ctx.getImageData(0,0,width,height).data;
    // 僅壓縮讀出的副本。將 RGBA 轉為白底 RGB，保留文字邊緣與條碼的原始像素。
    for(let i=0,j=0;i<pixels.length;i+=4){
      const alpha=pixels[i+3]/255;
      pixels[j++]=255-(255-pixels[i])*alpha;
      pixels[j++]=255-(255-pixels[i+1])*alpha;
      pixels[j++]=255-(255-pixels[i+2])*alpha;
    }
    let bytes=new Uint8Array(pixels.buffer,pixels.byteOffset,width*height*3);
    let filter='';
    // 不支援原生壓縮的瀏覽器直接嵌入無損 RGB。
    if(typeof CompressionStream==='function'){
      const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
      bytes=new Uint8Array(await new Response(stream).arrayBuffer());
      filter=' /Filter /FlateDecode';
    }
    const pdf=new PDF();
    const img=pdf.stream('/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Interpolate false'+filter,bytes);
    pdf.page(w,h,'q\n'+nums([w*pt,0,0,h*pt,0,0])+' cm\n/Sheet Do\nQ',
      '/XObject << /Sheet '+ref(img)+' >>');
    return pdf.finish();
  }
  window.officePDF=Object.freeze({card,office,envelope});
})();
