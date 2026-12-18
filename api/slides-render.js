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

const C = {
  navy: '1D2A5C', pink: 'FF4FA3', dpink: 'B0105F', yel: 'FFD23F', cyan: '6FE3EF', cream: 'FFFAF0',
  green: '5CC489', orange: 'FF7A1A', red: 'E63946', lilac: 'B9A4FF', white: 'FFFFFF', gray: '6B7393',
  blue: '5B7BD5', mute: 'E9E9EF', mutetx: '9AA0B8',
};
const TF = 'Titan One', BF = 'Sora';
const PHASE = {
  donow:     { color: C.navy,   label: 'DO NOW',        text: C.white },
  goal:      { color: C.navy,   label: 'LEARNING TARGET', text: C.white },
  warmup:    { color: C.cyan,   label: 'WARM-UP',       text: C.navy },
  challenge: { color: C.orange, label: 'THE CHALLENGE', text: C.navy },
  ido:       { color: C.orange, label: 'I DO',          text: C.navy },
  wedo:      { color: C.yel,    label: 'WE DO',         text: C.navy },
  youdo:     { color: C.pink,   label: 'YOU DO',        text: C.white },
  checkin:   { color: C.green,  label: 'CHECK-IN',      text: C.white },
  wrapup:    { color: C.lilac,  label: 'WRAP-UP',       text: C.navy },
};
const ph = (p) => PHASE[p] || PHASE.ido;
const STEP_COLORS = [C.pink, C.orange, C.green, C.blue, C.lilac];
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
        : { ...p, w: Math.max(p.t.length, 1) * 0.56 * sz / 72 });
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
        this.text(s, cx, y - lh / 2, p.w + 0.12, lh, p.t, { size: sz, color, valign: 'middle', shrink: false });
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
    this.rect(s, 0, 0, 13.333, 0.18, { fill: P.color, line: null, shape: 'rect' });
    this.pill(s, 0.55, 0.42, sl.section || P.label, P.color, P.text, 15);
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

  title(sl) {
    const m = this.meta, s = this.newSlide();
    this.rect(s, 0, 0, 13.333, 2.1, { fill: C.cyan, line: null, shape: 'rect' });
    this.rect(s, 0, 2.1, 13.333, 0.1, { fill: C.navy, line: null, shape: 'rect' });
    this.pill(s, 0.7, 0.55, `${(m.grade || '').toUpperCase()} MATH  ·  LESSON ${m.lesson || ''}`.trim(), C.navy, C.white, 18, 0.55);
    this.text(s, 0.7, 1.2, 12, 0.6, [m.ccss, m.domain].filter(Boolean).join('  ·  '), { size: 20 });
    const words = String(m.title || '').split(' ');
    const cut = Math.ceil(words.length / 2);
    this.text(s, 0.7, 2.55, 7.6, 2.6, [words.slice(0, cut).join(' '), `{{${words.slice(cut).join(' ')}}}`], { size: 60, font: TF, bold: false, spacing: 0.95 });
    if (sl.subtitle) this.text(s, 0.75, 5.1, 7.2, 0.9, sl.subtitle, { size: 22, color: C.gray });
    const arts = (sl.art || []).slice(0, 4), pos = [[8.6, 2.4], [10.9, 2.6], [8.8, 4.7], [11.0, 4.8]];
    arts.forEach((a, i) => this.pic(s, a, pos[i][0], pos[i][1], { w: 2.1, h: 2.2 }));
    this.notes(s, sl);
  }
  divider(sl) {
    const P = ph(sl.phase), s = this.newSlide(P.color);
    s.addShape(this.pres.shapes.OVAL, { x: -1.2, y: -1.4, w: 4, h: 4, fill: { color: C.white, transparency: 70 }, line: { type: 'none' } });
    s.addShape(this.pres.shapes.OVAL, { x: 11, y: 4.8, w: 4.2, h: 4.2, fill: { color: C.white, transparency: 70 }, line: { type: 'none' } });
    this.text(s, 0.9, 2.1, 8.4, 1.9, sl.word || P.label, { size: 92, font: TF, bold: false, color: P.text, valign: 'bottom' });
    this.text(s, 0.95, 4.1, 8, 1.2, sl.sub || '', { size: 26, color: P.text, hl: P.text });
    this.pic(s, sl.art || ({ warmup: 'talk', wedo: 'board', youdo: 'board', checkin: 'stand', wrapup: 'bulb' }[sl.phase] || 'bulb'), 9.0, 1.6, { w: 3.8, h: 4.2 });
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
        this.rect(s, x + 0.2, 2.65, 0.7, 0.7, { fill: STEP_COLORS[i], shape: 'oval' });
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
      this.rect(s, x, 2.05, cw, 1.0, { fill: STEP_COLORS[i], r: 0.2 });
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
        const gap = Math.min(0.78, 3.3 / Math.max(lines.length, 1));
        lines.slice(0, k - 1).forEach((l, i) => {
          const y = 3.55 + i * gap;
          this.pill(s, 0.9, y, l.label || `Step ${i + 1}`, STEP_COLORS[i % 5], C.white, 13, 0.52, 1.6);
          this.math(s, 2.75, y + 0.26, l.math, { size: 22, maxW: k === n ? 4.2 : 9.2 });
        });
        if (k === n && sl.result) {
          this.rect(s, 7.2, 4.6, 5.2, 2.05, { fill: C.navy, line: null, r: 0.15 });
          this.text(s, 7.4, 4.7, 4.8, 1.05, sl.result, { size: 30, font: TF, bold: false, color: C.yel, align: 'center', valign: 'middle' });
          if (sl.check) this.text(s, 7.4, 5.75, 4.8, 0.85, `Check: ${plain(sl.check)}`, { size: 14, color: C.white, align: 'center', valign: 'middle' });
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
    const rows = (sl.rows || []).slice(0, 2), n = Math.min(Math.max(...rows.map(r => (r.values || []).length), 2), 5);
    const given = new Set((sl.given || [[0, 0], [1, 0]]).map(([r, c]) => `${r},${c}`));
    const tx = 2.9, ty = 3.35, cw = Math.min(2.0, 9.2 / n), rh = 0.9;
    for (let k = 1; k <= 2; k++) {
      const s = this.content(sl, sl.title, k === 1 ? (sl.badge || 'USE A RATIO TABLE') : 'CHECK YOUR WORK');
      if (sl.art) this.pic(s, sl.art, 10.5, 1.4, { w: 2.3, h: 2.1 });
      this.text(s, 0.9, 1.85, 9.4, 1.0, sl.text || '', { size: 20 });
      rows.forEach((r, ri) => {
        const y = ty + ri * rh, col = ri ? C.pink : C.navy;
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
        this.line(s, tx + cw / 2, ty + 2 * rh + 0.28, xe, ty + 2 * rh + 0.28, C.orange, 4, true);
        this.text(s, (tx + xe) / 2 - 1.4, ty + 2 * rh + 0.3, 2.8, 0.45, sl.arrow_label, { size: 22, font: TF, bold: false, color: C.orange, align: 'center', shrink: false });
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
        this.rect(s, x + 0.25, y + 0.3, 1.1, 1.1, { fill: STEP_COLORS[i], shape: 'oval' });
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
      this.rect(s, x, 5.7, 3.6, 0.8, { fill: STEP_COLORS[i], line: null, r: 0.4 });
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

const TYPES = ['title', 'divider', 'donow', 'goal', 'cards', 'define', 'problem', 'numberline', 'reveal', 'equation', 'keyidea', 'steps', 'worked', 'table', 'mistake', 'agree', 'mcq', 'uses', 'takeaway', 'exit'];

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
  const d = new Deck(spec, images, mode === 'builds' ? 'builds' : 'native');
  const skipped = [];
  for (const sl of spec.slides) {
    if (!TYPES.includes(sl.type)) { skipped.push(sl.type); continue; }
    try { d[sl.type](sl); d.flush(); } catch (e) { d.pending = []; skipped.push(`${sl.type}: ${e.message}`); }
  }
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
  return { buffer: buf, slides: d.count, skipped };
}

module.exports = { renderDeck, TYPES };
