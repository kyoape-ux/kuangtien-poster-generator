// A4 直式，呼叫端已將 Canvas 2D 座標設成毫米。版面與量字均使用相同的實體單位。
(() => {
  'use strict';
  const capacity = 8;
  const family = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  const navy = '#14286E', cyan = '#00AAC8', leaf = '#6EC300', jade = '#006341';
  const gray = '#536577', cut = '#78858F', score = '#919EAB';

  function line(ctx, x1, y1, x2, y2, color, thickness = 0.16, dash = []) {
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.setLineDash(dash);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function text(value) {
    return String(value ?? '').replace(/\s+/gu, ' ').trim();
  }

  // 用 100px 基準量字，最後等比縮放成指定的毫米字高，避免小字測量被捨入整數。
  // 姓名只對短漢字加字距，英文與帶音標的姓名沿用字型排字。
  function label(ctx, value, x, y, width, size, color, settings = {}) {
    const str = text(value);
    if (!str) return 0;
    const { weight = 500, minimum = size, align = 'center', field = '文字', track = 0 } = settings;
    ctx.save();
    try {
      ctx.font = weight + ' 100px ' + family;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const glyphs = track && /^\p{Script=Han}{2,6}$/u.test(str) ? Array.from(str) : [str];
      const metrics = ctx.measureText(str);
      const advances = glyphs.map(g => {
        const m = ctx.measureText(g);
        return Math.max(m.width, m.actualBoundingBoxRight || 0) / 100;
      });
      const units = advances.reduce((a, b) => a + b, 0);
      const mm = Math.min(size, width / units);
      if (mm < minimum - 0.001) throw new Error(field + '太長，請精簡文字後再輸出。');
      const gap = glyphs.length > 1 ? Math.min(track, (width - units * mm) / (glyphs.length - 1)) : 0;
      const total = units * mm + gap * (glyphs.length - 1);
      const left = x - (align === 'center' ? total / 2 : align === 'right' ? total : 0);
      const baseline = ((metrics.actualBoundingBoxAscent ?? 85) - (metrics.actualBoundingBoxDescent ?? 10)) / 2;
      ctx.fillStyle = color;
      ctx.translate(left, y);
      ctx.scale(mm / 100, mm / 100);
      let pos = 0;
      glyphs.forEach((g, i) => {
        ctx.fillText(g, pos, baseline);
        pos += (advances[i] + gap / mm) * 100;
      });
      return total;
    } finally {
      ctx.restore();
    }
  }

  function logo(ctx, options, cx, cy, width) {
    const img = options.logo;
    if (!img?.naturalWidth || !img.naturalHeight) throw new Error('Logo 尚未載入，請稍後再試。');
    const h = width * img.naturalHeight / img.naturalWidth;
    ctx.drawImage(img, cx - width / 2, cy - h / 2, width, h);
  }

  function rule(ctx, x, y, width) {
    line(ctx, x, y, x + width, y, '#AFC1D2', 0.22);
    line(ctx, x, y, x + width * 0.12, y, navy, 0.62);
    line(ctx, x + width * 0.12, y, x + width * 0.18, y, cyan, 0.62);
  }

  // 玉綠款的角落飾線保留白底與裁切安全距離。
  function leafCorner(ctx, x, y, radius, rotate) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotate);
    for (const [r, color, weight] of [[radius, jade, 0.42], [radius * 0.7, leaf, 0.65]]) {
      ctx.beginPath();
      ctx.arc(r, r, r, Math.PI, Math.PI * 1.5);
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
    ctx.restore();
  }

  function personFace(ctx, person, options, badge) {
    const name = text(person.name), dept = text(person.dept), title = text(person.title);
    const event = text(options.event), green = options.style === 'jade';
    if (!name) throw new Error('請填寫姓名後再輸出。');
    const w = badge ? 90 : tentLayout.width, h = badge ? 60 : tentLayout.faceHeight, mid = w / 2;
    const inset = badge ? 5.5 : 9, available = w - 2 * inset;
    const info = [dept, title].filter(Boolean).join('  ｜  ');
    const infoY = green ? (badge ? 39 : 62) : (badge ? 48 : 72);
    const nameY = green ? (badge ? 24.5 : 39) : (badge ? 32 : 45);
    const nameSize = badge ? 12.4 : 24.5;

    if (green) {
      const pad = badge ? 3.5 : 5, r = badge ? 10 : 18;
      leafCorner(ctx, pad, pad, r, 0);
      leafCorner(ctx, w - pad, h - pad, r, Math.PI);
      if (event) {
        label(ctx, event, mid, badge ? 9 : 14, w - (badge ? 24 : 42), badge ? 3.6 : 5.5, jade,
          {weight: 700, minimum: badge ? 2.7 : 3.6, field: '活動名稱'});
      }
      logo(ctx, options, mid, badge ? 51 : 78, badge ? 29 : 43);
    } else {
      const brandWidth = badge ? 26 : 42;
      const top = badge ? 8.4 : 12.5;
      logo(ctx, options, event ? inset + brandWidth / 2 : mid, top, brandWidth);
      if (event) {
        if (badge) {
          label(ctx, event, w - inset, top, available - brandWidth - 3.5, 3.35, navy,
            {align: 'right', weight: 700, minimum: 2.45, field: '活動名稱'});
        } else {
          label(ctx, event, w - inset, top, available - brandWidth - 8, 5.4, navy,
            {align: 'right', weight: 700, minimum: 3.6, field: '活動名稱'});
        }
      }
      rule(ctx, inset, badge ? 15.5 : 22, available);
      const y = h - (badge ? 4.3 : 6);
      line(ctx, inset, y, w - inset, y, navy, badge ? 0.38 : 0.58);
      line(ctx, w - inset - available * 0.12, y, w - inset, y, cyan, badge ? 0.38 : 0.58);
    }

    const cy = nameY + (info ? 0 : badge ? 5 : 9) - (green && !event ? (badge ? 3 : 5) : 0);
    label(ctx, name, mid, cy, available, nameSize, green ? jade : navy, {
      field: '姓名', weight: 900, minimum: badge ? 5.3 : 10.5, track: badge ? 3.4 : 7.4
    });
    label(ctx, info, mid, infoY, available, badge ? 4.1 : 6.8, green ? '#264F45' : '#2C4964',
      {field: '單位與職稱', weight: 500, minimum: badge ? 2.75 : 3.7});
  }

  function crop(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = cut;
    ctx.lineWidth = 0.13;
    ctx.strokeRect(x, y, w, h);
    for (const dx of [0, w]) {
      for (const dy of [0, h]) {
        const px = x + dx, py = y + dy;
        line(ctx, px + (dx ? 0.45 : -0.45), py, px + (dx ? 2.6 : -2.6), py, gray);
        line(ctx, px, py + (dy ? 0.45 : -0.45), px, py + (dy ? 2.6 : -2.6), gray);
      }
    }
    ctx.restore();
  }

  function startPage(ctx) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 210, 297);
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
  }

  // 暫用刀模。正式版只需更換尺寸、步驟及 face 函式，不需改名單與 PDF 流程。
  const tentLayout = Object.freeze({
    width: 180, faceHeight: 90, base: 70, flap: 14,
    draft: true,
    face(ctx, person, options) { personFace(ctx, person, options, false); },
    steps: Object.freeze([
      '使用 A4 紙直式列印，選擇實際大小 100%。',
      '沿外框裁下整張，將三條虛線壓出摺痕。',
      '讓姓名朝外，三條摺線同向摺成三角形。',
      '在黏貼邊貼雙面膠，固定於倒置姓名面下緣的背面。'
    ]),
    get folds() { return [this.faceHeight, this.faceHeight * 2, this.faceHeight * 2 + this.base]; },
    get height() { return this.faceHeight * 2 + this.base + this.flap; },
    get standingHeight() { return Math.sqrt(this.faceHeight ** 2 - (this.base / 2) ** 2); }
  });

  function tentGuide(ctx, layout) {
    const {width, base, flap, folds, steps, standingHeight} = layout;
    const mid = folds[1] + base / 2;
    const x = 10, cx = width - 35;
    label(ctx, '桌牌底座', x, mid - 21, 30, 4.5, gray, {weight: 700, align: 'left'});
    line(ctx, 45, mid - 21, 55, mid - 21, cut);
    label(ctx, '實線裁切', 57, mid - 21, 25, 3.4, gray, {align: 'left'});
    line(ctx, 84, mid - 21, 94, mid - 21, score, 0.16, [1.6, 1.2]);
    label(ctx, '虛線壓摺', 96, mid - 21, 25, 3.4, gray, {align: 'left'});
    steps.forEach((str, i) => label(ctx, (i + 1) + '. ' + str, x, mid - 10 + i * 7, width - 69, 3.65, gray, {align: 'left'}));
    const ruleY = mid + 23;
    line(ctx, x, ruleY, x + 100, ruleY, score);
    for (let i = 0; i <= 10; i++) line(ctx, x + i * 10, ruleY, x + i * 10, ruleY - (i % 5 ? 1.6 : 2.6), score);
    label(ctx, '列印後量測此線，長度應為 100 mm', x + 50, ruleY + 4, 100, 3, gray);

    const bottom = mid + 13, scale = Math.min(30 / standingHeight, 40 / base);
    const half = base / 2 * scale, top = bottom - standingHeight * scale;
    line(ctx, cx - half, bottom, cx, top, gray, 0.45);
    line(ctx, cx, top, cx + half, bottom, gray, 0.45);
    line(ctx, cx - half, bottom, cx + half, bottom, gray, 0.45);
    const t = flap / layout.faceHeight;
    line(ctx, cx - half + 0.8, bottom - 0.25, cx - half * (1 - t) + 0.8, bottom - (bottom - top) * t, cyan, 0.85);
    label(ctx, '側面示意', cx, mid + 20, 40, 3.5, gray, {weight: 700});
    label(ctx, '底深 ' + base + ' mm・高約 ' + Math.round(standingHeight) + ' mm', cx, mid + 26, 54, 3.1, gray);
    label(ctx, '黏貼邊　／　雙面膠貼在這一面', width / 2, folds[2] + flap / 2, width - 20, 3.8, gray);
  }

  function drawTent(ctx, person, options) {
    const {width, height, faceHeight, folds, draft, face} = tentLayout;
    startPage(ctx);
    try {
      const marginY = (297 - height) / 2;
      if (draft) label(ctx, '版型測試・非正式公版', 105, marginY - 6, width, 3.5, '#9F4032', {weight: 700});
      ctx.translate((210 - width) / 2, marginY);
      for (const reverse of [true, false]) {
        ctx.save();
        try {
          ctx.translate(reverse ? width : 0, faceHeight);
          if (reverse) ctx.rotate(Math.PI);
          face(ctx, person, options);
        } finally { ctx.restore(); }
      }
      crop(ctx, 0, 0, width, height);
      for (const y of folds) line(ctx, -3, y, width + 3, y, score, 0.16, [1.6, 1.2]);
      tentGuide(ctx, tentLayout);
    } finally { ctx.restore(); }
  }

  function drawBadges(ctx, people, options) {
    if (!Array.isArray(people) || people.length < 1 || people.length > capacity) {
      throw new Error('每頁請放入 1 至 8 筆識別證資料。');
    }
    startPage(ctx);
    try {
      label(ctx, '活動識別證　90 × 60 mm', 12, 11, 80, 3.3, gray, {align: 'left', weight: 700});
      label(ctx, '以實際大小 100% 列印，沿外框裁切', 198, 11, 97, 3.3, gray, {align:'right'});
      people.forEach((person, i) => {
        ctx.save();
        try {
          ctx.translate(12 + (i % 2) * 96, 19.5 + Math.floor(i / 2) * 66);
          personFace(ctx, person, options, true);
          crop(ctx, 0, 0, 90, 60);
        } finally { ctx.restore(); }
      });
    } finally { ctx.restore(); }
  }

  window.officeEvent = Object.freeze({drawTent, drawBadges, capacity, tentLayout});
})();
