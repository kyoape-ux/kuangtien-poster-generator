// 正式名片到件時替換 cardLayout 及 artwork。輸出器不接受 RGB、圖片或系統字型。
(() => {
  'use strict';
  const cardLayout=Object.freeze({draft:true,w:90,h:54,bleed:3,markSpace:5,safe:4});
  // 光田品牌規範的印刷比例與螢幕對照值。小字及 Logo 黑字採單黑。
  const colors={
    black:['#161616',0,0,0,100],white:['#ffffff',0,0,0,0],red:['#E11928',0,100,90,0],
    indigo:['#14286E',100,100,25,0],cyan:['#00AAC8',85,0,15,0],
    jade:['#006341',100,30,90,25],leaf:['#6EC300',55,0,100,0],
    muted:['#555555',0,0,0,72],line:['#c9c9c9',0,0,0,24]
  };
  let pending;
  async function fetchLocal(file){
    const response=await fetch('./print-assets/'+file);
    if(!response.ok)throw new Error('無法讀取名片印刷素材，請檢查連線。');
    return response;
  }
  function assets(){
    if(!pending){
      pending=Promise.all([
        fetchLocal('Noto-500.woff').then(r=>r.arrayBuffer()),
        fetchLocal('Mont-500.woff').then(r=>r.arrayBuffer()),
        fetchLocal('hospital-paths.json').then(r=>r.json())
      ]).then(([cjk,latin,logo])=>{
        if(!window.opentype)throw new Error('向量字型模組未載入，請重新整理頁面。');
        return {cjk:opentype.parse(cjk,{lowMemory:true}),latin:opentype.parse(latin,{lowMemory:true}),logo};
      }).catch(e=>{pending=null;throw e;});
    }
    return pending;
  }

  // 單一向量物件清單同時提供畫面預覽及實體 PDF。所有座標都相對於裁切後的左上角。
  function tools(scene,fonts){
    function shape(d,color,width=0,strokeOnly=false,evenOdd=false){
      if(!d.length)return;
      const [screen,...ink]=colors[color];
      scene.paths.push({d,screen,ink,width,strokeOnly,evenOdd});
    }
    function rect(x,y,w,h,color){
      shape([['M',x,y],['L',x+w,y],['L',x+w,y+h],['L',x,y+h],['Z']],color);
    }
    function rule(x,y,x2,y2,width,color){
      shape([['M',x,y],['L',x2,y2]],color,width,true);
    }
    function brand(x,y,width){
      const k=width/fonts.logo.w;
      for(const p of fonts.logo.paths){
        const d=p.d.map(([code,...a])=>[code,...a.map((v,i)=>(i%2?y:x)+v*k)]);
        shape(d,p.color,0,false,p.evenOdd);
      }
    }
    function text(str,x,baseline,size,maxWidth,color,field,opt={}){
      if(!str)return;
      const letters=Array.from(str.normalize('NFC')).map(ch=>{
        if(ch==='　')ch=' ';
        const font=ch.codePointAt(0)<0x250 && fonts.latin.charToGlyphIndex(ch)?fonts.latin:fonts.cjk;
        const index=font.charToGlyphIndex(ch);
        if(!index)throw new Error(field+'中的「'+ch+'」缺少印刷字形，請先確認字型。');
        const g=font.glyphs.get(index);
        return {g,advance:g.advanceWidth/font.unitsPerEm};
      });
      const gap=opt.gap||0;
      const ems=letters.reduce((n,l)=>n+l.advance,0);
      const gaps=gap*(letters.length-1);
      const em=Math.min(size,(maxWidth-gaps)/ems);
      if(em<(opt.min||2.3))throw new Error(field+'過長，請縮短文字以保留印刷字級。');
      const width=ems*em+gaps;
      let pos=x-(opt.align==='right'?width:0);
      const d=[];
      for(const {g,advance} of letters){
        let a=0,b=0;
        for(const c of g.getPath(pos,baseline,em).commands){
          if(c.type==='Z'){d.push(['Z']);continue;}
          if(c.type==='Q'){
            // PDF 使用三次貝茲曲線，二次曲線先做等價轉換。
            d.push(['C',(a+2*c.x1)/3,(b+2*c.y1)/3,(c.x+2*c.x1)/3,(c.y+2*c.y1)/3,c.x,c.y]);
          }else if(c.type==='C')d.push(['C',c.x1,c.y1,c.x2,c.y2,c.x,c.y]);
          else if(c.type==='M'||c.type==='L')d.push([c.type,c.x,c.y]);
          else throw new Error('不支援的字形路徑。');
          a=c.x;b=c.y;
        }
        pos+=em*advance+gap;
      }
      shape(d,color,opt.bold?em*.021:0);
    }
    return {shape,rect,rule,brand,text};
  }

  // 暫用正面，字級及欄位依收到的正式原稿重新定位。
  function artwork(scene,person,options,{rect,rule,brand,text}){
    const {w,h,bleed:b}=scene;
    const primary=options.style==='jade'?'jade':'indigo';
    const accent=options.style==='jade'?'leaf':'cyan';
    rect(-b,-b,w+2*b,h+2*b,'white');
    rect(-b,h-1.25,w+2*b,b+1.25,primary);
    rect(w*.68,h-1.25,w*.32+b,b+1.25,accent);
    brand(5.6,4.6,44.2);
    if(cardLayout.draft)text('版型測試稿',w-5.5,8.8,2.55,24,'red','標記',{align:'right',gap:.18});
    rule(5.6,15.1,w-5.6,15.1,.15,'line');
    text(person.dept,5.6,21.4,3.2,35,primary,'部門',{min:2.55});
    const short=/^\p{Script=Han}{2,4}$/u.test(person.name);
    text(person.name,5.4,31.6,6.4,35.5,'black','姓名',{min:3.4,gap:short?1.05:0,bold:true});
    text(person.english,5.6,36.2,2.75,35,'muted','英文姓名',{min:2.25});
    text(person.title,5.6,person.english?42.4:38.9,3,35,'black','職稱',{min:2.45});
    rule(43,19,43,43,.35,accent);
    const lines=[['電話',person.phone],['分機',person.ext],['信箱',person.mail],['地址',person.address]].filter(([,v])=>v);
    const rows=[];
    for(const [label,value] of lines){
      if(label==='地址'&&Array.from(value).length>15){
        const chars=Array.from(value);
        rows.push([label,chars.slice(0,15).join('')],['',chars.slice(15).join('')]);continue;
      }
      rows.push([label,value]);
    }
    let y=32.3-(rows.length-1)*2.85;
    for(const [label,val] of rows){
      const indent=label==='信箱'||label==='地址'||!label?0:7.8;
      if(indent)text(label,46.2,y,2.45,7,primary,label);
      text(val,46.2+indent,y,2.69,w-51.7-indent,'black',label||'地址',{min:2.22});
      y+=5.7;
    }
    if(cardLayout.draft)text('非正式公版',5.6,h-4.7,2.31,33,'muted','標記',{min:2.2});
  }
  function create(person,options,fonts){
    const scene={...cardLayout,margin:options.marks?cardLayout.markSpace:0,paths:[]};
    const draw=tools(scene,fonts);
    artwork(scene,person,options,draw);
    if(scene.margin){
      const {w,h,bleed,margin}=scene;
      for(const x of [0,w])for(const y of [0,h]){
        const sx=x?1:-1,sy=y?1:-1;
        draw.rule(x+sx*(bleed+.5),y,x+sx*(bleed+margin-.5),y,.09,'black');
        draw.rule(x,y+sy*(bleed+.5),x,y+sy*(bleed+margin-.5),.09,'black');
      }
    }
    return scene;
  }
  function preview(c,scene){
    const pad=scene.margin+scene.bleed;
    const w=scene.w+pad*2,h=scene.h+pad*2;
    c.width=Math.round(w*14); c.height=Math.round(h*14);
    const ctx=c.getContext('2d');
    ctx.scale(c.width/w,c.height/h);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.translate(pad,pad);
    ctx.lineJoin='round';
    for(const item of scene.paths){
      ctx.beginPath();
      for(const [cmd,...args] of item.d){
        if(cmd==='M')ctx.moveTo(...args);
        if(cmd==='L')ctx.lineTo(...args);
        if(cmd==='C')ctx.bezierCurveTo(...args);
        if(cmd==='Z')ctx.closePath();
      }
      ctx.fillStyle=ctx.strokeStyle=item.screen;
      if(!item.strokeOnly)ctx.fill(item.evenOdd?'evenodd':'nonzero');
      if(item.width){ctx.lineWidth=item.width;ctx.stroke();}
    }
    ctx.setLineDash([1.1,.8]);ctx.lineWidth=.11;ctx.strokeStyle='#73808e';
    ctx.strokeRect(0,0,scene.w,scene.h);
  }
  window.officeCard=Object.freeze({assets,create,preview,layout:cardLayout});
})();
