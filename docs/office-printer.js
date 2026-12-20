// 現成信封套印。只在使用者點選列印時建立同源空白文件，內容限最終印刷畫布。
(() => {
  'use strict';
  let closePrevious=null;

  function print(canvas,w,h){
    if(![w,h].every(n=>Number.isFinite(n)&&n>0))throw new Error('請確認信封的寬度與高度。');
    if(!canvas?.width||!canvas.height)throw new Error('無法讀取信封內容。');
    closePrevious?.();
    const frame=document.createElement('iframe');
    frame.title='信封套印';
    frame.tabIndex=-1;
    frame.setAttribute('aria-hidden','true');
    // 保持獨立的排版區，避免 display:none 造成瀏覽器列印空白。
    frame.style.cssText='position:fixed;right:100%;bottom:100%;border:0;pointer-events:none;'+
      'width:'+w+'mm;height:'+h+'mm';
    document.body.appendChild(frame);
    const win=frame.contentWindow;
    let timer;
    function close(){
      clearTimeout(timer);
      window.removeEventListener('pagehide',close);
      frame.remove();
      if(closePrevious===close)closePrevious=null;
    }
    closePrevious=close;
    try{
      const doc=frame.contentDocument;
      doc.title='信封套印';
      const style=doc.createElement('style');
      style.textContent=`
        @page{size:${w}mm ${h}mm;margin:0}
        html,body{margin:0;padding:0;border:0;overflow:hidden;background:#fff}
        canvas{display:block;position:absolute;top:0;left:0;width:${w}mm;height:${h}mm;
          print-color-adjust:exact;-webkit-print-color-adjust:exact}
      `;
      doc.head.appendChild(style);
      const copy=doc.createElement('canvas');
      copy.width=canvas.width;copy.height=canvas.height;
      const ctx=copy.getContext('2d',{alpha:false});
      ctx.fillStyle='#fff';
      ctx.fillRect(0,0,copy.width,copy.height);
      ctx.drawImage(canvas,0,0);
      doc.body.appendChild(copy);

      // 取消和完成均會觸發 afterprint。部分瀏覽器提前從 print() 返回，保留預覽所需的副本。
      win.addEventListener('afterprint',close,{once:true});
      window.addEventListener('pagehide',close,{once:true});
      timer=setTimeout(close,120000);
      win.print();
    }catch(e){
      close();
      throw new Error('無法開啟列印視窗，請下載 PDF 後依實際大小列印。');
    }
  }
  window.officePrinter=Object.freeze({print});
})();
