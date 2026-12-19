// Lesson Slides renderer: slide spec (JSON written by Claude from the Lesson
// Guide) → .pptx buffer. All text stays editable; fractions are stacked.
// Templates draw each click-by-click stage ("build") as if it were its own
// slide. In "native" mode (default) the builds of one block are merged into a
// single slide: a shape that is new in build k fades in on click k, and a shape
// that is gone in build k disappears on click k (PowerPoint/Google Slides click
// animations). In "builds" mode each build stays a separate slide with a fade
// transition.
const fs = require('fs');
const path = require('path');
const PptxGenJS = require('pptxgenjs');
const JSZip = require('jszip');

// C holds the colors of the deck being drawn: BASE plus its theme (applied in renderDeck).
const BASE = {
  navy: '1D2A5C', pink: 'FF4FA3', dpink: 'B0105F', yel: 'FFD23F', cyan: '6FE3EF', cream: 'FFFAF0',
  green: '5CC489', orange: 'FF7A1A', red: 'E63946', lilac: 'B9A4FF', white: 'FFFFFF', gray: '6B7393',
  blue: '5B7BD5', mute: 'E9E9EF', mutetx: '9AA0B8',
};
const C = { ...BASE };
// One theme per CCSS domain, so every unit has its own look (colors, header,
// motif, cover order, section dividers). "navy" is the ink, "cream" the page,
// "pink" the highlight on white.
const THEMES = {
  classic: { colors: {}, header: 'bar', motif: 'tape', divider: 'circles', covers: ['hero', 'panel', 'sticker', 'question', 'scene'] },
  sunset: { // Ratios & Proportional Relationships
    colors: { navy: '2B1D4E', cream: 'FFF5EA', pink: 'E8456B', dpink: 'A3123F', yel: 'FFC23D', cyan: '7FD8D0', green: '2FA97B', orange: 'FF7A3D', lilac: 'C9A7FF', blue: '4F6BD8', gray: '76668F' },
    header: 'bar', motif: 'tape', divider: 'circles', covers: ['hero', 'panel', 'sticker', 'question', 'scene'] },
  arctic: { // The Number System
    colors: { navy: '0F2A4A', cream: 'EFF6FF', pink: '2F6FE4', dpink: '17459E', yel: 'FFD95A', cyan: '8FDDF7', green: '1FA37A', orange: 'FF8A3D', lilac: 'A9B8FF', blue: '6C5CE0', gray: '5E7391' },
    header: 'side', motif: 'numberline', divider: 'split', covers: ['panel', 'question', 'scene', 'hero', 'sticker'] },
  mint: { // Expressions & Equations
    colors: { navy: '133B3A', cream: 'F0FAF4', pink: 'D9467E', dpink: 'A01B52', yel: 'FFD23F', cyan: '7FE0D6', green: '23A26E', orange: 'FF8A3D', lilac: 'B9A4FF', blue: '3F7AD6', gray: '5F7B78' },
    header: 'corner', motif: 'symbols', divider: 'motif', covers: ['sticker', 'hero', 'question', 'panel', 'scene'] },
  grape: { // Geometry
    colors: { navy: '2A1B5C', cream: 'F7F3FF', pink: 'E2408F', dpink: 'A3125E', yel: 'FFC93C', cyan: '6FDFF0', green: '33B07E', orange: 'FF7A1A', lilac: '9F86FF', blue: '5B6BE0', gray: '6F6790' },
    header: 'corner', motif: 'shapes', divider: 'motif', covers: ['scene', 'sticker', 'panel', 'hero', 'question'] },
  berry: { // Statistics & Probability
    colors: { navy: '3A1530', cream: 'FFF2F3', pink: 'D93A55', dpink: '9E1530', yel: 'FFD166', cyan: '76D7E8', green: '2FAE80', orange: 'FF8C42', lilac: 'C3A6FF', blue: '4D72D9', gray: '84687A' },
    header: 'side', motif: 'bars', divider: 'split', covers: ['question', 'scene', 'hero', 'sticker', 'panel'] },
  ocean: { // Functions
    colors: { navy: '0B2E4F', cream: 'EEF8FB', pink: 'F2557F', dpink: 'B0184A', yel: 'FFCF4A', cyan: '7FDCEB', green: '22A57C', orange: 'FF8A3D', lilac: 'AFA5FF', blue: '3D6FD9', gray: '5D7488' },
    header: 'bar', motif: 'grid', divider: 'motif', covers: ['question', 'panel', 'hero', 'scene', 'sticker'] },
};
const DOMAIN_THEME = { RP: 'sunset', NS: 'arctic', EE: 'mint', G: 'grape', SP: 'berry', F: 'ocean' };
function themeFor(meta = {}) {
  if (meta.theme && THEMES[meta.theme]) return meta.theme;
  const m = /^\s*\d\.([A-Z]+)\./.exec(meta.ccss || '');
  return (m && DOMAIN_THEME[m[1]]) || 'classic';
}
const TF = 'Titan One', BF = 'Sora';
const PHASE = {
  donow: ['navy', 'DO NOW', 'white'], goal: ['navy', 'LEARNING TARGET', 'white'], warmup: ['cyan', 'WARM-UP', 'navy'],
  challenge: ['orange', 'THE CHALLENGE', 'navy'], ido: ['orange', 'I DO', 'navy'], wedo: ['yel', 'WE DO', 'navy'],
  youdo: ['pink', 'YOU DO', 'white'], checkin: ['green', 'CHECK-IN', 'white'], wrapup: ['lilac', 'WRAP-UP', 'navy'],
};
const ph = (p) => { const d = PHASE[p] || PHASE.ido; return { color: C[d[0]], label: d[1], text: C[d[2]] }; };
const SC = () => [C.pink, C.orange, C.green, C.blue, C.lilac];
const BUILTIN_DIR = path.join(__dirname, '..', 'public', 'slide-art');

// ── images ──────────────────────────────────────────────────────────────────
function pngSize(buf) {
  if (buf.length > 24 && buf.toString('ascii', 1, 4) === 'PNG') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  return { w: 1, h: 1 };
}
function loadImages(map) {
  const out = {};
  for (const [id, u] of Object.entries(map || {})) {
    const m = /^data:image\/png;base64,(.+)$/.exec(u || '');
    if (m) { const buf = Buffer.from(m[1], 'base64'); out[id] = { data: 'image/png;base64,' + m[1], ...pngSize(buf) }; }
  }
  return out;
}
function builtin(id) {
  const f = path.join(BUILTIN_DIR, String(id).replace(/[^a-z0-9-]/gi, '') + '.png');
  if (!fs.existsSync(f)) return null;
  const buf = fs.readFileSync(f);
  return { data: 'image/png;base64,' + buf.toString('base64'), ...pngSize(buf) };
}

// ── text helpers ────────────────────────────────────────────────────────────
// "{{x}}" marks a highlighted phrase (pink; dark pink on yellow boxes).
function rich(str, color, hl) {
  const runs = [];
  String(str ?? '').split(/(\{\{[^}]*\}\})/).forEach(part => {
    if (!part) return;
    const m = /^\{\{([^}]*)\}\}$/.exec(part);
    runs.push({ text: m ? m[1] : part, options: { color: m ? hl : color } });
  });
  return runs;
}
const plain = (s) => String(s ?? '').replace(/\{\{|\}\}/g, '');
// Shrinks the font until the estimated wrapped text fits the box.
function fit(text, w, h, size, min = 12) {
  const t = plain(Array.isArray(text) ? text.join('\n') : text);
  // never break inside a word: the longest word must fit on one line
  const longest = Math.max(1, ...t.split(/\s+/).map(x => x.length));
  size = Math.max(min, Math.min(size, Math.floor((w * 72) / (longest * 0.66))));
  for (let s = size; s >= min; s -= 1) {
    const cpl = Math.max(1, (w * 72) / (s * 0.56));
    const lines = t.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / cpl)), 0);
    if (lines * s * 1.22 / 72 <= h) return s;
  }
  return min;
}

// Records the drawing calls of one build; Deck.flush() plays them on real slides.
class Rec {
  constructor(bg) { this.background = { color: bg }; this.ops = []; this.notesTxt = []; }
  addShape(type, o) { this.ops.push(['addShape', type, o]); }
  addText(runs, o) { this.ops.push(['addText', runs, o]); }
  addImage(o) { this.ops.push(['addImage', null, o]); }
  addNotes(n) { this.notesTxt.push(n); }
}

class Deck {
  constructor(spec, images, mode = 'native') {
    this.mode = mode; this.pending = [];
    this.themeName = themeFor(spec.meta); this.theme = THEMES[this.themeName];
    this.spec = spec; this.meta = spec.meta || {};
    this.images = loadImages(images);
    this.pres = new PptxGenJS();
    this.pres.layout = 'LAYOUT_WIDE';
    this.pres.title = this.meta.title || 'Lesson Slides';
    this.foot = [this.meta.ccss, this.meta.lesson ? `Lesson ${this.meta.lesson}: ${this.meta.title || ''}` : this.meta.title].filter(Boolean).join('  ·  ');
    this.count = 0;
  }
  img(id) { return id ? (this.images[id] || builtin(id)) : null; }
  newSlide(bg = C.cream) { const r = new Rec(bg); this.pending.push(r); return r; }
  play(r, ops, notes) {
    const s = this.pres.addSlide(); s.background = r.background; this.count++;
    for (const [m, a, o] of ops) m === 'addImage' ? s.addImage(o) : s[m](a, o);
    if (notes) s.addNotes(notes);
  }
  // Ends the current block: its builds become one animated slide (native) or one slide each.
  flush() {
    const recs = this.pending; this.pending = [];
    if (!recs.length) return;
    if (this.mode === 'builds' || recs.length === 1) return recs.forEach(r => this.play(r, r.ops, r.notesTxt.join('\n')));
    // key every op; duplicates within one build get an occurrence number
    const builds = recs.map(r => { const seen = {}; return r.ops.map(op => {
      const k = JSON.stringify(op); seen[k] = (seen[k] || 0) + 1; return { key: k + '#' + seen[k], op }; }); });
    const runs = {}; // key → [{from, to, op}] contiguous presence runs
    builds.forEach((b, bi) => b.forEach(({ key, op }) => {
      const rr = runs[key] || (runs[key] = []); const last = rr[rr.length - 1];
      if (last && last.to === bi - 1) last.to = bi; else rr.push({ from: bi, to: bi, op });
    }));
    const merged = [];
    builds.forEach((b, bi) => { let prev = -1; b.forEach(({ key }) => {
      const inst = runs[key].find(x => x.from <= bi && bi <= x.to);
      let at = merged.indexOf(inst);
      if (at < 0) { at = prev + 1; merged.splice(at, 0, inst); }
      prev = at;
    }); });
    const last = recs.length - 1;
    const ops = merged.map((x, i) => {
      const exit = x.to < last ? x.to + 1 : 0;
      if (!x.from && !exit) return x.op;
      const [m, a, o] = x.op; return [m, a, { ...o, objectName: `anim_${x.from}_${exit}_${i}` }];
    });
    const notes = recs.map(r => r.notesTxt.join('\n'));
    const allSame = notes.every(n => n === notes[0]);
    this.play(recs[0], ops, allSame ? notes[0] : notes.map((n, k) => (k ? `▶ CLICK ${k}: ` : '') + n).filter(n => n.trim()).join('\n\n'));
  }

  rect(s, x, y, w, h, { fill = null, line = C.navy, lw = 2.5, r = 0.12, shadow = false, shape = 'round' } = {}) {
    const type = shape === 'oval' ? this.pres.shapes.OVAL : shape === 'rect' ? this.pres.shapes.RECTANGLE : this.pres.shapes.ROUNDED_RECTANGLE;
    const rr = Math.min(r, Math.min(w, h) / 2);
    if (shadow) s.addShape(type, { x: x + 0.09, y: y + 0.09, w, h, fill: { color: C.navy }, line: { type: 'none' }, rectRadius: rr });
    s.addShape(type, { x, y, w, h, fill: fill ? { color: fill } : { type: 'none' }, line: line ? { color: line, width: lw } : { type: 'none' }, rectRadius: rr });
  }
  text(s, x, y, w, h, content, { size = 20, font = BF, color = C.navy, hl = C.pink, bold = true, align = 'left', valign = 'top', spacing = 1.05, shrink = true } = {}) {
    const paras = Array.isArray(content) ? content : [content];
    const sz = shrink ? fit(paras, w, h, size) : size;
    const runs = [];
    paras.forEach((p, i) => {
      const r = rich(p, color, hl);
      if (!r.length) r.push({ text: ' ', options: { color } });
      r.forEach((x, j) => { if (i < paras.length - 1 && j === r.length - 1) x.options.breakLine = true; });
      runs.push(...r);
    });
    s.addText(runs, { x, y, w, h, fontFace: font, fontSize: sz, bold, align, valign, margin: 0, lineSpacingMultiple: spacing, fit: shrink ? 'shrink' : 'none' });
  }
  pic(s, id, x, y, { h = null, w = null } = {}) {
    const im = this.img(id); if (!im) return;
    let ww = w, hh = h;
    if (hh && !ww) ww = hh * im.w / im.h;
    if (ww && !hh) hh = ww * im.h / im.w;
    if (h && w) { const k = Math.min(w / (h * im.w / im.h), 1); ww = h * im.w / im.h * k; hh = h * k; x += (w - ww) / 2; }
    s.addImage({ data: im.data, x, y, w: ww, h: hh });
  }
  line(s, x1, y1, x2, y2, color, width = 4, arrow = false) {
    s.addShape(this.pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
      line: { color, width, endArrowType: arrow ? 'triangle' : undefined } });
  }
  pill(s, x, y, label, fill, color = C.white, size = 15, h = 0.46, w = null) {
    w = w || (String(label).length * size * 0.0105 + 0.6);
    this.rect(s, x, y, w, h, { fill, r: h / 2 });
    this.text(s, x, y, w, h, label, { size, font: TF, color, align: 'center', valign: 'middle', bold: false, shrink: false });
    return w;
  }
  // "3/4 ÷ 1/4 = 3" → tokens; a/b tokens become stacked fractions. y = vertical center.
  math(s, x, y, expr, { size = 32, color = C.navy, align = 'left', width = null, maxW = null } = {}) {
    const measure = (sz) => {
      // consecutive non-fraction tokens become one text run ("5 dogs for every 3 cats")
      const toks = [];
      String(expr ?? '').trim().split(/\s+/).forEach(t => {
        const m = /^(\d+)\/(\d+)$/.exec(t);
        if (m) toks.push({ f: true, n: m[1], d: m[2] });
        else if (toks.length && !toks[toks.length - 1].f) toks[toks.length - 1].t += ' ' + t;
        else toks.push({ f: false, t });
      });
      const parts = toks.map(p => p.f
        ? { ...p, w: Math.max(p.n.length, p.d.length) * 0.6 * sz * 0.8 / 72 + 0.12 }
        : { ...p, w: Math.max(p.t.length, 1) * 0.6 * sz / 72 });
      const gap = sz / 72 * 0.28;
      return { parts, gap, total: parts.reduce((a, p) => a + p.w, 0) + gap * (parts.length - 1) };
    };
    let sz = size, M = measure(sz);
    const lim = maxW || width;
    while (lim && M.total > lim && sz > 14) { sz -= 2; M = measure(sz); }
    if (align === 'center' && width) x += (width - M.total) / 2;
    let cx = x;
    for (const p of M.parts) {
      if (p.f) {
        const fs = sz * 0.8, lh = fs / 72 * 1.18;
        this.text(s, cx, y - lh - 0.03, p.w, lh, p.n, { size: fs, color, align: 'center', valign: 'bottom', shrink: false });
        this.line(s, cx + 0.03, y, cx + p.w - 0.03, y, color, Math.max(2, sz / 14));
        this.text(s, cx, y + 0.03, p.w, lh, p.d, { size: fs, color, align: 'center', valign: 'top', shrink: false });
      } else {
        const lh = sz / 72 * 1.3;
        s.addText(p.t, { x: cx, y: y - lh / 2, w: p.w + 0.4, h: lh, fontFace: BF, fontSize: sz, bold: true, color, valign: 'middle', margin: 0, wrap: false });
      }
      cx += p.w + M.gap;
    }
    return M.total;
  }
  notes(s, sl, k = 0) {
    const n = Array.isArray(sl.notes) ? (sl.notes[k] ?? sl.notes[sl.notes.length - 1]) : sl.notes;
    const extra = sl.optional && !k ? 'OPTIONAL — use if time allows, or hide/skip this slide.\n' : '';
    if (n || extra) s.addNotes(extra + (n || ''));
  }

  // ── templates ────────────────────────────────────────────────────────────
  content(sl, title, badge) {
    const P = ph(sl.phase);
    const s = this.newSlide(sl.dark ? C.navy : C.cream);
    const hd = this.theme.header;
    if (hd === 'side') this.rect(s, 0, 0, 0.24, 7.5, { fill: P.color, line: null, shape: 'rect' });
    else if (hd === 'corner') s.addShape(this.pres.shapes.OVAL, { x: -1.3, y: -1.5, w: 3.0, h: 3.0, fill: { color: P.color, transparency: 45 }, line: { type: 'none' } });
    else this.rect(s, 0, 0, 13.333, 0.18, { fill: P.color, line: null, shape: 'rect' });
    this.pill(s, 0.55, 0.42, sl.section || P.label, P.color, P.text, 15);
    this.motif(s, this.theme.motif, 11.75, 7.0, 1.1, 0.34, { alpha: 35, small: true, dark: !!sl.dark });
    const b = sl.optional ? 'IF TIME · OPTIONAL' : badge;
    if (b) { const bw = b.length * 15 * 0.0105 + 0.7; this.pill(s, 13.333 - 0.55 - bw, 0.42, b, sl.optional ? C.lilac : C.yel, C.navy, 15, 0.46, bw); }
    if (title) this.text(s, 0.55, 1.0, 12.2, 0.8, title, { size: 36, font: TF, bold: false, color: sl.dark ? C.white : C.navy });
    this.text(s, 0.55, 7.05, 9, 0.3, this.foot, { size: 10, color: C.gray, bold: false, shrink: false });
    return s;
  }
  bar(s, y, txt, { dark = false, h = 0.85 } = {}) {
    this.rect(s, 0.9, y, 11.5, h, { fill: dark ? C.navy : C.yel, line: dark ? null : C.navy, r: 0.3 });
    this.text(s, 1.1, y, 11.1, h, txt, { size: 20, align: 'center', valign: 'middle', color: dark ? C.yel : C.navy, hl: dark ? C.white : C.dpink });
  }

  // ── theme motifs (decoration drawn with shapes; editable, no images) ────
  motif(s, kind, x, y, w, h, { alpha = 0, small = false, dark = false } = {}) {
    const S = this.pres.shapes, lw = small ? 1 : 2.5, ink = dark ? C.white : C.navy;
    const fill = (c) => ({ color: c, transparency: alpha });
    const ln = { color: ink, width: lw, transparency: alpha };
    const cols = [C.pink, C.yel, C.cyan, C.green, C.orange];
    if (kind === 'tape') {
      [[5, 1], [3, 0.62], [4, 0.8]].forEach(([n, f], r) => {
        const rh = h / 3 * 0.72, sw = w * f / n;
        for (let i = 0; i < n; i++) s.addShape(S.RECTANGLE, { x: x + i * sw, y: y + r * h / 3, w: sw, h: rh, fill: fill(cols[r]), line: ln });
      });
    } else if (kind === 'numberline') {
      const yc = y + h / 2;
      s.addShape(S.LINE, { x, y: yc, w, h: 0, line: { color: ink, width: lw * 1.6, transparency: alpha, beginArrowType: 'triangle', endArrowType: 'triangle' } });
      const n = 8;
      for (let i = 1; i < n; i++) s.addShape(S.LINE, { x: x + i * w / n, y: yc - h * 0.22, w: 0, h: h * 0.44, line: { color: ink, width: lw, transparency: alpha } });
      [[2, C.pink], [5, C.yel], [6, C.cyan]].forEach(([i, c]) => { const d = h * 0.38; s.addShape(S.OVAL, { x: x + i * w / n - d / 2, y: yc - d / 2, w: d, h: d, fill: fill(c), line: ln }); });
    } else if (kind === 'shapes') {
      const d = Math.min(h, w / 3.3);
      s.addShape(S.ISOSCELES_TRIANGLE, { x, y: y + h - d, w: d * 1.1, h: d, fill: fill(C.pink), line: ln });
      s.addShape(S.OVAL, { x: x + w * 0.36, y: y + (h - d * 0.9) / 2, w: d * 0.9, h: d * 0.9, fill: fill(C.yel), line: ln });
      s.addShape(S.RECTANGLE, { x: x + w - d * 0.85, y, w: d * 0.8, h: d * 0.8, fill: fill(C.cyan), line: ln, rotate: 12 });
    } else if (kind === 'bars') {
      const hs = [0.45, 0.75, 1, 0.6, 0.85], bw = w / (hs.length * 1.4);
      hs.forEach((f, i) => s.addShape(S.RECTANGLE, { x: x + i * bw * 1.4, y: y + h * (1 - f), w: bw, h: h * f, fill: fill(cols[i]), line: ln }));
      s.addShape(S.LINE, { x: x - bw * 0.2, y: y + h, w: w, h: 0, line: { color: ink, width: lw * 1.4, transparency: alpha } });
    } else if (kind === 'symbols') {
      const glyphs = [['x', C.pink], ['=', ink], ['+', C.green], ['3y', C.orange], ['( )', C.blue]];
      const gw = w / glyphs.length, sz = Math.max(7, Math.min(h * 72 * 0.9, gw * 72 / (3 * 0.62)));
      glyphs.forEach(([g, c], i) => s.addText(g, { x: x + i * gw, y, w: gw, h, fontFace: TF, fontSize: sz, color: c, align: 'center', valign: 'middle', margin: 0, wrap: false, transparency: alpha }));
    } else if (kind === 'grid') {
      const nx = 6, ny = 4;
      for (let i = 0; i <= nx; i++) s.addShape(S.LINE, { x: x + i * w / nx, y, w: 0, h, line: { color: ink, width: lw * 0.6, transparency: Math.max(alpha, 50) } });
      for (let j = 0; j <= ny; j++) s.addShape(S.LINE, { x, y: y + j * h / ny, w, h: 0, line: { color: ink, width: lw * 0.6, transparency: Math.max(alpha, 50) } });
      s.addShape(S.LINE, { x, y, w, h, flipV: true, line: { color: C.pink, width: lw * 2, transparency: alpha } });
      [[2, 2], [4, 1]].forEach(([i, j]) => { const d = h * 0.16; s.addShape(S.OVAL, { x: x + i * w / nx - d / 2, y: y + h - (i / nx) * h - d / 2, w: d, h: d, fill: fill(C.yel), line: ln }); });
    }
  }

  // ── title slide: five cover layouts; the theme sets the order, the lesson number picks one ─
  coverText(m) {
    const words = String(m.title || '').split(' '), cut = Math.ceil(words.length / 2);
    return [words.slice(0, cut).join(' '), `{{${words.slice(cut).join(' ')}}}`];
  }
  title(sl) {
    const m = this.meta, covers = this.theme.covers;
    const n = parseInt(m.lesson, 10) || 1;
    const layout = sl.layout || m.cover || covers[(n - 1) % covers.length];
    const fn = { hero: 'coverHero', number: 'coverPanel', panel: 'coverPanel', question: 'coverQuestion', scene: 'coverScene', sticker: 'coverSticker' }[layout] || 'coverHero';
    const s = this[fn](sl, m);
    this.notes(s, sl);
  }
  // the subtitle, unless it only repeats the title (then the standard and domain)
  subOf(sl, m) {
    const sub = sl.subtitle && plain(sl.subtitle).trim().toLowerCase() !== String(m.title || '').trim().toLowerCase() ? sl.subtitle : '';
    return sub || [m.ccss, m.domain].filter(Boolean).join('  ·  ');
  }
  // covers are for students: grade only, no lesson number (it stays in the footer and file name)
  gradePill(m) { return `${(m.grade || '').toUpperCase()} MATH`.trim(); }
  coverHero(sl, m) {
    const s = this.newSlide();
    this.rect(s, 0, 0, 13.333, 2.1, { fill: C.cyan, line: null, shape: 'rect' });
    this.rect(s, 0, 2.1, 13.333, 0.1, { fill: C.navy, line: null, shape: 'rect' });
    this.motif(s, this.theme.motif, 9.6, 0.45, 3.1, 1.2, { alpha: 0 });
    this.pill(s, 0.7, 0.55, this.gradePill(m), C.navy, C.white, 18, 0.55);
    this.text(s, 0.7, 1.2, 8.6, 0.6, [m.ccss, m.domain].filter(Boolean).join('  ·  '), { size: 20 });
    this.text(s, 0.7, 2.55, 7.6, 2.6, this.coverText(m), { size: 60, font: TF, bold: false, spacing: 0.95 });
    this.text(s, 0.75, 5.1, 7.2, 0.9, this.subOf(sl, m), { size: 22, color: C.gray });
    const arts = (sl.art || []).slice(0, 4), pos = [[8.6, 2.4], [10.9, 2.6], [8.8, 4.7], [11.0, 4.8]];
    arts.forEach((a, i) => this.pic(s, a, pos[i][0], pos[i][1], { w: 2.1, h: 2.2 }));
    return s;
  }
  // topic panel: the lesson title is the hero on a color panel, illustrations on the right
  coverPanel(sl, m) {
    const s = this.newSlide();
    this.rect(s, 0, 0, 7.4, 7.5, { fill: C.pink, line: null, shape: 'rect' });
    this.rect(s, 7.4, 0, 0.12, 7.5, { fill: C.navy, line: null, shape: 'rect' });
    this.motif(s, this.theme.motif, 0.75, 6.15, 3.2, 0.85, { alpha: 45, dark: true });
    this.text(s, 0.75, 0.75, 6.2, 0.45, this.gradePill(m), { size: 16, font: TF, bold: false, color: C.yel, shrink: false });
    const tt = this.coverText(m);
    this.text(s, 0.75, 1.35, 6.3, 3.3, [tt[0], tt[1].replace(/\{\{|\}\}/g, '')], { size: 56, font: TF, bold: false, color: C.white, valign: 'middle', spacing: 0.95 });
    this.text(s, 0.78, 4.8, 6.2, 1.0, this.subOf(sl, m), { size: 22, color: C.white, hl: C.yel });
    const arts = (sl.art || []).slice(0, 3);
    const pos = arts.length === 1 ? [[8.4, 1.3, 4.3, 4.9]] : arts.length === 2 ? [[8.2, 0.8, 3.2, 3.2], [9.9, 3.9, 3.0, 3.0]] : [[8.1, 0.7, 2.6, 2.7], [10.5, 1.6, 2.4, 2.6], [8.9, 4.0, 3.1, 3.0]];
    arts.forEach((a, i) => this.pic(s, a, pos[i][0], pos[i][1], { w: pos[i][2], h: pos[i][3] }));
    return s;
  }
  coverQuestion(sl, m) {
    const s = this.newSlide(C.navy);
    this.motif(s, this.theme.motif, 0.7, 6.35, 3.4, 0.8, { alpha: 30, dark: true });
    this.pill(s, 0.7, 0.6, this.gradePill(m), C.yel, C.navy, 16, 0.5);
    const hook = sl.hook || sl.subtitle || m.title || '';
    this.text(s, 0.7, 1.4, 8.0, 3.3, hook, { size: 50, font: TF, bold: false, color: C.white, hl: C.yel, valign: 'middle', spacing: 0.98 });
    this.rect(s, 0.7, 4.95, 0.12, 1.05, { fill: C.pink, line: null, shape: 'rect' });
    this.text(s, 1.0, 4.9, 7.6, 0.75, m.title || '', { size: 30, font: TF, bold: false, color: C.yel });
    this.text(s, 1.0, 5.6, 7.6, 0.45, [m.ccss, m.domain].filter(Boolean).join('  ·  '), { size: 16, color: C.white, bold: false });
    s.addShape(this.pres.shapes.OVAL, { x: 8.75, y: 1.0, w: 4.1, h: 4.1, fill: { color: C.cream }, line: { color: C.pink, width: 6 } });
    const arts = sl.art || [];
    if (arts[0]) this.pic(s, arts[0], 9.15, 1.4, { w: 3.3, h: 3.3 });
    if (arts[1]) this.pic(s, arts[1], 10.9, 4.75, { w: 1.9, h: 1.9 });
    return s;
  }
  coverScene(sl, m) {
    const s = this.newSlide();
    this.motif(s, this.theme.motif, 0.5, 0.45, 2.2, 0.9, { alpha: 20 });
    this.motif(s, this.theme.motif, 10.6, 0.45, 2.2, 0.9, { alpha: 20 });
    const pw = this.gradePill(m).length * 16 * 0.0105 + 0.6;
    this.pill(s, (13.333 - pw) / 2, 0.6, this.gradePill(m), C.navy, C.white, 16, 0.5, pw);
    this.text(s, 1.2, 1.35, 10.9, 2.5, this.coverText(m), { size: 58, font: TF, bold: false, align: 'center', valign: 'middle', spacing: 0.95 });
    this.text(s, 1.5, 3.85, 10.3, 0.6, this.subOf(sl, m), { size: 22, color: C.gray, align: 'center' });
    this.rect(s, 0, 6.2, 13.333, 1.3, { fill: C.cyan, line: null, shape: 'rect' });
    this.rect(s, 0, 6.15, 13.333, 0.1, { fill: C.navy, line: null, shape: 'rect' });
    const arts = (sl.art || []).slice(0, 4), n = arts.length || 1, gap = 13.333 / n;
    arts.forEach((a, i) => {
      const im = this.img(a); if (!im) return;
      const hh = 1.75, ww = Math.min(2.6, hh * im.w / im.h), h2 = ww * im.h / im.w;
      this.pic(s, a, i * gap + (gap - ww) / 2, 6.3 - h2, { w: ww });
    });
    return s;
  }
  coverSticker(sl, m) {
    const s = this.newSlide(C.cyan);
    [[0.3, 0.3], [9.7, 0.35], [0.4, 6.3], [9.9, 6.3]].forEach(([x, y]) => this.motif(s, this.theme.motif, x, y, 3.0, 0.9, { alpha: 45 }));
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: 2.2, y: 1.55, w: 8.9, h: 4.4, fill: { color: C.navy }, line: { type: 'none' }, rectRadius: 0.25, rotate: -2 });
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: 2.05, y: 1.4, w: 8.9, h: 4.4, fill: { color: C.white }, line: { color: C.navy, width: 3 }, rectRadius: 0.25, rotate: -2 });
    const pw = this.gradePill(m).length * 16 * 0.0105 + 0.6;
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: 2.6, y: 1.75, w: pw, h: 0.5, fill: { color: C.pink }, line: { color: C.navy, width: 2.5 }, rectRadius: 0.25, rotate: -2 });
    s.addText(this.gradePill(m), { x: 2.6, y: 1.75, w: pw, h: 0.5, fontFace: TF, fontSize: 16, color: C.white, align: 'center', valign: 'middle', margin: 0, rotate: -2 });
    const tt = this.coverText(m), sz = fit(tt, 7.9, 2.4, 56);
    const runs = rich(tt[0], C.navy, C.pink); runs[runs.length - 1].options.breakLine = true;
    s.addText(runs.concat(rich(tt[1], C.navy, C.pink)),
      { x: 2.5, y: 2.4, w: 7.9, h: 2.5, fontFace: TF, fontSize: sz, align: 'left', valign: 'middle', margin: 0, rotate: -2, lineSpacingMultiple: 0.95 });
    s.addText(this.subOf(sl, m), { x: 2.55, y: 4.9, w: 7.8, h: 0.6, fontFace: BF, fontSize: 20, bold: true, color: C.gray, margin: 0, rotate: -2 });
    const arts = sl.art || [];
    if (arts[0]) this.pic(s, arts[0], 10.2, 2.9, { w: 2.7, h: 3.2 });
    if (arts[1]) this.pic(s, arts[1], 0.35, 3.6, { w: 2.1, h: 2.3 });
    return s;
  }
  divider(sl) {
    const P = ph(sl.phase), kind = this.theme.divider;
    const art = sl.art || ({ warmup: 'talk', wedo: 'board', youdo: 'board', checkin: 'stand', wrapup: 'bulb' }[sl.phase] || 'bulb');
    if (kind === 'split') {
      const s = this.newSlide(C.cream);
      this.rect(s, 0, 0, 8.3, 7.5, { fill: P.color, line: null, shape: 'rect' });
      this.rect(s, 8.3, 0, 0.12, 7.5, { fill: C.navy, line: null, shape: 'rect' });
      this.motif(s, this.theme.motif, 0.9, 5.7, 4.2, 1.1, { alpha: 50 });
      this.text(s, 0.9, 1.6, 7.2, 2.2, sl.word || P.label, { size: 92, font: TF, bold: false, color: P.text, valign: 'bottom' });
      this.text(s, 0.95, 3.95, 7.0, 1.3, sl.sub || '', { size: 26, color: P.text, hl: P.text });
      this.pic(s, art, 9.0, 1.7, { w: 3.7, h: 4.1 });
      this.notes(s, sl);
      return;
    }
    const s = this.newSlide(P.color);
    if (kind === 'motif') {
      this.motif(s, this.theme.motif, 0.9, 5.55, 5.2, 1.3, { alpha: 40 });
      s.addShape(this.pres.shapes.OVAL, { x: 8.6, y: 1.1, w: 4.6, h: 4.6, fill: { color: C.white, transparency: 55 }, line: { type: 'none' } });
    } else {
      s.addShape(this.pres.shapes.OVAL, { x: -1.2, y: -1.4, w: 4, h: 4, fill: { color: C.white, transparency: 70 }, line: { type: 'none' } });
      s.addShape(this.pres.shapes.OVAL, { x: 11, y: 4.8, w: 4.2, h: 4.2, fill: { color: C.white, transparency: 70 }, line: { type: 'none' } });
    }
    this.text(s, 0.9, 2.1, 8.4, 1.9, sl.word || P.label, { size: 92, font: TF, bold: false, color: P.text, valign: 'bottom' });
    this.text(s, 0.95, 4.1, 8, 1.2, sl.sub || '', { size: 26, color: P.text, hl: P.text });
    this.pic(s, art, 9.0, 1.6, { w: 3.8, h: 4.2 });
    this.notes(s, sl);
  }
  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3), n = probs.length || 1, cw = (11.85 - (n - 1) * 0.3) / n;
    for (let k = 1; k <= 2; k++) {
      const s = this.content({ ...sl, phase: 'donow' }, 'Do Now', sl.badge || 'ON YOUR OWN · 4 MIN');
      if (sl.skill) this.text(s, 0.55, 1.75, 12, 0.5, sl.skill, { size: 18, color: C.gray });
      probs.forEach((p, i) => {
        const x = 0.75 + i * (cw + 0.3);
        this.rect(s, x, 2.45, cw, 3.1, { fill: C.white, shadow: true, r: 0.12 });
        this.rect(s, x + 0.2, 2.65, 0.7, 0.7, { fill: SC()[i], shape: 'oval' });
        this.text(s, x + 0.2, 2.65, 0.7, 0.7, String(i + 1), { size: 24, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle', shrink: false });
        this.math(s, x, 3.85, p.q, { size: 34, align: 'center', width: cw - 0.2 });
        if (k === 2) this.math(s, x, 4.85, p.a, { size: 24, color: C.pink, align: 'center', width: cw - 0.2 });
      });
      this.bar(s, 5.95, k === 1 ? (sl.reminder || 'Show your work.') : (sl.after || "You'll need this skill today!"), { dark: k === 2 });
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    const s = this.content({ ...sl, phase: 'goal' }, "Today's Goal");
    [[0.8, 'check', 'Learning target', C.green, sl.target], [6.9, 'bulb', 'Essential question', C.orange, sl.question]].forEach(([x, ic, lab, col, t]) => {
      this.rect(s, x, 2.1, 5.7, 4.3, { fill: C.white, shadow: true, r: 0.1 });
      this.pic(s, ic, x + 0.35, 2.35, { h: 1.15 });
      this.text(s, x + 1.65, 2.6, 3.9, 0.7, lab, { size: 24, font: TF, bold: false, color: col });
      this.text(s, x + 0.35, 3.8, 5.0, 2.4, t || '', { size: 26 });
    });
    this.notes(s, sl);
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4), n = cards.length || 1, cw = (11.5 - (n - 1) * 0.35) / n;
    const builds = sl.prompt && sl.reveal ? 2 : 1;
    for (let k = 1; k <= builds; k++) {
      const s = this.content(sl, sl.title, sl.badge);
      const hasBar = sl.prompt || sl.reveal;
      const ch = hasBar ? 3.1 : 4.5;
      cards.forEach((c, i) => {
        const x = 0.9 + i * (cw + 0.35);
        this.rect(s, x, 2.0, cw, ch, { fill: C.white, shadow: true, r: 0.1 });
        if (c.art) this.pic(s, c.art, x + 0.2, 2.15, { w: cw - 0.4, h: hasBar ? 1.45 : 1.9 });
        const ty = c.art ? (hasBar ? 3.7 : 4.2) : 2.3;
        this.text(s, x + 0.1, ty, cw - 0.2, 0.55, c.title || '', { size: 24, font: TF, bold: false, align: 'center' });
        if (c.text && !(sl.hide_text && builds === 2 && k === 1)) this.text(s, x + 0.2, ty + 0.6, cw - 0.4, Math.max(0.4, 2.0 + ch - (ty + 0.6) - 0.12), c.text, { size: 15, color: C.gray, align: 'center' });
      });
      if (hasBar) {
        const dark = builds === 2 ? k === 2 : !sl.prompt;
        this.rect(s, 0.9, 5.45, 11.5, 1.2, { fill: dark ? C.navy : C.yel, line: dark ? null : C.navy, shadow: !dark, r: 0.2 });
        this.text(s, 1.2, 5.45, 10.9, 1.2, dark ? sl.reveal : sl.prompt, { size: 24, align: 'center', valign: 'middle', color: dark ? C.white : C.navy, hl: dark ? C.yel : C.dpink });
      }
      this.notes(s, sl, k - 1);
    }
  }
  define(sl) {
    const s = this.content(sl, sl.title, sl.badge || 'GUIDED NOTES');
    this.rect(s, 0.9, 2.1, 7.2, 2.55, { fill: C.white, shadow: true, r: 0.1 });
    this.text(s, 1.25, 2.28, 6.6, 0.5, String(sl.term || '').toUpperCase(), { size: 18, font: TF, bold: false, color: C.pink });
    this.text(s, 1.25, 2.8, 6.6, 1.75, sl.note ? [sl.text, `{{${plain(sl.note)}}}`] : sl.text, { size: 22 });
    if (sl.callout) {
      this.rect(s, 0.9, 5.0, 7.2, 1.55, { fill: C.yel, shadow: true, r: 0.1 });
      this.text(s, 1.25, 5.0, 6.6, 1.55, sl.callout, { size: 22, valign: 'middle', hl: C.dpink });
    }
    if (sl.art) this.pic(s, sl.art, 8.7, 1.95, { w: 3.8, h: 2.4 });
    (sl.side || []).slice(0, 2).forEach((m, i) => this.math(s, 8.6 + i * 2.15, 5.15, m, { size: 30, color: i ? C.pink : C.navy, maxW: 2.0 }));
    this.notes(s, sl);
  }
  problem(sl) {
    const steps = [sl.predict ? 'predict' : null, sl.task ? 'task' : null].filter(Boolean);
    if (!steps.length) steps.push('none');
    steps.forEach((st, k) => {
      const s = this.content(sl, sl.title, st === 'predict' ? (sl.badge_predict || 'VOTE!') : (sl.badge || 'TRY IT · 3 MIN'));
      if (sl.art) this.pic(s, sl.art, 9.3, 1.35, { w: 3.4, h: 3.2 });
      this.rect(s, 0.9, 2.0, 8.0, 2.3, { fill: C.white, shadow: true, r: 0.1 });
      this.text(s, 1.25, 2.15, 7.4, 2.0, sl.text, { size: 24, valign: 'middle' });
      if (st === 'predict') {
        this.text(s, 0.9, 4.6, 11.5, 0.6, sl.predict.question, { size: 24, font: TF, bold: false, color: C.orange });
        (sl.predict.options || []).slice(0, 2).forEach((o, i) => {
          const x = i ? 6.9 : 0.9;
          this.rect(s, x, 5.35, 5.5, 1.35, { fill: i ? C.red : C.green, shadow: true, r: 0.2 });
          this.text(s, x + 0.2, 5.35, 5.1, 1.35, `${i + 1} finger${i ? 's' : ''}: ${o}`, { size: 22, color: C.white, hl: C.white, align: 'center', valign: 'middle' });
        });
      } else if (st === 'task') {
        this.rect(s, 0.9, 4.75, 11.5, 1.9, { fill: C.yel, shadow: true, r: 0.12 });
        this.pic(s, 'board', 1.2, 4.9, { h: 1.6 });
        this.text(s, 3.1, 4.75, 9.0, 1.9, [sl.task.text, sl.task.hint ? `{{Tip:}} ${sl.task.hint}` : ''].filter(Boolean), { size: 22, valign: 'middle', hl: C.dpink });
      }
      this.notes(s, sl, k);
    });
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 7);
    const x0 = 2.6, x1 = 12.2, ys = [3.0, 4.75], cols = [C.navy, C.pink];
    for (let k = 1; k <= n; k++) {
      const s = this.content(sl, sl.title, sl.badge || 'WATCH IT GROW');
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.text(s, 0.4, y - 0.3, 2.0, 0.6, r.label, { size: 22, font: TF, bold: false, color: col, align: 'right', valign: 'middle' });
        this.line(s, x0 - 0.1, y, x1 + 0.3, y, col, 5);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1);
          this.line(s, x, y - 0.18, x, y + 0.18, col, 4);
          const v = (r.values || [])[i];
          const ly = ri === 0 ? y - 0.7 : y + 0.75;
          if (i < k && v != null) this.math(s, x - 0.9, ly, String(v), { size: 28, color: col, align: 'center', width: 1.8 });
          else if (i === k && k === n - 1) this.text(s, x - 0.5, ri === 0 ? y - 1.1 : y + 0.35, 1.0, 0.8, '?', { size: 40, font: TF, bold: false, color: C.orange, align: 'center', shrink: false });
          if (i >= 1 && i < k && sl.step_labels?.[ri]) {
            const xm = x - (x1 - x0) / (n - 1) / 2;
            this.text(s, xm - 0.7, ri === 0 ? y - 0.5 : y + 0.15, 1.4, 0.35, sl.step_labels[ri], { size: 12, color: C.gray, align: 'center', shrink: false });
          }
        }
      });
      if (k === n) { const x = x1; this.rect(s, x - 0.75, ys[0] - 1.15, 1.5, 3.35, { line: C.pink, lw: 4, r: 0.3 }); }
      const cap = (sl.captions || [])[k - 1] || '';
      if (cap) this.bar(s, 6.1, cap, { dark: k === n });
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const s = this.content(sl, null);
    this.rect(s, 0, 1.2, 13.333, 3.2, { fill: C.pink, line: null, shape: 'rect' });
    this.text(s, 0.8, 1.45, 8.8, 0.8, sl.lead || '', { size: 32, font: TF, bold: false, color: C.white });
    this.text(s, 0.8, 2.3, 9.2, 1.75, sl.big || '', { size: 64, font: TF, bold: false, color: C.yel, valign: 'middle' });
    if (sl.art) this.pic(s, sl.art, 10.1, 1.25, { w: 2.9, h: 3.1 });
    if (sl.check) {
      this.pic(s, 'check', 0.9, 4.95, { h: 1.4 });
      this.text(s, 2.55, 4.85, 10.2, 1.7, `{{Check:}} ${sl.check}`, { size: 22, valign: 'middle', hl: C.green });
    }
    this.notes(s, sl);
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    for (let k = 1; k <= n; k++) {
      const s = this.content(sl, sl.title, sl.badge);
      this.rect(s, 0.9, 2.0, 11.5, 3.3, { fill: C.white, shadow: true, r: 0.08 });
      if (sl.complex) {
        this.text(s, 1.1, 2.12, 4.2, 0.4, sl.complex_label || 'complex fraction', { size: 14, color: C.gray, align: 'center', shrink: false });
        this.math(s, 1.1, 3.1, sl.complex.top, { size: 28, color: C.pink, align: 'center', width: 4.2 });
        this.line(s, 1.4, 3.7, 5.0, 3.7, C.navy, 5);
        this.math(s, 1.1, 4.35, sl.complex.bottom, { size: 28, align: 'center', width: 4.2 });
      }
      const lx = sl.complex ? 5.6 : 1.3, lw = sl.complex ? 6.6 : 10.8;
      lines.slice(0, k - 1).forEach((l, i) => {
        const y = lines.length === 1 ? 3.65 : 2.75 + i * (2.0 / Math.max(lines.length - 1, 1));
        this.math(s, lx, y, l, { size: 30, color: i === lines.length - 1 ? C.pink : C.navy, maxW: lw });
      });
      const cap = (sl.captions || [])[k - 1];
      if (cap) this.bar(s, 5.65, cap, { dark: k === n, h: 1.05 });
      this.notes(s, sl, k - 1);
    }
  }
  keyidea(sl) {
    const s = this.content({ ...sl, dark: true, section: sl.section || 'KEY IDEA', phase: sl.phase || 'challenge' }, null);
    this.pic(s, 'bulb', 0.9, 1.4, { h: 3.0 });
    this.text(s, 4.0, 1.5, 8.6, 0.7, sl.label || 'KEY IDEA', { size: 28, font: TF, bold: false, color: C.yel });
    this.text(s, 4.0, 2.25, 8.6, 2.4, sl.text || '', { size: 36, font: TF, bold: false, color: C.white, hl: C.yel, spacing: 1.0 });
    if (sl.math) { this.rect(s, 0.9, 5.0, 11.5, 1.6, { fill: C.white, line: null, r: 0.15 }); this.math(s, 0.9, 5.8, sl.math, { size: 30, align: 'center', width: 11.5 }); }
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length || 1, cw = (12.0 - (n - 1) * 0.25) / n;
    const s = this.content(sl, sl.title, sl.badge || 'GUIDED NOTES');
    st.forEach((p, i) => {
      const x = 0.65 + i * (cw + 0.25);
      this.rect(s, x, 2.05, cw, 4.6, { fill: C.white, shadow: true, r: 0.1 });
      this.rect(s, x, 2.05, cw, 1.0, { fill: SC()[i], r: 0.2 });
      this.text(s, x, 2.05, cw, 1.0, `STEP ${i + 1}`, { size: 26, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle', shrink: false });
      this.text(s, x + 0.2, 3.3, cw - 0.4, 1.95, p.title || '', { size: 26, font: TF, bold: false, align: 'center', valign: 'middle', spacing: 1.0 });
      if (p.sub) this.text(s, x + 0.2, 5.35, cw - 0.4, 1.15, p.sub, { size: 15, color: C.gray, align: 'center' });
    });
    this.notes(s, sl);
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5);
    if (sl.mode === 'together') {
      const n = lines.length + 1;
      for (let k = 1; k <= n; k++) {
        const s = this.content(sl, sl.title, sl.badge || 'SOLVE TOGETHER');
        if (sl.art) this.pic(s, sl.art, 10.3, 1.7, { w: 2.4, h: 2.7 });
        this.rect(s, 0.9, 1.95, 9.1, 1.3, { fill: C.white, shadow: true, r: 0.12 });
        this.text(s, 1.2, 1.95, 8.6, 1.3, sl.text, { size: 21, valign: 'middle' });
        const gap = Math.min(0.66, 2.6 / Math.max(lines.length, 1));
        lines.slice(0, k - 1).forEach((l, i) => {
          const y = 3.5 + i * gap;
          this.pill(s, 0.9, y, l.label || `Step ${i + 1}`, SC()[i % 5], C.white, 13, 0.5, 1.6);
          this.math(s, 2.75, y + 0.25, l.math, { size: 22, maxW: 9.4 });
        });
        if (k === n && sl.result) {
          this.rect(s, 0.9, 6.2, 11.5, 0.8, { fill: C.navy, line: null, r: 0.2 });
          this.text(s, 1.1, 6.2, sl.check ? 6.6 : 11.1, 0.8, sl.result, { size: 24, font: TF, bold: false, color: C.yel, align: sl.check ? 'left' : 'center', valign: 'middle' });
          if (sl.check) this.text(s, 7.85, 6.22, 4.4, 0.76, `Check: ${plain(sl.check)}`, { size: 13, color: C.white, align: 'left', valign: 'middle' });
        }
        this.notes(s, sl, k - 1);
      }
      return;
    }
    // you-do: problem + think box, then the solution
    let s = this.content(sl, sl.title, sl.badge || 'WHITEBOARDS · 2 MIN');
    if (sl.art) this.pic(s, sl.art, 9.9, 1.65, { w: 2.8, h: 2.7 });
    this.rect(s, 0.9, 2.0, 8.6, 1.9, { fill: C.white, shadow: true, r: 0.12 });
    this.text(s, 1.2, 2.0, 8.0, 1.9, sl.text, { size: 22, valign: 'middle' });
    this.rect(s, 0.9, 4.4, 11.5, 2.2, { fill: C.yel, shadow: true, r: 0.12 });
    this.pic(s, 'board', 1.2, 4.6, { h: 1.8 });
    const think = sl.think || {};
    this.text(s, 3.2, 4.4, 9.0, 2.2, [think.text || 'Solve on your whiteboard. Hold it up when you are done!', think.hint ? `{{Hint:}} ${think.hint}` : ''].filter(Boolean), { size: 22, valign: 'middle', hl: C.dpink });
    this.notes(s, sl, 0);
    this.flush(); // the solution is its own slide
    s = this.content(sl, `${sl.title}: solution`, 'CHECK YOUR WORK');
    if (sl.art) this.pic(s, sl.art, 10.4, 1.45, { w: 2.2, h: 2.0 });
    const gap = Math.min(0.82, 3.0 / Math.max(lines.length, 1));
    lines.forEach((l, i) => {
      const y = 2.35 + i * gap;
      this.text(s, 0.9, y - 0.25, 2.4, 0.5, l.label || '', { size: 16, color: C.gray, valign: 'middle' });
      this.math(s, 3.4, y, l.math, { size: 24, maxW: 6.8 });
    });
    const yb = 2.35 + lines.length * gap;
    this.rect(s, 0.9, yb - 0.1, 11.5, 1.0, { fill: C.navy, line: null, r: 0.2 });
    this.text(s, 1.1, yb - 0.1, 11.1, 1.0, sl.result || '', { size: 28, font: TF, bold: false, color: C.yel, align: 'center', valign: 'middle' });
    if (sl.check) this.text(s, 0.9, yb + 1.05, 11.5, 0.6, `Check: ${plain(sl.check)}`, { size: 17, color: C.green, align: 'center' });
    this.notes(s, sl, 1);
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 2.9, ty = nr === 3 ? 3.15 : 3.35, cw = Math.min(2.0, 9.2 / n), rh = nr === 3 ? 0.8 : 0.9;
    const rowCol = (ri) => [C.navy, C.pink, C.green][ri];
    for (let k = 1; k <= 2; k++) {
      const s = this.content(sl, sl.title, k === 1 ? (sl.badge || 'USE A RATIO TABLE') : 'CHECK YOUR WORK');
      if (sl.art) this.pic(s, sl.art, 10.5, 1.4, { w: 2.3, h: 2.1 });
      this.text(s, 0.9, 1.85, 9.4, 1.0, sl.text || '', { size: 20 });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = rowCol(ri);
        this.rect(s, 0.9, y, 2.0, rh, { fill: col, shape: 'rect' });
        this.text(s, 0.95, y, 1.9, rh, r.label, { size: 18, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle' });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw;
          this.rect(s, x, y, cw, rh, { fill: C.white, shape: 'rect' });
          const v = (r.values || [])[i];
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 24, color: col, align: 'center', width: cw });
          else this.text(s, x, y, cw, rh, '?', { size: 28, font: TF, bold: false, color: C.orange, align: 'center', valign: 'middle', shrink: false });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.28, xe, ty - 0.28, C.orange, 4, true);
        this.text(s, (tx + xe) / 2 - 1.4, ty - 0.78, 2.8, 0.45, sl.arrow_label, { size: 22, font: TF, bold: false, color: C.orange, align: 'center', shrink: false });
        if (nr === 2) {
          this.line(s, tx + cw / 2, ty + 2 * rh + 0.28, xe, ty + 2 * rh + 0.28, C.orange, 4, true);
          this.text(s, (tx + xe) / 2 - 1.4, ty + 2 * rh + 0.3, 2.8, 0.45, sl.arrow_label, { size: 22, font: TF, bold: false, color: C.orange, align: 'center', shrink: false });
        }
      }
      this.bar(s, 6.0, k === 1 ? (sl.prompt || '') : (sl.result || ''), { dark: k === 2 });
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.content(sl, sl.title || 'Spot the mistake!', k === 1 ? 'DETECTIVES · 1 MIN' : 'CASE CLOSED');
      if (sl.art) this.pic(s, sl.art, 10.3, 1.35, { w: 2.5, h: 2.9 });
      this.pic(s, 'detective', 9.5, 1.3, { h: 1.2 });
      this.text(s, 0.9, 1.9, 8.5, 0.8, sl.setup || '', { size: 22 });
      this.rect(s, 0.9, 2.75, 8.8, 1.3, { fill: C.white, shadow: true, r: 0.08 });
      this.math(s, 0.9, 3.4, sl.wrong, { size: 26, align: 'center', width: 8.8 });
      if (k === 1) {
        this.rect(s, 0.9, 4.6, 11.5, 1.9, { fill: C.yel, shadow: true, r: 0.12 });
        this.text(s, 1.2, 4.6, 11.0, 1.9, sl.prompt || 'With a partner: find the mistake.', { size: 24, align: 'center', valign: 'middle', hl: C.dpink });
      } else {
        this.pic(s, 'cross', 9.25, 2.85, { h: 1.1 });
        this.rect(s, 0.9, 4.35, 11.5, 1.2, { fill: C.white, line: C.green, lw: 4, r: 0.12 });
        this.pic(s, 'check', 1.1, 4.45, { h: 1.0 });
        this.math(s, 2.3, 4.95, sl.correct, { size: 26, maxW: 9.8 });
        this.text(s, 0.9, 5.75, 11.5, 1.1, sl.explanation || '', { size: 18, align: 'center' });
      }
      this.notes(s, sl, k - 1);
    }
  }
  agree(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.content({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Agree or disagree?', 'THUMBS UP · THUMBS DOWN');
      this.rect(s, 0.9, 2.0, 11.5, 2.0, { fill: C.white, shadow: true, r: 0.12 });
      this.text(s, 1.3, 2.0, 10.7, 2.0, `"${plain(sl.statement)}"`, { size: 28, font: TF, bold: false, align: 'center', valign: 'middle' });
      if (k === 1) {
        [['AGREE', 'Thumbs up', C.green, 0.9], ['DISAGREE', 'Thumbs down', C.red, 6.85]].forEach(([a, b, c, x]) => {
          this.rect(s, x, 4.5, 5.55, 1.9, { fill: c, shadow: true, r: 0.15 });
          this.text(s, x, 4.6, 5.55, 1.0, a, { size: 40, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle' });
          this.text(s, x, 5.55, 5.55, 0.6, b, { size: 20, color: C.white, align: 'center', bold: false });
        });
      } else {
        const ok = sl.answer !== 'disagree';
        this.pic(s, ok ? 'check' : 'cross', 0.9, 4.45, { h: 1.6 });
        this.text(s, 2.8, 4.35, 9.6, 2.2, `{{${ok ? 'AGREE!' : 'DISAGREE!'}}} ${sl.explanation || ''}`, { size: 24, valign: 'middle', hl: ok ? C.green : C.red });
      }
      this.notes(s, sl, k - 1);
    }
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD';
    for (let k = 1; k <= 2; k++) {
      const s = this.content({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Which one is right?', 'FOUR CORNERS');
      this.text(s, 0.9, 1.85, 11.5, 0.8, sl.question || '', { size: 24 });
      opts.forEach((o, i) => {
        const x = 0.9 + (i % 2) * 5.85, y = 2.8 + Math.floor(i / 2) * 1.95, right = i === sl.correct;
        const dim = k === 2 && !right;
        this.rect(s, x, y, 5.6, 1.7, { fill: dim ? C.mute : C.white, shadow: !dim, line: k === 2 && right ? C.green : C.navy, lw: k === 2 && right ? 5 : 2.5, r: 0.15 });
        this.rect(s, x + 0.25, y + 0.3, 1.1, 1.1, { fill: SC()[i], shape: 'oval' });
        this.text(s, x + 0.25, y + 0.3, 1.1, 1.1, L[i], { size: 32, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle', shrink: false });
        this.math(s, x + 1.6, y + 0.85, o, { size: 30, color: dim ? C.mutetx : C.navy, maxW: right && k === 2 ? 2.2 : 3.8 });
        if (k === 2 && right && sl.answer_label) this.text(s, x + 3.85, y + 0.45, 1.65, 0.8, sl.answer_label, { size: 20, font: TF, bold: false, color: C.green, valign: 'middle' });
      });
      if (k === 2 && sl.explain) this.text(s, 0.9, 6.75, 11.5, 0.3, '', { size: 10 });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) {
    const items = (sl.items || []).slice(0, 4), n = items.length || 1, cw = (12.0 - (n - 1) * 0.25) / n;
    const s = this.content({ ...sl, phase: sl.phase || 'wrapup' }, sl.title || 'Where do we use this?');
    items.forEach((it, i) => {
      const x = 0.65 + i * (cw + 0.25);
      this.rect(s, x, 2.0, cw, 4.6, { fill: C.white, shadow: true, r: 0.1 });
      if (it.art) this.pic(s, it.art, x + 0.3, 2.2, { w: cw - 0.6, h: 1.9 });
      this.text(s, x + 0.1, 4.25, cw - 0.2, 0.6, it.title || '', { size: 22, font: TF, bold: false, align: 'center' });
      this.text(s, x + 0.2, 4.9, cw - 0.4, 1.6, it.text || '', { size: 16, color: C.gray, align: 'center' });
    });
    this.notes(s, sl);
  }
  takeaway(sl) {
    const s = this.content({ ...sl, phase: 'wrapup', dark: true }, null);
    this.text(s, 0.9, 1.25, 11.5, 0.7, 'KEY TAKEAWAY', { size: 28, font: TF, bold: false, color: C.yel });
    this.text(s, 0.9, 2.0, 11.5, 2.1, sl.text || '', { size: 32, font: TF, bold: false, color: C.white, hl: C.yel, spacing: 1.0 });
    if (sl.emphasis) { this.rect(s, 0.9, 4.25, 11.5, 1.15, { fill: C.white, line: null, r: 0.15 }); this.text(s, 1.2, 4.25, 11.0, 1.15, sl.emphasis, { size: 26, align: 'center', valign: 'middle' }); }
    (sl.chips || []).slice(0, 3).forEach((t, i) => {
      const x = 0.9 + i * 3.9;
      this.rect(s, x, 5.7, 3.6, 0.8, { fill: SC()[i], line: null, r: 0.4 });
      this.text(s, x + 0.1, 5.7, 3.4, 0.8, '✓ ' + t, { size: 18, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle' });
    });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.newSlide(C.pink);
    this.pic(s, 'ticket', 7.6, 1.2, { h: 4.6 });
    this.text(s, 0.9, 1.9, 7.0, 1.9, sl.title || 'Time for your Exit Ticket!', { size: 58, font: TF, bold: false, color: C.white, spacing: 0.95 });
    this.text(s, 0.95, 4.15, 6.5, 1.6, sl.text || 'Work on your own. Show your steps.', { size: 24 });
    this.notes(s, sl);
  }
}

// ── "Studio" layout: a second, structurally different look for the lesson ────
// Every content slide has a full-height color panel on the left (section,
// title, activity, illustration) and the content on white at the right; soft
// tinted cards without outlines or offset shadows; vertical timelines and rows.
const tint = (hex, f) => {
  const n = parseInt(hex, 16), m = (v) => Math.round(v + (255 - v) * f);
  return ((1 << 24) + (m(n >> 16) << 16) + (m((n >> 8) & 255) << 8) + m(n & 255)).toString(16).slice(1).toUpperCase();
};
const X = 4.75, W = 8.1; // content area

class Studio extends Deck {
  frame(sl, title, badge, art) {
    const P = ph(sl.phase), s = this.newSlide(C.white), tc = P.text;
    this.rect(s, 0, 0, 4.25, 7.5, { fill: P.color, line: null, shape: 'rect' });
    s.addText(String(sl.section || P.label), { x: 0.45, y: 0.5, w: 3.4, h: 0.4, fontFace: BF, fontSize: 14, bold: true, color: tc, charSpacing: 3, margin: 0 });
    this.rect(s, 0.45, 0.95, 0.55, 0.07, { fill: tc, line: null, shape: 'rect' });
    if (title) this.text(s, 0.45, 1.2, 3.45, 2.5, title, { size: 32, color: tc, hl: tc, spacing: 1.0 });
    const b = sl.optional ? 'IF TIME · OPTIONAL' : badge;
    if (b) this.pill(s, 0.45, 3.85, b, C.white, C.navy, 13, 0.44);
    if (art) this.pic(s, art, 0.45, 4.55, { w: 3.35, h: 2.45 });
    else this.motif(s, this.theme.motif, 0.6, 5.6, 3.0, 1.0, { alpha: 35, dark: tc === C.white });
    this.text(s, X, 7.08, W, 0.28, this.foot, { size: 10, color: C.gray, bold: false, shrink: false });
    return s;
  }
  box(s, x, y, w, h, fill) { this.rect(s, x, y, w, h, { fill, line: null, r: 0.16 }); }
  bandMsg(s, y, txt, dark, h = 1.0) {
    this.box(s, X, y, W, h, dark ? C.navy : tint(C.yel, 0.55));
    this.text(s, X + 0.3, y, W - 0.6, h, txt, { size: 20, valign: 'middle', color: dark ? C.white : C.navy, hl: dark ? C.yel : C.dpink });
  }
  story(s, y, h, txt, size = 24) {
    this.rect(s, X, y + 0.05, 0.09, h - 0.1, { fill: C.pink, line: null, shape: 'rect' });
    this.text(s, X + 0.35, y, W - 0.35, h, txt, { size, valign: 'middle' });
  }
  divider(sl) { const t = this.theme; this.theme = { ...t, divider: 'split' }; super.divider(sl); this.theme = t; }

  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3);
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: 'donow' }, 'Do Now', sl.badge || 'ON YOUR OWN · 4 MIN', sl.art || 'timer');
      if (sl.skill) this.text(s, X, 0.6, W, 0.5, sl.skill, { size: 16, color: C.gray });
      probs.forEach((p, i) => {
        const y = 1.3 + i * 1.3;
        this.box(s, X, y, W, 1.1, tint(SC()[i], 0.84));
        this.rect(s, X + 0.25, y + 0.2, 0.7, 0.7, { fill: SC()[i], line: null, shape: 'oval' });
        this.text(s, X + 0.25, y + 0.2, 0.7, 0.7, String(i + 1), { size: 22, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle', shrink: false });
        this.math(s, X + 1.25, y + 0.55, p.q, { size: 30, maxW: 3.9 });
        if (k === 2) this.math(s, X + 5.3, y + 0.55, p.a, { size: 24, color: C.dpink, maxW: 2.6 });
      });
      this.bandMsg(s, 5.4, k === 1 ? (sl.reminder || 'Show your work.') : (sl.after || "You'll need this skill today!"), k === 2);
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    const s = this.frame({ ...sl, phase: 'goal' }, "Today's Goal", null, 'check');
    s.addText('LEARNING TARGET', { x: X, y: 0.8, w: W, h: 0.4, fontFace: BF, fontSize: 15, bold: true, color: C.pink, charSpacing: 3, margin: 0 });
    this.text(s, X, 1.3, W, 2.3, sl.target || '', { size: 32, valign: 'top' });
    this.rect(s, X, 3.85, W, 0.04, { fill: tint(C.navy, 0.8), line: null, shape: 'rect' });
    s.addText('ESSENTIAL QUESTION', { x: X, y: 4.15, w: W, h: 0.4, fontFace: BF, fontSize: 15, bold: true, color: C.orange, charSpacing: 3, margin: 0 });
    this.text(s, X, 4.65, W, 2.0, sl.question || '', { size: 26, color: C.navy });
    this.notes(s, sl);
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4), n = cards.length || 1, cw = (W - (n - 1) * 0.25) / n;
    const builds = sl.prompt && sl.reveal ? 2 : 1, hasBar = sl.prompt || sl.reveal, ch = hasBar ? 3.55 : 5.6;
    for (let k = 1; k <= builds; k++) {
      const s = this.frame(sl, sl.title, sl.badge, null);
      cards.forEach((c, i) => {
        const x = X + i * (cw + 0.25);
        this.box(s, x, 0.65, cw, ch, tint(SC()[i], 0.85));
        if (c.art) this.pic(s, c.art, x + 0.2, 0.85, { w: cw - 0.4, h: hasBar ? 1.45 : 2.2 });
        const ty = c.art ? (hasBar ? 2.4 : 3.2) : 0.95;
        this.text(s, x + 0.15, ty, cw - 0.3, 0.5, c.title || '', { size: 20, align: 'center' });
        if (c.text && !(sl.hide_text && builds === 2 && k === 1)) this.text(s, x + 0.2, ty + 0.55, cw - 0.4, 0.65 + ch - (ty + 0.55) - 0.1, c.text, { size: 14, color: C.gray, align: 'center', bold: false });
      });
      if (hasBar) {
        const dark = builds === 2 ? k === 2 : !sl.prompt;
        this.bandMsg(s, 4.55, dark ? sl.reveal : sl.prompt, dark, 1.9);
      }
      this.notes(s, sl, k - 1);
    }
  }
  define(sl) {
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES', sl.art);
    this.text(s, X, 0.65, W, 0.8, sl.term || '', { size: 38, font: TF, bold: false, color: C.pink });
    this.text(s, X, 1.5, W, 1.7, sl.text || '', { size: 24 });
    if (sl.note) this.text(s, X, 3.2, W, 0.95, sl.note, { size: 18, color: C.gray, bold: false });
    if (sl.callout) { this.box(s, X, 4.3, W, 1.2, tint(C.yel, 0.55)); this.text(s, X + 0.3, 4.3, W - 0.6, 1.2, sl.callout, { size: 21, valign: 'middle', hl: C.dpink }); }
    (sl.side || []).slice(0, 2).forEach((m, i) => this.math(s, X + 0.2 + i * 3.4, 6.25, m, { size: 30, color: i ? C.pink : C.navy, maxW: 3.1 }));
    this.notes(s, sl);
  }
  problem(sl) {
    const steps = [sl.predict ? 'predict' : null, sl.task ? 'task' : null].filter(Boolean);
    if (!steps.length) steps.push('none');
    steps.forEach((st, k) => {
      const s = this.frame(sl, sl.title, st === 'predict' ? (sl.badge_predict || 'VOTE!') : (sl.badge || 'TRY IT · 3 MIN'), sl.art);
      this.story(s, 0.6, 2.85, sl.text, 25);
      if (st === 'predict') {
        this.text(s, X, 3.75, W, 0.55, sl.predict.question, { size: 21, color: C.orange });
        (sl.predict.options || []).slice(0, 2).forEach((o, i) => {
          const w = (W - 0.3) / 2, x = X + i * (w + 0.3);
          this.box(s, x, 4.5, w, 1.75, i ? C.red : C.green);
          this.text(s, x + 0.2, 4.5, w - 0.4, 1.75, [`${i + 1} finger${i ? 's' : ''}`, o], { size: 22, color: C.white, hl: C.white, align: 'center', valign: 'middle' });
        });
      } else if (st === 'task') {
        this.box(s, X, 3.8, W, 2.5, tint(C.yel, 0.55));
        this.pic(s, 'board', X + 0.3, 4.15, { h: 1.8 });
        this.text(s, X + 2.4, 3.8, W - 2.7, 2.5, [sl.task.text, sl.task.hint ? `{{Tip:}} ${sl.task.hint}` : ''].filter(Boolean), { size: 21, valign: 'middle', hl: C.dpink });
      }
      this.notes(s, sl, k);
    });
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 7);
    const x0 = X + 1.75, x1 = X + W - 0.45, ys = [1.9, 3.75], cols = [C.navy, C.pink];
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge || 'WATCH IT GROW', null);
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.text(s, X, y - 0.3, 1.55, 0.6, r.label, { size: 18, color: col, align: 'right', valign: 'middle' });
        this.line(s, x0 - 0.1, y, x1 + 0.25, y, col, 4);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1);
          this.line(s, x, y - 0.15, x, y + 0.15, col, 3);
          const v = (r.values || [])[i], ly = ri === 0 ? y - 0.62 : y + 0.66;
          if (i < k && v != null && v !== '') this.math(s, x - 0.8, ly, String(v), { size: 24, color: col, align: 'center', width: 1.6 });
          else if (i === k && k === n - 1) this.text(s, x - 0.45, ri === 0 ? y - 1.0 : y + 0.3, 0.9, 0.75, '?', { size: 34, font: TF, bold: false, color: C.orange, align: 'center', shrink: false });
          if (i >= 1 && i < k && sl.step_labels?.[ri]) {
            const xm = x - (x1 - x0) / (n - 1) / 2;
            this.text(s, xm - 0.6, ri === 0 ? y - 0.42 : y + 0.12, 1.2, 0.3, sl.step_labels[ri], { size: 11, color: C.gray, align: 'center', shrink: false, bold: false });
          }
        }
      });
      if (k === n) this.rect(s, x1 - 0.62, ys[0] - 1.05, 1.24, 3.1, { fill: null, line: C.pink, lw: 3.5, r: 0.3 });
      const cap = (sl.captions || [])[k - 1] || '';
      if (cap) this.bandMsg(s, 5.25, cap, k === n, 1.2);
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const s = this.frame(sl, sl.lead || '', null, sl.art);
    this.text(s, X, 0.9, W, 3.2, sl.big || '', { size: 66, font: TF, bold: false, color: C.pink, valign: 'middle', spacing: 0.95 });
    if (sl.check) {
      this.box(s, X, 4.55, W, 1.9, tint(C.green, 0.82));
      this.pic(s, 'check', X + 0.3, 4.8, { h: 1.4 });
      this.text(s, X + 2.0, 4.55, W - 2.3, 1.9, `{{Check:}} ${sl.check}`, { size: 20, valign: 'middle', hl: C.green });
    }
    this.notes(s, sl);
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge, null);
      let lx = X + 0.2, lw = W - 0.4;
      if (sl.complex) {
        this.box(s, X, 0.7, 3.4, 3.9, tint(C.cyan, 0.75));
        this.text(s, X, 0.85, 3.4, 0.4, sl.complex_label || 'complex fraction', { size: 13, color: C.gray, align: 'center', shrink: false, bold: false });
        this.math(s, X, 2.05, sl.complex.top, { size: 28, color: C.pink, align: 'center', width: 3.4 });
        this.line(s, X + 0.35, 2.65, X + 3.05, 2.65, C.navy, 5);
        this.math(s, X, 3.3, sl.complex.bottom, { size: 28, align: 'center', width: 3.4 });
        lx = X + 3.8; lw = W - 3.9;
      }
      lines.slice(0, k - 1).forEach((l, i) => this.math(s, lx, 1.3 + i * 1.3, l, { size: 30, color: i === lines.length - 1 ? C.pink : C.navy, maxW: lw }));
      const cap = (sl.captions || [])[k - 1];
      if (cap) this.bandMsg(s, 5.1, cap, k === n, 1.3);
      this.notes(s, sl, k - 1);
    }
  }
  keyidea(sl) {
    const s = this.newSlide(C.yel);
    this.text(s, 0.7, -0.35, 2.2, 2.6, '“', { size: 220, font: TF, bold: false, color: C.pink, shrink: false });
    s.addText(String(sl.label || 'KEY IDEA'), { x: 2.6, y: 0.9, w: 6, h: 0.45, fontFace: BF, fontSize: 18, bold: true, color: C.navy, charSpacing: 4, margin: 0 });
    this.rect(s, 2.6, 1.42, 0.7, 0.08, { fill: C.navy, line: null, shape: 'rect' });
    this.text(s, 2.6, 1.7, 9.9, 2.9, sl.text || '', { size: 36, font: TF, bold: false, color: C.navy, hl: C.dpink, spacing: 1.0, valign: 'middle' });
    if (sl.math) { this.box(s, 2.6, 4.95, 9.9, 1.55, C.white); this.math(s, 2.6, 5.72, sl.math, { size: 30, align: 'center', width: 9.9 }); }
    this.text(s, 2.6, 7.08, 9, 0.28, this.foot, { size: 10, color: C.navy, bold: false, shrink: false });
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length || 1, rh = Math.min(1.3, 6.0 / n);
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES', null);
    this.line(s, X + 0.4, 0.95, X + 0.4, 0.65 + (n - 1) * rh + 0.3, tint(C.navy, 0.7), 3);
    st.forEach((p, i) => {
      const y = 0.6 + i * rh;
      this.rect(s, X + 0.05, y, 0.7, 0.7, { fill: SC()[i], line: null, shape: 'oval' });
      this.text(s, X + 0.05, y, 0.7, 0.7, String(i + 1), { size: 22, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle', shrink: false });
      this.text(s, X + 1.1, y - 0.02, W - 1.1, 0.5, p.title || '', { size: 22 });
      if (p.sub) this.text(s, X + 1.1, y + 0.45, W - 1.1, Math.max(0.35, rh - 0.55), p.sub, { size: 15, color: C.gray, bold: false });
    });
    this.notes(s, sl);
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5);
    if (sl.mode === 'together') {
      const n = lines.length + 1, gap = Math.min(0.72, 3.3 / Math.max(lines.length, 1));
      for (let k = 1; k <= n; k++) {
        const s = this.frame(sl, sl.title, sl.badge || 'SOLVE TOGETHER', sl.art);
        this.story(s, 0.55, 1.45, sl.text, 21);
        lines.slice(0, k - 1).forEach((l, i) => {
          const y = 2.35 + i * gap;
          this.pill(s, X, y, l.label || `Step ${i + 1}`, SC()[i % 5], C.white, 12, 0.48, 1.65);
          this.math(s, X + 1.9, y + 0.24, l.math, { size: 22, maxW: W - 2.0 });
        });
        if (k === n && sl.result) {
          this.box(s, X, 6.05, W, 0.85, C.navy);
          this.text(s, X + 0.25, 6.05, sl.check ? 4.4 : W - 0.5, 0.85, sl.result, { size: 22, font: TF, bold: false, color: C.yel, valign: 'middle', align: sl.check ? 'left' : 'center' });
          if (sl.check) this.text(s, X + 4.8, 6.07, W - 5.0, 0.81, `Check: ${plain(sl.check)}`, { size: 12, color: C.white, valign: 'middle', bold: false });
        }
        this.notes(s, sl, k - 1);
      }
      return;
    }
    let s = this.frame(sl, sl.title, sl.badge || 'WHITEBOARDS · 2 MIN', sl.art);
    this.story(s, 0.6, 2.4, sl.text, 24);
    this.box(s, X, 3.45, W, 2.9, tint(C.yel, 0.55));
    this.pic(s, 'board', X + 0.3, 3.95, { h: 1.9 });
    const think = sl.think || {};
    this.text(s, X + 2.5, 3.45, W - 2.8, 2.9, [think.text || 'Solve on your whiteboard. Hold it up when you are done!', think.hint ? `{{Hint:}} ${think.hint}` : ''].filter(Boolean), { size: 21, valign: 'middle', hl: C.dpink });
    this.notes(s, sl, 0);
    this.flush();
    s = this.frame(sl, `${sl.title}: solution`, 'CHECK YOUR WORK', sl.art);
    const gap = Math.min(0.85, 3.7 / Math.max(lines.length, 1));
    lines.forEach((l, i) => {
      const y = 1.0 + i * gap;
      this.text(s, X, y - 0.25, 2.1, 0.5, l.label || '', { size: 15, color: C.gray, valign: 'middle', bold: false });
      this.math(s, X + 2.2, y, l.math, { size: 24, maxW: W - 2.3 });
    });
    const yb = Math.min(1.0 + lines.length * gap, 5.0);
    this.box(s, X, yb, W, 1.0, C.navy);
    this.text(s, X + 0.2, yb, W - 0.4, 1.0, sl.result || '', { size: 24, font: TF, bold: false, color: C.yel, align: 'center', valign: 'middle' });
    if (sl.check) this.text(s, X, yb + 1.1, W, 0.7, `Check: ${plain(sl.check)}`, { size: 16, color: C.green, align: 'center' });
    this.notes(s, sl, 1);
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = X + 1.7, ty = nr === 3 ? 2.45 : 2.6, cw = Math.min(1.5, (W - 1.8) / n), rh = nr === 3 ? 0.78 : 0.85;
    const rowCol = (ri) => [C.navy, C.pink, C.green][ri], rowTint = (ri) => tint([C.cyan, C.pink, C.green][ri], 0.85);
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title, k === 1 ? (sl.badge || 'USE A RATIO TABLE') : 'CHECK YOUR WORK', sl.art);
      this.text(s, X, 0.6, W, 1.2, sl.text || '', { size: 19 });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = rowCol(ri);
        this.rect(s, X, y, 1.7, rh, { fill: col, line: C.white, lw: 2, shape: 'rect' });
        this.text(s, X + 0.05, y, 1.6, rh, r.label, { size: 16, color: C.white, align: 'center', valign: 'middle' });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw;
          this.rect(s, x, y, cw, rh, { fill: rowTint(ri), line: C.white, lw: 2, shape: 'rect' });
          const v = (r.values || [])[i];
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 22, color: col, align: 'center', width: cw });
          else this.text(s, x, y, cw, rh, '?', { size: 26, font: TF, bold: false, color: C.orange, align: 'center', valign: 'middle', shrink: false });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.25, xe, ty - 0.25, C.orange, 3.5, true);
        this.text(s, (tx + xe) / 2 - 1.3, ty - 0.72, 2.6, 0.42, sl.arrow_label, { size: 18, color: C.orange, align: 'center', shrink: false });
        if (nr === 2) {
          this.line(s, tx + cw / 2, ty + 2 * rh + 0.25, xe, ty + 2 * rh + 0.25, C.orange, 3.5, true);
          this.text(s, (tx + xe) / 2 - 1.3, ty + 2 * rh + 0.3, 2.6, 0.42, sl.arrow_label, { size: 18, color: C.orange, align: 'center', shrink: false });
        }
      }
      this.bandMsg(s, 5.35, k === 1 ? (sl.prompt || '') : (sl.result || ''), k === 2, 1.2);
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title || 'Spot the mistake!', k === 1 ? 'DETECTIVES · 1 MIN' : 'CASE CLOSED', sl.art || 'detective');
      this.text(s, X, 0.55, W, 0.95, sl.setup || '', { size: 21 });
      this.box(s, X, 1.6, W, 1.3, tint(C.red, 0.86));
      this.math(s, X + 0.2, 2.25, sl.wrong, { size: 24, maxW: W - 1.4 });
      if (k === 1) {
        this.box(s, X, 3.3, W, 2.0, tint(C.yel, 0.55));
        this.text(s, X + 0.3, 3.3, W - 0.6, 2.0, sl.prompt || 'With a partner: find the mistake.', { size: 23, align: 'center', valign: 'middle', hl: C.dpink });
      } else {
        this.pic(s, 'cross', X + W - 1.05, 1.75, { h: 1.0 });
        this.box(s, X, 3.2, W, 1.3, tint(C.green, 0.82));
        this.pic(s, 'check', X + 0.2, 3.35, { h: 1.0 });
        this.math(s, X + 1.4, 3.85, sl.correct, { size: 24, maxW: W - 1.6 });
        this.text(s, X, 4.75, W, 1.6, sl.explanation || '', { size: 18, bold: false });
      }
      this.notes(s, sl, k - 1);
    }
  }
  agree(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Agree or disagree?', 'THUMBS UP · THUMBS DOWN', 'stand');
      this.text(s, X, 0.7, W, 2.6, `“${plain(sl.statement)}”`, { size: 30, font: TF, bold: false, valign: 'middle' });
      if (k === 1) {
        [['AGREE', 'Thumbs up', C.green], ['DISAGREE', 'Thumbs down', C.red]].forEach(([a, b, c], i) => {
          const w = (W - 0.3) / 2, x = X + i * (w + 0.3);
          this.box(s, x, 3.75, w, 2.4, c);
          this.text(s, x, 4.05, w, 1.1, a, { size: 38, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle' });
          this.text(s, x, 5.15, w, 0.6, b, { size: 18, color: C.white, align: 'center', bold: false });
        });
      } else {
        const ok = sl.answer !== 'disagree';
        this.box(s, X, 3.75, W, 2.5, tint(ok ? C.green : C.red, 0.85));
        this.pic(s, ok ? 'check' : 'cross', X + 0.3, 4.3, { h: 1.4 });
        this.text(s, X + 2.0, 3.75, W - 2.3, 2.5, `{{${ok ? 'AGREE!' : 'DISAGREE!'}}} ${sl.explanation || ''}`, { size: 21, valign: 'middle', hl: ok ? C.green : C.red });
      }
      this.notes(s, sl, k - 1);
    }
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD';
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Which one is right?', 'FOUR CORNERS', null);
      this.text(s, X, 0.55, W, 1.25, sl.question || '', { size: 22, valign: 'middle' });
      opts.forEach((o, i) => {
        const w = (W - 0.3) / 2, x = X + (i % 2) * (w + 0.3), y = 2.0 + Math.floor(i / 2) * 2.25, right = i === sl.correct, dim = k === 2 && !right;
        this.rect(s, x, y, w, 2.0, { fill: dim ? C.mute : tint(SC()[i], 0.85), line: k === 2 && right ? C.green : null, lw: 5, r: 0.16 });
        this.rect(s, x + 0.25, y + 0.5, 1.0, 1.0, { fill: dim ? C.mutetx : SC()[i], line: null, shape: 'oval' });
        this.text(s, x + 0.25, y + 0.5, 1.0, 1.0, L[i], { size: 28, font: TF, bold: false, color: C.white, align: 'center', valign: 'middle', shrink: false });
        this.math(s, x + 1.5, y + 1.0, o, { size: 28, color: dim ? C.mutetx : C.navy, maxW: w - 1.7 });
        if (k === 2 && right && sl.answer_label) this.text(s, x + 1.5, y + 1.45, w - 1.7, 0.45, sl.answer_label, { size: 16, color: C.green });
      });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) {
    const items = (sl.items || []).slice(0, 4), n = items.length || 1, rh = Math.min(1.5, 6.2 / n);
    const s = this.frame({ ...sl, phase: sl.phase || 'wrapup' }, sl.title || 'Where do we use this?', null, null);
    items.forEach((it, i) => {
      const y = 0.55 + i * rh;
      this.box(s, X, y, W, rh - 0.18, tint(SC()[i], 0.86));
      if (it.art) this.pic(s, it.art, X + 0.2, y + 0.08, { w: 1.4, h: rh - 0.34 });
      this.text(s, X + 1.9, y + 0.1, W - 2.1, 0.5, it.title || '', { size: 20 });
      this.text(s, X + 1.9, y + 0.58, W - 2.1, rh - 0.85, it.text || '', { size: 15, color: C.gray, bold: false });
    });
    this.notes(s, sl);
  }
  takeaway(sl) {
    const s = this.frame({ ...sl, phase: 'wrapup' }, 'Key Takeaway', null, 'bulb');
    this.text(s, X, 0.6, W, 2.6, sl.text || '', { size: 30, font: TF, bold: false, hl: C.pink, spacing: 1.0, valign: 'middle' });
    if (sl.emphasis) { this.box(s, X, 3.4, W, 1.25, tint(C.pink, 0.85)); this.text(s, X + 0.3, 3.4, W - 0.6, 1.25, sl.emphasis, { size: 22, valign: 'middle', hl: C.dpink }); }
    (sl.chips || []).slice(0, 3).forEach((t, i) => {
      const y = 4.95 + i * 0.62;
      this.rect(s, X, y + 0.08, 0.36, 0.36, { fill: SC()[i], line: null, shape: 'oval' });
      this.text(s, X + 0.55, y, W - 0.6, 0.52, t, { size: 19, valign: 'middle' });
    });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.newSlide(C.white);
    s.addShape(this.pres.shapes.OVAL, { x: 7.6, y: 0.6, w: 6.6, h: 6.6, fill: { color: C.pink }, line: { type: 'none' } });
    this.pic(s, 'ticket', 8.6, 2.0, { w: 4.4, h: 3.6 });
    this.text(s, 0.9, 1.6, 6.6, 2.2, sl.title || 'Time for your Exit Ticket!', { size: 54, font: TF, bold: false, color: C.navy, spacing: 0.95 });
    this.rect(s, 0.95, 3.95, 0.8, 0.09, { fill: C.pink, line: null, shape: 'rect' });
    this.text(s, 0.95, 4.25, 6.2, 1.6, sl.text || 'Work on your own. Show your steps.', { size: 22, color: C.gray });
    this.notes(s, sl);
  }
}

// ── "Notebook" layout: a third look, like a student's math notebook ─────────
// Graph-paper page, handwritten titles with a marker highlight, content on
// sticky notes and index cards held by tape, a colored divider tab on the right
// edge for the lesson phase, a rubber-stamp badge, polaroid photos, and answers
// circled in red pen.
const HF = 'Patrick Hand';
const zlib = require('zlib');
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const _paper = {};
// graph paper: light grid every 0.25 in, a darker line every inch
function paperPng(bg, line, major) {
  const key = bg + line + major; if (_paper[key]) return _paper[key];
  const W = 1333, H = 750, step = 25, rgb = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  const [B, L, M] = [rgb(bg), rgb(line), rgb(major)];
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) {
    const o = y * (W * 3 + 1); raw[o] = 0;
    for (let x = 0; x < W; x++) {
      const maj = x % (step * 4) === 0 || y % (step * 4) === 0, min = x % step === 0 || y % step === 0;
      const c = maj ? M : min ? L : B; raw.set(c, o + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  return (_paper[key] = 'image/png;base64,' + png.toString('base64'));
}
const NX = 0.7, NW = 11.6; // content area (the tab sits at the right edge)

class Notebook extends Deck {
  newSlide(bg) {
    const r = super.newSlide(bg);
    if (!bg || bg === C.cream) r.background = { data: paperPng(tint(C.cream, 0.4), tint(C.blue, 0.86), tint(C.blue, 0.74)) };
    return r;
  }
  // rotated rich text (sticky notes, stamps, cards)
  note(s, x, y, w, h, content, { size = 24, font = HF, color = C.navy, hl = C.red, rot = 0, align = 'left', valign = 'top', bold = false } = {}) {
    const paras = Array.isArray(content) ? content : [content];
    // Patrick Hand draws smaller and narrower than Sora at the same point size
    const k = font === HF ? 1.22 : 1;
    const sz = Math.round(fit(paras, w * k * 1.15, h / 1.0, size * k, 11)), runs = [];
    paras.forEach((p, i) => { const r = rich(p, color, hl); if (!r.length) r.push({ text: ' ', options: { color } }); if (i < paras.length - 1) r[r.length - 1].options.breakLine = true; runs.push(...r); });
    s.addText(runs, { x, y, w, h, fontFace: font, fontSize: sz, bold, align, valign, margin: 0, rotate: rot, lineSpacingMultiple: 1.0 });
  }
  sticky(s, x, y, w, h, color, rot = 0) {
    s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.07, y: y + 0.09, w, h, fill: { color: C.navy, transparency: 82 }, line: { type: 'none' }, rotate: rot });
    s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h, fill: { color }, line: { type: 'none' }, rotate: rot });
  }
  card(s, x, y, w, h, rot = 0, tape = true) {
    s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.06, y: y + 0.08, w, h, fill: { color: C.navy, transparency: 85 }, line: { type: 'none' }, rotate: rot });
    s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: C.white }, line: { color: tint(C.navy, 0.85), width: 0.75 }, rotate: rot });
    if (h > 1.1) s.addShape(this.pres.shapes.LINE, { x: x + 0.15, y: y + 0.42, w: w - 0.3, h: 0, line: { color: tint(C.red, 0.4), width: 1.25 }, rotate: rot });
    if (tape) this.tape(s, x + w / 2 - 0.65, y - 0.16, 1.3, rot - 3);
  }
  tape(s, x, y, w, rot = -3) { s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h: 0.32, fill: { color: 'F3E9C6', transparency: 25 }, line: { type: 'none' }, rotate: rot }); }
  circled(s, x, y, w, h, rot = -2) { s.addShape(this.pres.shapes.OVAL, { x, y, w, h, fill: { type: 'none' }, line: { color: C.red, width: 3 }, rotate: rot }); }
  highlight(s, x, y, text, size, color = C.navy, maxW = NW - 1.7) {
    const tw = Math.min(maxW, plain(text).length * size * 0.0068 + 0.3);
    s.addShape(this.pres.shapes.RECTANGLE, { x: x - 0.1, y: y + size / 72 * 0.55, w: tw, h: size / 72 * 0.5, fill: { color: C.yel, transparency: 35 }, line: { type: 'none' }, rotate: -0.6 });
    this.note(s, x, y, maxW, size / 72 * 1.25, text, { size, color });
  }
  stamp(s, x, y, label, color = C.red) {
    const w = String(label).length * 0.12 + 0.6;
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: x - w, y, w, h: 0.5, fill: { type: 'none' }, line: { color, width: 2.25 }, rectRadius: 0.08, rotate: -4 });
    s.addText(String(label), { x: x - w, y, w, h: 0.5, fontFace: BF, fontSize: 13, bold: true, color, align: 'center', valign: 'middle', margin: 0, rotate: -4, charSpacing: 2 });
  }
  frame(sl, title, badge) {
    const P = ph(sl.phase), s = this.newSlide();
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: 12.75, y: 0.45, w: 0.9, h: 2.6, fill: { color: P.color }, line: { type: 'none' }, rectRadius: 0.12 });
    s.addText(String(sl.section || P.label), { x: 11.85, y: 1.5, w: 2.6, h: 0.5, fontFace: BF, fontSize: 13, bold: true, color: P.text, align: 'center', valign: 'middle', margin: 0, rotate: 90, charSpacing: 2 });
    const b = sl.optional ? 'IF TIME · OPTIONAL' : badge;
    const bw = b ? String(b).length * 0.12 + 0.6 : 0;
    if (title) this.highlight(s, NX, 0.4, title, 40, C.navy, b ? 12.2 - bw - NX - 0.4 : NW - 1.7);
    if (b) this.stamp(s, 12.35, 0.55, b, sl.optional ? C.blue : C.red);
    this.text(s, NX, 7.1, 9, 0.28, this.foot, { size: 10, color: C.gray, bold: false, shrink: false });
    return s;
  }
  polaroid(s, id, x, y, w, caption, rot = 0) {
    const h = w * 1.18;
    s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.06, y: y + 0.08, w, h, fill: { color: C.navy, transparency: 84 }, line: { type: 'none' }, rotate: rot });
    s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: C.white }, line: { color: tint(C.navy, 0.85), width: 0.75 }, rotate: rot });
    s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.12, y: y + 0.12, w: w - 0.24, h: w - 0.24, fill: { color: tint(C.cyan, 0.75) }, line: { type: 'none' }, rotate: rot });
    if (id) this.pic(s, id, x + 0.2, y + 0.2, { w: w - 0.4, h: w - 0.4 });
    if (caption) this.note(s, x + 0.1, y + w - 0.05, w - 0.2, h - w - 0.05, caption, { size: 22, align: 'center', valign: 'middle', rot });
  }
  noteColors() { return [tint(C.yel, 0.35), tint(C.pink, 0.6), tint(C.cyan, 0.45), tint(C.green, 0.6), tint(C.orange, 0.55)]; }

  title(sl) {
    const m = this.meta, s = this.newSlide();
    this.card(s, 0.9, 1.25, 7.6, 4.6, -2, false);
    this.tape(s, 0.6, 1.05, 1.5, -35); this.tape(s, 7.4, 1.0, 1.5, 35);
    this.note(s, 1.35, 1.75, 6.8, 0.5, this.gradePill(m), { size: 22, color: C.red, rot: -2 });
    this.note(s, 1.3, 2.35, 6.9, 2.4, String(m.title || ''), { size: 64, rot: -2, valign: 'middle' });
    this.note(s, 1.35, 4.8, 6.8, 0.8, this.subOf(sl, m), { size: 24, color: C.gray, rot: -2 });
    const arts = (sl.art || []).slice(0, 3), pos = [[9.0, 0.6, 2.6, 4], [10.4, 3.4, 2.4, -5], [8.6, 4.4, 1.9, 3]];
    arts.forEach((a, i) => this.polaroid(s, a, pos[i][0], pos[i][1], pos[i][2], '', pos[i][3]));
    this.notes(s, sl);
  }
  divider(sl) {
    const P = ph(sl.phase), s = this.newSlide();
    const art = sl.art || ({ warmup: 'talk', wedo: 'board', youdo: 'board', checkin: 'stand', wrapup: 'bulb' }[sl.phase] || 'bulb');
    this.sticky(s, 1.0, 1.1, 7.4, 5.0, P.color, -3);
    this.tape(s, 3.9, 0.85, 1.6, 2);
    this.note(s, 1.5, 1.9, 6.5, 2.0, sl.word || P.label, { size: 96, color: P.text, rot: -3, valign: 'middle' });
    this.note(s, 1.55, 3.95, 6.4, 1.5, sl.sub || '', { size: 30, color: P.text, hl: P.text, rot: -3 });
    this.polaroid(s, art, 9.1, 1.5, 3.3, '', 4);
    this.notes(s, sl);
  }
  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3), n = probs.length || 1, w = (NW - 0.6 * (n - 1)) / n, rots = [-2, 1.5, -1], NC = this.noteColors();
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: 'donow' }, 'Do Now', sl.badge || 'ON YOUR OWN · 4 MIN');
      if (sl.skill) this.note(s, NX, 1.3, NW - 1.5, 0.5, sl.skill, { size: 22, color: C.gray });
      probs.forEach((p, i) => {
        const x = NX + i * (w + 0.6);
        this.sticky(s, x, 2.0, w, 3.0, NC[i], rots[i]);
        this.note(s, x + 0.25, 2.15, 1.0, 0.55, `#${i + 1}`, { size: 28, color: C.red, rot: rots[i] });
        this.math(s, x + 0.1, 3.25, p.q, { size: 32, align: 'center', width: w - 0.2 });
        if (k === 2) this.math(s, x + 0.1, 4.3, p.a, { size: 24, color: C.red, align: 'center', width: w - 0.2 });
      });
      this.note(s, NX, 5.55, NW - 1.0, 1.2, '→ ' + (k === 1 ? (sl.reminder || 'Show your work.') : (sl.after || "You'll need this skill today!")), { size: 28, color: k === 2 ? C.dpink : C.navy, hl: C.red });
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    const s = this.frame({ ...sl, phase: 'goal' }, "Today's Goal");
    this.card(s, NX, 1.75, 6.6, 4.6, -1);
    this.note(s, NX + 0.3, 1.85, 6.0, 0.45, 'I can…', { size: 26, color: C.red, rot: -1 });
    this.note(s, NX + 0.3, 2.55, 6.0, 3.6, sl.target || '', { size: 32, rot: -1 });
    const NC = this.noteColors();
    this.sticky(s, 7.9, 2.2, 4.4, 4.0, NC[0], 2.5);
    this.note(s, 8.15, 2.35, 3.9, 0.5, 'Big question', { size: 24, color: C.red, rot: 2.5 });
    this.note(s, 8.15, 2.95, 3.9, 3.0, sl.question || '', { size: 28, rot: 2.5 });
    this.notes(s, sl);
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4), n = cards.length || 1, cw = (NW - 0.5 * (n - 1)) / n;
    const builds = sl.prompt && sl.reveal ? 2 : 1, hasBar = sl.prompt || sl.reveal, ch = hasBar ? 3.3 : 4.9, rots = [-1.5, 1, -0.5, 1.5];
    for (let k = 1; k <= builds; k++) {
      const s = this.frame(sl, sl.title, sl.badge);
      cards.forEach((c, i) => {
        const x = NX + i * (cw + 0.5);
        this.card(s, x, 1.65, cw, ch, rots[i]);
        if (c.art) this.pic(s, c.art, x + 0.3, 2.15, { w: cw - 0.6, h: hasBar ? 1.4 : 2.2 });
        const ty = c.art ? (hasBar ? 3.55 : 4.45) : 2.2;
        this.note(s, x + 0.15, ty, cw - 0.3, 0.55, c.title || '', { size: 28, align: 'center', rot: rots[i] });
        if (c.text && !(sl.hide_text && builds === 2 && k === 1)) this.note(s, x + 0.2, ty + 0.55, cw - 0.4, Math.max(0.4, 1.65 + ch - ty - 0.65), c.text, { size: 18, font: BF, color: C.gray, align: 'center', rot: rots[i] });
      });
      if (hasBar) {
        const dark = builds === 2 ? k === 2 : !sl.prompt;
        if (dark) { this.sticky(s, NX + 0.3, 5.3, NW - 0.9, 1.45, this.noteColors()[0], -1); this.note(s, NX + 0.6, 5.3, NW - 1.5, 1.45, sl.reveal, { size: 28, rot: -1, valign: 'middle', hl: C.red }); }
        else this.note(s, NX, 5.35, NW - 0.6, 1.3, '✎ ' + sl.prompt, { size: 28, valign: 'middle', hl: C.red });
      }
      this.notes(s, sl, k - 1);
    }
  }
  define(sl) {
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES');
    this.card(s, NX, 1.7, 7.9, 3.4, -0.8);
    this.note(s, NX + 0.3, 1.78, 7.3, 0.55, sl.term || '', { size: 30, color: C.red, rot: -0.8 });
    this.note(s, NX + 0.3, 2.4, 7.3, 2.6, sl.note ? [sl.text, `{{${plain(sl.note)}}}`] : sl.text, { size: 22, font: BF, rot: -0.8, hl: C.blue });
    if (sl.callout) { this.sticky(s, NX + 0.4, 5.45, 7.2, 1.25, this.noteColors()[0], 1); this.note(s, NX + 0.65, 5.45, 6.7, 1.25, sl.callout, { size: 26, rot: 1, valign: 'middle' }); }
    if (sl.art) this.polaroid(s, sl.art, 9.3, 1.5, 2.7, '', 4);
    (sl.side || []).slice(0, 2).forEach((m, i) => { this.sticky(s, 8.95 + i * 1.75, 5.25, 1.6, 1.4, this.noteColors()[i + 1], i ? 3 : -3); this.math(s, 8.95 + i * 1.75, 5.95, m, { size: 24, align: 'center', width: 1.6 }); });
    this.notes(s, sl);
  }
  problem(sl) {
    const steps = [sl.predict ? 'predict' : null, sl.task ? 'task' : null].filter(Boolean);
    if (!steps.length) steps.push('none');
    steps.forEach((st, k) => {
      const s = this.frame(sl, sl.title, st === 'predict' ? (sl.badge_predict || 'VOTE!') : (sl.badge || 'TRY IT · 3 MIN'));
      this.card(s, NX, 1.65, 8.3, 2.7, -0.7);
      this.note(s, NX + 0.3, 2.15, 7.7, 2.05, sl.text, { size: 22, font: BF, rot: -0.7, valign: 'middle', hl: C.red, bold: true });
      if (sl.art) this.polaroid(s, sl.art, 9.6, 1.45, 2.5, '', 4);
      if (st === 'predict') {
        this.note(s, NX, 4.6, 8.5, 0.6, sl.predict.question, { size: 28, color: C.red });
        (sl.predict.options || []).slice(0, 2).forEach((o, i) => {
          const x = NX + 0.2 + i * 4.3;
          this.sticky(s, x, 5.3, 3.9, 1.4, this.noteColors()[i ? 1 : 3], i ? 2 : -2);
          this.note(s, x + 0.2, 5.3, 3.5, 1.4, [`${i + 1} finger${i ? 's' : ''}:`, o], { size: 24, align: 'center', valign: 'middle', rot: i ? 2 : -2 });
        });
      } else if (st === 'task') {
        this.sticky(s, NX + 0.3, 4.75, 10.6, 1.95, this.noteColors()[0], -1);
        this.pic(s, 'board', NX + 0.6, 4.95, { h: 1.5 });
        this.note(s, NX + 2.5, 4.75, 8.2, 1.95, [sl.task.text, sl.task.hint ? `{{Tip:}} ${sl.task.hint}` : ''].filter(Boolean), { size: 26, rot: -1, valign: 'middle' });
      }
      this.notes(s, sl, k);
    });
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 7);
    const x0 = 2.7, x1 = 11.7, ys = [2.55, 4.3], cols = [C.navy, C.red];
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge || 'WATCH IT GROW');
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.note(s, NX, y - 0.35, 1.8, 0.7, r.label, { size: 26, color: col, align: 'right', valign: 'middle' });
        this.line(s, x0 - 0.1, y, x1 + 0.3, y, col, 3);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1);
          this.line(s, x, y - 0.15, x, y + 0.15, col, 2.5);
          const v = (r.values || [])[i], ly = ri === 0 ? y - 0.62 : y + 0.66;
          if (i < k && v != null && v !== '') this.math(s, x - 0.8, ly, String(v), { size: 26, color: col, align: 'center', width: 1.6 });
          else if (i === k && k === n - 1) this.note(s, x - 0.45, ri === 0 ? y - 1.05 : y + 0.3, 0.9, 0.8, '?', { size: 44, color: C.orange, align: 'center' });
          if (i >= 1 && i < k && sl.step_labels?.[ri]) {
            const xm = x - (x1 - x0) / (n - 1) / 2;
            this.note(s, xm - 0.6, ri === 0 ? y - 0.45 : y + 0.1, 1.2, 0.35, sl.step_labels[ri], { size: 16, color: C.gray, align: 'center' });
          }
        }
      });
      if (k === n) this.circled(s, x1 - 0.75, ys[0] - 1.1, 1.5, 3.3, 0);
      const cap = (sl.captions || [])[k - 1] || '';
      if (cap) { if (k === n) this.sticky(s, NX + 0.5, 5.5, NW - 1.6, 1.2, this.noteColors()[0], -1); this.note(s, NX + 0.8, 5.5, NW - 2.2, 1.2, cap, { size: 28, valign: 'middle', rot: k === n ? -1 : 0 }); }
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const s = this.frame(sl, null);
    this.sticky(s, 1.0, 0.9, 8.3, 4.1, tint(C.pink, 0.55), -2);
    this.tape(s, 4.4, 0.65, 1.5, 3);
    this.note(s, 1.4, 1.2, 7.5, 0.7, sl.lead || '', { size: 32, rot: -2 });
    this.note(s, 1.4, 1.95, 7.5, 2.7, sl.big || '', { size: 76, rot: -2, valign: 'middle', color: C.navy });
    if (sl.art) this.polaroid(s, sl.art, 9.8, 1.1, 2.6, '', 5);
    if (sl.check) { this.pic(s, 'check', NX + 0.3, 5.4, { h: 1.2 }); this.note(s, NX + 1.8, 5.3, NW - 2.4, 1.5, `{{Check:}} ${sl.check}`, { size: 26, valign: 'middle', hl: C.green }); }
    this.notes(s, sl);
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge);
      this.card(s, NX, 1.65, NW - 0.6, 3.6, -0.5);
      let lx = NX + 0.5, lw = NW - 1.6;
      if (sl.complex) {
        this.note(s, NX + 0.3, 1.75, 3.8, 0.45, sl.complex_label || 'complex fraction', { size: 20, color: C.red, align: 'center' });
        this.math(s, NX + 0.3, 2.75, sl.complex.top, { size: 28, color: C.red, align: 'center', width: 3.8 });
        this.line(s, NX + 0.6, 3.35, NX + 3.8, 3.35, C.navy, 4);
        this.math(s, NX + 0.3, 4.0, sl.complex.bottom, { size: 28, align: 'center', width: 3.8 });
        lx = NX + 4.6; lw = NW - 5.4;
      }
      lines.slice(0, k - 1).forEach((l, i) => this.math(s, lx, 2.45 + i * 0.95, l, { size: 30, color: i === lines.length - 1 ? C.red : C.navy, maxW: lw }));
      const cap = (sl.captions || [])[k - 1];
      if (cap) this.note(s, NX, 5.55, NW - 0.6, 1.2, '✎ ' + cap, { size: 28, valign: 'middle', color: k === n ? C.dpink : C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  keyidea(sl) {
    const s = this.newSlide();
    this.sticky(s, 1.6, 0.8, 10.1, 5.6, tint(C.yel, 0.25), -1.5);
    this.tape(s, 5.9, 0.55, 1.6, 2);
    this.stamp(s, 4.4, 1.15, sl.label || 'KEY IDEA', C.red);
    this.note(s, 2.2, 1.85, 8.9, 2.6, sl.text || '', { size: 44, rot: -1.5, valign: 'middle', hl: C.red });
    if (sl.math) { s.addShape(this.pres.shapes.RECTANGLE, { x: 2.4, y: 4.75, w: 8.5, h: 1.2, fill: { color: C.white }, line: { color: tint(C.navy, 0.8), width: 0.75 }, rotate: -1.5 }); this.math(s, 2.4, 5.35, sl.math, { size: 30, align: 'center', width: 8.5 }); }
    this.text(s, NX, 7.1, 9, 0.28, this.foot, { size: 10, color: C.gray, bold: false, shrink: false });
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length || 1, gap = 0.4, w = Math.min(2.7, (NW - gap * (n - 1)) / n), h = 2.6, NC = this.noteColors();
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES');
    st.forEach((p, i) => {
      const x = NX + i * (w + gap), y = i % 2 ? 3.85 : 1.6, rot = i % 2 ? 1.5 : -1.5;
      this.sticky(s, x, y, w, h, NC[i % 5], rot);
      this.note(s, x + 0.2, y + 0.12, w - 0.4, 0.5, `Step ${i + 1}`, { size: 24, color: C.red, rot });
      this.note(s, x + 0.15, y + 0.6, w - 0.3, 1.2, p.title || '', { size: 26, rot, valign: 'middle', align: 'center' });
      if (p.sub) this.note(s, x + 0.15, y + 1.85, w - 0.3, 0.65, p.sub, { size: 15, font: BF, color: C.gray, rot, align: 'center' });
      if (i < n - 1) this.line(s, x + w * 0.75, i % 2 ? y + 0.05 : y + h - 0.05, x + w + gap * 0.5 + 0.1, i % 2 ? y - 0.3 : y + h + 0.3, C.navy, 2.5, true);
    });
    this.notes(s, sl);
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5);
    const answer = (s, y, h, res, chk) => {
      this.circled(s, NX + 5.2, y - 0.25, 6.6, h + 0.5, -1.5);
      this.note(s, NX + 6.0, y + 0.05, 5.0, h * 0.6, res, { size: 26, align: 'center', valign: 'middle', color: C.red });
      if (chk) this.note(s, NX + 6.2, y + h * 0.63, 4.6, h * 0.35, `Check: ${plain(chk)}`, { size: 13, font: BF, color: C.gray, align: 'center', valign: 'top' });
    };
    if (sl.mode === 'together') {
      const n = lines.length + 1, gap = Math.min(0.68, 3.0 / Math.max(lines.length, 1));
      for (let k = 1; k <= n; k++) {
        const s = this.frame(sl, sl.title, sl.badge || 'SOLVE TOGETHER');
        this.card(s, NX, 1.6, 8.6, 1.5, -0.6, true);
        this.note(s, NX + 0.3, 2.05, 8.0, 1.0, sl.text, { size: 20, font: BF, bold: true, rot: -0.6, valign: 'middle', hl: C.red });
        if (sl.art) this.polaroid(s, sl.art, 9.9, 1.4, 2.2, '', 4);
        lines.slice(0, k - 1).forEach((l, i) => {
          const y = 3.45 + i * gap;
          this.note(s, NX, y, 2.0, 0.5, (l.label || `Step ${i + 1}`) + ':', { size: 22, color: C.blue, valign: 'middle' });
          this.math(s, NX + 2.1, y + 0.25, l.math, { size: 22, maxW: k === n && sl.result ? 3.4 : 9.2 });
        });
        if (k === n && sl.result) answer(s, 5.25, 1.45, sl.result, sl.check);
        this.notes(s, sl, k - 1);
      }
      return;
    }
    let s = this.frame(sl, sl.title, sl.badge || 'WHITEBOARDS · 2 MIN');
    this.card(s, NX, 1.65, 8.6, 2.5, -0.6);
    this.note(s, NX + 0.3, 2.1, 8.0, 1.9, sl.text, { size: 23, font: BF, bold: true, rot: -0.6, valign: 'middle', hl: C.red });
    if (sl.art) this.polaroid(s, sl.art, 9.9, 1.45, 2.3, '', 4);
    this.sticky(s, NX + 0.3, 4.6, 10.6, 2.1, this.noteColors()[0], -1);
    this.pic(s, 'board', NX + 0.6, 4.8, { h: 1.6 });
    const think = sl.think || {};
    this.note(s, NX + 2.5, 4.6, 8.2, 2.1, [think.text || 'Solve on your whiteboard. Hold it up when you are done!', think.hint ? `{{Hint:}} ${think.hint}` : ''].filter(Boolean), { size: 26, rot: -1, valign: 'middle' });
    this.notes(s, sl, 0);
    this.flush();
    s = this.frame(sl, `${sl.title}: solution`, 'CHECK YOUR WORK');
    if (sl.art) this.polaroid(s, sl.art, 10.2, 1.45, 1.9, '', 4);
    const gap = Math.min(0.78, 3.2 / Math.max(lines.length, 1));
    lines.forEach((l, i) => {
      const y = 1.7 + i * gap;
      this.note(s, NX, y, 2.4, 0.55, (l.label || '') + (l.label ? ':' : ''), { size: 22, color: C.blue, valign: 'middle' });
      this.math(s, NX + 2.5, y + 0.27, l.math, { size: 24, maxW: 6.8 });
    });
    answer(s, Math.max(5.0, 1.8 + lines.length * gap), 1.55, sl.result || '', sl.check);
    this.notes(s, sl, 1);
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 3.0, ty = nr === 3 ? 2.8 : 3.0, cw = Math.min(1.8, 8.6 / n), rh = nr === 3 ? 0.72 : 0.85;
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title, k === 1 ? (sl.badge || 'USE A RATIO TABLE') : 'CHECK YOUR WORK');
      this.note(s, NX, 1.35, 9.3, 0.95, sl.text || '', { size: 20, font: BF, bold: true, hl: C.red });
      if (sl.art) this.polaroid(s, sl.art, 10.6, 1.4, 1.6, '', 5);
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = [C.navy, C.red, C.green][ri];
        this.rect(s, NX + 0.1, y, 2.2, rh, { fill: tint(col, 0.85), line: C.navy, lw: 1.25, shape: 'rect' });
        this.note(s, NX + 0.15, y, 2.1, rh, r.label, { size: 24, color: col, align: 'center', valign: 'middle' });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw;
          this.rect(s, x, y, cw, rh, { fill: C.white, line: C.navy, lw: 1.25, shape: 'rect' });
          const v = (r.values || [])[i];
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 22, color: col, align: 'center', width: cw });
          else this.note(s, x, y, cw, rh, '?', { size: 34, color: C.orange, align: 'center', valign: 'middle' });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.22, xe, ty - 0.22, C.orange, 2.5, true);
        this.note(s, (tx + xe) / 2 - 1.3, ty - 0.75, 2.6, 0.5, sl.arrow_label, { size: 26, color: C.orange, align: 'center' });
      }
      const msg = k === 1 ? (sl.prompt || '') : (sl.result || '');
      if (k === 2) this.sticky(s, NX + 0.3, 5.45, NW - 1.2, 1.25, this.noteColors()[0], -1);
      this.note(s, NX + 0.6, 5.45, NW - 1.8, 1.25, (k === 1 ? '✎ ' : '') + msg, { size: 26, valign: 'middle', rot: k === 2 ? -1 : 0, hl: C.red });
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title || 'Spot the mistake!', k === 1 ? 'DETECTIVES · 1 MIN' : 'CASE CLOSED');
      this.note(s, NX, 1.35, 9.3, 0.9, sl.setup || '', { size: 20, font: BF, bold: true, hl: C.red });
      if (sl.art) this.polaroid(s, sl.art, 10.3, 1.35, 1.9, '', 5);
      this.card(s, NX, 2.4, 9.2, 1.4, -0.6, true);
      this.math(s, NX + 0.3, 3.2, sl.wrong, { size: 24, maxW: 8.2 });
      if (k === 1) {
        this.sticky(s, NX + 0.6, 4.3, 9.4, 2.0, this.noteColors()[0], 1.5);
        this.note(s, NX + 0.9, 4.3, 8.8, 2.0, sl.prompt || 'With a partner: find the mistake.', { size: 28, rot: 1.5, align: 'center', valign: 'middle', hl: C.red });
      } else {
        this.note(s, NX + 8.0, 2.15, 1.6, 1.6, '✗', { size: 96, color: C.red, align: 'center', valign: 'middle' });
        this.sticky(s, NX + 0.2, 4.15, 9.6, 1.25, this.noteColors()[3], -1);
        this.pic(s, 'check', NX + 0.4, 4.25, { h: 1.0 });
        this.math(s, NX + 1.6, 4.78, sl.correct, { size: 24, maxW: 8.0 });
        this.note(s, NX, 5.6, NW - 0.6, 1.3, sl.explanation || '', { size: 24 });
      }
      this.notes(s, sl, k - 1);
    }
  }
  agree(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Agree or disagree?', 'THUMBS UP · THUMBS DOWN');
      this.card(s, NX + 0.4, 1.7, NW - 1.4, 2.2, -0.8);
      this.note(s, NX + 0.8, 2.1, NW - 2.2, 1.7, `“${plain(sl.statement)}”`, { size: 34, rot: -0.8, align: 'center', valign: 'middle' });
      if (k === 1) {
        [['AGREE', 'thumbs up', 3], ['DISAGREE', 'thumbs down', 1]].forEach(([a, b, ci], i) => {
          const x = NX + 0.8 + i * 5.3;
          this.sticky(s, x, 4.4, 4.6, 2.1, this.noteColors()[ci], i ? 2 : -2);
          this.note(s, x + 0.2, 4.55, 4.2, 1.1, a, { size: 48, align: 'center', valign: 'middle', rot: i ? 2 : -2 });
          this.note(s, x + 0.2, 5.6, 4.2, 0.6, b, { size: 24, color: C.gray, align: 'center', rot: i ? 2 : -2 });
        });
      } else {
        const ok = sl.answer !== 'disagree';
        this.note(s, NX + 0.6, 4.4, 1.6, 1.8, ok ? '✓' : '✗', { size: 110, color: ok ? C.green : C.red, align: 'center', valign: 'middle' });
        this.note(s, NX + 2.3, 4.2, NW - 3.2, 2.2, `{{${ok ? 'Agree!' : 'Disagree!'}}} ${sl.explanation || ''}`, { size: 28, valign: 'middle', hl: ok ? C.green : C.red });
      }
      this.notes(s, sl, k - 1);
    }
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD', NC = this.noteColors(), rots = [-2, 1.5, 1, -1.5];
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Which one is right?', 'FOUR CORNERS');
      this.note(s, NX, 1.35, 10.5, 1.0, sl.question || '', { size: 20, font: BF, bold: true, valign: 'middle', hl: C.red });
      opts.forEach((o, i) => {
        const x = NX + 0.3 + (i % 2) * 5.6, y = 2.6 + Math.floor(i / 2) * 2.15, right = i === sl.correct, dim = k === 2 && !right;
        this.sticky(s, x, y, 5.0, 1.8, dim ? C.mute : NC[i], rots[i]);
        this.note(s, x + 0.25, y + 0.35, 1.0, 1.1, L[i], { size: 54, color: dim ? C.mutetx : C.red, align: 'center', valign: 'middle', rot: rots[i] });
        this.math(s, x + 1.45, y + 0.9, o, { size: 28, color: dim ? C.mutetx : C.navy, maxW: 3.3 });
        if (k === 2 && right) { this.circled(s, x - 0.15, y - 0.15, 5.3, 2.1, rots[i]); if (sl.answer_label) this.note(s, x + 1.45, y + 1.25, 3.4, 0.5, sl.answer_label, { size: 22, color: C.red, rot: rots[i] }); }
      });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) {
    const items = (sl.items || []).slice(0, 4), n = items.length || 1, w = Math.min(2.7, (NW - 0.5 * (n - 1)) / n), rots = [-4, 3, -2, 4];
    const s = this.frame({ ...sl, phase: sl.phase || 'wrapup' }, sl.title || 'Where do we use this?');
    items.forEach((it, i) => {
      const x = NX + 0.2 + i * (w + 0.45);
      this.polaroid(s, it.art, x, 1.75, w, it.title || '', rots[i]);
      this.note(s, x, 1.75 + w * 1.18 + 0.15, w, 1.4, it.text || '', { size: 20, align: 'center', color: C.gray });
    });
    this.notes(s, sl);
  }
  takeaway(sl) {
    const s = this.frame({ ...sl, phase: 'wrapup' }, 'Key Takeaway');
    this.note(s, NX, 1.45, NW - 0.8, 2.2, sl.text || '', { size: 40, valign: 'middle', hl: C.red });
    if (sl.emphasis) { this.sticky(s, NX + 0.3, 3.85, 7.6, 1.5, this.noteColors()[0], -1.5); this.note(s, NX + 0.6, 3.85, 7.0, 1.5, sl.emphasis, { size: 28, rot: -1.5, valign: 'middle' }); }
    (sl.chips || []).slice(0, 3).forEach((t, i) => this.note(s, NX + (i % 3) * 3.9, 5.75, 3.7, 0.9, '☑ ' + t, { size: 24, valign: 'middle', color: C.blue }));
    this.pic(s, 'bulb', 9.6, 3.6, { h: 2.0 });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.newSlide();
    this.sticky(s, 1.0, 1.3, 6.8, 4.6, tint(C.pink, 0.5), -2.5);
    this.tape(s, 3.6, 1.05, 1.5, 3);
    this.note(s, 1.45, 1.8, 6.0, 2.2, sl.title || 'Time for your Exit Ticket!', { size: 60, rot: -2.5, valign: 'middle' });
    this.note(s, 1.5, 4.1, 5.9, 1.5, sl.text || 'Work on your own. Show your steps.', { size: 28, rot: -2.5, color: C.navy });
    this.pic(s, 'ticket', 8.4, 1.6, { w: 4.2, h: 3.8 });
    this.notes(s, sl);
  }
}

// ── "Comic" layout: a fourth look, every slide is a comic-book page ─────────
// Panels with thick ink borders on a halftone page, yellow narration boxes,
// speech and thought balloons, "POW" bursts for reveals, Bangers lettering,
// and steps/examples told panel by panel like a comic strip.
const DF = 'Bangers', CF = 'Comic Neue';
const _dots = {};
function halftonePng(bg, dot) {
  const key = bg + dot; if (_dots[key]) return _dots[key];
  const W = 1333, H = 750, step = 16, rgb = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  const [B, D] = [rgb(bg), rgb(dot)];
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) {
    const o = y * (W * 3 + 1); raw[o] = 0;
    for (let x = 0; x < W; x++) {
      const cx = Math.round(x / step) * step, cy = Math.round(y / step) * step + ((Math.round(x / step) % 2) * step) / 2;
      const r = 0.6 + 3.6 * Math.max(0, (x + (H - y)) / (W + H) - 0.25);
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      raw.set(d2 <= r * r ? D : B, o + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  return (_dots[key] = 'image/png;base64,' + png.toString('base64'));
}
const CX = 0.35, CW = 12.63, CT = 1.45, CB = 7.0; // page area under the title row

class Comic extends Deck {
  newSlide(bg) {
    const r = super.newSlide(bg);
    if (!bg || bg === C.cream) r.background = { data: halftonePng('FFFFFF', tint(C.cyan, 0.55)) };
    return r;
  }
  t(s, x, y, w, h, content, { size = 22, font = CF, color = C.navy, hl = C.red, align = 'left', valign = 'top', rot = 0, bold = true, outline = null } = {}) {
    const paras = Array.isArray(content) ? content : [content];
    const k = font === DF ? 1.3 : 1.05;
    const sz = Math.round(fit(paras, w * k, h, size, 11)), runs = [];
    paras.forEach((p, i) => { const r = rich(p, color, hl); if (!r.length) r.push({ text: ' ', options: { color } }); if (i < paras.length - 1) r[r.length - 1].options.breakLine = true; runs.push(...r); });
    const o = { x, y, w, h, fontFace: font, fontSize: sz, bold: font === DF ? false : bold, align, valign, margin: 0, rotate: rot, lineSpacingMultiple: font === DF ? 0.95 : 1.0 };
    if (outline) o.outline = outline;
    s.addText(runs, o);
  }
  panel(s, x, y, w, h, fill = C.white) { s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: C.navy, width: 4.5 } }); }
  caption(s, x, y, w, h, text, { fill = C.yel, size = 20, color = C.navy, font = CF } = {}) {
    s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: C.navy, width: 2.5 } });
    this.t(s, x + 0.15, y + 0.05, w - 0.3, h - 0.1, text, { size, color, font, valign: 'middle', hl: fill === C.navy ? C.yel : C.red });
  }
  bubble(s, x, y, w, h, text, { flip = false, size = 22, think = false } = {}) {
    s.addShape(think ? this.pres.shapes.CLOUD_CALLOUT : this.pres.shapes.OVAL_CALLOUT, { x, y, w, h, fill: { color: C.white }, line: { color: C.navy, width: 2.5 }, flipH: flip });
    this.t(s, x + w * 0.16, y + h * 0.14, w * 0.68, h * 0.66, text, { size, align: 'center', valign: 'middle' });
  }
  burst(s, x, y, w, h, color, text, { size = 30, tcolor = C.navy, rot = 0 } = {}) {
    s.addShape(this.pres.shapes.EXPLOSION1, { x, y, w, h, fill: { color }, line: { color: C.navy, width: 3 }, rotate: rot });
    if (text) this.t(s, x + w * 0.22, y + h * 0.27, w * 0.56, h * 0.46, text, { size, font: DF, color: tcolor, align: 'center', valign: 'middle', rot });
  }
  sfx(s, x, y, w, h, text, size, color = C.yel, rot = -4) {
    this.t(s, x, y, w, h, text, { size, font: DF, color, align: 'left', valign: 'middle', rot, outline: { size: 2.5, color: C.navy } });
  }
  frame(sl, title, badge) {
    const P = ph(sl.phase), s = this.newSlide();
    const b = sl.optional ? 'IF TIME · OPTIONAL' : badge;
    const bw = b ? String(b).length * 0.13 + 0.5 : 0, room = (b ? 10.3 - bw : 10.4) - CX;
    if (title) this.caption(s, CX, 0.3, Math.min(room, plain(title).length * 0.27 + 0.6), 0.9, String(title).toUpperCase(), { size: 38, font: DF });
    s.addShape(this.pres.shapes.EXPLOSION2, { x: 10.6, y: -0.15, w: 2.7, h: 1.6, fill: { color: P.color }, line: { color: C.navy, width: 3 } });
    this.t(s, 11.15, 0.32, 1.6, 0.65, sl.section || P.label, { size: 20, font: DF, color: P.text, align: 'center', valign: 'middle' });
    if (b) { const w = String(b).length * 0.13 + 0.5; s.addShape(this.pres.shapes.RECTANGLE, { x: 10.5 - w, y: 0.42, w, h: 0.5, fill: { color: C.navy }, line: { type: 'none' }, rotate: 2 }); this.t(s, 10.5 - w, 0.42, w, 0.5, b, { size: 18, font: DF, color: C.white, align: 'center', valign: 'middle', rot: 2 }); }
    this.t(s, CX, 7.12, 9, 0.28, this.foot, { size: 10, color: C.gray, bold: false });
    return s;
  }
  NC() { return [tint(C.yel, 0.3), tint(C.pink, 0.55), tint(C.cyan, 0.4), tint(C.green, 0.55), tint(C.orange, 0.5)]; }

  title(sl) {
    const m = this.meta, s = this.newSlide();
    this.panel(s, 0.3, 0.3, 12.73, 6.9, tint(C.yel, 0.15));
    s.addShape(this.pres.shapes.RECTANGLE, { x: 0.3, y: 0.3, w: 12.73, h: 0.75, fill: { color: C.navy }, line: { color: C.navy, width: 4.5 } });
    this.t(s, 0.6, 0.33, 8, 0.7, this.gradePill(m), { size: 26, font: DF, color: C.yel, valign: 'middle' });
    this.t(s, 9.0, 0.33, 3.8, 0.7, [m.ccss].filter(Boolean).join(''), { size: 22, font: DF, color: C.white, align: 'right', valign: 'middle' });
    this.sfx(s, 0.8, 1.35, 7.6, 3.6, String(m.title || '').toUpperCase(), 84, C.white, -3);
    const sub = this.subOf(sl, m);
    this.caption(s, 0.9, 5.25, 5.6, 1.0, sub, { size: 22 });
    const arts = (sl.art || []).slice(0, 3);
    this.panel(s, 8.4, 1.4, 4.3, 5.5, C.white);
    if (arts[0]) this.pic(s, arts[0], 8.7, 2.6, { w: 3.7, h: 4.1 });
    if (sl.hook) this.bubble(s, 8.55, 1.45, 4.0, 1.5, sl.hook, { size: 20, flip: true });
    if (arts[1]) this.pic(s, arts[1], 6.55, 4.75, { w: 1.7, h: 2.0 });
    this.notes(s, sl);
  }
  divider(sl) {
    const P = ph(sl.phase), s = this.newSlide();
    const art = sl.art || ({ warmup: 'talk', wedo: 'board', youdo: 'board', checkin: 'stand', wrapup: 'bulb' }[sl.phase] || 'bulb');
    this.panel(s, 0.3, 0.3, 7.9, 6.9, P.color);
    this.sfx(s, 0.7, 1.4, 7.2, 2.6, (sl.word || P.label) + '!', 110, C.white, -5);
    this.caption(s, 0.8, 4.6, 6.8, 1.3, sl.sub || '', { size: 24 });
    this.panel(s, 8.4, 0.3, 4.63, 6.9, C.white);
    this.pic(s, art, 8.85, 1.9, { w: 3.7, h: 4.3 });
    this.notes(s, sl);
  }
  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3), n = probs.length || 1, gw = 0.2, w = (CW - gw * (n - 1)) / n;
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: 'donow' }, 'Do Now', sl.badge || 'ON YOUR OWN · 4 MIN');
      probs.forEach((p, i) => {
        const x = CX + i * (w + gw);
        this.panel(s, x, CT, w, 4.0, this.NC()[i]);
        this.burst(s, x - 0.15, CT - 0.25, 1.3, 1.1, C.white, String(i + 1), { size: 26 });
        this.math(s, x + 0.1, CT + 1.9, p.q, { size: 34, align: 'center', width: w - 0.2 });
        if (k === 2) this.math(s, x + 0.1, CT + 3.1, p.a, { size: 26, color: C.red, align: 'center', width: w - 0.2 });
      });
      this.caption(s, CX, 5.75, CW, 1.1, (k === 1 ? (sl.reminder || 'Show your work.') : (sl.after || "You'll need this skill today!")), { size: 22, fill: k === 2 ? C.navy : C.yel, color: k === 2 ? C.white : C.navy });
      if (sl.skill) this.t(s, CX + 0.1, CT + 4.05, CW, 0.3, sl.skill, { size: 12, color: C.gray, bold: false });
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    const s = this.frame({ ...sl, phase: 'goal' }, "Today's Mission");
    this.panel(s, CX, CT, 7.2, 5.5, C.white);
    this.caption(s, CX, CT, 3.2, 0.7, 'MISSION:', { size: 22, fill: C.navy, color: C.yel });
    this.t(s, CX + 0.4, CT + 1.0, 6.4, 3.0, sl.target || '', { size: 32, valign: 'middle' });
    this.pic(s, 'check', CX + 0.4, CT + 4.05, { h: 1.2 });
    this.panel(s, 7.75, CT, 5.23, 5.5, tint(C.cyan, 0.5));
    this.bubble(s, 7.95, CT + 0.25, 4.85, 3.6, sl.question || '', { think: true, size: 24 });
    this.pic(s, 'bulb', 10.0, CT + 3.9, { h: 1.5 });
    this.notes(s, sl);
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4), n = cards.length || 1, gw = 0.2, w = (CW - gw * (n - 1)) / n;
    const builds = sl.prompt && sl.reveal ? 2 : 1, hasBar = sl.prompt || sl.reveal, ph_ = hasBar ? 3.85 : 5.5;
    for (let k = 1; k <= builds; k++) {
      const s = this.frame(sl, sl.title, sl.badge);
      cards.forEach((c, i) => {
        const x = CX + i * (w + gw);
        this.panel(s, x, CT, w, ph_, this.NC()[i]);
        if (c.art) this.pic(s, c.art, x + 0.3, CT + 0.2, { w: w - 0.6, h: ph_ - 1.6 });
        const showText = c.text && !(sl.hide_text && builds === 2 && k === 1);
        this.caption(s, x + 0.12, CT + ph_ - 1.35, w - 0.24, 1.2, showText ? [`{{${plain(c.title || '')}}}`, c.text] : (c.title || ''), { size: 18 });
      });
      if (hasBar) {
        const dark = builds === 2 ? k === 2 : !sl.prompt;
        if (dark) this.caption(s, CX, 5.5, CW, 1.35, sl.reveal, { size: 24, fill: C.navy, color: C.white });
        else this.bubble(s, CX + 1.0, 5.35, CW - 2.0, 1.6, sl.prompt, { size: 22 });
      }
      this.notes(s, sl, k - 1);
    }
  }
  define(sl) {
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES');
    this.panel(s, CX, CT, 8.3, 3.7, C.white);
    this.sfx(s, CX + 0.3, CT + 0.15, 7.7, 0.95, String(sl.term || '').toUpperCase(), 44, C.pink, -2);
    this.t(s, CX + 0.35, CT + 1.15, 7.6, 2.4, sl.note ? [sl.text, `{{${plain(sl.note)}}}`] : sl.text, { size: 22, hl: C.blue });
    if (sl.callout) this.caption(s, CX, 5.4, 8.3, 1.45, sl.callout, { size: 22 });
    this.panel(s, 8.85, CT, 4.13, 3.7, tint(C.cyan, 0.5));
    if (sl.art) this.pic(s, sl.art, 9.15, CT + 0.25, { w: 3.5, h: 3.2 });
    (sl.side || []).slice(0, 2).forEach((m, i) => { this.panel(s, 8.85 + i * 2.13, 5.4, 2.0, 1.45, this.NC()[i + 1]); this.math(s, 8.85 + i * 2.13, 6.12, m, { size: 24, align: 'center', width: 2.0 }); });
    this.notes(s, sl);
  }
  problem(sl) {
    const steps = [sl.predict ? 'predict' : null, sl.task ? 'task' : null].filter(Boolean);
    if (!steps.length) steps.push('none');
    steps.forEach((st, k) => {
      const s = this.frame(sl, sl.title, st === 'predict' ? (sl.badge_predict || 'VOTE!') : (sl.badge || 'TRY IT · 3 MIN'));
      this.panel(s, CX, CT, 8.6, 3.0, C.white);
      this.caption(s, CX + 0.15, CT + 0.15, 8.3, 2.7, sl.text, { size: 23, fill: tint(C.yel, 0.25) });
      this.panel(s, 9.15, CT, 3.83, 3.0, tint(C.cyan, 0.5));
      if (sl.art) this.pic(s, sl.art, 9.4, CT + 0.15, { w: 3.3, h: 2.7 });
      if (st === 'predict') {
        this.sfx(s, CX, 4.6, 6.5, 0.7, 'PREDICT!', 40, C.orange, -2);
        this.t(s, CX + 3.2, 4.62, 9.4, 0.7, sl.predict.question, { size: 20, valign: 'middle' });
        (sl.predict.options || []).slice(0, 2).forEach((o, i) => {
          const x = CX + i * 6.42;
          this.panel(s, x, 5.4, 6.21, 1.5, i ? tint(C.red, 0.3) : tint(C.green, 0.3));
          this.t(s, x + 0.2, 5.4, 5.8, 1.5, [`${i + 1} FINGER${i ? 'S' : ''}`, o], { size: 22, color: C.navy, align: 'center', valign: 'middle', hl: C.navy });
        });
      } else if (st === 'task') {
        this.panel(s, CX, 4.65, CW, 2.25, tint(C.yel, 0.35));
        this.pic(s, 'board', CX + 0.3, 4.85, { h: 1.85 });
        this.bubble(s, CX + 2.6, 4.7, CW - 2.9, 2.15, [sl.task.text, sl.task.hint ? `{{Tip:}} ${sl.task.hint}` : ''].filter(Boolean).join(' '), { size: 20 });
      }
      this.notes(s, sl, k);
    });
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 7);
    const x0 = 2.6, x1 = 12.1, ys = [2.75, 4.45], cols = [C.navy, C.red];
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge || 'WATCH IT GROW');
      this.panel(s, CX, CT, CW, 4.05, C.white);
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.t(s, CX + 0.15, y - 0.35, 1.85, 0.7, String(r.label).toUpperCase(), { size: 24, font: DF, color: col, align: 'right', valign: 'middle' });
        this.line(s, x0 - 0.1, y, x1 + 0.3, y, col, 4);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1);
          this.line(s, x, y - 0.15, x, y + 0.15, col, 3);
          const v = (r.values || [])[i], ly = ri === 0 ? y - 0.6 : y + 0.62;
          if (i < k && v != null && v !== '') this.math(s, x - 0.8, ly, String(v), { size: 24, color: col, align: 'center', width: 1.6 });
          else if (i === k && k === n - 1) this.t(s, x - 0.45, ri === 0 ? y - 1.0 : y + 0.3, 0.9, 0.75, '?', { size: 40, font: DF, color: C.orange, align: 'center' });
          if (i >= 1 && i < k && sl.step_labels?.[ri]) {
            const xm = x - (x1 - x0) / (n - 1) / 2;
            this.t(s, xm - 0.6, ri === 0 ? y - 0.42 : y + 0.12, 1.2, 0.3, sl.step_labels[ri], { size: 12, color: C.gray, align: 'center', bold: false });
          }
        }
      });
      if (k === n) this.burst(s, x1 - 1.2, ys[0] - 1.25, 2.4, 1.2, C.yel, 'YES!', { size: 22 });
      const cap = (sl.captions || [])[k - 1] || '';
      if (cap) this.caption(s, CX, 5.7, CW, 1.15, cap, { size: 22, fill: k === n ? C.navy : C.yel, color: k === n ? C.white : C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const s = this.frame(sl, null);
    this.panel(s, CX, 0.3, 8.6, 6.7, tint(C.pink, 0.35));
    this.caption(s, CX + 0.15, 0.45, 5.5, 0.8, sl.lead || '', { size: 24 });
    s.addShape(this.pres.shapes.EXPLOSION1, { x: CX + 0.2, y: 1.3, w: 8.2, h: 4.0, fill: { color: C.yel }, line: { color: C.navy, width: 4 } });
    this.t(s, CX + 1.9, 2.4, 4.8, 1.8, sl.big || '', { size: 54, font: DF, color: C.navy, align: 'center', valign: 'middle' });
    if (sl.check) this.caption(s, CX + 0.15, 5.45, 8.3, 1.4, `{{CHECK:}} ${sl.check}`, { size: 20, fill: C.white });
    this.panel(s, 9.15, 0.3, 3.83, 6.7, C.white);
    if (sl.art) this.pic(s, sl.art, 9.4, 1.4, { w: 3.3, h: 4.6 });
    this.notes(s, sl);
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge);
      let lx = CX + 0.5, lw = CW - 1.0;
      if (sl.complex) {
        this.panel(s, CX, CT, 4.1, 4.05, tint(C.cyan, 0.5));
        this.t(s, CX, CT + 0.15, 4.1, 0.45, String(sl.complex_label || 'complex fraction').toUpperCase(), { size: 20, font: DF, align: 'center' });
        this.math(s, CX, CT + 1.4, sl.complex.top, { size: 28, color: C.red, align: 'center', width: 4.1 });
        this.line(s, CX + 0.4, CT + 2.0, CX + 3.7, CT + 2.0, C.navy, 5);
        this.math(s, CX, CT + 2.65, sl.complex.bottom, { size: 28, align: 'center', width: 4.1 });
        this.panel(s, CX + 4.3, CT, CW - 4.3, 4.05, C.white);
        lx = CX + 4.7; lw = CW - 5.1;
      } else this.panel(s, CX, CT, CW, 4.05, C.white);
      lines.slice(0, k - 1).forEach((l, i) => this.math(s, lx, CT + 0.8 + i * 1.15, l, { size: 30, color: i === lines.length - 1 ? C.red : C.navy, maxW: lw }));
      const cap = (sl.captions || [])[k - 1];
      if (cap) this.caption(s, CX, 5.7, CW, 1.15, cap, { size: 22, fill: k === n ? C.navy : C.yel, color: k === n ? C.white : C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  keyidea(sl) {
    const s = this.newSlide();
    this.panel(s, 0.3, 0.3, 12.73, 6.9, tint(C.yel, 0.2));
    this.sfx(s, 0.8, 0.5, 7, 1.3, (sl.label || 'KEY IDEA') + '!', 70, C.pink, -4);
    this.caption(s, 0.9, 2.0, 11.5, 2.6, sl.text || '', { size: 32, fill: C.white });
    if (sl.math) { this.panel(s, 0.9, 4.95, 11.5, 1.5, C.white); this.math(s, 0.9, 5.7, sl.math, { size: 30, align: 'center', width: 11.5 }); }
    this.pic(s, 'bulb', 10.9, 0.45, { h: 1.6 });
    this.t(s, 0.5, 7.12, 9, 0.28, this.foot, { size: 10, color: C.gray, bold: false });
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length || 1, gw = 0.18, w = (CW - gw * (n - 1)) / n;
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES');
    st.forEach((p, i) => {
      const x = CX + i * (w + gw);
      this.panel(s, x, CT, w, 5.45, this.NC()[i % 5]);
      this.burst(s, x + w / 2 - 0.75, CT + 0.15, 1.5, 1.2, C.white, String(i + 1), { size: 28 });
      this.t(s, x + 0.15, CT + 1.5, w - 0.3, 2.0, String(p.title || '').toUpperCase(), { size: 30, font: DF, align: 'center', valign: 'middle' });
      if (p.sub) this.caption(s, x + 0.12, CT + 3.75, w - 0.24, 1.5, p.sub, { size: 16, fill: C.white });
    });
    this.notes(s, sl);
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5);
    if (sl.mode === 'together') {
      const n = lines.length + 1, gap = Math.min(0.72, 3.4 / Math.max(lines.length, 1));
      for (let k = 1; k <= n; k++) {
        const s = this.frame(sl, sl.title, sl.badge || 'SOLVE TOGETHER');
        this.panel(s, CX, CT, 3.6, 5.45, tint(C.cyan, 0.5));
        if (sl.art) this.pic(s, sl.art, CX + 0.25, CT + 2.9, { w: 3.1, h: 2.4 });
        this.caption(s, CX + 0.12, CT + 0.12, 3.36, 2.6, sl.text, { size: 18, fill: tint(C.yel, 0.25) });
        this.panel(s, CX + 3.8, CT, CW - 3.8, 5.45, C.white);
        lines.slice(0, k - 1).forEach((l, i) => {
          const y = CT + 0.3 + i * gap;
          this.t(s, CX + 4.05, y, 2.1, 0.55, String(l.label || `Step ${i + 1}`).toUpperCase(), { size: 20, font: DF, color: C.blue, valign: 'middle' });
          this.math(s, CX + 6.2, y + 0.27, l.math, { size: 22, maxW: CW - 6.5 });
        });
        if (k === n && sl.result) {
          this.caption(s, CX + 3.95, CT + 4.15, CW - 4.1, 1.15, sl.check ? [sl.result, `Check: ${plain(sl.check)}`] : sl.result, { size: 20, fill: C.navy, color: C.white });
        }
        this.notes(s, sl, k - 1);
      }
      return;
    }
    let s = this.frame(sl, sl.title, sl.badge || 'WHITEBOARDS · 2 MIN');
    this.panel(s, CX, CT, 8.6, 2.9, C.white);
    this.caption(s, CX + 0.15, CT + 0.15, 8.3, 2.6, sl.text, { size: 23, fill: tint(C.yel, 0.25) });
    this.panel(s, 9.15, CT, 3.83, 2.9, tint(C.cyan, 0.5));
    if (sl.art) this.pic(s, sl.art, 9.4, CT + 0.15, { w: 3.3, h: 2.6 });
    this.panel(s, CX, 4.55, CW, 2.35, tint(C.yel, 0.35));
    this.pic(s, 'board', CX + 0.3, 4.75, { h: 1.95 });
    const think = sl.think || {};
    this.bubble(s, CX + 2.6, 4.6, CW - 2.9, 2.25, [think.text || 'Solve on your whiteboard!', think.hint ? `{{Hint:}} ${think.hint}` : ''].filter(Boolean).join(' '), { size: 20, think: true });
    this.notes(s, sl, 0);
    this.flush();
    s = this.frame(sl, `${sl.title}: solution`, 'CHECK YOUR WORK');
    this.panel(s, CX, CT, 9.6, 5.45, C.white);
    const gap = Math.min(0.8, 3.4 / Math.max(lines.length, 1));
    lines.forEach((l, i) => {
      const y = CT + 0.35 + i * gap;
      this.t(s, CX + 0.25, y, 2.4, 0.55, String(l.label || '').toUpperCase(), { size: 20, font: DF, color: C.blue, valign: 'middle' });
      this.math(s, CX + 2.7, y + 0.27, l.math, { size: 24, maxW: 6.7 });
    });
    this.caption(s, CX + 0.15, CT + 4.1, 9.3, 1.2, sl.check ? [sl.result || '', `Check: ${plain(sl.check)}`] : (sl.result || ''), { size: 20, fill: C.navy, color: C.white });
    this.panel(s, CX + 9.8, CT, CW - 9.8, 5.45, tint(C.cyan, 0.5));
    if (sl.art) this.pic(s, sl.art, CX + 10.0, CT + 1.4, { w: 2.4, h: 2.6 });
    this.notes(s, sl, 1);
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 2.75, ty = nr === 3 ? 2.75 : 2.95, cw = Math.min(1.8, 7.0 / n), rh = nr === 3 ? 0.7 : 0.82;
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title, k === 1 ? (sl.badge || 'USE A RATIO TABLE') : 'CHECK YOUR WORK');
      this.panel(s, CX, CT, 9.9, 4.05, C.white);
      this.t(s, CX + 0.25, CT + 0.1, 9.4, 0.95, sl.text || '', { size: 18 });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = [C.navy, C.red, C.green][ri];
        this.rect(s, CX + 0.25, y, 2.15, rh, { fill: col, line: C.navy, lw: 2, shape: 'rect' });
        this.t(s, CX + 0.3, y, 2.05, rh, String(r.label).toUpperCase(), { size: 20, font: DF, color: C.white, align: 'center', valign: 'middle' });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw;
          this.rect(s, x, y, cw, rh, { fill: C.white, line: C.navy, lw: 2, shape: 'rect' });
          const v = (r.values || [])[i];
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 22, color: col, align: 'center', width: cw });
          else this.t(s, x, y, cw, rh, '?', { size: 32, font: DF, color: C.orange, align: 'center', valign: 'middle' });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.2, xe, ty - 0.2, C.orange, 3, true);
        this.t(s, (tx + xe) / 2 - 1.3, ty - 0.68, 2.6, 0.45, sl.arrow_label, { size: 24, font: DF, color: C.orange, align: 'center' });
      }
      this.panel(s, CX + 10.1, CT, CW - 10.1, 4.05, tint(C.cyan, 0.5));
      if (sl.art) this.pic(s, sl.art, CX + 10.25, CT + 0.6, { w: 2.2, h: 2.8 });
      const msg = k === 1 ? (sl.prompt || '') : (sl.result || '');
      if (k === 1) this.bubble(s, CX + 1.0, 5.4, CW - 2.0, 1.6, msg, { size: 21 });
      else this.caption(s, CX, 5.7, CW, 1.15, msg, { size: 22, fill: C.navy, color: C.white });
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title || 'Spot the mistake!', k === 1 ? 'DETECTIVES · 1 MIN' : 'CASE CLOSED');
      this.panel(s, CX, CT, 9.0, 2.9, C.white);
      this.caption(s, CX + 0.15, CT + 0.12, 8.7, 0.95, sl.setup || '', { size: 18, fill: tint(C.yel, 0.25) });
      this.math(s, CX + 0.4, CT + 1.95, sl.wrong, { size: 24, maxW: 7.2 });
      this.panel(s, 9.55, CT, 3.43, 2.9, tint(C.cyan, 0.5));
      this.pic(s, sl.art || 'detective', 9.75, CT + 0.15, { w: 3.0, h: 2.6 });
      if (k === 1) {
        this.bubble(s, CX + 1.2, 4.55, CW - 2.4, 2.35, sl.prompt || 'With a partner: find the mistake.', { size: 22 });
      } else {
        this.burst(s, 7.2, CT + 0.8, 2.2, 1.6, C.red, 'OOPS!', { size: 24, tcolor: C.white });
        this.panel(s, CX, 4.55, CW, 1.15, tint(C.green, 0.45));
        this.pic(s, 'check', CX + 0.2, 4.62, { h: 1.0 });
        this.math(s, CX + 1.4, 5.13, sl.correct, { size: 24, maxW: CW - 1.7 });
        this.caption(s, CX, 5.85, CW, 1.05, sl.explanation || '', { size: 18, fill: C.white });
      }
      this.notes(s, sl, k - 1);
    }
  }
  agree(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Agree or disagree?', 'THUMBS UP · THUMBS DOWN');
      this.panel(s, CX, CT, CW, 3.0, tint(C.cyan, 0.5));
      this.pic(s, 'talk', CX + 0.3, CT + 0.4, { h: 2.2 });
      this.bubble(s, CX + 2.9, CT + 0.15, CW - 3.2, 2.7, `“${plain(sl.statement)}”`, { size: 24 });
      if (k === 1) {
        [['AGREE!', C.green], ['DISAGREE!', C.red]].forEach(([a, c], i) => {
          const x = CX + i * 6.42;
          this.panel(s, x, 4.65, 6.21, 2.25, tint(c, 0.25));
          this.sfx(s, x + 0.5, 4.85, 5.3, 1.3, a, 64, C.white, i ? 3 : -3);
          this.t(s, x, 6.25, 6.21, 0.5, i ? 'thumbs down' : 'thumbs up', { size: 18, align: 'center', bold: false });
        });
      } else {
        const ok = sl.answer !== 'disagree';
        this.panel(s, CX, 4.65, CW, 2.25, tint(ok ? C.green : C.red, 0.4));
        this.burst(s, CX + 0.1, 4.7, 3.2, 2.15, C.yel, ok ? 'AGREE!' : 'DISAGREE!', { size: 22 });
        this.t(s, CX + 3.5, 4.75, CW - 3.8, 2.05, sl.explanation || '', { size: 22, valign: 'middle' });
      }
      this.notes(s, sl, k - 1);
    }
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD';
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Which one is right?', 'FOUR CORNERS');
      this.caption(s, CX, CT, CW, 1.0, sl.question || '', { size: 20, fill: tint(C.yel, 0.25) });
      opts.forEach((o, i) => {
        const x = CX + (i % 2) * 6.42, y = 2.6 + Math.floor(i / 2) * 2.2, right = i === sl.correct, dim = k === 2 && !right;
        this.panel(s, x, y, 6.21, 2.0, dim ? C.mute : this.NC()[i]);
        this.burst(s, x + 0.05, y + 0.25, 1.75, 1.5, dim ? C.white : C.white, L[i], { size: 32, tcolor: dim ? C.mutetx : C.navy });
        this.math(s, x + 2.0, y + 1.0, o, { size: 28, color: dim ? C.mutetx : C.navy, maxW: 3.9 });
        if (k === 2 && right) { this.burst(s, x + 4.1, y - 0.35, 2.3, 1.3, C.yel, 'YES!', { size: 22 }); if (sl.answer_label) this.t(s, x + 2.0, y + 1.4, 4.0, 0.5, sl.answer_label, { size: 18, color: C.green }); }
      });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) {
    const items = (sl.items || []).slice(0, 4), n = items.length || 1, gw = 0.18, w = (CW - gw * (n - 1)) / n;
    const s = this.frame({ ...sl, phase: sl.phase || 'wrapup' }, sl.title || 'Where do we use this?');
    items.forEach((it, i) => {
      const x = CX + i * (w + gw);
      this.panel(s, x, CT, w, 5.45, this.NC()[i]);
      if (it.art) this.pic(s, it.art, x + 0.3, CT + 0.3, { w: w - 0.6, h: 2.6 });
      this.t(s, x + 0.15, CT + 3.0, w - 0.3, 0.7, String(it.title || '').toUpperCase(), { size: 30, font: DF, align: 'center', valign: 'middle' });
      this.caption(s, x + 0.12, CT + 3.85, w - 0.24, 1.45, it.text || '', { size: 17, fill: C.white });
    });
    this.notes(s, sl);
  }
  takeaway(sl) {
    const s = this.frame({ ...sl, phase: 'wrapup' }, 'The Big Idea');
    this.panel(s, CX, CT, CW, 3.0, C.white);
    this.t(s, CX + 0.4, CT + 0.2, CW - 3.2, 2.6, sl.text || '', { size: 32, font: CF, valign: 'middle', hl: C.red });
    this.pic(s, 'bulb', CX + CW - 2.5, CT + 0.4, { h: 2.2 });
    if (sl.emphasis) this.caption(s, CX, 4.65, CW, 1.05, sl.emphasis, { size: 22 });
    (sl.chips || []).slice(0, 3).forEach((t, i) => { const w = (CW - 0.4) / 3; this.panel(s, CX + i * (w + 0.2), 5.9, w, 1.0, this.NC()[i + 1]); this.t(s, CX + i * (w + 0.2) + 0.15, 5.9, w - 0.3, 1.0, t, { size: 18, align: 'center', valign: 'middle' }); });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.newSlide();
    this.panel(s, 0.3, 0.3, 12.73, 6.9, tint(C.pink, 0.3));
    s.addShape(this.pres.shapes.EXPLOSION1, { x: 0.6, y: 0.6, w: 8.0, h: 4.6, fill: { color: C.yel }, line: { color: C.navy, width: 4 } });
    this.t(s, 2.2, 1.85, 4.8, 2.1, String(sl.title || 'Exit Ticket time!').toUpperCase(), { size: 60, font: DF, align: 'center', valign: 'middle' });
    this.caption(s, 0.9, 5.4, 7.4, 1.3, sl.text || 'Work on your own. Show your steps.', { size: 22, fill: C.white });
    this.pic(s, 'ticket', 8.8, 1.7, { w: 3.9, h: 3.8 });
    this.notes(s, sl);
  }
}

// ── "Quest" layout: a fifth look, the lesson is a video game ───────────────
// Dark screens with neon glow, a game HUD (level + lesson progress) on top, a
// retro sunset stage for the cover, dividers and exit, RPG dialog boxes, the
// steps as a level map, choices as controller buttons, answers as unlocked
// achievements, mistakes as bug reports and the summary as a save point.
const QF = 'Lilita One', PF = 'Press Start 2P';
const mix = (a, b, t) => {
  const p = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  const A = p(a), B = p(b);
  return A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const rgbOf = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
function pngOf(W, H, px) {
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) { const o = y * (W * 3 + 1); raw[o] = 0; for (let x = 0; x < W; x++) raw.set(px(x, y), o + 1 + x * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  return 'image/png;base64,' + png.toString('base64');
}
const lerp3 = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));
const _qbg = {};
const star = (x, y) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };
// content screens: dark gradient, faint grid and a few stars
function questBg(navy, grid) {
  const key = 'c' + navy + grid; if (_qbg[key]) return _qbg[key];
  const top = rgbOf(mix(navy, '000000', 0.55)), bot = rgbOf(mix(navy, '000000', 0.25)), g = rgbOf(grid), W = 1333, H = 750;
  return (_qbg[key] = pngOf(W, H, (x, y) => {
    let c = lerp3(top, bot, y / H);
    if (x % 44 === 0 || y % 44 === 0) c = lerp3(c, g, 0.07);
    if (star(Math.floor(x / 3), Math.floor(y / 3)) > 0.9965) c = lerp3(c, [255, 255, 255], 0.55);
    return c;
  }));
}
// retro stage: starry sky, striped sun, perspective grid floor
function questStage(navy, pink, yel, cyan) {
  const key = 's' + navy + pink + yel + cyan; if (_qbg[key]) return _qbg[key];
  const W = 1333, H = 750, hy = 480, vx = 666, sx = 1060, sy = 330, sr = 175;
  const sky0 = rgbOf(mix(navy, '000000', 0.6)), sky1 = rgbOf(mix(navy, pink, 0.45)), floor = rgbOf(mix(navy, '000000', 0.5));
  const P = rgbOf(pink), Y = rgbOf(yel), Cy = rgbOf(cyan);
  const rows = new Set(); for (let k = 0, d = 9; hy + d < H; k++, d *= 1.38) for (let t = 0; t < 2; t++) rows.add(Math.round(hy + d) + t);
  return (_qbg[key] = pngOf(W, H, (x, y) => {
    if (y < hy) {
      let c = lerp3(sky0, sky1, Math.pow(y / hy, 2.2));
      const d = Math.hypot(x - sx, y - sy);
      if (d < sr) {
        const t = (y - (sy - sr)) / (2 * sr), stripe = y > sy && ((y - sy) % 26) < Math.max(2, (y - sy) / 9);
        if (!stripe) return lerp3(Y, P, t);
      } else if (d < sr + 60) c = lerp3(c, P, 0.25 * (1 - (d - sr) / 60));
      if (star(Math.floor(x / 3), Math.floor(y / 3)) > 0.996 && y < hy - 80) c = lerp3(c, [255, 255, 255], 0.7);
      return c;
    }
    if (y === hy || y === hy + 1) return Cy;
    const dz = y - hy, fade = Math.min(1, dz / 160);
    let c = floor;
    const u = (x - vx) / dz * 46, fu = Math.abs(u - Math.round(u)) * dz / 46;
    if ((fu < 1.1 && dz > 14) || rows.has(y)) c = lerp3(floor, P, 0.15 + 0.6 * fade);
    return c;
  }));
}
const NEON = { donow: 'cyan', goal: 'lilac', warmup: 'cyan', challenge: 'orange', ido: 'orange', wedo: 'yel', youdo: 'pink', checkin: 'green', wrapup: 'lilac' };
const LEVEL = { warmup: 1, challenge: 2, ido: 2, wedo: 3, youdo: 4, checkin: 5, wrapup: 6 };
const LEVELS = ['WARM-UP', 'CHALLENGE', 'WE DO', 'YOU DO', 'CHECK-IN', 'WRAP-UP'];
const QX = 0.45, QW = 12.43, QT = 1.75;

class Quest extends Deck {
  get BG() { return mix(C.navy, '000000', 0.45); }
  get SCR() { return mix(C.navy, '000000', 0.12); }
  get DLG() { return mix(C.navy, '000000', 0.7); }
  get TX() { return 'F5F3FF'; }
  get SUB() { return mix('F5F3FF', C.navy, 0.38); }
  newSlide() { const r = super.newSlide(); r.background = { data: questBg(C.navy, C.cyan) }; return r; }
  stage() { const r = super.newSlide(); r.background = { data: questStage(C.navy, C.pink, C.yel, C.cyan) }; return r; }
  neon(p) { return C[NEON[p] || 'cyan']; }
  q(s, x, y, w, h, content, o = {}) { this.text(s, x, y, w, h, content, { color: this.TX, hl: C.yel, ...o }); }
  px(s, x, y, w, h, t, { size = 12, color = C.cyan, align = 'left', valign = 'middle' } = {}) {
    t = String(t ?? '').toUpperCase(); const sz = Math.max(6, Math.min(size, Math.floor((w * 72) / Math.max(1, t.length) * 0.98)));
    s.addText(t, { x, y, w, h, fontFace: PF, fontSize: sz, color, align, valign, margin: 0, wrap: false });
  }
  big(s, x, y, w, h, t, { size = 64, color = this.TX, glow = C.pink, align = 'left', valign = 'middle' } = {}) {
    const sz = Math.round(fit(String(t), w * 1.12, h, size, 20));
    const o = { w, h, fontFace: QF, fontSize: sz, align, valign, margin: 0, bold: false, lineSpacingMultiple: 0.9 };
    if (glow) s.addText(String(t), { ...o, x: x + 0.06, y: y + 0.06, color: glow });
    s.addText(String(t), { ...o, x, y, color });
  }
  screen(s, x, y, w, h, { color = C.cyan, tag = null, fill = null, lw = 2.25 } = {}) {
    const R = this.pres.shapes.ROUNDED_RECTANGLE, r = 0.12;
    s.addShape(R, { x: x - 0.05, y: y - 0.05, w: w + 0.1, h: h + 0.1, fill: { type: 'none' }, line: { color, width: 7, transparency: 78 }, rectRadius: r + 0.05 });
    s.addShape(R, { x, y, w, h, fill: { color: fill || this.SCR }, line: { color, width: lw }, rectRadius: r });
    if (tag) { const tw = String(tag).length * 0.14 + 0.4; s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.25, y: y - 0.17, w: tw, h: 0.34, fill: { color }, line: { type: 'none' } }); this.px(s, x + 0.25, y - 0.17, tw, 0.34, tag, { size: 10, color: this.BG, align: 'center' }); }
  }
  dialog(s, x, y, w, h, text, { who = null, size = 22 } = {}) {
    s.addShape(this.pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: this.DLG, transparency: 8 }, line: { color: this.TX, width: 3 } });
    s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.07, y: y + 0.07, w: w - 0.14, h: h - 0.14, fill: { type: 'none' }, line: { color: this.SUB, width: 0.75 } });
    if (who) { const tw = String(who).length * 0.14 + 0.4; s.addShape(this.pres.shapes.RECTANGLE, { x: x + 0.3, y: y - 0.19, w: tw, h: 0.36, fill: { color: this.TX }, line: { type: 'none' } }); this.px(s, x + 0.3, y - 0.19, tw, 0.36, who, { size: 10, color: this.BG, align: 'center' }); }
    this.q(s, x + 0.35, y + 0.2, w - 0.9, h - 0.38, text, { size, valign: 'middle', bold: false });
    s.addShape(this.pres.shapes.ISOSCELES_TRIANGLE, { x: x + w - 0.42, y: y + h - 0.32, w: 0.2, h: 0.14, fill: { color: C.yel }, line: { type: 'none' }, rotate: 180 });
  }
  toast(s, x, y, w, h, text, { title = 'ACHIEVEMENT UNLOCKED', color = C.yel, size = 21 } = {}) {
    this.screen(s, x, y, w, h, { color, lw: 3 });
    const d = Math.min(h - 0.3, 0.95);
    s.addShape(this.pres.shapes.STAR_5_POINT, { x: x + 0.25, y: y + (h - d) / 2, w: d, h: d, fill: { color }, line: { color: this.TX, width: 1.5 } });
    this.px(s, x + d + 0.5, y + 0.14, w - d - 0.8, 0.3, title, { size: 11, color });
    this.q(s, x + d + 0.5, y + 0.5, w - d - 0.8, h - 0.62, text, { size, valign: 'middle' });
  }
  btn(s, x, y, d, label, color, { dim = false } = {}) {
    const c = dim ? '55536A' : color;
    s.addShape(this.pres.shapes.OVAL, { x, y: y + 0.07, w: d, h: d, fill: { color: mix(c, '000000', 0.45) }, line: { type: 'none' } });
    s.addShape(this.pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: c }, line: { color: dim ? '77758A' : this.TX, width: 2 } });
    s.addText(String(label), { x, y, w: d, h: d, fontFace: QF, fontSize: Math.round(d * 30), color: dim ? '9A98AC' : this.TX, align: 'center', valign: 'middle', margin: 0 });
  }
  spot(s, id, x, y, w, h, color = C.cyan) {
    if (!this.img(id)) return;
    const d = Math.min(w, h) * 0.92;
    s.addShape(this.pres.shapes.OVAL, { x: x + (w - d) / 2, y: y + (h - d) / 2, w: d, h: d, fill: { color, transparency: 84 }, line: { color, width: 1.5, transparency: 55 } });
    s.addShape(this.pres.shapes.OVAL, { x: x + w * 0.15, y: y + h - 0.32, w: w * 0.7, h: 0.26, fill: { color, transparency: 55 }, line: { type: 'none' } });
    this.pic(s, id, x + 0.15, y + 0.1, { w: w - 0.3, h: h - 0.3 });
  }
  frame(sl, title, badge) {
    const p = sl.phase || this.lastPhase || 'donow'; if (sl.phase) this.lastPhase = sl.phase;
    const s = this.newSlide(), col = this.neon(p), P = ph(p), lv = LEVEL[p];
    const b = sl.optional ? 'BONUS LEVEL · OPTIONAL' : badge;
    this.px(s, QX, 0.3, 7, 0.3, lv ? `LEVEL ${lv} · ${sl.section || P.label}` : `START · ${sl.section || P.label}`, { size: 12, color: col });
    if (title) this.q(s, QX, 0.62, 8.8, 0.72, title, { size: 32, font: QF, bold: false, valign: 'middle', shrink: true });
    const tot = Math.max(1, (this.spec.slides || []).length), done = Math.round(12 * ((this.cur ?? 0) + 1) / tot);
    this.px(s, 9.55, 0.28, 2, 0.26, 'LESSON', { size: 9, color: this.SUB });
    this.px(s, 11.3, 0.28, 1.55, 0.26, `${Math.round(100 * ((this.cur ?? 0) + 1) / tot)}%`, { size: 9, color: col, align: 'right' });
    for (let i = 0; i < 12; i++) s.addShape(this.pres.shapes.RECTANGLE, { x: 9.55 + i * 0.275, y: 0.62, w: 0.23, h: 0.34, fill: { color: i < done ? col : this.SCR }, line: { color: i < done ? col : this.SUB, width: 0.75 } });
    s.addShape(this.pres.shapes.LINE, { x: QX, y: 1.4, w: QW, h: 0, line: { color: col, width: 1.5, transparency: 45 } });
    if (b) { const tw = String(b).length * 0.12 + 0.75; s.addShape(this.pres.shapes.RECTANGLE, { x: QX, y: 7.0, w: tw, h: 0.32, fill: { color: col }, line: { type: 'none' } }); this.px(s, QX + 0.12, 7.0, tw - 0.2, 0.32, '> ' + b, { size: 9, color: this.BG }); }
    this.q(s, 6.5, 7.02, 6.38, 0.28, this.foot, { size: 10, color: this.SUB, bold: false, align: 'right', shrink: false });
    return s;
  }
  cyc() { return [C.cyan, C.pink, C.yel, C.green, C.orange]; }

  title(sl) {
    const m = this.meta, s = this.stage();
    this.px(s, 0.6, 0.5, 6.5, 0.35, this.gradePill(m), { size: 14, color: C.cyan });
    if (m.ccss) this.px(s, 0.6, 0.95, 4, 0.3, m.ccss, { size: 10, color: this.SUB });
    this.big(s, 0.6, 1.35, 7.4, 2.5, m.title || '', { size: 66 });
    this.q(s, 0.6, 3.95, 7.0, 0.85, this.subOf(sl, m), { size: 22, color: C.cyan, bold: false });
    this.px(s, 0.6, 4.95, 5, 0.35, '> PRESS START', { size: 15, color: C.yel });
    const arts = sl.art || [];
    if (arts[0]) this.pic(s, arts[0], 8.6, 0.85, { w: 3.9, h: 4.5 });
    if (sl.hook) this.dialog(s, 0.6, 5.65, 12.13, 1.3, sl.hook, { who: 'QUESTION', size: 24 });
    this.notes(s, sl);
  }
  levelMap(s, x, y, w, cur) {
    const step = w / (LEVELS.length - 1);
    s.addShape(this.pres.shapes.LINE, { x, y, w, h: 0, line: { color: this.SUB, width: 2, dashType: 'dash' } });
    LEVELS.forEach((L, i) => {
      const cx = x + i * step, now = i + 1 === cur, done = i + 1 < cur, d = now ? 0.62 : 0.42;
      if (now) s.addShape(this.pres.shapes.OVAL, { x: cx - 0.45, y: y - 0.45, w: 0.9, h: 0.9, fill: { color: C.yel, transparency: 75 }, line: { type: 'none' } });
      s.addShape(this.pres.shapes.OVAL, { x: cx - d / 2, y: y - d / 2, w: d, h: d, fill: { color: now ? C.yel : done ? C.cyan : this.DLG }, line: { color: now || done ? this.TX : this.SUB, width: 1.5 } });
      this.px(s, cx - 0.8, y + 0.42, 1.6, 0.25, L, { size: 8, color: now ? C.yel : this.TX, align: 'center' });
    });
  }
  divider(sl) {
    const P = ph(sl.phase), s = this.stage(), lv = LEVEL[sl.phase];
    this.lastPhase = sl.phase;
    const art = sl.art || ({ warmup: 'talk', wedo: 'board', youdo: 'board', checkin: 'stand', wrapup: 'bulb' }[sl.phase] || 'bulb');
    this.px(s, 0.7, 0.8, 6, 0.45, lv ? `LEVEL ${lv}` : 'NEXT LEVEL', { size: 22, color: this.neon(sl.phase) });
    this.big(s, 0.7, 1.4, 7.6, 2.2, (sl.word || P.label) + '!', { size: 100, glow: this.neon(sl.phase) });
    if (sl.sub) this.dialog(s, 0.7, 4.0, 7.0, 1.15, sl.sub, { who: 'NEXT UP', size: 22 });
    this.pic(s, art, 9.1, 1.1, { w: 3.0, h: 3.4 });
    if (lv) this.levelMap(s, 1.1, 6.35, 10.9, lv);
    this.notes(s, sl);
  }
  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3), n = probs.length || 1, gw = 0.3, w = (QW - gw * (n - 1)) / n;
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: 'donow' }, 'Do Now', sl.badge || 'SOLO · 4 MIN');
      probs.forEach((p, i) => {
        const x = QX + i * (w + gw), c = this.cyc()[i];
        this.screen(s, x, QT, w, 3.25, { color: c, tag: `Q${i + 1}` });
        this.math(s, x + 0.15, QT + 1.3, p.q, { size: 36, color: this.TX, align: 'center', width: w - 0.3 });
        if (k === 2) { this.math(s, x + 0.15, QT + 2.3, p.a, { size: 28, color: C.green, align: 'center', width: w - 0.3 }); this.px(s, x + w - 1.45, QT + 2.85, 1.25, 0.26, '+10 XP', { size: 10, color: C.green, align: 'right' }); }
      });
      if (sl.skill) this.q(s, QX, 5.1, QW, 0.3, sl.skill, { size: 12, color: this.SUB, bold: false, shrink: false });
      this.dialog(s, QX, 5.6, QW, 1.15, k === 1 ? (sl.reminder || 'Show your work.') : (sl.after || "You'll need this today!"), { who: k === 1 ? 'TIP' : 'NICE!' });
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    const s = this.frame({ ...sl, phase: 'goal' }, 'Mission Briefing');
    this.screen(s, QX, QT, 7.6, 5.0, { color: C.yel, tag: 'MAIN QUEST' });
    s.addShape(this.pres.shapes.RECTANGLE, { x: QX + 0.45, y: QT + 0.6, w: 0.55, h: 0.55, fill: { type: 'none' }, line: { color: C.yel, width: 3 } });
    this.q(s, QX + 1.3, QT + 0.5, 6.0, 3.2, sl.target || '', { size: 30, valign: 'top' });
    this.px(s, QX + 0.45, QT + 4.35, 5, 0.3, 'OBJECTIVE 1/1 · REWARD +100 XP', { size: 10, color: this.SUB });
    this.screen(s, 8.3, QT, 4.58, 5.0, { color: C.lilac, tag: 'BIG QUESTION' });
    this.q(s, 8.6, QT + 0.45, 4.0, 2.5, sl.question || '', { size: 24, align: 'center', valign: 'middle' });
    this.pic(s, 'bulb', 9.85, QT + 3.05, { h: 1.7 });
    this.notes(s, sl);
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4), n = cards.length || 1, gw = 0.3, w = (QW - gw * (n - 1)) / n;
    const builds = sl.prompt && sl.reveal ? 2 : 1, hasBar = sl.prompt || sl.reveal, h = hasBar ? 3.5 : 5.0;
    for (let k = 1; k <= builds; k++) {
      const s = this.frame(sl, sl.title, sl.badge);
      cards.forEach((c, i) => {
        const x = QX + i * (w + gw), col = this.cyc()[i];
        this.screen(s, x, QT, w, h, { color: col, tag: `ITEM ${i + 1}` });
        if (c.art) this.spot(s, c.art, x + 0.35, QT + 0.3, w - 0.7, h - 1.75, col);
        this.q(s, x + 0.15, QT + h - 1.4, w - 0.3, 0.55, c.title || '', { size: 24, font: QF, bold: false, align: 'center', valign: 'middle' });
        if (c.text && !(sl.hide_text && builds === 2 && k === 1)) this.q(s, x + 0.2, QT + h - 0.85, w - 0.4, 0.75, c.text, { size: 16, color: this.SUB, bold: false, align: 'center' });
      });
      if (hasBar) {
        const rev = builds === 2 ? k === 2 : !sl.prompt;
        if (rev) this.toast(s, QX, 5.5, QW, 1.3, sl.reveal, { title: 'UNLOCKED', size: 22 });
        else this.dialog(s, QX, 5.6, QW, 1.15, sl.prompt, { who: 'TEAM UP' });
      }
      this.notes(s, sl, k - 1);
    }
  }
  define(sl) {
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES');
    this.screen(s, QX, QT, 8.1, 3.45, { color: C.cyan, tag: 'CODEX · NEW WORD' });
    this.q(s, QX + 0.4, QT + 0.35, 7.3, 0.85, sl.term || '', { size: 44, font: QF, bold: false, color: C.yel, valign: 'middle' });
    this.q(s, QX + 0.4, QT + 1.3, 7.3, 2.0, sl.note ? [sl.text, `{{${plain(sl.note)}}}`] : sl.text, { size: 22, hl: C.cyan, bold: false });
    if (sl.callout) this.dialog(s, QX, 5.5, 8.1, 1.3, sl.callout, { who: 'REMEMBER', size: 20 });
    this.spot(s, sl.art, 8.85, QT - 0.05, 4.0, 3.5, C.cyan);
    (sl.side || []).slice(0, 2).forEach((m, i) => { const x = 8.85 + i * 2.06; this.screen(s, x, 5.5, 1.96, 1.3, { color: [C.pink, C.yel][i] }); this.math(s, x + 0.05, 6.15, m, { size: 22, color: this.TX, align: 'center', width: 1.86 }); });
    this.notes(s, sl);
  }
  problem(sl) {
    const steps = [sl.predict ? 'predict' : null, sl.task ? 'task' : null].filter(Boolean);
    if (!steps.length) steps.push('none');
    steps.forEach((st, k) => {
      const s = this.frame(sl, sl.title, st === 'predict' ? (sl.badge_predict || 'VOTE') : (sl.badge || 'CO-OP · 3 MIN'));
      this.screen(s, QX, QT, 8.4, 2.95, { color: C.orange, tag: 'QUEST' });
      this.q(s, QX + 0.4, QT + 0.3, 7.6, 2.45, sl.text, { size: 23, valign: 'middle', bold: false });
      this.spot(s, sl.art, 9.1, QT - 0.1, 3.8, 3.1, C.orange);
      if (st === 'predict') {
        this.px(s, QX, 5.0, 3.2, 0.32, 'CHOOSE YOUR PATH', { size: 12, color: C.orange });
        this.q(s, QX + 3.4, 4.9, QW - 3.4, 0.52, sl.predict.question, { size: 18, valign: 'middle', bold: false });
        (sl.predict.options || []).slice(0, 2).forEach((o, i) => {
          const x = QX + i * 6.33, c = i ? C.pink : C.green;
          this.screen(s, x, 5.55, 6.1, 1.25, { color: c });
          this.btn(s, x + 0.25, 5.7, 0.9, String(i + 1), c);
          this.q(s, x + 1.35, 5.55, 4.55, 1.25, o, { size: 22, valign: 'middle' });
        });
      } else if (st === 'task') {
        this.dialog(s, QX, 5.0, QW, 1.75, [sl.task.text, sl.task.hint ? `{{Tip:}} ${sl.task.hint}` : ''].filter(Boolean).join(' '), { who: 'CO-OP MISSION' });
      }
      this.notes(s, sl, k);
    });
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 7);
    const x0 = 2.85, x1 = 12.3, ys = [2.85, 4.4], cols = [C.cyan, C.pink];
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge || 'TRACK IT');
      this.screen(s, QX, QT, QW, 3.6, { color: C.cyan, tag: 'TRACK' });
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.q(s, QX + 0.2, y - 0.35, 2.05, 0.7, r.label, { size: 22, font: QF, bold: false, color: col, align: 'right', valign: 'middle' });
        s.addShape(this.pres.shapes.LINE, { x: x0 - 0.1, y, w: x1 - x0 + 0.4, h: 0, line: { color: col, width: 10, transparency: 82 } });
        this.line(s, x0 - 0.1, y, x1 + 0.3, y, col, 3);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1), v = (r.values || [])[i], ly = ri === 0 ? y - 0.55 : y + 0.55;
          this.line(s, x, y - 0.13, x, y + 0.13, col, 2.5);
          if (i < k && v != null && v !== '') this.math(s, x - 0.8, ly, String(v), { size: 24, color: this.TX, align: 'center', width: 1.6 });
          else if (i === k && k === n - 1) this.q(s, x - 0.45, ri === 0 ? y - 0.95 : y + 0.2, 0.9, 0.75, '?', { size: 36, font: QF, bold: false, color: C.yel, align: 'center', shrink: false });
          if (i >= 1 && i < k && sl.step_labels?.[ri]) { const xm = x - (x1 - x0) / (n - 1) / 2; this.q(s, xm - 0.65, ri === 0 ? y - 0.4 : y + 0.1, 1.3, 0.3, sl.step_labels[ri], { size: 11, color: this.SUB, bold: false, align: 'center', shrink: false }); }
        }
      });
      const cap = (sl.captions || [])[k - 1] || '';
      if (cap) { if (k === n) this.toast(s, QX, 5.55, QW, 1.25, cap, { title: 'PATTERN FOUND', size: 21 }); else this.dialog(s, QX, 5.6, QW, 1.15, cap, { who: 'GUIDE' }); }
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const s = this.frame(sl, null);
    this.px(s, QX, 1.65, 8.4, 0.5, 'LEVEL CLEAR!', { size: 28, color: C.yel, align: 'center' });
    [[3.2, 2.45, 0.85], [4.15, 2.25, 1.05], [5.3, 2.45, 0.85]].forEach(([x, y, d]) => s.addShape(this.pres.shapes.STAR_5_POINT, { x, y, w: d, h: d, fill: { color: C.yel }, line: { color: this.TX, width: 1.5 } }));
    this.q(s, QX, 3.45, 8.4, 0.5, sl.lead || '', { size: 22, color: C.cyan, align: 'center', valign: 'middle', bold: false });
    this.big(s, QX, 3.95, 8.4, 1.35, sl.big || '', { size: 72, align: 'center', glow: C.pink });
    if (sl.check) this.toast(s, QX, 5.5, 8.4, 1.3, plain(sl.check).replace(/^check:\s*/i, ''), { title: 'CHECK', color: C.green, size: 19 });
    this.spot(s, sl.art, 9.1, 1.7, 3.75, 4.9, C.yel);
    this.notes(s, sl);
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    for (let k = 1; k <= n; k++) {
      const s = this.frame(sl, sl.title, sl.badge);
      let lx = QX + 0.5, lw = QW - 1.0;
      if (sl.complex) {
        this.screen(s, QX, QT, 4.1, 3.6, { color: C.pink, tag: String(sl.complex_label || 'complex fraction') });
        this.math(s, QX, QT + 1.25, sl.complex.top, { size: 28, color: C.yel, align: 'center', width: 4.1 });
        this.line(s, QX + 0.4, QT + 1.85, QX + 3.7, QT + 1.85, this.TX, 4);
        this.math(s, QX, QT + 2.5, sl.complex.bottom, { size: 28, color: this.TX, align: 'center', width: 4.1 });
        this.screen(s, QX + 4.35, QT, QW - 4.35, 3.6, { color: C.cyan, fill: this.DLG });
        lx = QX + 4.75; lw = QW - 5.15;
      } else this.screen(s, QX, QT, QW, 3.6, { color: C.cyan, fill: this.DLG });
      lines.slice(0, k - 1).forEach((l, i) => this.math(s, lx, QT + 0.75 + i * 1.05, l, { size: 30, color: i === lines.length - 1 ? C.yel : this.TX, maxW: lw }));
      const cap = (sl.captions || [])[k - 1];
      if (cap) { if (k === n) this.toast(s, QX, 5.55, QW, 1.25, cap, { title: 'SOLVED', size: 21 }); else this.dialog(s, QX, 5.6, QW, 1.15, cap, { who: 'GUIDE' }); }
      this.notes(s, sl, k - 1);
    }
  }
  keyidea(sl) {
    const s = this.frame(sl, sl.label || 'Key Idea');
    this.screen(s, QX, QT, QW, 5.0, { color: C.yel, lw: 3.5 });
    this.px(s, QX + 0.45, QT + 0.35, 6, 0.35, 'POWER-UP UNLOCKED', { size: 14, color: C.yel });
    this.q(s, QX + 0.45, QT + 0.85, 9.6, 2.2, sl.text || '', { size: 32, valign: 'middle' });
    this.spot(s, 'bulb', 10.45, QT + 0.25, 2.2, 2.7, C.yel);
    if (sl.math) { this.screen(s, QX + 0.45, QT + 3.35, QW - 0.9, 1.3, { color: C.cyan, fill: this.DLG }); this.math(s, QX + 0.45, QT + 4.0, sl.math, { size: 30, color: this.TX, align: 'center', width: QW - 0.9 }); }
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length || 1, cw = QW / n;
    const s = this.frame(sl, sl.title, sl.badge || 'GUIDED NOTES');
    const pos = st.map((_, i) => [QX + cw * (i + 0.5), i % 2 ? 3.75 : 2.6]);
    pos.slice(1).forEach(([x, y], i) => { const [px0, py0] = pos[i]; s.addShape(this.pres.shapes.LINE, { x: px0, y: Math.min(py0, y), w: x - px0, h: Math.abs(y - py0), flipV: y < py0, line: { color: this.SUB, width: 3, dashType: 'dash' } }); });
    st.forEach((p, i) => {
      const [x, y] = pos[i], col = this.cyc()[i % 5], d = 1.0;
      s.addShape(this.pres.shapes.OVAL, { x: x - d / 2 - 0.08, y: y - d / 2 - 0.08, w: d + 0.16, h: d + 0.16, fill: { color: col, transparency: 78 }, line: { type: 'none' } });
      s.addShape(this.pres.shapes.OVAL, { x: x - d / 2, y: y - d / 2, w: d, h: d, fill: { color: this.SCR }, line: { color: col, width: 3 } });
      s.addText(String(i + 1), { x: x - d / 2, y: y - d / 2, w: d, h: d, fontFace: QF, fontSize: 34, color: col, align: 'center', valign: 'middle', margin: 0 });
      if (i === 0) this.px(s, x - 0.8, y - 0.95, 1.6, 0.28, 'START', { size: 10, color: this.SUB, align: 'center' });
      if (i === n - 1) this.px(s, x - 0.8, y - 0.95, 1.6, 0.28, 'GOAL', { size: 10, color: C.yel, align: 'center' });
      this.q(s, x - cw / 2 + 0.12, y + 0.72, cw - 0.24, 1.0, p.title || '', { size: 27, font: QF, bold: false, align: 'center', valign: 'top' });
      if (p.sub) this.q(s, x - cw / 2 + 0.15, y + 1.75, cw - 0.3, 1.2, p.sub, { size: 18, color: this.SUB, bold: false, align: 'center' });
    });
    this.notes(s, sl);
  }
  console(s, x, y, w, lines, gap, mathX) {
    lines.forEach((l, i) => {
      const yy = y + i * gap;
      this.px(s, x, yy, mathX - x - 0.15, 0.5, '> ' + (l.label || `Step ${i + 1}`), { size: 11, color: C.green });
      this.math(s, mathX, yy + 0.25, l.math, { size: 22, color: this.TX, maxW: w - (mathX - x) - 0.2 });
    });
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5);
    if (sl.mode === 'together') {
      const n = lines.length + 1, gap = Math.min(0.68, 3.0 / Math.max(lines.length, 1));
      for (let k = 1; k <= n; k++) {
        const s = this.frame(sl, sl.title, sl.badge || 'CO-OP MODE');
        this.screen(s, QX, QT, 3.9, 5.0, { color: C.orange, tag: 'QUEST' });
        this.q(s, QX + 0.25, QT + 0.3, 3.4, 2.35, sl.text, { size: 18, bold: false });
        this.spot(s, sl.art, QX + 0.4, QT + 2.7, 3.1, 2.15, C.orange);
        this.screen(s, 4.6, QT, 8.28, 5.0, { color: C.green, tag: 'CONSOLE', fill: this.DLG });
        this.console(s, 4.9, QT + 0.35, 7.8, lines.slice(0, k - 1), gap, 7.45);
        if (k === n && sl.result) this.toast(s, 4.8, 5.1, 7.88, 1.5, sl.check ? [sl.result, `Check: ${plain(sl.check)}`] : sl.result, { title: 'SOLVED!', size: 19 });
        this.notes(s, sl, k - 1);
      }
      return;
    }
    let s = this.frame(sl, sl.title, sl.badge || 'WHITEBOARDS · 2 MIN');
    this.screen(s, QX, QT, 8.4, 2.95, { color: C.orange, tag: 'QUEST' });
    this.q(s, QX + 0.4, QT + 0.3, 7.6, 2.45, sl.text, { size: 23, valign: 'middle', bold: false });
    this.spot(s, sl.art, 9.1, QT - 0.1, 3.8, 3.1, C.orange);
    const think = sl.think || {};
    this.dialog(s, QX, 5.0, QW, 1.75, [think.text || 'Solve on your whiteboard!', think.hint ? `{{Hint:}} ${think.hint}` : ''].filter(Boolean).join(' '), { who: 'YOUR TURN' });
    this.notes(s, sl, 0);
    this.flush();
    s = this.frame(sl, `${sl.title}: solution`, 'CHECK YOUR WORK');
    this.screen(s, QX, QT, 9.2, 5.0, { color: C.green, tag: 'CONSOLE', fill: this.DLG });
    this.console(s, QX + 0.35, QT + 0.35, 8.6, lines, Math.min(0.72, 2.8 / Math.max(lines.length, 1)), QX + 3.0);
    this.toast(s, QX + 0.2, 5.1, 8.8, 1.5, sl.check ? [sl.result || '', `Check: ${plain(sl.check)}`] : (sl.result || ''), { title: 'SOLVED!', size: 19 });
    this.spot(s, sl.art, 9.95, QT + 0.6, 2.93, 3.6, C.green);
    this.notes(s, sl, 1);
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 2.85, ty = nr === 3 ? 3.05 : 3.3, cw = Math.min(1.75, 6.9 / n), rh = nr === 3 ? 0.62 : 0.75, rc = [C.cyan, C.pink, C.green];
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title, k === 1 ? (sl.badge || 'DATA TABLE') : 'CHECK YOUR WORK');
      this.screen(s, QX, QT, 9.6, 3.6, { color: C.cyan, tag: 'DATA' });
      this.q(s, QX + 0.3, QT + 0.25, 9.0, 0.55, sl.text || '', { size: 17, bold: false });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh;
        s.addShape(this.pres.shapes.RECTANGLE, { x: QX + 0.3, y, w: 2.05, h: rh, fill: { color: rc[ri] }, line: { color: this.TX, width: 1 } });
        this.q(s, QX + 0.35, y, 1.95, rh, r.label, { size: 18, font: QF, bold: false, color: this.BG, align: 'center', valign: 'middle' });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw, v = (r.values || [])[i];
          s.addShape(this.pres.shapes.RECTANGLE, { x, y, w: cw, h: rh, fill: { color: this.DLG }, line: { color: rc[ri], width: 1.5 } });
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 22, color: this.TX, align: 'center', width: cw });
          else this.q(s, x, y, cw, rh, '?', { size: 30, font: QF, bold: false, color: C.yel, align: 'center', valign: 'middle', shrink: false });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.18, xe, ty - 0.18, C.orange, 3, true);
        this.q(s, (tx + xe) / 2 - 1.6, ty - 0.6, 3.2, 0.4, sl.arrow_label, { size: 20, font: QF, bold: false, color: C.orange, align: 'center', shrink: false });
      }
      this.spot(s, sl.art, 10.3, QT, 2.58, 3.6, C.cyan);
      if (k === 1) this.dialog(s, QX, 5.6, QW, 1.15, sl.prompt || '', { who: 'HINT' });
      else this.toast(s, QX, 5.55, QW, 1.25, sl.result || '', { title: 'TABLE COMPLETE', size: 22 });
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame(sl, sl.title || 'Spot the bug!', k === 1 ? 'DEBUG · 1 MIN' : 'BUG FIXED');
      this.screen(s, QX, QT, 9.1, 2.95, { color: C.red, tag: 'BUG REPORT' });
      this.q(s, QX + 0.35, QT + 0.3, 8.4, 1.0, sl.setup || '', { size: 18, bold: false });
      const ww = this.math(s, QX + 0.35, QT + 2.0, sl.wrong, { size: 24, color: k === 2 ? mix(this.TX, C.navy, 0.45) : this.TX, maxW: 8.3 });
      if (k === 2) { s.addShape(this.pres.shapes.LINE, { x: QX + 0.3, y: QT + 2.0, w: ww + 0.1, h: 0, line: { color: C.red, width: 4 } }); this.px(s, QX + 6.5, QT + 2.35, 2.4, 0.35, 'GLITCH!', { size: 14, color: C.red, align: 'right' }); }
      this.spot(s, sl.art || 'detective', 9.8, QT - 0.05, 3.08, 3.05, C.red);
      if (k === 1) this.dialog(s, QX, 5.0, QW, 1.75, sl.prompt || 'With a partner: find the bug.', { who: 'DETECTIVES' });
      else {
        this.screen(s, QX, 5.0, QW, 1.8, { color: C.green, tag: 'PATCHED' });
        this.math(s, QX + 0.4, 5.55, sl.correct, { size: 22, color: C.green, maxW: QW - 0.8 });
        this.q(s, QX + 0.4, 5.95, QW - 0.8, 0.75, sl.explanation || '', { size: 16, color: this.TX, bold: false });
      }
      this.notes(s, sl, k - 1);
    }
  }
  agree(sl) {
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Agree or disagree?', 'THUMBS UP · THUMBS DOWN');
      this.dialog(s, QX, QT + 0.1, QW, 2.0, `“${plain(sl.statement)}”`, { who: 'CLAIM', size: 26 });
      if (k === 1) {
        [['A', 'AGREE', 'thumbs up', C.green], ['B', 'DISAGREE', 'thumbs down', C.pink]].forEach(([b, a, t, c], i) => {
          const x = QX + i * 6.33;
          this.screen(s, x, 4.2, 6.1, 2.55, { color: c });
          this.btn(s, x + 0.45, 4.75, 1.4, b, c);
          this.q(s, x + 2.15, 4.45, 3.8, 1.4, a, { size: 46, font: QF, bold: false, valign: 'middle' });
          this.px(s, x + 2.15, 5.85, 3.5, 0.3, t, { size: 10, color: this.SUB });
        });
      } else {
        const ok = sl.answer !== 'disagree';
        this.toast(s, QX, 4.2, QW, 2.55, sl.explanation || '', { title: ok ? 'ANSWER: AGREE (A)' : 'ANSWER: DISAGREE (B)', color: ok ? C.green : C.pink, size: 22 });
      }
      this.notes(s, sl, k - 1);
    }
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD', bc = [C.green, C.pink, C.cyan, C.yel];
    for (let k = 1; k <= 2; k++) {
      const s = this.frame({ ...sl, phase: sl.phase || 'checkin' }, sl.title || 'Choose your answer', 'FOUR CORNERS');
      this.dialog(s, QX, QT, QW, 1.15, sl.question || '', { who: 'QUESTION', size: 21 });
      opts.forEach((o, i) => {
        const x = QX + (i % 2) * 6.33, y = 3.25 + Math.floor(i / 2) * 1.8, right = i === sl.correct, dim = k === 2 && !right;
        this.screen(s, x, y, 6.1, 1.55, { color: dim ? '55536A' : bc[i] });
        this.btn(s, x + 0.3, y + 0.25, 1.0, L[i], bc[i], { dim });
        this.math(s, x + 1.6, y + 0.78, o, { size: 28, color: dim ? '77758A' : this.TX, maxW: 4.2 });
        if (k === 2 && right) { s.addShape(this.pres.shapes.RECTANGLE, { x: x + 3.9, y: y - 0.2, w: 2.0, h: 0.4, fill: { color: C.yel }, line: { type: 'none' } }); this.px(s, x + 3.9, y - 0.2, 2.0, 0.4, 'CORRECT!', { size: 12, color: this.BG, align: 'center' }); if (sl.answer_label) this.q(s, x + 1.6, y + 1.08, 4.3, 0.4, sl.answer_label, { size: 16, color: C.green, shrink: false }); }
      });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) {
    const items = (sl.items || []).slice(0, 4), n = items.length || 1, gw = 0.3, w = (QW - gw * (n - 1)) / n;
    const s = this.frame({ ...sl, phase: sl.phase || 'wrapup' }, sl.title || 'World select');
    items.forEach((it, i) => {
      const x = QX + i * (w + gw), col = this.cyc()[i];
      this.screen(s, x, QT, w, 5.0, { color: col, tag: `WORLD ${i + 1}` });
      if (it.art) this.spot(s, it.art, x + 0.35, QT + 0.35, w - 0.7, 2.5, col);
      this.q(s, x + 0.15, QT + 3.0, w - 0.3, 0.65, it.title || '', { size: 26, font: QF, bold: false, align: 'center', valign: 'middle' });
      this.q(s, x + 0.2, QT + 3.7, w - 0.4, 1.15, it.text || '', { size: 16, color: this.SUB, bold: false, align: 'center' });
    });
    this.notes(s, sl);
  }
  takeaway(sl) {
    const s = this.frame({ ...sl, phase: 'wrapup' }, 'Save Point');
    this.screen(s, QX, QT, QW, 2.95, { color: C.green, tag: 'GAME SAVED' });
    this.q(s, QX + 0.45, QT + 0.3, 9.4, 2.4, sl.text || '', { size: 30, valign: 'middle' });
    this.spot(s, 'bulb', 10.5, QT + 0.1, 2.2, 2.7, C.green);
    if (sl.emphasis) this.dialog(s, QX, 5.0, QW, 0.95, sl.emphasis, { who: 'REMEMBER', size: 21 });
    (sl.chips || []).slice(0, 3).forEach((t, i) => { const w = (QW - 0.6) / 3, x = QX + i * (w + 0.3); this.screen(s, x, 6.2, w, 0.6, { color: this.cyc()[i + 1] }); this.q(s, x + 0.15, 6.2, w - 0.3, 0.6, t, { size: 16, align: 'center', valign: 'middle', bold: false }); });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.stage();
    this.px(s, 0.7, 0.8, 6, 0.45, 'FINAL LEVEL', { size: 22, color: C.pink });
    this.big(s, 0.7, 1.4, 7.6, 2.3, sl.title || 'Exit Ticket', { size: 84, glow: C.pink });
    this.dialog(s, 0.7, 4.0, 7.2, 1.3, sl.text || 'Work on your own. Show your steps.', { who: 'SOLO MISSION', size: 22 });
    this.px(s, 0.7, 5.75, 5, 0.4, 'GOOD LUCK!', { size: 18, color: C.yel });
    this.pic(s, 'ticket', 9.0, 1.2, { w: 3.2, h: 3.2 });
    this.notes(s, sl);
  }
}

// ── "Focus" layout: one idea per slide ──────────────────────────────────────
// No boxes, buttons or bars: white pages, huge type, big art at the edge.
// Every block becomes a run of short slides — the problem on its own, the
// prediction as "A or B", each solution step on its own slide, each step of
// the method as a giant numeral, each card as its own page.
const AF = 'Archivo Black';
const ACC = { donow: 'blue', goal: 'blue', warmup: 'blue', challenge: 'orange', ido: 'orange', wedo: 'green', youdo: 'pink', checkin: 'green', wrapup: 'dpink' };
const FX = 0.8, FW = 11.75;

class Focus extends Deck {
  newSlide(bg = 'FFFFFF') { return super.newSlide(bg); }
  acc(sl) { const p = sl.phase || this.lastPhase || 'donow'; if (sl.phase) this.lastPhase = sl.phase; return C[ACC[p] || 'pink']; }
  big(s, x, y, w, h, content, { size = 60, color = C.navy, hl = C.pink, align = 'left', valign = 'top', font = AF } = {}) {
    const paras = Array.isArray(content) ? content : [content];
    const sz = Math.round(fit(paras, w * (font === AF ? 0.84 : 1), h, size, 14)), runs = [];
    paras.forEach((p, i) => { const r = rich(p, color, hl); if (!r.length) r.push({ text: ' ', options: { color } }); if (i < paras.length - 1) r[r.length - 1].options.breakLine = true; runs.push(...r); });
    s.addText(runs, { x, y, w, h, fontFace: font, fontSize: sz, bold: font !== AF, align, valign, margin: 0, lineSpacingMultiple: font === AF ? 0.98 : 1.1 });
  }
  body(s, x, y, w, h, content, o = {}) { this.big(s, x, y, w, h, content, { font: BF, size: 26, ...o }); }
  page(sl, kicker, { bg = 'FFFFFF', ink = null } = {}) {
    const s = this.newSlide(bg), a = ink || this.acc(sl);
    if (kicker) {
      s.addShape(this.pres.shapes.RECTANGLE, { x: FX, y: 0.66, w: 0.42, h: 0.07, fill: { color: a }, line: { type: 'none' } });
      s.addText(String(kicker).toUpperCase(), { x: FX + 0.58, y: 0.5, w: 10.5, h: 0.4, fontFace: BF, fontSize: 13, bold: true, color: a, charSpacing: 3, margin: 0, valign: 'middle' });
    }
    s.addText(this.foot, { x: FX, y: 7.0, w: 9, h: 0.3, fontFace: BF, fontSize: 10, color: ink ? ink : C.gray, margin: 0, transparency: ink ? 30 : 0 });
    return s;
  }
  next() { this.flush(); }
  kick(sl, a, b) { return [a, sl.optional ? 'optional' : b].filter(Boolean).join('  ·  '); }

  title(sl) {
    const m = this.meta;
    let s = this.page({ phase: 'donow' }, [this.gradePill(m), m.ccss].filter(Boolean).join('  ·  '));
    this.big(s, FX, 1.4, 7.1, 3.5, m.title || '', { size: 80, valign: 'bottom' });
    s.addShape(this.pres.shapes.RECTANGLE, { x: FX, y: 5.15, w: 1.3, h: 0.14, fill: { color: C.pink }, line: { type: 'none' } });
    this.body(s, FX, 5.5, 6.8, 1.1, this.subOf(sl, m), { size: 24, color: C.gray, bold: false });
    const arts = sl.art || [];
    if (arts[0]) this.pic(s, arts[0], 8.1, 0.7, { w: 5.4, h: 6.6 });
    this.notes(s, sl);
    if (sl.hook) {
      this.next(); s = this.page({ phase: 'donow' }, 'Before we start');
      this.big(s, 1.2, 1.4, 10.9, 4.6, sl.hook, { size: 76, align: 'center', valign: 'middle', hl: C.pink });
      this.notes(s, sl);
    }
  }
  divider(sl) {
    const P = ph(sl.phase), lv = LEVEL[sl.phase]; this.lastPhase = sl.phase;
    const s = this.page(sl, lv ? `Part ${lv} of 6` : '', { bg: P.color, ink: P.text });
    this.big(s, FX - 0.05, 1.6, FW, 3.6, sl.word || P.label, { size: 150, color: P.text, valign: 'bottom' });
    if (sl.sub) this.body(s, FX, 5.45, 10.5, 1.0, sl.sub, { size: 28, color: P.text, bold: false });
    this.notes(s, sl);
  }
  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3), a = C.blue;
    for (let k = 1; k <= 2; k++) {
      const s = this.page({ ...sl, phase: 'donow' }, this.kick(sl, 'Do now', sl.badge || 'on your own · 4 min'));
      this.big(s, FX, 1.05, 9, 0.95, k === 1 ? 'Solve.' : 'Check.', { size: 48 });
      probs.forEach((p, i) => {
        const y = 2.75 + i * 1.3;
        s.addText(String(i + 1), { x: FX, y: y - 0.45, w: 0.8, h: 0.9, fontFace: AF, fontSize: 40, color: a, margin: 0, valign: 'middle' });
        this.math(s, FX + 0.9, y, p.q, { size: 44, color: C.navy, maxW: 6.4 });
        if (k === 2) this.math(s, 8.0, y, p.a, { size: 40, color: C.green, maxW: 4.6 });
      });
      this.body(s, FX, 6.3, FW, 0.55, k === 1 ? (sl.reminder || '') : (sl.after || ''), { size: 18, color: C.gray, bold: false });
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    let s = this.page({ ...sl, phase: 'goal' }, 'Learning target');
    this.big(s, FX, 1.4, FW, 4.8, sl.target || '', { size: 64, valign: 'middle', hl: C.blue });
    this.notes(s, sl);
    if (sl.question) {
      this.next(); s = this.page({ ...sl, phase: 'goal' }, 'Essential question');
      s.addText('?', { x: 8.9, y: 0.3, w: 4.2, h: 7.0, fontFace: AF, fontSize: 380, color: tint(C.blue, 0.8), margin: 0, align: 'center', valign: 'middle' });
      this.big(s, FX, 1.5, 8.4, 4.7, sl.question, { size: 62, valign: 'middle' });
      this.notes(s, sl);
    }
  }
  cardPage(sl, i, n, art, title, text, kicker) {
    const s = this.page(sl, `${kicker}  ·  ${i + 1}/${n}`);
    if (art) this.pic(s, art, 0.5, 1.15, { w: 5.9, h: 5.7 });
    const x = art ? 6.9 : FX, w = art ? 5.9 : FW;
    this.big(s, x, 1.6, w, 2.1, title || '', { size: 60, valign: 'bottom' });
    if (text) this.body(s, x, 3.95, w, 2.4, text, { size: 30, color: C.gray, bold: false });
    return s;
  }
  statement(sl, kicker, text, { size = 62, k = 0 } = {}) {
    const s = this.page(sl, kicker);
    this.big(s, 1.0, 1.3, 11.3, 5.0, text, { size, align: 'center', valign: 'middle', hl: this.acc(sl) });
    this.notes(s, sl, k);
    return s;
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4);
    cards.forEach((c, i) => { const s = this.cardPage(sl, i, cards.length, c.art, c.title, sl.hide_text ? '' : c.text, sl.title || ''); this.notes(s, sl, 0); this.next(); });
    if (sl.prompt) { this.statement(sl, this.kick(sl, sl.badge || 'Turn & talk'), sl.prompt, { k: 0 }); this.next(); }
    if (sl.hide_text) { const s = this.page(sl, sl.title || ''); cards.forEach((c, i) => { const y = 1.5 + i * 1.25; this.big(s, FX, y, 4.2, 1.0, c.title || '', { size: 34, valign: 'middle', color: this.acc(sl) }); this.body(s, 5.2, y, 7.3, 1.0, c.text || '', { size: 26, valign: 'middle', bold: false }); }); this.notes(s, sl, 1); this.next(); }
    if (sl.reveal) this.statement(sl, 'So…', sl.reveal, { k: 1 });
  }
  define(sl) {
    let s = this.page(sl, this.kick(sl, 'New word', sl.badge));
    const a = this.acc(sl), art = this.img(sl.art), w = art ? 7.2 : FW;
    const tsz = Math.min(84, Math.floor(w * 72 / (Math.max(1, plain(sl.term).length) * 0.7)));
    s.addText(plain(sl.term), { x: FX, y: 1.15, w, h: 1.6, fontFace: AF, fontSize: tsz, color: C.navy, valign: 'bottom', margin: 0, wrap: false });
    s.addShape(this.pres.shapes.RECTANGLE, { x: FX, y: 2.95, w: Math.min(w, plain(sl.term).length * tsz * 0.0095 + 0.2), h: 0.16, fill: { color: a }, line: { type: 'none' } });
    this.body(s, FX, 3.4, w, 1.9, sl.text || '', { size: 32, bold: false });
    if (sl.note) this.body(s, FX, 5.45, w, 1.1, sl.note, { size: 22, color: C.gray, bold: false });
    if (art) this.pic(s, sl.art, 8.4, 1.1, { w: 4.6, h: 5.6 });
    this.notes(s, sl);
    if (sl.callout || (sl.side || []).length) {
      this.next(); s = this.page(sl, 'Remember');
      if (sl.callout) this.big(s, 1.0, 1.3, 11.3, 3.4, sl.callout, { size: 56, align: 'center', valign: 'middle', hl: a });
      const side = (sl.side || []).slice(0, 2);
      side.forEach((m, i) => this.math(s, side.length === 1 ? FX : FX + i * 6.0, 5.6, m, { size: 40, color: a, align: 'center', width: side.length === 1 ? FW : 5.75 }));
      this.notes(s, sl);
    }
  }
  problemPage(sl, kicker, text, art, { size = 50, hint = null } = {}) {
    const s = this.page(sl, kicker), has = this.img(art), w = has ? 7.6 : FW;
    this.big(s, FX, 1.25, w, hint ? 4.4 : 5.4, text, { size, valign: 'middle', hl: this.acc(sl) });
    if (hint) this.body(s, FX, 5.85, w, 0.9, hint, { size: 22, color: this.acc(sl) });
    if (has) this.pic(s, art, 8.7, 0.9, { w: 4.8, h: 6.1 });
    return s;
  }
  problem(sl) {
    let s = this.problemPage(sl, this.kick(sl, sl.title || 'The challenge'), sl.text, sl.art);
    this.notes(s, sl, 0);
    if (sl.predict) {
      this.next(); s = this.page(sl, this.kick(sl, 'Predict first', sl.badge_predict || 'vote with your fingers'));
      this.big(s, FX, 1.2, FW, 1.5, sl.predict.question, { size: 44, valign: 'middle' });
      const o = (sl.predict.options || []).slice(0, 2);
      o.forEach((t, i) => {
        const x = i ? 7.15 : FX, c = i ? C.pink : C.green;
        this.big(s, x, 3.0, 5.35, 2.4, t, { size: 64, color: c, valign: 'middle', align: i ? 'right' : 'left' });
        this.body(s, x, 5.5, 5.35, 0.5, i ? '2 fingers' : '1 finger', { size: 20, color: C.gray, align: i ? 'right' : 'left' });
      });
      if (o.length === 2) this.body(s, 6.15, 3.6, 1.0, 1.2, 'or', { size: 34, color: C.gray, align: 'center', valign: 'middle', bold: false });
      this.notes(s, sl, 0);
    }
    if (sl.task) {
      this.next(); s = this.page(sl, this.kick(sl, 'Your move', sl.badge || 'with a partner · 3 min'));
      this.big(s, FX, 1.4, FW, 3.6, sl.task.text, { size: 60, valign: 'middle' });
      if (sl.task.hint) this.body(s, FX, 5.3, FW, 1.0, `Tip: ${sl.task.hint}`, { size: 28, color: this.acc(sl) });
      this.notes(s, sl, 1);
    }
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 9);
    const x0 = 3.4, x1 = 12.3, ys = [2.7, 4.6], cols = [C.navy, this.acc(sl)];
    for (let k = 1; k <= n; k++) {
      const s = this.page(sl, this.kick(sl, sl.title, sl.badge));
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.big(s, FX, y - 0.4, 2.35, 0.8, r.label, { size: 24, color: col, valign: 'middle' });
        this.line(s, x0 - 0.2, y, x1 + 0.3, y, col, 3);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1), v = (r.values || [])[i], ly = ri === 0 ? y - 0.6 : y + 0.6;
          this.line(s, x, y - 0.14, x, y + 0.14, col, 3);
          if (i < k && v != null && v !== '') this.math(s, x - 0.8, ly, String(v), { size: 30, color: col, align: 'center', width: 1.6 });
          else if (i === k && k === n - 1) this.big(s, x - 0.45, ri === 0 ? y - 1.05 : y + 0.2, 0.9, 0.85, '?', { size: 40, color: C.orange, align: 'center' });
        }
      });
      const cap = (sl.captions || [])[k - 1] || '';
      this.body(s, FX, 5.85, FW, 0.9, cap, { size: 28, color: k === n ? this.acc(sl) : C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const s = this.page(sl, 'The answer'), a = this.acc(sl), has = this.img(sl.art), w = has ? 7.8 : FW;
    this.body(s, FX, 1.25, w, 0.8, sl.lead || '', { size: 30, color: C.gray, bold: false });
    this.big(s, FX, 2.05, w, 3.1, sl.big || '', { size: 140, color: a, valign: 'middle' });
    if (sl.check) this.body(s, FX, 5.4, w, 1.2, sl.check, { size: 22, bold: false });
    if (has) this.pic(s, sl.art, 8.8, 0.9, { w: 4.6, h: 6.1 });
    this.notes(s, sl);
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    for (let k = 1; k <= n; k++) {
      const s = this.page(sl, this.kick(sl, sl.title, sl.badge));
      if (sl.complex) {
        this.math(s, FX, 2.0, sl.complex.top, { size: 34, color: this.acc(sl), align: 'center', width: 3.6 });
        this.line(s, FX + 0.3, 2.6, FX + 3.3, 2.6, C.navy, 4);
        this.math(s, FX, 3.2, sl.complex.bottom, { size: 34, color: C.navy, align: 'center', width: 3.6 });
      }
      const lx = sl.complex ? 5.0 : FX, lw = sl.complex ? 7.5 : FW;
      lines.slice(0, k - 1).forEach((l, i) => this.math(s, lx, 1.9 + i * 1.3, l, { size: i === k - 2 ? 48 : 38, color: i === k - 2 ? C.navy : C.gray, maxW: lw }));
      this.body(s, FX, 5.9, FW, 0.9, (sl.captions || [])[k - 1] || '', { size: 26, color: k === n ? this.acc(sl) : C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  keyidea(sl) {
    const s = this.page(sl, sl.label || 'Key idea', { bg: C.yel, ink: C.navy });
    this.big(s, FX, 1.3, FW, sl.math ? 3.7 : 5.2, sl.text || '', { size: 58, valign: 'middle', hl: C.dpink });
    if (sl.math) this.math(s, FX, 5.75, sl.math, { size: 40, color: C.navy, maxW: FW });
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length;
    st.forEach((p, i) => {
      const s = this.page(sl, `${sl.title || 'Steps'}  ·  step ${i + 1} of ${n}`), c = SC()[i % 5];
      s.addText(String(i + 1), { x: 0.3, y: 0.7, w: 4.0, h: 6.3, fontFace: AF, fontSize: 360, color: c, margin: 0, align: 'center', valign: 'middle' });
      this.big(s, 4.6, 1.5, 8.2, 2.6, p.title || '', { size: 66, valign: 'bottom' });
      if (p.sub) this.body(s, 4.6, 4.35, 8.0, 1.6, p.sub, { size: 32, color: C.gray, bold: false });
      this.notes(s, sl); this.next();
    });
    const s = this.page(sl, `${sl.title || 'Steps'}  ·  all together`), gap = Math.min(1.1, 5.2 / Math.max(n, 1));
    st.forEach((p, i) => {
      const y = 1.35 + i * gap;
      s.addText(String(i + 1), { x: FX, y, w: 0.8, h: 0.9, fontFace: AF, fontSize: 40, color: SC()[i % 5], margin: 0, valign: 'middle' });
      this.big(s, FX + 0.9, y + 0.02, 5.6, 0.85, p.title || '', { size: 30, valign: 'middle' });
      if (p.sub) this.body(s, 7.6, y + 0.02, 5.0, 0.85, p.sub, { size: 20, color: C.gray, bold: false, valign: 'middle' });
    });
    this.notes(s, sl);
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5), a = this.acc(sl);
    if (sl.mode === 'together') {
      let s = this.problemPage(sl, this.kick(sl, sl.title, sl.badge || 'solve together'), sl.text, sl.art, { size: 46 });
      this.notes(s, sl, 0);
      lines.forEach((l, k) => {
        this.next(); s = this.page(sl, `${sl.title}  ·  step ${k + 1} of ${lines.length}`);
        lines.slice(0, k).forEach((p, i) => this.body(s, FX, 1.2 + i * 0.45, FW, 0.42, `${plain(p.label || '')}:  ${plain(p.math)}`, { size: 18, color: C.gray, bold: false }));
        this.big(s, FX, 3.15, FW, 0.8, l.label || `Step ${k + 1}`, { size: 34, color: a, valign: 'bottom' });
        this.math(s, FX, 4.75, l.math, { size: 64, color: C.navy, maxW: FW });
        this.notes(s, sl, Math.min(k + 1, (Array.isArray(sl.notes) ? sl.notes.length : 1) - 1));
      });
      if (sl.result) {
        this.next(); s = this.page(sl, `${sl.title}  ·  answer`);
        this.big(s, FX, 1.5, FW, 2.8, sl.result, { size: 76, color: a, valign: 'bottom' });
        if (sl.check) this.body(s, FX, 4.7, FW, 1.6, `✓  ${plain(sl.check)}`, { size: 26, bold: false });
        this.notes(s, sl, 99);
      }
      return;
    }
    const t = sl.think || {};
    let s = this.problemPage(sl, this.kick(sl, sl.title, sl.badge || 'whiteboards · 2 min'), sl.text, sl.art, { size: 46, hint: t.hint ? `Hint: ${t.hint}` : (t.text || null) });
    this.notes(s, sl, 0);
    this.next();
    const L = lines.length, gap = Math.min(1.0, 3.9 / Math.max(L, 1));
    for (let k = 1; k <= L + 1; k++) {
      s = this.page(sl, `${sl.title}  ·  check your work`);
      lines.slice(0, Math.min(k, L)).forEach((l, i) => {
        const y = 1.35 + i * gap;
        this.big(s, FX, y, 3.3, 0.75, l.label || '', { size: 24, color: a, valign: 'middle' });
        this.math(s, 4.3, y + 0.38, l.math, { size: 36, color: C.navy, maxW: 8.3 });
      });
      if (k === L + 1) {
        this.big(s, FX, 5.35, FW, 0.8, sl.result || '', { size: 36, color: C.green, valign: 'middle' });
        if (sl.check) this.body(s, FX, 6.2, FW, 0.6, `✓  ${plain(sl.check)}`, { size: 18, color: C.gray, bold: false });
      }
      this.notes(s, sl, 1);
    }
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 4.5, cw = Math.min(1.75, 8.0 / n), rh = nr === 3 ? 0.85 : 1.0, ty = nr === 3 ? 2.85 : 3.0, cols = [C.navy, this.acc(sl), C.green];
    for (let k = 1; k <= 2; k++) {
      const s = this.page(sl, this.kick(sl, sl.title, k === 1 ? sl.badge : 'check your work'));
      this.body(s, FX, 1.15, FW, 1.0, sl.text || '', { size: 26, bold: false, hl: this.acc(sl) });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = cols[ri];
        this.big(s, FX, y, 3.5, rh, r.label, { size: 26, color: col, valign: 'middle' });
        s.addShape(this.pres.shapes.LINE, { x: FX, y: y + rh, w: tx + n * cw - FX, h: 0, line: { color: 'D5D8E2', width: 1.5 } });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw, v = (r.values || [])[i];
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 40, color: col, align: 'center', width: cw });
          else this.big(s, x, y, cw, rh, '?', { size: 40, color: C.orange, align: 'center', valign: 'middle' });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.15, xe, ty - 0.15, C.orange, 3, true);
        this.big(s, tx, ty - 0.68, xe - tx + cw / 2, 0.45, sl.arrow_label, { size: 22, color: C.orange, align: 'center', valign: 'middle' });
      }
      if (k === 1) this.body(s, FX, 6.0, FW, 0.8, sl.prompt || '', { size: 26 });
      else this.big(s, FX, 6.0, FW, 0.8, sl.result || '', { size: 32, color: C.green, valign: 'middle', hl: C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    let s = this.page(sl, this.kick(sl, sl.title || 'Spot the mistake', 'with a partner · 1 min'));
    this.body(s, FX, 1.15, FW, 1.3, sl.setup || '', { size: 24, color: C.gray, bold: false, hl: C.navy });
    this.big(s, FX, 2.65, FW, 2.7, `“${plain(sl.wrong)}”`, { size: 58, valign: 'middle' });
    this.body(s, FX, 5.7, FW, 1.0, sl.prompt || 'What went wrong?', { size: 28, color: this.acc(sl) });
    this.notes(s, sl, 0);
    this.next(); s = this.page(sl, 'What went wrong');
    const ww = this.math(s, FX, 1.55, plain(sl.wrong), { size: 26, color: C.gray, maxW: FW });
    s.addShape(this.pres.shapes.LINE, { x: FX - 0.05, y: 1.55, w: ww + 0.1, h: 0, line: { color: C.red, width: 3 } });
    this.big(s, FX, 2.25, FW, 2.1, sl.correct || '', { size: 46, color: C.green, valign: 'middle' });
    this.body(s, FX, 4.6, FW, 2.0, sl.explanation || '', { size: 26, bold: false });
    this.notes(s, sl, 1);
  }
  agree(sl) {
    const ph_ = sl.phase || 'checkin';
    let s = this.page({ ...sl, phase: ph_ }, 'Agree or disagree?  ·  thumbs up / thumbs down');
    this.big(s, FX, 1.3, FW, 3.9, `“${plain(sl.statement)}”`, { size: 56, valign: 'middle' });
    this.big(s, FX, 5.55, 4, 0.9, 'Agree', { size: 44, color: C.green, valign: 'middle' });
    this.body(s, 3.6, 5.55, 1, 0.9, 'or', { size: 30, color: C.gray, valign: 'middle', bold: false });
    this.big(s, 4.6, 5.55, 5, 0.9, 'Disagree', { size: 44, color: C.red, valign: 'middle' });
    this.notes(s, sl, 0);
    this.next(); s = this.page({ ...sl, phase: ph_ }, 'The answer');
    const ok = sl.answer !== 'disagree';
    this.big(s, FX, 1.2, FW, 2.2, ok ? 'Agree.' : 'Disagree.', { size: 120, color: ok ? C.green : C.red, valign: 'middle' });
    this.body(s, FX, 3.8, FW, 2.6, sl.explanation || '', { size: 32, bold: false });
    this.notes(s, sl, 1);
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD', lc = [C.pink, C.blue, C.green, C.orange], dimc = 'C9CCD8';
    for (let k = 1; k <= 2; k++) {
      const s = this.page({ ...sl, phase: sl.phase || 'checkin' }, 'Four corners  ·  walk to your answer');
      this.body(s, FX, 1.15, FW, 1.5, sl.question || '', { size: 32, hl: this.acc({ phase: 'checkin' }) });
      opts.forEach((o, i) => {
        const x = FX + (i % 2) * 6.0, y = 3.1 + Math.floor(i / 2) * 1.65, right = i === sl.correct, dim = k === 2 && !right;
        s.addText(L[i], { x, y, w: 0.9, h: 1.1, fontFace: AF, fontSize: 56, color: dim ? dimc : lc[i], margin: 0, valign: 'middle' });
        const w = this.math(s, x + 1.1, y + 0.55, o, { size: 36, color: dim ? dimc : C.navy, maxW: 4.6 });
        if (k === 2 && right) { s.addShape(this.pres.shapes.RECTANGLE, { x: x + 1.1, y: y + 0.98, w: Math.min(w, 4.6), h: 0.1, fill: { color: C.green }, line: { type: 'none' } }); if (sl.answer_label) this.body(s, x + 1.1, y + 1.12, 4.7, 0.4, sl.answer_label, { size: 18, color: C.green }); }
      });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) {
    const items = (sl.items || []).slice(0, 4);
    items.forEach((it, i) => { const s = this.cardPage({ ...sl, phase: sl.phase || 'wrapup' }, i, items.length, it.art, it.title, it.text, sl.title || 'Where we use this'); this.notes(s, sl); if (i < items.length - 1) this.next(); });
  }
  takeaway(sl) {
    const s = this.page({ ...sl, phase: 'wrapup' }, 'The big idea');
    this.big(s, FX, 1.3, FW, 3.9, sl.text || '', { size: 62, valign: 'middle', hl: C.dpink });
    if (sl.emphasis) this.body(s, FX, 5.35, FW, 0.8, sl.emphasis, { size: 28, color: C.dpink });
    if ((sl.chips || []).length) this.body(s, FX, 6.25, FW, 0.5, sl.chips.slice(0, 3).join('     ·     '), { size: 18, color: C.gray, bold: false });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.page({ phase: 'wrapup' }, 'Last thing', { bg: C.navy, ink: C.white });
    this.big(s, FX, 1.5, FW, 3.0, sl.title || 'Exit Ticket', { size: 130, color: C.white, valign: 'bottom' });
    this.body(s, FX, 4.9, 10.5, 1.4, sl.text || 'Work on your own. Show your steps.', { size: 28, color: C.white, bold: false });
    this.notes(s, sl);
  }
}

// ── "Flashcards" layout: the lesson is a deck of cards on a table ──────────
// Every question is a big white card; a click flips it to a colored back with
// the answer. Used cards go to a pile in the corner and a counter shows the
// card number. Each solution step is a question/answer card, the method's
// steps are dealt onto the table one per click, wrong choices turn face down,
// and the key idea is a gold "keep this card".
const PFN = 'Poppins';
const MX = 2.2, MY = 1.05, MW = 8.93, MH = 5.65; // the main card
const WX = 0.75, WW = 11.83;                     // a wide card
class Flash extends Deck {
  constructor(...a) { super(...a); this.cardNo = 0; }
  newSlide() { return super.newSlide(tint(C.navy, 0.9)); }
  t(s, x, y, w, h, content, { size = 28, color = C.navy, hl = null, bold = true, align = 'left', valign = 'top', rot = 0 } = {}) {
    const paras = Array.isArray(content) ? content : [content];
    const sz = Math.round(fit(paras, w * 0.9, h, size, 11)), runs = [];
    paras.forEach((p, i) => { const r = rich(p, color, hl || C.pink); if (!r.length) r.push({ text: ' ', options: { color } }); if (i < paras.length - 1) r[r.length - 1].options.breakLine = true; runs.push(...r); });
    s.addText(runs, { x, y, w, h, fontFace: PFN, fontSize: sz, bold, align, valign, margin: 0, rotate: rot, lineSpacingMultiple: 1.05 });
  }
  card(s, x, y, w, h, { fill = 'FFFFFF', rot = 0, line = 'D9DCE5' } = {}) {
    const R = this.pres.shapes.ROUNDED_RECTANGLE;
    s.addShape(R, { x: x + 0.07, y: y + 0.11, w, h, fill: { color: '1D2433', transparency: 84 }, line: { type: 'none' }, rectRadius: 0.22, rotate: rot });
    s.addShape(R, { x, y, w, h, fill: { color: fill }, line: { color: line, width: 1 }, rectRadius: 0.22, rotate: rot });
  }
  back(s, x, y, w, h, color, { rot = 0, mark = true } = {}) {
    this.card(s, x, y, w, h, { fill: color, rot, line: color });
    const i = Math.min(w, h) * 0.07;
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: x + i, y: y + i, w: w - 2 * i, h: h - 2 * i, fill: { type: 'none' }, line: { color: 'FFFFFF', width: 1.5, transparency: 35 }, rectRadius: 0.16, rotate: rot });
    if (mark) { const d = Math.min(w, h) * 0.32; s.addShape(this.pres.shapes.DIAMOND, { x: x + (w - d) / 2, y: y + (h - d) / 2, w: d, h: d, fill: { color: 'FFFFFF', transparency: 72 }, line: { type: 'none' }, rotate: rot }); }
  }
  tag(s, x, y, label, color, tcolor = C.white) {
    const L = String(label).toUpperCase(), w = L.length * 0.105 + 0.5;
    s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.36, fill: { color }, line: { type: 'none' }, rectRadius: 0.18 });
    s.addText(L, { x, y, w, h: 0.36, fontFace: PFN, fontSize: 11, bold: true, color: tcolor, align: 'center', valign: 'middle', margin: 0, charSpacing: 1 });
  }
  hud(s, sl, title) {
    const p = sl.phase || this.lastPhase || 'donow'; if (sl.phase) this.lastPhase = sl.phase;
    const P = ph(p), k = Math.min(5, 1 + Math.floor(this.cardNo / 4));
    for (let i = 0; i < k; i++) this.back(s, 0.45 + i * 0.05, 0.28 - i * 0.03, 0.72, 0.98, [C.pink, C.blue, C.orange, C.green, C.lilac][i], { rot: -8 + i * 4, mark: false });
    if (title) this.t(s, 1.75, 0.38, 7.6, 0.6, title, { size: 24, valign: 'middle' });
    const L = String(sl.section || P.label), pw = L.length * 0.105 + 0.5;
    this.tag(s, 12.88 - pw, 0.5, L, P.color, P.text);
    if (this.cardNo) s.addText(`CARD ${this.cardNo}`, { x: 12.88 - pw - 1.7, y: 0.5, w: 1.55, h: 0.36, fontFace: PFN, fontSize: 12, bold: true, color: C.gray, align: 'right', valign: 'middle', margin: 0 });
    s.addText(this.foot, { x: 0.5, y: 7.05, w: 9, h: 0.3, fontFace: PFN, fontSize: 10, color: C.gray, margin: 0 });
  }
  slide(sl, title, newCard = true) { if (newCard) this.cardNo++; const s = this.newSlide(); this.hud(s, sl, title); return s; }
  flipHint(s, x, y, w) { s.addText('click to flip  ↻', { x, y, w, h: 0.35, fontFace: PFN, fontSize: 13, color: C.gray, align: 'center', valign: 'middle', margin: 0 }); }
  get ANS() { return tint(C.green, 0.82); }
  opt(sl) { return sl.optional ? '  ·  optional' : ''; }

  title(sl) {
    const m = this.meta, s = this.newSlide();
    this.back(s, 3.5, 0.95, 6.3, 5.8, C.pink, { rot: -9 });
    this.back(s, 3.5, 0.95, 6.3, 5.8, C.blue, { rot: 7 });
    this.card(s, 3.4, 0.8, 6.5, 6.0);
    this.tag(s, 3.75, 1.1, this.gradePill(m), C.navy);
    this.t(s, 3.8, 1.65, 5.7, 1.85, m.title || '', { size: 44, align: 'center', valign: 'middle' });
    this.t(s, 3.9, 3.5, 5.5, 0.75, this.subOf(sl, m), { size: 18, color: C.gray, bold: false, align: 'center', valign: 'middle' });
    const arts = sl.art || [];
    if (arts[0]) this.pic(s, arts[0], 4.9, 4.3, { w: 3.5, h: 2.3 });
    if (m.ccss) s.addText(m.ccss, { x: 3.4, y: 6.4, w: 6.5, h: 0.3, fontFace: PFN, fontSize: 11, color: C.gray, align: 'center', margin: 0 });
    this.notes(s, sl);
    if (sl.hook) {
      this.flush(); const h = this.slide({ phase: 'donow' }, null);
      this.card(h, MX, MY, MW, MH); this.tag(h, MX + 0.4, MY + 0.35, 'Before we start', C.pink);
      this.t(h, MX + 0.7, MY + 1.0, MW - 1.4, 3.9, sl.hook, { size: 46, align: 'center', valign: 'middle' });
      this.notes(h, sl);
    }
  }
  divider(sl) {
    const P = ph(sl.phase); this.lastPhase = sl.phase;
    const s = this.newSlide(); this.hud(s, sl, null);
    this.back(s, 3.0, 1.15, 7.3, 5.4, mix(P.color, '000000', 0.12), { rot: 5, mark: false });
    this.back(s, 3.0, 1.0, 7.3, 5.4, P.color, { rot: -2, mark: false });
    this.t(s, 3.5, 2.0, 6.3, 1.9, sl.word || P.label, { size: 72, color: P.text, align: 'center', valign: 'middle', rot: -2 });
    if (sl.sub) this.t(s, 3.6, 4.1, 6.1, 1.0, sl.sub, { size: 22, color: P.text, bold: false, align: 'center', valign: 'middle', rot: -2 });
    this.notes(s, sl);
  }
  donow(sl) {
    const probs = (sl.problems || []).slice(0, 3), n = probs.length || 1, w = 3.55, gap = 0.45, x0 = (13.333 - (n * w + (n - 1) * gap)) / 2;
    this.cardNo++;
    for (let k = 1; k <= 2; k++) {
      const s = this.slide({ ...sl, phase: 'donow' }, `Do Now  ·  ${sl.badge || 'on your own, 4 min'}`, false);
      probs.forEach((p, i) => {
        const x = x0 + i * (w + gap), y = 1.45 + (i === 1 ? -0.15 : 0);
        if (k === 1) { this.card(s, x, y, w, 3.8); this.tag(s, x + 0.3, y + 0.3, `#${i + 1}`, C.blue); this.math(s, x + 0.15, y + 2.0, p.q, { size: 34, color: C.navy, align: 'center', width: w - 0.3 }); }
        else { this.card(s, x, y, w, 3.8, { fill: this.ANS, line: this.ANS }); this.tag(s, x + 0.3, y + 0.3, 'answer', C.green); this.math(s, x + 0.15, y + 1.45, p.q, { size: 22, color: C.gray, align: 'center', width: w - 0.3 }); this.math(s, x + 0.15, y + 2.45, p.a, { size: 36, color: mix(C.green, '000000', 0.3), align: 'center', width: w - 0.3 }); }
      });
      this.t(s, 1.0, 5.75, 11.3, 0.9, k === 1 ? (sl.reminder || '') : (sl.after || ''), { size: 20, align: 'center', valign: 'middle', bold: false });
      this.notes(s, sl, k - 1);
    }
  }
  goal(sl) {
    const s = this.slide({ ...sl, phase: 'goal' }, null);
    this.card(s, 0.9, 1.2, 6.9, 5.3); this.tag(s, 1.25, 1.5, "Today's goal", C.blue);
    this.t(s, 1.35, 2.15, 6.0, 3.9, sl.target || '', { size: 34, valign: 'middle', hl: C.blue });
    this.card(s, 8.2, 1.5, 4.25, 4.7, { fill: tint(C.yel, 0.55), line: tint(C.yel, 0.3) }); this.tag(s, 8.5, 1.8, 'Big question', C.navy);
    this.t(s, 8.5, 2.4, 3.65, 2.3, sl.question || '', { size: 24, align: 'center', valign: 'middle' });
    this.pic(s, 'bulb', 9.65, 4.8, { h: 1.2 });
    this.notes(s, sl);
  }
  hand(sl, items, kicker, hide) {
    const n = items.length || 1, gap = 0.35, w = Math.min(3.7, (11.83 - gap * (n - 1)) / n), x0 = (13.333 - (n * w + (n - 1) * gap)) / 2;
    this.cardNo++;
    const s = this.slide(sl, kicker, false);
    items.forEach((c, i) => {
      const x = x0 + i * (w + gap), y = 1.35 + (i % 2 ? 0.15 : 0);
      this.card(s, x, y, w, 5.0);
      if (c.art) this.pic(s, c.art, x + 0.3, y + 0.35, { w: w - 0.6, h: 2.5 });
      this.t(s, x + 0.2, y + 3.0, w - 0.4, 0.8, c.title || '', { size: 24, align: 'center', valign: 'middle' });
      if (c.text && !hide) this.t(s, x + 0.25, y + 3.8, w - 0.5, 1.05, c.text, { size: 16, color: C.gray, bold: false, align: 'center' });
    });
    return s;
  }
  qa(sl, title, front, backFn, { tagF = 'Question', colF = C.blue, tagB = 'Answer', colB = C.green, fillB = null, k0 = 0, wide = false } = {}) {
    // one card, two builds: the front, then the back
    this.cardNo++;
    const x = wide ? WX : MX, w = wide ? WW : MW;
    for (let k = 1; k <= (backFn ? 2 : 1); k++) {
      const s = this.slide(sl, title, false);
      if (k === 1) { this.card(s, x, MY, w, MH); this.tag(s, x + 0.4, MY + 0.35, tagF, colF); front(s, x, w); if (backFn) this.flipHint(s, x, MY + MH - 0.5, w); }
      else { const f = fillB || this.ANS; this.card(s, x, MY, w, MH, { fill: f, line: f }); this.tag(s, x + 0.4, MY + 0.35, tagB, colB); backFn(s, x, w); }
      this.notes(s, sl, k0 + k - 1);
    }
  }
  cards(sl) {
    const cards = (sl.cards || []).slice(0, 4);
    this.hand(sl, cards, sl.title, sl.hide_text && sl.reveal); this.notes(this.pending[this.pending.length - 1], sl, 0);
    if (!sl.prompt && !sl.reveal) return;
    this.flush();
    const back = sl.reveal ? (s, x, w) => this.t(s, x + 0.7, MY + 1.0, w - 1.4, MH - 1.6, sl.reveal, { size: 38, align: 'center', valign: 'middle', hl: mix(C.green, '000000', 0.35) }) : null;
    if (sl.prompt) this.qa(sl, null, (s, x, w) => this.t(s, x + 0.7, MY + 1.0, w - 1.4, MH - 1.8, sl.prompt, { size: 40, align: 'center', valign: 'middle' }), back, { tagF: sl.badge || 'Turn & talk', tagB: 'So…', k0: 0 });
    else this.qa(sl, null, back, null, { tagF: 'So…', colF: C.green });
  }
  define(sl) {
    const a = C.pink;
    this.qa(sl, sl.title, (s, x, w) => {
      this.t(s, x + 0.5, MY + 0.95, w - 1.0, 1.5, sl.term || '', { size: 60, align: 'center', valign: 'middle' });
      if (sl.art) this.pic(s, sl.art, x + (w - 3.6) / 2, MY + 2.55, { w: 3.6, h: 2.4 });
    }, (s, x, w) => {
      this.t(s, x + 0.6, MY + 0.95, w - 1.2, 1.6, `{{${plain(sl.term)}}} ${plain(sl.text)}`, { size: 28, hl: a });
      if (sl.note) this.t(s, x + 0.6, MY + 2.6, w - 1.2, 0.85, sl.note, { size: 19, color: C.gray, bold: false });
      if (sl.callout) this.t(s, x + 0.6, MY + 3.5, w - 1.2, 0.95, sl.callout, { size: 21, hl: a });
      const side = (sl.side || []).slice(0, 2);
      side.forEach((m, i) => this.math(s, x + 0.6 + i * (w - 1.2) / 2, MY + 4.95, m, { size: 26, color: C.navy, align: 'center', width: (w - 1.2) / 2 }));
    }, { tagF: 'New word', colF: a, tagB: sl.badge || 'Guided notes', colB: a, fillB: tint(a, 0.86) });
  }
  problem(sl) {
    this.qa(sl, sl.title + this.opt(sl), (s, x, w) => {
      this.t(s, x + 0.55, MY + 0.95, 5.2, 4.5, sl.text, { size: 28, valign: 'middle', bold: false, hl: C.orange });
      if (sl.art) this.pic(s, sl.art, x + 6.0, MY + 0.9, { w: 2.6, h: 4.5 });
    }, null, { tagF: 'Problem', colF: C.orange });
    if (sl.predict) {
      this.flush();
      this.qa(sl, sl.title, (s, x, w) => {
        this.t(s, x + 0.6, MY + 0.9, w - 1.2, 1.3, sl.predict.question, { size: 30, valign: 'middle' });
        (sl.predict.options || []).slice(0, 2).forEach((o, i) => {
          const y = MY + 2.45 + i * 1.4, c = i ? C.pink : C.green;
          s.addShape(this.pres.shapes.OVAL, { x: x + 0.7, y, w: 1.0, h: 1.0, fill: { color: c }, line: { type: 'none' } });
          s.addText(String(i + 1), { x: x + 0.7, y, w: 1.0, h: 1.0, fontFace: PFN, fontSize: 32, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0 });
          this.t(s, x + 2.0, y, w - 2.6, 1.0, o, { size: 30, valign: 'middle' });
        });
      }, null, { tagF: sl.badge_predict || 'Predict · vote with fingers', colF: C.blue, k0: 0 });
    }
    if (sl.task) {
      this.flush();
      this.qa(sl, sl.title, (s, x, w) => {
        this.t(s, x + 0.7, MY + 1.0, w - 1.4, 2.9, sl.task.text, { size: 38, align: 'center', valign: 'middle' });
        if (sl.task.hint) this.t(s, x + 0.7, MY + 4.0, w - 1.4, 0.9, `Tip: ${sl.task.hint}`, { size: 22, color: C.pink, align: 'center', valign: 'middle' });
      }, null, { tagF: sl.badge || 'Try it · 3 min', colF: C.pink, k0: 1 });
    }
  }
  numberline(sl) {
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 7);
    const x0 = 3.6, x1 = 11.9, ys = [2.75, 4.35], cols = [C.navy, C.pink];
    this.cardNo++;
    for (let k = 1; k <= n; k++) {
      const s = this.slide(sl, sl.title, false);
      this.card(s, WX, MY, WW, MH); this.tag(s, WX + 0.4, MY + 0.35, sl.badge || 'Watch the pattern', C.blue);
      rows.forEach((r, ri) => {
        const y = ys[ri], col = cols[ri];
        this.t(s, WX + 0.4, y - 0.4, 2.2, 0.8, r.label, { size: 20, color: col, align: 'right', valign: 'middle' });
        this.line(s, x0 - 0.2, y, x1 + 0.3, y, col, 3);
        for (let i = 0; i < n; i++) {
          const x = x0 + i * (x1 - x0) / (n - 1), v = (r.values || [])[i], ly = ri === 0 ? y - 0.55 : y + 0.55;
          this.line(s, x, y - 0.13, x, y + 0.13, col, 3);
          if (i < k && v != null && v !== '') this.math(s, x - 0.8, ly, String(v), { size: 26, color: col, align: 'center', width: 1.6 });
          else if (i === k && k === n - 1) this.t(s, x - 0.45, ri === 0 ? y - 0.95 : y + 0.2, 0.9, 0.75, '?', { size: 34, color: C.orange, align: 'center' });
        }
      });
      this.t(s, WX + 0.6, 5.55, WW - 1.2, 0.9, (sl.captions || [])[k - 1] || '', { size: 22, align: 'center', valign: 'middle', color: k === n ? mix(C.green, '000000', 0.3) : C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  reveal(sl) {
    const dk = mix(C.green, '000000', 0.3);
    this.qa(sl, null, (s, x, w) => {
      this.t(s, x + 0.6, MY + 1.0, w - 1.2, 1.2, sl.lead || '', { size: 36, align: 'center', valign: 'middle' });
      this.t(s, x + 0.6, MY + 2.2, w - 1.2, 2.3, '?', { size: 140, color: C.orange, align: 'center', valign: 'middle' });
    }, (s, x, w) => {
      this.t(s, x + 0.6, MY + 0.9, 5.3, 0.7, sl.lead || '', { size: 22, color: C.gray, bold: false });
      this.t(s, x + 0.6, MY + 1.6, 5.3, 2.3, sl.big || '', { size: 80, color: dk, valign: 'middle' });
      if (sl.check) this.t(s, x + 0.6, MY + 4.1, 5.3, 1.2, sl.check, { size: 18, bold: false });
      if (sl.art) this.pic(s, sl.art, x + 6.1, MY + 0.8, { w: 2.5, h: 4.5 });
    }, { tagF: 'Question', tagB: 'Answer' });
  }
  equation(sl) {
    const lines = (sl.lines || []).slice(0, 3), n = lines.length + 1;
    this.cardNo++;
    for (let k = 1; k <= n; k++) {
      const s = this.slide(sl, sl.title, false);
      this.card(s, WX, MY, WW, MH); this.tag(s, WX + 0.4, MY + 0.35, sl.badge || 'Step by step', C.blue);
      if (sl.complex) { this.math(s, WX + 0.5, 2.6, sl.complex.top, { size: 28, color: C.pink, align: 'center', width: 3.4 }); this.line(s, WX + 0.8, 3.15, WX + 3.6, 3.15, C.navy, 4); this.math(s, WX + 0.5, 3.7, sl.complex.bottom, { size: 28, color: C.navy, align: 'center', width: 3.4 }); }
      const lx = sl.complex ? WX + 4.4 : WX + 0.8, lw = sl.complex ? 6.9 : WW - 1.6;
      lines.slice(0, k - 1).forEach((l, i) => this.math(s, lx, 2.3 + i * 1.05, l, { size: 32, color: i === lines.length - 1 ? C.pink : C.navy, maxW: lw }));
      this.t(s, WX + 0.6, 5.55, WW - 1.2, 0.9, (sl.captions || [])[k - 1] || '', { size: 22, align: 'center', valign: 'middle' });
      this.notes(s, sl, k - 1);
    }
  }
  gold(sl, label, text, extra) {
    const s = this.slide(sl, null);
    this.back(s, MX + 0.2, MY + 0.1, MW, MH, C.orange, { rot: 4, mark: false });
    this.card(s, MX, MY, MW, MH, { fill: tint(C.yel, 0.45), line: tint(C.yel, 0.1) });
    this.tag(s, MX + 0.4, MY + 0.35, label, C.navy);
    this.t(s, MX + 0.7, MY + 1.0, MW - 1.4, extra ? 2.9 : 4.2, text || '', { size: 36, valign: 'middle', hl: C.dpink });
    return s;
  }
  keyidea(sl) {
    const s = this.gold(sl, `${sl.label || 'Key idea'}  ·  keep this card`, sl.text, sl.math);
    if (sl.math) this.math(s, MX + 0.7, MY + 4.5, sl.math, { size: 30, color: C.navy, align: 'center', width: MW - 1.4 });
    this.notes(s, sl);
  }
  steps(sl) {
    const st = (sl.steps || []).slice(0, 5), n = st.length || 1, gap = 0.3, w = Math.min(2.7, (11.83 - gap * (n - 1)) / n), x0 = (13.333 - (n * w + (n - 1) * gap)) / 2;
    this.cardNo++;
    for (let k = 1; k <= n; k++) {
      const s = this.slide(sl, sl.title, false);
      st.slice(0, k).forEach((p, i) => {
        const x = x0 + i * (w + gap), y = 1.4 + (i % 2 ? 0.2 : 0), c = SC()[i % 5];
        this.card(s, x, y, w, 4.9);
        s.addShape(this.pres.shapes.OVAL, { x: x + w / 2 - 0.5, y: y + 0.3, w: 1.0, h: 1.0, fill: { color: c }, line: { type: 'none' } });
        s.addText(String(i + 1), { x: x + w / 2 - 0.5, y: y + 0.3, w: 1.0, h: 1.0, fontFace: PFN, fontSize: 34, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0 });
        this.t(s, x + 0.15, y + 1.45, w - 0.3, 1.6, p.title || '', { size: 28, align: 'center', valign: 'middle' });
        if (p.sub) this.t(s, x + 0.2, y + 3.15, w - 0.4, 1.55, p.sub, { size: 19, color: C.gray, bold: false, align: 'center' });
      });
      if (k < n) this.back(s, 11.9, 5.6, 0.95, 1.25, C.blue, { rot: 6 });
      this.notes(s, sl, k - 1);
    }
  }
  worked(sl) {
    const lines = (sl.lines || []).slice(0, 5), dk = mix(C.green, '000000', 0.3), nn = Array.isArray(sl.notes) ? sl.notes.length : 1;
    const solution = (s, x, w) => {
      const gap = Math.min(0.75, 3.1 / Math.max(lines.length, 1));
      lines.forEach((l, i) => {
        const y = MY + 0.95 + i * gap;
        this.t(s, x + 0.55, y, 2.6, 0.6, l.label || '', { size: 17, color: C.blue, valign: 'middle' });
        this.math(s, x + 3.25, y + 0.3, l.math, { size: 24, color: C.navy, maxW: w - 3.8 });
      });
      this.t(s, x + 0.55, MY + 4.25, w - 1.1, 0.6, sl.result || '', { size: 24, color: dk, valign: 'middle' });
      if (sl.check) this.t(s, x + 0.55, MY + 4.85, w - 1.1, 0.55, `✓ ${plain(sl.check)}`, { size: 15, color: C.gray, bold: false, valign: 'middle' });
    };
    if (sl.mode === 'together') {
      this.qa(sl, sl.title, (s, x, w) => {
        this.t(s, x + 0.55, MY + 0.95, 5.2, 4.5, sl.text, { size: 28, valign: 'middle', bold: false, hl: C.orange });
        if (sl.art) this.pic(s, sl.art, x + 6.0, MY + 0.9, { w: 2.6, h: 4.5 });
      }, null, { tagF: `Problem  ·  ${sl.badge || 'solve together'}`, colF: C.orange });
      lines.forEach((l, i) => {
        this.flush();
        this.qa(sl, sl.title, (s, x, w) => {
          this.t(s, x + 0.6, MY + 0.9, w - 1.2, 0.8, sl.text, { size: 16, color: C.gray, bold: false });
          lines.slice(0, i).forEach((p, j) => this.t(s, x + 0.6, MY + 1.75 + j * 0.38, w - 1.2, 0.36, `${plain(p.label || '')}:  ${plain(p.math)}`, { size: 15, color: C.blue, bold: false }));
          this.t(s, x + 0.6, MY + 3.05, w - 1.2, 1.1, l.label || `Step ${i + 1}`, { size: 44, align: 'center', valign: 'middle' });
          this.t(s, x + 0.6, MY + 4.15, w - 1.2, 0.5, 'What comes next?', { size: 20, color: C.gray, bold: false, align: 'center' });
        }, (s, x, w) => {
          this.t(s, x + 0.6, MY + 0.9, w - 1.2, 0.8, l.label || `Step ${i + 1}`, { size: 24, color: dk, align: 'center' });
          this.math(s, x + 0.6, MY + 2.8, l.math, { size: 48, color: C.navy, align: 'center', width: w - 1.2, maxW: w - 1.2 });
        }, { tagF: `Step ${i + 1} of ${lines.length}`, tagB: `Step ${i + 1} of ${lines.length}`, k0: Math.min(i + 1, nn - 1) });
      });
      if (sl.result) {
        this.flush();
        this.qa(sl, sl.title, (s, x, w) => {
          this.t(s, x + 0.6, MY + 1.0, w - 1.2, 2.4, sl.result, { size: 48, color: dk, align: 'center', valign: 'middle' });
          if (sl.check) this.t(s, x + 0.6, MY + 3.6, w - 1.2, 1.4, `✓ ${plain(sl.check)}`, { size: 20, bold: false, align: 'center', valign: 'middle' });
        }, null, { tagF: 'Answer', colF: C.green, k0: nn - 1 });
      }
      return;
    }
    const t = sl.think || {};
    this.qa(sl, sl.title + this.opt(sl), (s, x, w) => {
      this.t(s, x + 0.55, MY + 0.95, 5.2, 3.4, sl.text, { size: 27, valign: 'middle', bold: false, hl: C.orange });
      if (sl.art) this.pic(s, sl.art, x + 6.0, MY + 0.9, { w: 2.6, h: 3.5 });
      this.t(s, x + 0.55, MY + 4.45, w - 1.1, 0.6, [t.text, t.hint ? `Hint: ${t.hint}` : ''].filter(Boolean).join('  '), { size: 17, color: C.pink, valign: 'middle' });
    }, solution, { tagF: `Try it  ·  ${sl.badge || 'whiteboards, 2 min'}`, colF: C.pink, tagB: 'Solution' });
  }
  table(sl) {
    const rows = (sl.rows || []).slice(0, 3), nr = rows.length, n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 3.6, cw = Math.min(1.6, 6.3 / n), rh = nr === 3 ? 0.7 : 0.82, ty = nr === 3 ? 2.95 : 3.1, cols = [C.navy, C.pink, C.green];
    this.cardNo++;
    for (let k = 1; k <= 2; k++) {
      const s = this.slide(sl, sl.title + this.opt(sl), false);
      if (k === 1) this.card(s, WX, MY, WW, MH); else this.card(s, WX, MY, WW, MH, { fill: this.ANS, line: this.ANS });
      this.tag(s, WX + 0.4, MY + 0.35, k === 1 ? (sl.badge || 'Fill the table') : 'Answer', k === 1 ? C.blue : C.green);
      this.t(s, WX + 0.5, MY + 0.85, 9.3, 0.8, sl.text || '', { size: 19, bold: false, hl: C.pink });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = cols[ri];
        this.t(s, WX + 0.5, y, 2.2, rh, r.label, { size: 18, color: col, align: 'right', valign: 'middle' });
        for (let i = 0; i < n; i++) {
          const x = tx + i * cw, v = (r.values || [])[i];
          s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.06, y: y + 0.06, w: cw - 0.12, h: rh - 0.12, fill: { color: k === 1 ? tint(C.navy, 0.94) : 'FFFFFF' }, line: { type: 'none' }, rectRadius: 0.1 });
          if (v == null) continue;
          if (k === 2 || given.has(`${ri},${i}`)) this.math(s, x, y + rh / 2, String(v), { size: 26, color: col, align: 'center', width: cw });
          else this.t(s, x, y, cw, rh, '?', { size: 28, color: C.orange, align: 'center', valign: 'middle' });
        }
      });
      if (sl.arrow_label) {
        const xe = tx + (n - 1) * cw + cw / 2;
        this.line(s, tx + cw / 2, ty - 0.15, xe, ty - 0.15, C.orange, 3, true);
        this.t(s, tx, ty - 0.62, xe - tx + cw / 2, 0.42, sl.arrow_label, { size: 18, color: C.orange, align: 'center', valign: 'middle' });
      }
      if (sl.art) this.pic(s, sl.art, 10.4, 2.0, { w: 1.9, h: 3.1 });
      if (k === 1) this.t(s, WX + 0.5, 5.6, WW - 1.0, 0.85, sl.prompt || '', { size: 20, align: 'center', valign: 'middle' });
      else this.t(s, WX + 0.5, 5.6, WW - 1.0, 0.85, sl.result || '', { size: 24, color: mix(C.green, '000000', 0.3), align: 'center', valign: 'middle', hl: C.navy });
      this.notes(s, sl, k - 1);
    }
  }
  mistake(sl) {
    this.qa(sl, sl.title || 'Spot the mistake', (s, x, w) => {
      this.t(s, x + 0.6, MY + 0.9, w - 1.2, 1.3, sl.setup || '', { size: 20, color: C.gray, bold: false, hl: C.navy });
      this.math(s, x + 0.6, MY + 2.65, sl.wrong, { size: 28, color: C.red, maxW: w - 1.2 });
      this.t(s, x + 0.6, MY + 3.3, w - 3.0, 1.2, sl.prompt || 'What went wrong?', { size: 22, hl: C.pink });
      this.pic(s, sl.art || 'detective', x + w - 2.2, MY + 3.4, { w: 1.7, h: 1.6 });
    }, (s, x, w) => {
      const ww = this.math(s, x + 0.6, MY + 1.15, sl.wrong, { size: 20, color: C.gray, maxW: w - 1.2 });
      s.addShape(this.pres.shapes.LINE, { x: x + 0.55, y: MY + 1.15, w: ww + 0.1, h: 0, line: { color: C.red, width: 2.5 } });
      this.math(s, x + 0.6, MY + 2.0, sl.correct, { size: 28, color: mix(C.green, '000000', 0.3), maxW: w - 1.2 });
      this.t(s, x + 0.6, MY + 2.65, w - 1.2, 2.4, sl.explanation || '', { size: 20, bold: false });
    }, { tagF: 'Spot the mistake · 1 min', colF: C.red, tagB: 'Fixed' });
  }
  agree(sl) {
    const ok = sl.answer !== 'disagree';
    this.qa({ ...sl, phase: sl.phase || 'checkin' }, null, (s, x, w) => {
      this.t(s, x + 0.7, MY + 1.0, w - 1.4, 3.2, `“${plain(sl.statement)}”`, { size: 36, align: 'center', valign: 'middle' });
      this.t(s, x + 0.7, MY + 4.3, w - 1.4, 0.6, '{{thumbs up}} = agree   ·   {{thumbs down}} = disagree', { size: 20, color: C.gray, align: 'center', hl: C.navy });
    }, (s, x, w) => {
      this.t(s, x + 0.7, MY + 1.0, w - 1.4, 1.5, ok ? 'Agree!' : 'Disagree!', { size: 64, color: ok ? mix(C.green, '000000', 0.3) : C.red, align: 'center', valign: 'middle' });
      this.t(s, x + 0.7, MY + 2.7, w - 1.4, 2.3, sl.explanation || '', { size: 24, bold: false, align: 'center', valign: 'middle' });
    }, { tagF: 'Agree or disagree?', tagB: 'Answer', fillB: ok ? this.ANS : tint(C.red, 0.85), colB: ok ? C.green : C.red });
  }
  mcq(sl) {
    const opts = (sl.options || []).slice(0, 4), L = 'ABCD', lc = [C.pink, C.blue, C.green, C.orange], n = opts.length || 1, gap = 0.3, w = (WW - gap * (n - 1)) / n;
    this.cardNo++;
    for (let k = 1; k <= 2; k++) {
      const s = this.slide({ ...sl, phase: sl.phase || 'checkin' }, null, false);
      this.card(s, WX, MY, WW, 1.7); this.tag(s, WX + 0.4, MY + 0.3, 'Four corners', C.blue);
      this.t(s, WX + 0.5, MY + 0.75, WW - 1.0, 0.85, sl.question || '', { size: 22, align: 'center', valign: 'middle', hl: C.pink });
      opts.forEach((o, i) => {
        const x = WX + i * (w + gap), y = 3.1, right = i === sl.correct;
        if (k === 2 && !right) { this.back(s, x, y, w, 3.5, 'C9CCD8'); return; }
        this.card(s, x, y, w, 3.5, k === 2 ? { fill: this.ANS, line: this.ANS } : {});
        this.t(s, x, y + 0.25, w, 0.9, L[i], { size: 40, color: lc[i], align: 'center', valign: 'middle' });
        this.math(s, x + 0.15, y + 1.85, o, { size: 26, color: C.navy, align: 'center', width: w - 0.3, maxW: w - 0.3 });
        if (k === 2 && sl.answer_label) this.t(s, x + 0.15, y + 2.55, w - 0.3, 0.7, `✓ ${sl.answer_label}`, { size: 16, color: mix(C.green, '000000', 0.3), align: 'center', valign: 'middle' });
      });
      this.notes(s, sl, k - 1);
    }
  }
  uses(sl) { const s = this.hand({ ...sl, phase: sl.phase || 'wrapup' }, (sl.items || []).slice(0, 4), sl.title || 'Where we use this'); this.notes(s, sl); }
  takeaway(sl) {
    const s = this.gold({ ...sl, phase: 'wrapup' }, 'The big idea  ·  keep this card', sl.text, true);
    if (sl.emphasis) this.t(s, MX + 0.7, MY + 4.0, MW - 1.4, 0.7, sl.emphasis, { size: 22, color: C.dpink, valign: 'middle', hl: C.navy });
    if ((sl.chips || []).length) this.t(s, MX + 0.7, MY + 4.8, MW - 1.4, 0.5, sl.chips.slice(0, 3).join('   ·   '), { size: 15, color: C.gray, bold: false, valign: 'middle' });
    this.notes(s, sl);
  }
  exit(sl) {
    const s = this.slide({ phase: 'wrapup' }, null);
    this.back(s, MX + 0.25, MY + 0.15, MW, MH, C.pink, { rot: 5, mark: false });
    this.back(s, MX, MY, MW, MH, C.navy, { mark: false });
    this.t(s, MX + 0.7, MY + 1.1, MW - 1.4, 2.2, sl.title || 'Exit Ticket', { size: 66, color: C.white, align: 'center', valign: 'middle' });
    this.t(s, MX + 0.9, MY + 3.4, MW - 1.8, 1.4, sl.text || 'Work on your own. Show your steps.', { size: 22, color: C.white, bold: false, align: 'center', valign: 'middle' });
    s.addText('LAST CARD', { x: MX, y: MY + 4.9, w: MW, h: 0.4, fontFace: PFN, fontSize: 13, bold: true, color: C.yel, align: 'center', margin: 0, charSpacing: 3 });
    this.notes(s, sl);
  }
}

// ── Visuals: animated math illustrations, drawn with native shapes ─────────
// A "visual" block shows a figure that builds click by click: each step
// reveals (show) and highlights (hl) named elements, with a short caption.
const VIZ = {
  vSeg(s, x1, y1, x2, y2, color, width = 3, dash = null, arrow = false) {
    s.addShape(this.pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.max(Math.abs(x2 - x1), 0.001), h: Math.max(Math.abs(y2 - y1), 0.001),
      flipH: x2 < x1, flipV: y2 < y1, line: { color, width, dashType: dash || 'solid', endArrowType: arrow ? 'triangle' : undefined } });
  },
  vPoly(s, pts, { fill = null, line = C.navy, width = 3, dash = null, transparency = 0, close = true } = {}) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const points = pts.map(([x, y]) => ({ x: x - x0, y: y - y0 })); if (close) points.push({ close: true });
    s.addShape(this.pres.shapes.CUSTOM_GEOMETRY, { x: x0, y: y0, w: Math.max(Math.max(...xs) - x0, 0.01), h: Math.max(Math.max(...ys) - y0, 0.01), points,
      fill: fill ? { color: fill, transparency } : { type: 'none' }, line: line ? { color: line, width, dashType: dash || 'solid' } : { type: 'none' } });
  },
  vText(s, cx, cy, text, { color = C.navy, size = 22, w = 2.6, h = 0.5, align = 'center' } = {}) {
    if (text == null || text === '') return;
    s.addText(rich(String(text), color, C.pink), { x: align === 'center' ? cx - w / 2 : cx, y: cy - h / 2, w, h, fontFace: BF, fontSize: size, bold: true, align, valign: 'middle', margin: 0 });
  },
  vizState(v, k) {
    const steps = v.steps || [], show = new Set(), all = new Set();
    steps.forEach((st, i) => (st.show || []).forEach(x => { all.add(x); if (i < k) show.add(x); }));
    const cur = steps[k - 1] || {};
    return { show, all, hl: new Set(cur.hl || cur.show || []) };
  },
  vizDraw(s, v, k, box, opt = {}) {
    const f = this['viz_' + v.kind];
    if (f) f.call(this, s, v.data || {}, this.vizState(v, k), box, { bg: 'FFFFFF', ...opt });
  },
  viz_polygon(s, d, { show, all, hl }, box, { bg }) {
    const H = C.pink, N = C.navy, pts0 = d.points || [];
    if (pts0.length < 2) return;
    const every = [...pts0, ...(d.pieces || []).flatMap(p => (p.points || []).map(([x, y]) => [x + (p.dx || 0), y + (p.dy || 0)]))];
    const mnx = Math.min(...every.map(p => p[0])), mxx = Math.max(...every.map(p => p[0])), mny = Math.min(...every.map(p => p[1])), mxy = Math.max(...every.map(p => p[1]));
    const pad = 0.75, sc = Math.min((box.w - 2 * pad) / Math.max(mxx - mnx, 0.1), (box.h - 2 * pad) / Math.max(mxy - mny, 0.1));
    const ox = box.x + (box.w - (mxx - mnx) * sc) / 2, oy = box.y + (box.h - (mxy - mny) * sc) / 2;
    const P = ([x, y]) => [ox + (x - mnx) * sc, oy + (mxy - y) * sc], pts = pts0.map(P);
    const cen = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
    const on = (id) => show.has(id) || (id === 'shape' && !all.has('shape'));
    if (show.has('grid')) {
      for (let x = Math.ceil(mnx); x <= Math.floor(mxx); x++) this.vSeg(s, ...P([x, mny]), ...P([x, mxy]), 'D5D8E2', 1);
      for (let y = Math.ceil(mny); y <= Math.floor(mxy); y++) this.vSeg(s, ...P([mnx, y]), ...P([mxx, y]), 'D5D8E2', 1);
    }
    if (on('shape')) this.vPoly(s, pts, { fill: 'FFFFFF', transparency: show.has('grid') ? 100 : 0, line: null });
    if (show.has('area')) this.vPoly(s, pts, { fill: H, transparency: hl.has('area') ? 62 : 72, line: null });
    if (on('shape')) this.vPoly(s, pts, { line: N, width: 3 });
    (d.pieces || []).forEach(p => {
      const pp = (p.points || []).map(P); if (pp.length < 3) return;
      if (show.has(p.id + '_moved')) {
        if (p.join !== false) this.vPoly(s, pp, { fill: bg, line: C.gray, width: 1.5, dash: 'dash' });
        this.vPoly(s, (p.points || []).map(([x, y]) => P([x + (p.dx || 0), y + (p.dy || 0)])), { fill: show.has('area') && p.join !== false ? C.pink : C.blue, transparency: show.has('area') && p.join !== false ? (hl.has('area') ? 62 : 72) : 45, line: show.has('area') && p.join !== false ? null : C.blue, width: 2.5 });
      } else if (show.has(p.id)) this.vPoly(s, pp, { fill: C.blue, transparency: 55, line: C.blue, width: 2.5, dash: 'dash' });
    });
    (d.sides || []).forEach(sd => {
      if (!show.has(sd.id)) return;
      const a = pts[sd.from], b = pts[sd.to]; if (!a || !b) return;
      const c = hl.has(sd.id) ? H : N, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      this.vSeg(s, ...a, ...b, c, hl.has(sd.id) ? 6 : 3.5);
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
      if (nx * (m[0] - cen[0]) + ny * (m[1] - cen[1]) < 0) { nx = -nx; ny = -ny; }
      this.vText(s, m[0] + nx * 0.42, m[1] + ny * 0.36, sd.label, { color: c, size: 22 });
    });
    const h = d.height;
    if (h && show.has(h.id || 'h')) {
      const V = pts[h.from], A = pts[(h.to || [])[0]], B = pts[(h.to || [])[1]];
      if (V && A && B) {
        const bx = B[0] - A[0], by = B[1] - A[1], t = ((V[0] - A[0]) * bx + (V[1] - A[1]) * by) / (bx * bx + by * by);
        const F = [A[0] + t * bx, A[1] + t * by], c = hl.has(h.id || 'h') ? H : C.blue;
        if (t < 0 || t > 1) this.vSeg(s, ...(t < 0 ? A : B), ...F, C.gray, 1.5, 'dash');
        this.vSeg(s, ...V, ...F, c, 3.5, 'dash');
        const L = Math.hypot(bx, by), ux = bx / L * (t > 0.5 ? -1 : 1), uy = by / L * (t > 0.5 ? -1 : 1);
        const VL = Math.hypot(V[0] - F[0], V[1] - F[1]) || 1, nx = (V[0] - F[0]) / VL, ny = (V[1] - F[1]) / VL, q = 0.2;
        this.vPoly(s, [[F[0] + ux * q, F[1] + uy * q], [F[0] + ux * q + nx * q, F[1] + uy * q + ny * q], [F[0] + nx * q, F[1] + ny * q]], { line: c, width: 2, close: false });
        const mx = (V[0] + F[0]) / 2, my = (V[1] + F[1]) / 2, sg = (t < 0 || t > 1) ? -1 : 1;
        this.vText(s, mx + ux * 0.85 * sg, my + uy * 0.85 * sg, h.label, { color: c, size: 22 });
      }
    }
    if (on('shape') && d.labels) pts.forEach((p, i) => {
      const dx = p[0] - cen[0], dy = p[1] - cen[1], L = Math.hypot(dx, dy) || 1;
      this.vText(s, p[0] + dx / L * 0.32, p[1] + dy / L * 0.32, d.labels[i], { color: C.gray, size: 20, w: 0.6 });
    });
  },
  viz_tape(s, d, { show, hl }, box) {
    const rows = (d.rows || []).slice(0, 4), maxP = Math.max(1, ...rows.map(r => r.parts || 1));
    const lw = 2.4, uw = Math.min(1.5, (box.w - lw - 0.3) / maxP), rh = 0.72, gap = rows.some(r => r.total) ? 1.6 : 1.0;
    const y0 = box.y + (box.h - rows.length * gap) / 2 + 0.1;
    rows.forEach((r, ri) => {
      if (!show.has(r.id)) return;
      const y = y0 + ri * gap, col = C[r.color] || [C.blue, C.pink, C.green, C.orange][ri], x0 = box.x + lw + 0.2;
      this.vText(s, box.x, y + rh / 2, r.label, { color: col, size: 22, w: lw, align: 'left' });
      for (let i = 0; i < (r.parts || 1); i++) {
        s.addShape(this.pres.shapes.RECTANGLE, { x: x0 + i * uw, y, w: uw, h: rh, fill: { color: tint(col, hl.has(r.id) ? 0.45 : 0.62) }, line: { color: C.navy, width: 2 } });
        if (show.has(r.id + '_values')) this.vText(s, x0 + i * uw + uw / 2, y + rh / 2, r.value, { size: 20, w: uw });
      }
      if (show.has(r.id + '_total')) {
        const x1 = x0 + (r.parts || 1) * uw, yb = y + rh + 0.15, c = hl.has(r.id + '_total') ? C.pink : C.navy;
        this.vSeg(s, x0, yb, x1, yb, c, 2.5); this.vSeg(s, x0, yb - 0.12, x0, yb, c, 2.5); this.vSeg(s, x1, yb - 0.12, x1, yb, c, 2.5);
        this.vText(s, (x0 + x1) / 2, yb + 0.28, r.total, { color: c, size: 20, w: 4 });
      }
    });
  },
  viz_objects(s, d, { show, hl }, box) {
    const items = (d.items || []).slice(0, 3), g = d.group, n = Math.max(1, (g && g.n) || 1);
    const lw = 2.0, aw = box.w - lw - 0.2, slot = aw / n, rows = items.length || 1;
    const rh = Math.min(1.9, (box.h - (g ? 0.75 : 0.2)) / rows), top = box.y + (box.h - rows * rh - (g ? 0.75 : 0)) / 2;
    items.forEach((it, ri) => {
      if (!show.has(it.id)) return;
      const y = top + ri * rh, per = Math.ceil((it.count || 1) / n), sz = Math.min(it.art ? 1.6 : 0.9, (slot - 0.3) / per / 1.08, rh * 0.82);
      this.vText(s, box.x, y + rh / 2 - (show.has(it.id + '_total') ? 0.2 : 0), it.label, { size: 20, w: lw, align: 'left', color: hl.has(it.id) ? C.pink : C.navy });
      if (show.has(it.id + '_total')) this.vText(s, box.x, y + rh / 2 + 0.25, it.total, { size: 20, w: lw, align: 'left', color: C.pink });
      let idx = 0;
      for (let j = 0; j < n; j++) for (let m = 0; m < per && idx < (it.count || 1); m++, idx++) {
        const x = box.x + lw + 0.2 + j * slot + (slot - per * sz * 1.08) / 2 + m * sz * 1.08, yy = y + (rh - sz) / 2;
        if (it.art && this.img(it.art)) this.pic(s, it.art, x, y + rh * 0.08, { w: sz, h: rh * 0.84 });
        else {
          s.addShape(this.pres.shapes.OVAL, { x, y: yy, w: sz, h: sz, fill: { color: C[it.color] || C.yel }, line: { color: C.navy, width: 1.5 } });
          if (it.token) this.vText(s, x + sz / 2, yy + sz / 2, it.token, { size: Math.max(10, Math.round(sz * 22)), w: sz });
        }
      }
    });
    if (g && show.has(g.id)) for (let j = 0; j < n; j++) {
      const x = box.x + lw + 0.2 + j * slot;
      s.addShape(this.pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.06, y: top - 0.05, w: slot - 0.12, h: rows * rh + 0.1, fill: { type: 'none' }, line: { color: C.pink, width: 2.25, dashType: 'dash' }, rectRadius: 0.15 });
      this.vText(s, x + slot / 2, top + rows * rh + 0.38, g.label, { size: 20, w: slot, color: C.pink });
    }
  },
  viz_numberline(s, d, { show, hl }, box) {
    const mn = d.min ?? 0, mx = d.max ?? 10, tick = d.tick || 1, every = d.label_every || Math.max(tick, Math.ceil((mx - mn) / 12 / tick) * tick);
    const x0 = box.x + 0.5, x1 = box.x + box.w - 0.5, y = box.y + box.h * 0.62, X = (v) => x0 + (v - mn) / (mx - mn || 1) * (x1 - x0);
    this.vSeg(s, x0 - 0.3, y, x1 + 0.3, y, C.navy, 3);
    for (let v = mn; v <= mx + 1e-9; v += tick) {
      const lab = Math.abs((v - mn) / every - Math.round((v - mn) / every)) < 1e-6;
      this.vSeg(s, X(v), y - (lab ? 0.14 : 0.08), X(v), y + (lab ? 0.14 : 0.08), C.navy, 2);
      if (lab) this.vText(s, X(v), y + 0.42, String(+v.toFixed(2)), { size: 18, w: 1.0, color: C.gray });
    }
    (d.jumps || []).forEach(j => {
      if (!show.has(j.id)) return;
      const a = X(j.from), b = X(j.to), w = Math.abs(b - a), hh = Math.min(1.4, 0.35 + w * 0.18), c = hl.has(j.id) ? C.pink : C.blue;
      s.addShape(this.pres.shapes.CUSTOM_GEOMETRY, { x: Math.min(a, b), y: y - hh - 0.05, w: Math.max(w, 0.01), h: hh, flipH: b < a,
        points: [{ x: 0, y: hh }, { x: w, y: hh, curve: { type: 'quadratic', x1: w / 2, y1: -hh } }], fill: { type: 'none' }, line: { color: c, width: 3, endArrowType: 'triangle' } });
      this.vText(s, (a + b) / 2, y - hh - 0.3, j.label, { size: 20, color: c, w: 2.4 });
    });
    (d.points || []).forEach(p => {
      if (!show.has(p.id)) return;
      const c = hl.has(p.id) ? C.pink : (C[p.color] || C.blue);
      s.addShape(this.pres.shapes.OVAL, { x: X(p.v) - 0.13, y: y - 0.13, w: 0.26, h: 0.26, fill: { color: c }, line: { color: C.white, width: 1.5 } });
      this.vText(s, X(p.v), y + 0.95, p.label, { size: 20, color: c, w: 2.2 });
    });
  },
  viz_track(s, d, { show }, box) {
    const n = Math.max(1, d.count || 4), x0 = box.x + 0.7, x1 = box.x + box.w - 0.7, y = box.y + box.h * 0.62, X = (i) => x0 + i * (x1 - x0) / n;
    let cur = -1; for (let i = 0; i <= n; i++) if (show.has('at' + i)) cur = i;
    this.vSeg(s, x0 - 0.4, y, x1 + 0.4, y, 'C9CCD8', 12);
    if (cur > 0) this.vSeg(s, x0, y, X(cur), y, C.pink, 12);
    for (let i = 0; i <= n; i++) {
      this.vSeg(s, X(i), y - 0.12, X(i), y + 0.22, C.navy, 2.5);
      if (i <= cur) this.vText(s, X(i), y + 0.55, `${+(i * (d.step || 1)).toFixed(2)} ${d.unit || ''}`.trim(), { size: 22, w: 1.8, color: i === cur ? C.pink : C.navy });
      this.vText(s, X(i), y + 1.0, `${i} ${d.time_unit || 'h'}`, { size: 16, w: 1.4, color: C.gray });
    }
    if (cur >= 0) {
      const hh = Math.min(2.3, box.h * 0.5);
      if (d.art && this.img(d.art)) this.pic(s, d.art, X(cur) - hh * 0.8, y - hh - 0.08, { w: hh * 1.6, h: hh });
      else s.addShape(this.pres.shapes.OVAL, { x: X(cur) - 0.25, y: y - 0.6, w: 0.5, h: 0.5, fill: { color: C.orange }, line: { type: 'none' } });
    }
  },
  viz_coordinate(s, d, { show, hl }, box) {
    const xa = d.xmin ?? 0, xb = d.xmax ?? 10, ya = d.ymin ?? 0, yb = d.ymax ?? 10;
    const c = Math.min((box.w - 0.8) / (xb - xa), (box.h - 0.6) / (yb - ya)), gw = c * (xb - xa), gh = c * (yb - ya);
    const ox = box.x + (box.w - gw) / 2, oy = box.y + (box.h - gh) / 2, X = (x) => ox + (x - xa) * c, Y = (y) => oy + (yb - y) * c;
    for (let x = xa; x <= xb; x++) this.vSeg(s, X(x), oy, X(x), oy + gh, 'E1E4EC', 1);
    for (let y = ya; y <= yb; y++) this.vSeg(s, ox, Y(y), ox + gw, Y(y), 'E1E4EC', 1);
    if (ya <= 0 && yb >= 0) this.vSeg(s, ox, Y(0), ox + gw, Y(0), C.navy, 2.5);
    if (xa <= 0 && xb >= 0) this.vSeg(s, X(0), oy + gh, X(0), oy, C.navy, 2.5);
    const st = (xb - xa) > 12 ? 2 : 1;
    for (let x = xa; x <= xb; x += st) if (x) this.vText(s, X(x), Y(Math.max(ya, Math.min(0, yb))) + 0.2, String(x), { size: 11, w: 0.5, color: C.gray });
    for (let y = ya; y <= yb; y += st) if (y) this.vText(s, X(Math.max(xa, Math.min(0, xb))) - 0.22, Y(y), String(y), { size: 11, w: 0.5, color: C.gray });
    const byId = {}; (d.points || []).forEach(p => { byId[p.id] = p; });
    (d.segments || []).forEach(g => {
      const a = byId[g.from], b = byId[g.to]; if (!show.has(g.id) || !a || !b) return;
      const col = hl.has(g.id) ? C.pink : C.blue;
      this.vSeg(s, X(a.x), Y(a.y), X(b.x), Y(b.y), col, 4);
      this.vText(s, (X(a.x) + X(b.x)) / 2 + (a.y === b.y ? 0 : 0.6), (Y(a.y) + Y(b.y)) / 2 - (a.y === b.y ? 0.3 : 0), g.label, { size: 18, color: col, w: 2 });
    });
    (d.points || []).forEach(p => {
      if (!show.has(p.id)) return;
      const col = hl.has(p.id) ? C.pink : C.navy;
      s.addShape(this.pres.shapes.OVAL, { x: X(p.x) - 0.11, y: Y(p.y) - 0.11, w: 0.22, h: 0.22, fill: { color: col }, line: { color: C.white, width: 1 } });
      this.vText(s, X(p.x) + 0.15, Y(p.y) - 0.28, p.label ?? `${p.id} (${p.x}, ${p.y})`, { size: 16, color: col, w: 2.2, align: 'left' });
    });
  },
};
Object.assign(Deck.prototype, VIZ);
const vSteps = (sl) => Math.max(1, (sl.steps || []).length);
const vCap = (sl, k) => (sl.steps || [])[k - 1]?.caption || '';
Deck.prototype.visual = function (sl) {
  const n = vSteps(sl);
  for (let k = 1; k <= n; k++) {
    const s = this.content(sl, sl.title, sl.badge);
    this.vizDraw(s, sl, k, { x: 0.9, y: 1.85, w: 11.5, h: 4.0 }, { bg: C.cream });
    if (vCap(sl, k)) this.bar(s, 6.0, vCap(sl, k), { dark: k === n });
    this.notes(s, sl, k - 1);
  }
};
Studio.prototype.visual = function (sl) {
  const n = vSteps(sl);
  for (let k = 1; k <= n; k++) {
    const s = this.frame(sl, sl.title, sl.badge);
    this.vizDraw(s, sl, k, { x: X, y: 0.75, w: W, h: 4.75 });
    this.text(s, X, 5.75, W, 1.0, vCap(sl, k), { size: 22, color: k === n ? C.dpink : C.navy, hl: C.dpink });
    this.notes(s, sl, k - 1);
  }
};
Notebook.prototype.visual = function (sl) {
  const n = vSteps(sl);
  for (let k = 1; k <= n; k++) {
    const s = this.frame(sl, sl.title, sl.badge);
    this.vizDraw(s, sl, k, { x: NX, y: 1.45, w: NW - 0.6, h: 4.3 }, { bg: 'FFFDF7' });
    this.text(s, NX, 5.95, NW - 0.6, 0.9, vCap(sl, k), { size: 22, color: k === n ? C.dpink : C.navy, hl: C.dpink });
    this.notes(s, sl, k - 1);
  }
};
Focus.prototype.visual = function (sl) {
  const n = vSteps(sl), a = this.acc(sl);
  for (let k = 1; k <= n; k++) {
    const s = this.page(sl, this.kick(sl, sl.title, sl.badge));
    this.vizDraw(s, sl, k, { x: FX, y: 1.05, w: FW, h: 4.75 });
    this.body(s, FX, 5.95, FW, 0.85, vCap(sl, k), { size: 28, color: k === n ? a : C.navy, hl: a });
    this.notes(s, sl, k - 1);
  }
};

const TYPES = ['title', 'divider', 'donow', 'goal', 'cards', 'define', 'problem', 'numberline', 'reveal', 'equation', 'keyidea', 'steps', 'worked', 'table', 'mistake', 'agree', 'mcq', 'uses', 'takeaway', 'exit', 'visual'];

// <p:timing> for one slide: on each click, shapes named anim_<in>_<out>_* with
// in = click fade in (0.5 s) and those with out = click disappear.
function timingXml(shapes) {
  let id = 2; const nid = () => ++id;
  const maxClick = Math.max(...shapes.map(s => Math.max(s.inC, s.outC)));
  const tgt = (sp) => `<p:tgtEl><p:spTgt spid="${sp}"/></p:tgtEl>`;
  const vis = (sp, val, delay = 0) => `<p:set><p:cBhvr><p:cTn id="${nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst></p:cTn>${tgt(sp)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="${val}"/></p:to></p:set>`;
  let clicks = '';
  for (let c = 1; c <= maxClick; c++) {
    const effects = [];
    shapes.filter(s => s.outC === c).forEach(s => effects.push({ sp: s.sp, cls: 'exit', preset: 1, grp: s.inC ? 1 : 0, body: () => vis(s.sp, 'hidden') }));
    shapes.filter(s => s.inC === c).forEach(s => effects.push({ sp: s.sp, cls: 'entr', preset: 10, grp: 0, body: () => vis(s.sp, 'visible') +
      `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${nid()}" dur="500"/>${tgt(s.sp)}</p:cBhvr></p:animEffect>` }));
    if (!effects.length) continue;
    const a = nid(), b = nid();
    const inner = effects.map((e, i) => { const cid = nid(); return `<p:par><p:cTn id="${cid}" presetID="${e.preset}" presetClass="${e.cls}" presetSubtype="0" fill="hold" grpId="${e.grp}" nodeType="${i ? 'withEffect' : 'clickEffect'}"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${e.body()}</p:childTnLst></p:cTn></p:par>`; }).join('');
    clicks += `<p:par><p:cTn id="${a}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${b}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${inner}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  }
  const bld = shapes.flatMap(s => [s.inC ? `<p:bldP spid="${s.sp}" grpId="0" animBg="1"/>` : '', s.outC ? `<p:bldP spid="${s.sp}" grpId="${s.inC ? 1 : 0}" animBg="1"/>` : '']).join('');
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${clicks}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst>${bld}</p:bldLst></p:timing>`;
}

async function renderDeck(spec, images = {}, { mode = 'native' } = {}) {
  if (!spec || !Array.isArray(spec.slides) || !spec.slides.length) throw new Error('Roteiro sem slides.');
  const Cls = { studio: Studio, notebook: Notebook, comic: Comic, quest: Quest, focus: Focus, flash: Flash }[spec.meta?.style] || Deck;
  const d = new Cls(spec, images, mode === 'builds' ? 'builds' : 'native');
  const skipped = [];
  Object.assign(C, BASE, d.theme.colors); // drawing below is synchronous, so the shared C is safe
  try {
  for (const sl of spec.slides) {
    d.cur = spec.slides.indexOf(sl);
    if (!TYPES.includes(sl.type)) { skipped.push(sl.type); continue; }
    try { d[sl.type](sl); d.flush(); } catch (e) { d.pending = []; skipped.push(`${sl.type}: ${e.message}`); }
  }
  } finally { Object.assign(C, BASE); }
  let buf = await d.pres.write({ outputType: 'nodebuffer' });
  // Fade transition on every slide, plus the click animations of merged builds.
  const zip = await JSZip.loadAsync(buf);
  for (const f of Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))) {
    let xml = await zip.file(f).async('string');
    const shapes = [...xml.matchAll(/<p:cNvPr id="(\d+)" name="anim_(\d+)_(\d+)_\d+"/g)].map(m => ({ sp: +m[1], inC: +m[2], outC: +m[3] }));
    const timing = shapes.length ? timingXml(shapes) : '';
    if (!xml.includes('<p:transition')) xml = xml.replace('</p:sld>', `<p:transition spd="fast"><p:fade/></p:transition>${timing}</p:sld>`);
    zip.file(f, xml);
  }
  buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { buffer: buf, slides: d.count, skipped, theme: d.themeName, style: d instanceof Studio ? 'studio' : d instanceof Notebook ? 'notebook' : d instanceof Comic ? 'comic' : d instanceof Quest ? 'quest' : d instanceof Focus ? 'focus' : d instanceof Flash ? 'flash' : 'pop' };
}

module.exports = { renderDeck, TYPES, THEMES };
