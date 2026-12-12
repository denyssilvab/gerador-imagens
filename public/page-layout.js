// ── Lesson Guide laid out by code ──────────────────────────────────────────
// The page text is typeset here (HTML/CSS → PNG), so every word, number,
// font and size is exactly the reviewed text. Only the [IMAGE: ...] pictures
// come from the image model; the layout reserves a fixed slot for each one.
//
// Page geometry in CSS px (96 per inch): US Letter = 816 × 1056.
// Header zone = 20 mm and footer zone = 15 mm on the width scale used by
// applyHeaderFooter (816 * mm / 210), so the content sits between them.
(function () {
  const PAGE_W = 816, PAGE_H = 1056;
  const MM = PAGE_W / 210;
  // Textbook frame: light patterned page (colour per document type, see THEMES), white panel with a blue
  // rounded left edge, a blue tab on top (running head) and a footer with the
  // page number (folio) on the green margin.
  const PANEL = { left: 40, top: 64, right: 0, bottom: 66, radius: 46, border: 3.5 };
  const BLUE = '#0251af', WAVE = '#ffffff';
  const CONTENT_LEFT = PANEL.left + 40, CONTENT_W = PAGE_W - CONTENT_LEFT - 72;
  const CONTENT_TOP = PANEL.top + 34;
  const CONTENT_BOTTOM = PAGE_H - PANEL.bottom - 26;
  const CONTENT_H = CONTENT_BOTTOM - CONTENT_TOP;
  const MAX_BOXES_PER_PAGE = 2;
  // Picture slot: 3:2 landscape, 72% of the text width.
  const FIG_W = Math.round(CONTENT_W * 0.72), FIG_H = Math.round(FIG_W * 2 / 3);
  // A --PAGE-- break from the text starts a new page only when the current
  // page is already this full; otherwise the text keeps flowing (no half-empty pages).
  const SOFT_BREAK_FILL = 0.55;
  // Decorative spot pictures (setting of a story problem), floated right of its text:
  // at most one per page and MAX_DECO per document.
  const DECO_W = 300, DECO_H = 200, MAX_DECO = 3;
  // Each lesson gets its own mix of picture layouts, chosen from its title (the same lesson always
  // comes out the same; another lesson comes out different): a vignette scene, a cut-out character
  // or object, a framed scene with its own background, or a wide banner under the text; left or right.
  const DECO_LOOKS = ['scene-r', 'framed-l', 'cutout-r', 'banner', 'scene-l', 'cutout-l', 'framed-r'];
  const CUT_W = 220, FRAME_W = 290, FRAME_H = 218, BANNER_W = 540, BANNER_H = 304;
  const hashStr = t => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // Page colour and heading-rule accent per document type (the blue frame is the same for all).
  const THEMES = {
    lesson:     { bg: '#edf4d9', acc: '#89c13b' },   // green
    notes:      { bg: '#fcf2cf', acc: '#e5b30f' },   // yellow
    practice:   { bg: '#fde5d3', acc: '#f08a3c' },   // peach
    exitticket: { bg: '#ebe5f7', acc: '#8b6fd1' },   // lavender
    answerkey:  { bg: '#dcf0ee', acc: '#2aa198' },   // teal
    lessonplan: { bg: '#ecebe5', acc: '#a39477' },   // warm grey
  };
  const theme = t => THEMES[t] || THEMES.lesson;
  const SPACE_OPEN = 170, SPACE_MC = 56;           // answer space after an item (≈45 mm / 15 mm)

  const CSS = `
.lg-content{font-family:'Nunito Sans',sans-serif;color:#1f2937;font-size:15.5px;line-height:1.5;display:flow-root;width:${CONTENT_W}px}
.lg-content *{box-sizing:border-box}
.lg-content p{margin:0}
.lg-block{margin:0 0 12px 0}
.lg-tight .lg-block{margin-bottom:7px}
.lg-title{font-size:27px;line-height:1.2;font-weight:800;color:#111827;margin:0 0 4px 0}
.lg-subtitle{font-size:17px;font-weight:700;color:#4b5563;margin:0 0 14px 0}
.lg-h2{font-size:20px;line-height:1.25;font-weight:800;color:#0251af;margin:20px 0 8px 0;padding-bottom:5px;border-bottom:2.5px solid var(--acc,#89c13b)}
.lg-h3{font-size:16.5px;line-height:1.3;font-weight:800;color:#1f2937;margin:14px 0 4px 0}
.lg-label{font-weight:800;color:#1f2937;margin:8px 0 4px 0}
.lg-first{margin-top:0 !important}
.lg-lines p+p{margin-top:5px}
.lg-lead{font-weight:800}
.lg-list{margin:0;padding-left:26px}
.lg-list li{margin:0 0 4px 0;padding-left:2px}
.lg-block:has(> .lg-split:not(.lg-split-end)){margin-bottom:0}
.lg-box{border-radius:19px;padding:14px 18px}
.lg-box.blue{background:#e8f1fc}
.lg-box.green{background:#eaf6e0}
.lg-box .lg-label{margin-top:0}
.lg-badges{list-style:none;margin:0;padding:0}
.lg-badges li{position:relative;padding-left:36px;margin:0 0 7px 0;min-height:26px}
.lg-badges li:last-child{margin-bottom:0}
.lg-badge{position:absolute;left:0;top:0;width:25px;height:25px;border-radius:50%;color:#fff;font-weight:800;font-size:13.5px;line-height:25px;text-align:center}
.blue .lg-badge,.lg-plain .lg-badge{background:#0251af}
.green .lg-badge{background:#4f8a1c}
.lg-tablewrap{text-align:center}
.lg-table{border-collapse:collapse;display:inline-table;font-size:15px;margin:0 auto}
.lg-table td{border:1.5px solid #6b7280;padding:6px 14px;text-align:center;min-width:52px}
.lg-table td.lg-rowhead{text-align:left;font-weight:800;background:#eef2f7}
.lg-table tr.lg-headrow td{font-weight:800;background:#eef2f7}
.lg-fig{text-align:center}
.lg-fig img,.lg-fig .lg-figslot{width:${FIG_W}px;height:${FIG_H}px;display:inline-block;object-fit:contain}
.lg-fig-sm img,.lg-fig-sm .lg-figslot{width:${Math.round(FIG_W * 0.75)}px;height:${Math.round(FIG_H * 0.75)}px}
.lg-fig .lg-figslot{background:#f3f4f6;border:1.5px dashed #9ca3af;border-radius:8px}
.lg-h2,.lg-h3,.lg-box,.lg-plain,.lg-tablewrap,.lg-fig,.lg-title,.lg-subtitle{clear:both}
.lg-deco{float:right;width:${DECO_W}px;height:${DECO_H}px;margin:2px 0 8px 18px}
.lg-deco img,.lg-deco .lg-figslot{width:${DECO_W}px;height:${DECO_H}px;display:block;object-fit:contain}
.lg-deco .lg-figslot{background:#f3f4f6;border:1.5px dashed #9ca3af;border-radius:8px}
.lg-deco.lg-deco-l{float:left;margin:2px 18px 8px 0}
.lg-deco.lg-look-cutout,.lg-deco.lg-look-cutout img,.lg-deco.lg-look-cutout .lg-figslot{width:${CUT_W}px;height:${CUT_W}px}
.lg-deco.lg-look-framed,.lg-deco.lg-look-framed img,.lg-deco.lg-look-framed .lg-figslot{width:${FRAME_W}px;height:${FRAME_H}px}
.lg-deco.lg-look-framed{margin-top:6px}
.lg-deco.lg-look-framed img,.lg-deco.lg-deco-wide img{object-fit:cover;border-radius:16px}
.lg-deco.lg-deco-wide{float:none;clear:both;width:${BANNER_W}px;height:${BANNER_H}px;margin:6px auto 14px}
.lg-deco.lg-deco-wide img,.lg-deco.lg-deco-wide .lg-figslot{width:${BANNER_W}px;height:${BANNER_H}px}
.lg-blank{display:inline-block;width:118px;height:1.05em;border-bottom:1.6px solid #1f2937;margin:0 3px;vertical-align:-4px}
.lg-bul{position:relative;padding-left:20px}
.lg-bul:before{content:'';position:absolute;left:6px;top:0.62em;width:6px;height:6px;border-radius:50%;background:#1f2937}
.lg-q{display:flex;gap:10px;align-items:flex-start}
.lg-qn{flex:0 0 auto;min-width:22px;font-weight:800;color:#0251af}
.lg-qb{flex:1 1 auto;min-width:0}
.lg-qb p+p{margin-top:4px}
.lg-opt{padding-left:14px}
.lg-part{padding-left:32px}
.lg-part p+p{margin-top:3px}
.lg-name{font-weight:800;margin:0 0 4px 0}
.lg-namerow{display:flex;gap:22px;font-weight:800;font-size:14.5px;margin:0 0 14px 0;white-space:nowrap}
.lg-namerow .lg-blank{margin-left:6px}
.lg-vocab{width:100%;border-collapse:separate;border-spacing:0;font-size:14.5px;line-height:1.5;border:1.5px solid #c9d6ea;border-radius:14px;overflow:hidden}
.lg-vocab th{background:#e8f1fc;color:${BLUE};font-weight:800;text-align:left;padding:8px 12px}
.lg-vocab td{padding:9px 12px;border-top:1.2px solid #dbe4f0;vertical-align:top}
.lg-vocab td.lg-term{font-weight:800}
.lg-vocab td+td,.lg-vocab th+th{border-left:1.2px solid #dbe4f0}
.lg-mynotes{border:1.5px solid #d1d5db;border-radius:16px;padding:12px 18px 14px 18px;margin-top:6px}
.lg-mynotes .lg-label{margin:0 0 4px 0}
.lg-rules{height:128px;background:repeating-linear-gradient(to bottom,transparent 0,transparent 31px,#cbd5e1 31px,#cbd5e1 32px)}
.lg-diagram{text-align:center;margin:4px 0}
.lg-diagram svg{display:inline-block}
.lg-ratiotable td{min-width:58px;height:24px}
.lg-fill{display:inline-block;min-width:118px;border-bottom:1.6px solid #1f2937;margin:0 3px;padding:0 6px;color:#c8102e;font-weight:400;text-align:center;line-height:1.25}
.lg-ans{color:#c8102e;font-weight:400;margin:6px 0 18px 0}
.lg-ans.lg-ans-q{padding-left:32px}
.lg-ans p{margin:0 0 4px 0}
.lg-ans p.lg-ans-note{color:#374151;font-weight:400;font-size:.94em}
.lg-ans strong,.lg-fill strong{font-weight:inherit}
.lg-fig img.lg-fitimg{width:auto;height:auto;max-width:${FIG_W}px;max-height:${FIG_H}px}
.lg-fig-sm img.lg-fitimg{max-width:${Math.round(FIG_W * 0.75)}px;max-height:${Math.round(FIG_H * 0.75)}px}
.lg-name .lg-blank{width:300px}
.lg-space{clear:both}
`;

  // ── Text helpers ─────────────────────────────────────────────────────────
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Answers written into the blanks of the Guided Notes answer-key copy (set while parsing).
  let FILL = null;
  const BARE = '\u2063'; // an item number with no words of its own (its figure comes first)
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      // A calculation like "6 ÷ 8 = 0.75" or "$0.75 × 8" never breaks across lines.
      .replace(/([\d)])\s+([÷×=+−])\s+(?=[$\d(−-])/g, '$1\u00a0$2\u00a0')
      .replace(/\((−?-?\d+(?:[.\/]\d+)?),\s+(−?-?\d+(?:[.\/]\d+)?)\)/g, '<span style="white-space:nowrap">($1, $2)</span>')
      .replace(/_{4,}⟦(\d+)⟧([.,;:!?)"”']*)/g, (_, n, p) => `<span style="white-space:nowrap"><span class="lg-fill">${esc(FILL && FILL[n] || '')}</span>${p}</span>`)
      .replace(/_{4,}([.,;:!?)"”']*)/g, '<span style="white-space:nowrap"><span class="lg-blank"></span>$1</span>');
  }
  // "Result: When both ..." → bold "Result:" (label of at most 4 words).
  function withLead(s) {
    const m = s.match(/^((?:[A-Z][\w'’()-]*)(?: [\w'’()-]+){0,3}:)(\s+.+)$/);
    if (m && !/^\d/.test(m[1]) && !/__/.test(m[1])) return `<span class="lg-lead">${inline(m[1])}</span>${inline(m[2])}`;
    return inline(s);
  }
  const strip = s => s.replace(/\*\*/g, '').trim();
  const isNumericCell = s => /^[-−+$]?\d[\d,./: ]*%?$/.test(strip(s)) || /^\d+\s*[a-z]{0,4}$/i.test(strip(s));

  const H2_NAMES = /^(motivation and context|the challenge|problem|understanding the pattern|discovering the rule|the standard method|key concepts|essential definitions|examples applied|special cases|important considerations|synthesis and application|warm[- ]?up|vocabulary|practice|try it)$/i;

  function isHeadingLine(line) {
    if (/^\*\*[^*]+\*\*\s*\S/.test(line.trim())) return false; // "**Lead.** text" is a paragraph
    const t = strip(line);
    if (/^\*\*[^*]+\*\*$/.test(line.trim()) && t.length <= 64) return true; // a bold line on its own is a heading
    if (!t || t.length > 64) return false;
    if (/^(\d+\.|-|\*|•|\|)\s/.test(t)) return false;
    if (/^example \d+/i.test(t)) return true;
    if (/:\s+\S/.test(t) && /\d/.test(t.slice(t.indexOf(':') + 1))) return false; // "Label: 1. unit · 2. …" is a line of text
    if (/[.?!]$/.test(t)) return false;
    if (t.split(/\s+/).length > 10) return false;
    return /^[A-Z0-9"“]/.test(t);
  }

  // ── Math figures drawn by code: [DIAGRAM: type | part | part …] ───────────
  // tape        [DIAGRAM: tape | Notebooks: 5 | Pens: 3]   (row "Label: n", "Label: n x 4" writes 4 in each box,
  //                                                         "Label: n = 12 cups" puts a bracket with that label at the right)
  // doubleline  [DIAGRAM: doubleline | Pounds: 0, 1, 2 | Dollars: 0, , 6 | highlight: 2]
  // numberline  [DIAGRAM: numberline | -5 to 5 | step: 1 | points: A=-3, 2.5]  or  [DIAGRAM: numberline | ticks: 0, 1/4, 1/2 | points: 1/4]
  // ratiotable  [DIAGRAM: ratiotable | Cups of flour: 2, 4, ? | Cups of sugar: 3, 6, 9]
  // graph       [DIAGRAM: graph | x: Cups of juice, 0 to 12 by 3 | y: Cups of water, 0 to 16 by 4 | points: (3, 4), (6, 8) | line: no]
  // counters    [DIAGRAM: counters | Green tokens: 3 filled | Yellow tokens: 5 empty]  (rows of identical round counters;
  //                                                         filled = solid, empty = outline, shaded = grey)
  // An empty entry prints nothing (a blank for the student); "?" prints a question mark.
  const DG_W = Math.round(CONTENT_W * 0.8);
  const DG_FONT = `font-family="'Nunito Sans', sans-serif"`;
  const DG_INK = '#1f2937';
  const dgNum = s => {
    const t = String(s).trim().replace(/−/g, '-');
    let m = t.match(/^(-?)(\d+)\s+(\d+)\/(\d+)$/);
    if (m) return (m[1] ? -1 : 1) * (+m[2] + m[3] / m[4]);
    m = t.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    if (m) return m[1] / m[2];
    return /^-?\d+(\.\d+)?$/.test(t) ? +t : NaN;
  };
  const dgShow = s => String(s).trim().replace(/^-(?=\d)/, '−');
  const dgTextW = (s, px = 15) => String(s).length * px * 0.56 + 4;
  const dgT = (x, y, s, { anchor = 'middle', weight = 600, size = 15, fill = DG_INK } = {}) =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${DG_FONT}>${esc(dgShow(s))}</text>`;
  const dgSvg = (h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${DG_W}" height="${Math.ceil(h)}" viewBox="0 0 ${DG_W} ${Math.ceil(h)}">${body}</svg>`;
  const dgSplit = spec => spec.split('|').map(p => p.trim());
  const dgRow = p => { const m = p.match(/^([^:]+):\s*(.*)$/); return m ? { label: m[1].trim(), rest: m[2] } : null; };
  const dgList = s => s.split(',').map(x => x.trim());

  function parseDiagram(spec) {
    const parts = dgSplit(spec);
    const kind = (parts.shift() || '').toLowerCase().replace(/[\s_-]/g, '');
    if (kind === 'tape' || kind === 'tapediagram') {
      const rows = parts.map(dgRow).filter(Boolean).map(r => {
        const m = r.rest.match(/^(\d+)\s*(?:[x×]\s*([^=]+?))?\s*(?:=\s*(.+))?$/i);
        return m ? { label: r.label, n: +m[1], each: m[2] ? m[2].trim() : '', total: m[3] ? m[3].trim() : '' } : null;
      });
      if (!rows.length || rows.some(r => !r || r.n < 1 || r.n > 24)) return null;
      return { kind: 'tape', rows };
    }
    if (kind === 'doubleline' || kind === 'doublenumberline') {
      let hi = 0;
      const rows = [];
      parts.forEach(p => { const r = dgRow(p); if (!r) return; if (/^highlight$/i.test(r.label)) hi = parseInt(r.rest, 10) || 0; else rows.push({ label: r.label, vals: dgList(r.rest) }); });
      if (rows.length !== 2 || rows[0].vals.length !== rows[1].vals.length || rows[0].vals.length < 2 || rows[0].vals.length > 13) return null;
      return { kind: 'doubleline', rows, hi };
    }
    if (kind === 'numberline') {
      let ticks = null, min = NaN, max = NaN, step = 1, points = [];
      parts.forEach(p => {
        let m = p.match(/^(-?[\d./\s]+?)\s+to\s+(-?[\d./\s]+)$/i);
        if (m) { min = dgNum(m[1]); max = dgNum(m[2]); return; }
        const r = dgRow(p);
        if (!r) return;
        if (/^step$/i.test(r.label)) step = dgNum(r.rest);
        else if (/^ticks?$/i.test(r.label)) ticks = dgList(r.rest);
        else if (/^points?$/i.test(r.label)) points = dgList(r.rest).filter(Boolean).map(x => { const q = x.match(/^([A-Za-z]{1,3})\s*=\s*(.+)$/); return q ? { name: q[1], v: q[2].trim() } : { name: '', v: x }; });
      });
      if (!ticks) {
        if (!isFinite(min) || !isFinite(max) || !(step > 0) || max <= min) return null;
        const n = Math.round((max - min) / step);
        if (n < 1 || n > 24 || Math.abs(min + n * step - max) > 1e-9) return null;
        ticks = Array.from({ length: n + 1 }, (_, k) => String(+(min + k * step).toFixed(6)));
      }
      if (ticks.length < 2 || ticks.length > 25) return null;
      return { kind: 'numberline', ticks, points };
    }
    if (kind === 'counters' || kind === 'tokens' || kind === 'dots' || kind === 'objects') {
      const rows = parts.map(dgRow).filter(Boolean).map((r, i) => {
        const m = r.rest.match(/^(\d+)\s*(filled|solid|full|empty|outline|open|shaded|grey|gray)?\s*$/i);
        if (!m) return null;
        const st = (m[2] || (i % 2 ? 'empty' : 'filled')).toLowerCase();
        return { label: r.label, n: +m[1], style: /^(empty|outline|open)$/.test(st) ? 'empty' : /^(shaded|grey|gray)$/.test(st) ? 'shaded' : 'filled' };
      });
      if (!rows.length || rows.length > 4 || rows.some(r => !r || r.n < 1 || r.n > 20)) return null;
      return { kind: 'counters', rows };
    }
    if (kind === 'graph' || kind === 'coordplane' || kind === 'coordinateplane') {
      const ax = {};
      let points = [], line = false;
      parts.forEach(p => {
        const r = dgRow(p);
        if (!r) return;
        const lab = r.label.toLowerCase();
        if (lab === 'x' || lab === 'y') {
          const m = r.rest.match(/^(.*?)[,\s]+(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)(?:\s*,?\s*(?:by|step)\s+(\d+(?:\.\d+)?))?\s*$/i);
          if (m) ax[lab] = { label: m[1].trim().replace(/,$/, ''), min: +m[2], max: +m[3], step: m[4] ? +m[4] : 1 };
        } else if (/^points?$/.test(lab)) {
          points = [...r.rest.matchAll(/\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*\)/g)].map(q => ({ x: +q[1], y: +q[2] }));
        } else if (lab === 'line') line = /^(yes|true|on)$/i.test(r.rest.trim());
      });
      const ok = a => a && a.max > a.min && a.step > 0 && (a.max - a.min) / a.step <= 20 && Math.abs(Math.round((a.max - a.min) / a.step) * a.step - (a.max - a.min)) < 1e-9;
      if (!ok(ax.x) || !ok(ax.y) || points.length > 12) return null;
      if (points.some(q => q.x < ax.x.min || q.x > ax.x.max || q.y < ax.y.min || q.y > ax.y.max)) return null;
      return { kind: 'graph', x: ax.x, y: ax.y, points, line };
    }
    if (kind === 'ratiotable' || kind === 'table') {
      const rows = parts.map(dgRow).filter(Boolean).map(r => ({ label: r.label, vals: dgList(r.rest) }));
      if (rows.length < 2 || rows.length > 4 || rows.some(r => r.vals.length !== rows[0].vals.length) || rows[0].vals.length > 10) return null;
      return { kind: 'ratiotable', rows };
    }
    return null;
  }

  function diagramHtml(spec) {
    const d = parseDiagram(spec);
    if (!d) return null;
    if (d.kind === 'ratiotable') {
      const body = d.rows.map(r => `<tr><td class="lg-rowhead">${inline(r.label)}</td>${r.vals.map(v => `<td>${esc(dgShow(v))}</td>`).join('')}</tr>`).join('');
      return `<div class="lg-tablewrap"><table class="lg-table lg-ratiotable"><tbody>${body}</tbody></table></div>`;
    }
    let svg = '';
    if (d.kind === 'tape') {
      const labW = Math.max(...d.rows.map(r => dgTextW(r.label))) + 12;
      const totW = d.rows.some(r => r.total) ? Math.max(...d.rows.map(r => dgTextW(r.total))) + 26 : 0;
      const maxN = Math.max(...d.rows.map(r => r.n));
      const bw = Math.min(56, (DG_W - labW - totW - 4) / maxN), bh = 38, gap = 16;
      let body = '';
      d.rows.forEach((r, i) => {
        const y = 4 + i * (bh + gap);
        body += dgT(labW - 12, y + bh / 2 + 5, r.label, { anchor: 'end', weight: 700 });
        for (let k = 0; k < r.n; k++) {
          body += `<rect x="${labW + k * bw}" y="${y}" width="${bw}" height="${bh}" fill="#fff" stroke="${DG_INK}" stroke-width="1.8"/>`;
          if (r.each) body += dgT(labW + k * bw + bw / 2, y + bh / 2 + 5, r.each, { size: bw < 34 ? 12 : 14 });
        }
        if (r.total) {
          const x = labW + r.n * bw + 8;
          body += `<path d="M${x} ${y + 2} q6 0 6 6 v${bh / 2 - 10} l5 4 l-5 4 v${bh / 2 - 10} q0 6 -6 6" fill="none" stroke="${DG_INK}" stroke-width="1.6"/>`;
          body += dgT(x + 16, y + bh / 2 + 5, r.total, { anchor: 'start', weight: 700 });
        }
      });
      svg = dgSvg(8 + d.rows.length * (bh + gap) - gap, body);
    } else if (d.kind === 'counters') {
      const labW = Math.max(...d.rows.map(r => dgTextW(r.label))) + 14;
      const maxN = Math.max(...d.rows.map(r => r.n));
      const step = Math.min(46, (DG_W - labW - 8) / maxN), rad = Math.min(16, step * 0.38), rowH = rad * 2 + 18;
      let body = '';
      d.rows.forEach((r, i) => {
        const cy = 4 + rad + i * rowH;
        body += dgT(labW - 14, cy + 5, r.label, { anchor: 'end', weight: 700 });
        for (let k = 0; k < r.n; k++) {
          const cx = labW + step / 2 + k * step;
          const fill = r.style === 'filled' ? DG_INK : r.style === 'shaded' ? '#9ca3af' : '#fff';
          body += `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" stroke="${DG_INK}" stroke-width="2.2"/>`;
        }
      });
      svg = dgSvg(8 + d.rows.length * rowH - 18 + 4, body);
    } else if (d.kind === 'doubleline') {
      const labW = Math.max(...d.rows.map(r => dgTextW(r.label))) + 16;
      const n = d.rows[0].vals.length;
      const x0 = labW + 18, x1 = DG_W - 30, dx = (x1 - x0) / (n - 1);
      const yA = 34, yB = 104;
      let body = '';
      [[yA, d.rows[0], -14], [yB, d.rows[1], 28]].forEach(([y, r, off]) => {
        body += dgT(labW - 6, y + 5, r.label, { anchor: 'end', weight: 700 });
        body += `<line x1="${x0 - 14}" y1="${y}" x2="${x1 + 16}" y2="${y}" stroke="${DG_INK}" stroke-width="1.8"/>`;
        body += `<path d="M${x1 + 22} ${y} l-9 -5 v10 z" fill="${DG_INK}"/>`;
        r.vals.forEach((v, k) => {
          const x = x0 + k * dx;
          body += `<line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y + 8}" stroke="${DG_INK}" stroke-width="1.8"/>`;
          if (v) body += dgT(x, y + off, v);
        });
      });
      if (d.hi >= 1 && d.hi <= n) {
        const x = x0 + (d.hi - 1) * dx;
        body += `<rect x="${x - 22}" y="${yA - 34}" width="44" height="${yB - yA + 70}" rx="8" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
      }
      svg = dgSvg(yB + 42, body);
    } else if (d.kind === 'graph') {
      const PW = 380, PH = 300, L = Math.round((DG_W - PW) / 2) + 20, T = 28;
      const sx = v => L + (v - d.x.min) / (d.x.max - d.x.min) * PW;
      const sy = v => T + PH - (v - d.y.min) / (d.y.max - d.y.min) * PH;
      let body = '';
      const nx = Math.round((d.x.max - d.x.min) / d.x.step), ny = Math.round((d.y.max - d.y.min) / d.y.step);
      for (let i = 0; i <= nx; i++) { const v = +(d.x.min + i * d.x.step).toFixed(6), x = sx(v);
        body += `<line x1="${x}" y1="${T}" x2="${x}" y2="${T + PH}" stroke="#d1d5db" stroke-width="1"/>`;
        body += dgT(x, T + PH + 22, String(v), { size: 14 }); }
      for (let i = 0; i <= ny; i++) { const v = +(d.y.min + i * d.y.step).toFixed(6), y = sy(v);
        body += `<line x1="${L}" y1="${y}" x2="${L + PW}" y2="${y}" stroke="#d1d5db" stroke-width="1"/>`;
        body += dgT(L - 10, y + 5, String(v), { size: 14, anchor: 'end' }); }
      body += `<line x1="${L}" y1="${T + PH}" x2="${L + PW + 14}" y2="${T + PH}" stroke="${DG_INK}" stroke-width="2"/><path d="M${L + PW + 20} ${T + PH} l-9 -5 v10 z" fill="${DG_INK}"/>`;
      body += `<line x1="${L}" y1="${T + PH}" x2="${L}" y2="${T - 8}" stroke="${DG_INK}" stroke-width="2"/><path d="M${L} ${T - 14} l-5 9 h10 z" fill="${DG_INK}"/>`;
      body += dgT(L + PW / 2, T + PH + 48, d.x.label, { weight: 700 });
      body += `<text x="${L - 48}" y="${T + PH / 2}" text-anchor="middle" font-size="15" font-weight="700" fill="${DG_INK}" ${DG_FONT} transform="rotate(-90 ${L - 48} ${T + PH / 2})">${esc(d.y.label)}</text>`;
      if (d.line && d.points.length > 1) {
        const ps = [...d.points].sort((a, b) => a.x - b.x);
        body += `<polyline points="${ps.map(q => `${sx(q.x)},${sy(q.y)}`).join(' ')}" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
      }
      d.points.forEach(q => {
        const x = sx(q.x), y = sy(q.y);
        body += `<circle cx="${x}" cy="${y}" r="5.5" fill="${DG_INK}"/>`;
        if (q.x !== 0 || q.y !== 0) {
          const right = x + 90 < L + PW;
          body += dgT(right ? x + 9 : x - 9, y - 9, `(${q.x}, ${q.y})`, { size: 13, anchor: right ? 'start' : 'end', weight: 700 });
        }
      });
      svg = dgSvg(T + PH + 58, body);
    } else if (d.kind === 'numberline') {
      const n = d.ticks.length;
      const x0 = 34, x1 = DG_W - 34, dx = (x1 - x0) / (n - 1), y = 44;
      const nums = d.ticks.map(dgNum);
      const numeric = nums.every(isFinite);
      const posOf = v => {
        const i = d.ticks.findIndex(t => t.replace(/\s/g, '') === String(v).replace(/\s/g, ''));
        if (i >= 0) return x0 + i * dx;
        const nv = dgNum(v);
        if (!numeric || !isFinite(nv)) return null;
        const lo = nums[0], hi = nums[n - 1];
        return x0 + (nv - lo) / (hi - lo) * (x1 - x0);
      };
      let body = `<line x1="${x0 - 22}" y1="${y}" x2="${x1 + 22}" y2="${y}" stroke="${DG_INK}" stroke-width="1.8"/>` +
        `<path d="M${x1 + 30} ${y} l-10 -5.5 v11 z" fill="${DG_INK}"/><path d="M${x0 - 30} ${y} l10 -5.5 v11 z" fill="${DG_INK}"/>`;
      const small = n > 13;
      d.ticks.forEach((t, k) => {
        const x = x0 + k * dx;
        body += `<line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y + 8}" stroke="${DG_INK}" stroke-width="1.8"/>`;
        if (t) body += dgT(x, y + 28, t, { size: small ? 13 : 15 });
      });
      d.points.forEach(p => {
        const x = posOf(p.v);
        if (x == null) return;
        body += `<circle cx="${x}" cy="${y}" r="6" fill="${BLUE}"/>`;
        if (p.name) body += dgT(x, y - 14, p.name, { weight: 800, fill: BLUE });
      });
      svg = dgSvg(y + 40, body);
    }
    return `<div class="lg-diagram">${svg}</div>`;
  }

  // The same figure as a literal [IMAGE] description, for pages the image model draws.
  function diagramText(spec) {
    const d = parseDiagram(spec);
    if (!d) return spec;
    const q = s => s ? `"${s}"` : '(no label)';
    if (d.kind === 'tape') {
      return `A tape diagram with ${d.rows.length} horizontal row${d.rows.length > 1 ? 's' : ''} of boxes stacked one above the other, left edges aligned, every box exactly the same size, thin black outlines, white fill. ` +
        d.rows.map(r => `Row labeled "${r.label}" at its left: exactly ${r.n} boxes${r.each ? `, each box labeled "${r.each}"` : ', all boxes empty inside'}${r.total ? `, with a bracket at the right end labeled "${r.total}"` : ''}.`).join(' ') + ' No other text.';
    }
    if (d.kind === 'counters') {
      return `Rows of identical round counters, one row above the other, left edges aligned, evenly spaced. ` +
        d.rows.map(r => `Row labeled "${r.label}" at its left: exactly ${r.n} ${r.style === 'filled' ? 'solid black-filled' : r.style === 'shaded' ? 'grey-filled' : 'empty, black-outlined'} circles.`).join(' ') + ' No other text.';
    }
    if (d.kind === 'doubleline') {
      const n = d.rows[0].vals.length;
      return `A double number line: two parallel horizontal lines, one above the other, each with exactly ${n} evenly spaced tick marks aligned vertically. ` +
        d.rows.map((r, i) => `${i ? 'Bottom' : 'Top'} line labeled "${r.label}" at the left; its ticks from left to right are labeled ${r.vals.map(q).join(', ')}.`).join(' ') +
        (d.hi ? ` The tick number ${d.hi} of both lines is enclosed in one rectangle.` : '') + ' No other text.';
    }
    if (d.kind === 'numberline') {
      return `A horizontal number line with arrows at both ends and exactly ${d.ticks.length} evenly spaced tick marks labeled, from left to right, ${d.ticks.map(q).join(', ')}.` +
        (d.points.length ? ` Solid dots at ${d.points.map(p => (p.name ? `${p.name} = ` : '') + p.v).join(', ')}, each labeled with its letter above.` : '') + ' No other text.';
    }
    if (d.kind === 'graph') {
      return `A first-quadrant coordinate plane with light grey grid lines. Horizontal axis labeled "${d.x.label}", from ${d.x.min} to ${d.x.max}, labeled every ${d.x.step}. Vertical axis labeled "${d.y.label}", from ${d.y.min} to ${d.y.max}, labeled every ${d.y.step}. ` +
        (d.points.length ? `Solid black dots at exactly ${d.points.map(q => `(${q.x}, ${q.y})`).join(', ')}, each labeled with its coordinates.` + (d.line ? ' A straight line joins the dots.' : ' No line joins the dots.') : 'No points are plotted (an empty grid for the student).') + ' No other text.';
    }
    return `A table with ${d.rows.length} rows and ${d.rows[0].vals.length + 1} columns, thin black borders. ` +
      d.rows.map(r => `Row "${r.label}": ${r.vals.map(v => v ? v : 'empty cell').join(', ')}.`).join(' ');
  }
  function diagramsToImages(text) {
    return String(text || '').replace(/\[DIAGRAM:\s*([\s\S]*?)\]/gi, (_, spec) => `[IMAGE: Math figure, black-on-white technical drawing, no decoration. ${diagramText(spec.replace(/\s*\n\s*/g, ' '))}]`);
  }

  // ── Parse a document's text into layout blocks ───────────────────────────
  // Block: { kind, html, plainHtml?, keepNext?, box? , fig? }
  // opts: { type, deco, title, subtitle, lessonName } — type is the document (lesson, notes, practice,
  // exitticket, answerkey, lessonplan); deco turns on the decorative spot pictures.
  function parse(text, opts = {}) {
    const type = opts.type || 'lesson';
    const decoOn = opts.deco ?? type === 'lesson';
    const lookSeed = hashStr(opts.lessonName || (String(text || '').match(/\[TITLE:\s*([^\]]+)\]/i) || [])[1] || String(text || '').slice(0, 200));
    let decoK = 0;
    const qMode = type === 'practice' || type === 'answerkey' || type === 'exitticket';
    // A plain "Step 1. text" line is a method step like "**Step 1.** text".
    const lines0 = String(text || '').replace(/\r/g, '').split('\n').map(l => l.replace(/^(\s*)Step\s+(\d+)\s*[.:]\s+(?=\S)/i, '$1**Step $2.** '));
    // Markdown quotes ("> …"): a run that opens with a bold title line alone is a card ([BOX] … [/BOX]);
    // any other quote line is printed as ordinary text, without the ">".
    const lines = [];
    for (let k = 0; k < lines0.length; k++) {
      if (!/^\s*>/.test(lines0[k])) { lines.push(lines0[k]); continue; }
      const run = [];
      while (k < lines0.length && /^\s*>/.test(lines0[k])) { run.push(lines0[k].replace(/^\s*>\s?/, '')); k++; }
      k--;
      const body = run.filter(x => x.trim());
      if (body.length > 1 && /^\*\*[^*]+\*\*:?$/.test(body[0].trim())) lines.push('', '[BOX]', ...body, '[/BOX]', '');
      else lines.push(...run);
    }
    const blocks = [];
    let i = 0, figN = 0;
    const next = () => lines[i];

    // Group consecutive non-blank lines; markers and tables are their own groups.
    const groups = [];
    while (i < lines.length) {
      let l = lines[i];
      const t = l.trim();
      if (!t) { i++; continue; }
      if (/^--\s*PAGE\s*\d+\s*--$/i.test(t)) { groups.push({ type: 'page' }); i++; continue; }
      // "3. [IMAGE: …]": the item starts with its figure — the number alone, then the figure.
      const qi = t.match(/^(\d+[.)])\s+(\[(?:IMAGE|DIAGRAM):[\s\S]*)$/i);
      if (qi) { groups.push({ type: 'text', lines: [`${qi[1]} ${BARE}`] }); lines[i] = qi[2]; continue; }
      if (/^\[(TITLE|SUBTITLE):/i.test(t)) {
        const m = t.match(/^\[(TITLE|SUBTITLE):\s*([\s\S]*?)\]$/i);
        groups.push({ type: m && m[1].toUpperCase() === 'TITLE' ? 'title' : 'subtitle', text: m ? m[2] : t });
        i++; continue;
      }
      if (/^\[DIAGRAM:/i.test(t)) {
        let spec = t;
        while (!/\]\s*$/.test(spec) && i + 1 < lines.length) { i++; spec += ' ' + lines[i].trim(); }
        groups.push({ type: 'diagram', spec: spec.replace(/^\[DIAGRAM:\s*/i, '').replace(/\]\s*$/, '').trim() });
        i++; continue;
      }
      if (/^\[IMAGE:/i.test(t)) {
        let desc = t;
        while (!/\]\s*$/.test(desc) && i + 1 < lines.length) { i++; desc += ' ' + lines[i].trim(); }
        groups.push({ type: 'image', desc: desc.replace(/^\[IMAGE:\s*/i, '').replace(/\]\s*$/, '').trim() });
        i++; continue;
      }
      // Lesson Plan markers: [[TITLE]] x, [[SECTION]] x, [[SUB]] x, [[BOX]]…[[/BOX]], [[CALLOUT:Label]]…[[/CALLOUT]]
      let mk = t.match(/^\[\[(TITLE|SECTION|SUB)\]\]\s*(.+)$/i);
      if (mk) {
        const kind = mk[1].toUpperCase();
        groups.push(kind === 'TITLE' ? { type: 'title', text: mk[2] } : { type: kind === 'SECTION' ? 'h2' : 'h3', text: mk[2] });
        i++; continue;
      }
      // "[Box]" on its own line (a concept card): the next line is its title, the lines
      // after it (up to a blank line) its body; drawn as a blue box, never printed as text.
      // "[BOX]" … "[/BOX]" (closed): everything up to "[/BOX]" is the card, blank lines included.
      if (/^\[box\]$/i.test(t)) {
        const body = [];
        i++;
        let close = -1;
        for (let j = i; j < lines.length; j++) { const u = lines[j].trim(); if (/^\[\/box\]$/i.test(u)) { close = j; break; } if (/^\[box\]$/i.test(u) || /^--\s*PAGE/i.test(u)) break; }
        if (close >= 0) {
          for (; i < close; i++) if (lines[i].trim()) body.push(lines[i].trim());
          i = close + 1;
        } else {
          while (i < lines.length && !lines[i].trim()) i++;
          while (i < lines.length && lines[i].trim() && !/^\[box\]$/i.test(lines[i].trim()) && !/^--\s*PAGE/i.test(lines[i].trim())) { body.push(lines[i].trim()); i++; }
        }
        if (body.length > 1) body[0] = body[0].replace(/^\*\*(.+)\*\*:?$/, '$1');
        if (body.length) groups.push({ type: 'box', card: true, color: 'blue', label: body.length > 1 ? body[0] : '', lines: body.length > 1 ? body.slice(1) : body });
        continue;
      }
      if (/^\[\/box\]$/i.test(t)) { i++; continue; } // a stray closing marker: not printed
      mk = t.match(/^\[\[(BOX|CALLOUT)(?::\s*(.*?))?\]\]$/i);
      if (mk) {
        const end = new RegExp(`^\\[\\[/${mk[1]}\\]\\]$`, 'i');
        const body = [];
        i++;
        while (i < lines.length && !end.test(lines[i].trim())) { if (lines[i].trim()) body.push(lines[i].trim()); i++; }
        i++;
        groups.push({ type: 'box', color: mk[1].toUpperCase() === 'BOX' ? 'blue' : 'green', label: mk[2] || '', lines: body });
        continue;
      }
      if (/^\[\[.*\]\]$/.test(t)) { i++; continue; } // other layout markers: not printed
      if (t.startsWith('|')) {
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(lines[i].trim()); i++; }
        groups.push({ type: 'table', rows });
        continue;
      }
      const g = [];
      while (i < lines.length) {
        const u = lines[i].trim();
        if (!u || /^--\s*PAGE/i.test(u) || /^\[(TITLE|SUBTITLE|IMAGE|DIAGRAM):/i.test(u) || /^\d+[.)]\s+\[(IMAGE|DIAGRAM):/i.test(u) || /^\[\[/.test(u) || u.startsWith('|')) break;
        g.push(u); i++;
      }
      groups.push({ type: 'text', lines: g });
    }

    // A document whose title is written as plain lines ("Worksheet" + the lesson name).
    const DOC_NAME = /^(worksheet|guided notes|exit ticket|answer key|lesson plan)\b.{0,40}$/i;
    {
      const fi = groups.findIndex(g => g.type !== 'page');
      const g0 = groups[fi];
      if (g0 && g0.type === 'text' && DOC_NAME.test(strip(g0.lines[0])) && !/answer key/i.test(g0.lines[0])) {
        const add = [{ type: 'title', text: strip(g0.lines[0]) }];
        let rest = g0.lines.slice(1);
        if (rest.length && rest[0].length <= 70 && !/[.?!]$/.test(rest[0]) && !/^\d+[.)]\s/.test(rest[0])) { add.push({ type: 'subtitle', text: strip(rest[0]) }); rest = rest.slice(1); }
        groups.splice(fi, 1, ...add, ...(rest.length ? [{ type: 'text', lines: rest }] : []));
      } else if (opts.title && !groups.some(g => g.type === 'title')) {
        const add = [{ type: 'title', text: opts.title }];
        if (opts.subtitle) add.push({ type: 'subtitle', text: opts.subtitle });
        groups.splice(Math.max(fi, 0), 0, ...add);
      }
    }
    if (opts.subtitle && type === 'lessonplan') {
      const ti = groups.findIndex(g => g.type === 'title');
      if (ti >= 0 && !(groups[ti + 1] && groups[ti + 1].type === 'subtitle')) groups.splice(ti + 1, 0, { type: 'subtitle', text: opts.subtitle });
    }

    // The blue tag names the document; the big title is the lesson's own name.
    const DOC_ONLY = /^(lesson guide|guided notes|worksheet|exit ticket|answer key|lesson plan)$/i;
    const KEY_TITLE = /^(lesson guide|guided notes|worksheet|exit ticket|lesson plan)\s*[—–:-]+\s*answer key$/i;
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      if (g.type !== 'title') continue;
      const t = strip(g.text);
      if (KEY_TITLE.test(t)) { g.text = 'Answer Key'; continue; }
      if (!DOC_ONLY.test(t)) continue;
      const nx = groups[gi + 1];
      if (nx && nx.type === 'subtitle' && !H2_NAMES.test(strip(nx.text).replace(/:$/, ''))) { g.text = nx.text; groups.splice(gi + 1, 1); }
      else if (opts.lessonName) g.text = opts.lessonName;
    }

    // "Step by step:" / "Helpful tips:" written on their own line before the list.
    for (let gi = 0; gi + 1 < groups.length; gi++) {
      const a = groups[gi], b = groups[gi + 1];
      if (a.type === 'text' && b.type === 'text' && a.lines.length === 1 && /:$/.test(strip(a.lines[0])) &&
          b.lines.every(l => /^(\d+[.)]|[-*•])\s+/.test(l))) {
        a.lines = a.lines.concat(b.lines); groups.splice(gi + 1, 1);
      }
    }
    // A [DIAGRAM] the code cannot draw goes to the image model as a literal description.
    groups.forEach((g, k) => { if (g.type === 'diagram' && !diagramHtml(g.spec)) groups[k] = { type: 'image', desc: `Math figure, black-on-white technical drawing. ${diagramText(g.spec)}` }; });

    // Consecutive "**Step 1: ...** text" paragraphs → one steps group.
    const STEP_RE = /^\*\*\s*Step\s+(\d+)\s*[.:]?\s*(.*?)\*\*\s*(.*)$/i;
    for (let gi = 0; gi < groups.length; gi++) {
      const isStep = g => g && g.type === 'text' && g.lines.every(l => STEP_RE.test(l));
      if (!isStep(groups[gi])) continue;
      let lines = groups[gi].lines.slice(), j = gi + 1;
      while (isStep(groups[j])) { lines = lines.concat(groups[j].lines); j++; }
      groups.splice(gi, j - gi, { type: 'steps', lines });
    }
    // "Try it" heading + the text after it (up to the next heading) → one group.
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      if (!(g.type === 'text' && /^try it:?$/i.test(strip(g.lines[0])))) continue;
      let lines = g.lines.slice(1), j = gi + 1;
      while (lines.length < 6 && groups[j] && groups[j].type === 'text' && !isHeadingLine(groups[j].lines[0])) { lines = lines.concat(groups[j].lines); j++; }
      if (!lines.length) continue;
      groups.splice(gi, j - gi, { type: 'tryit', head: strip(g.lines[0]).replace(/:$/, ''), lines });
    }
    // Story problems that get a decorative picture: the challenge and each example's first paragraph.
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi], prev = groups[gi - 1];
      if (g.type !== 'text' || isHeadingLine(g.lines[0]) || !prev) continue;
      const prevText = prev.type === 'subtitle' ? prev.text : prev.type === 'text' && prev.lines.length === 1 ? strip(prev.lines[0]) : '';
      // No decorative picture when the text already gives its own picture right after it.
      const ownPic = [groups[gi + 1], groups[gi + 2]].some(n => n && (n.type === 'image' || n.type === 'diagram'));
      if (decoOn && !ownPic && /^(the challenge|problem)\b|^example \d+/i.test(prevText) && /[a-z]{3}/i.test(g.lines[0]) && g.lines[0].length > 60) g.deco = true;
    }
    const listOf = (ls) => {
      const numbered = ls.every(l => /^\d+[.)]\s+/.test(l));
      const bullets = ls.every(l => /^[-*•]\s+/.test(l));
      if (!numbered && !bullets) return null;
      return { numbered, items: ls.map(l => l.replace(/^(\d+[.)]|[-*•])\s+/, '')) };
    };
    const listHtml = (lst) => {
      const tag = lst.numbered ? 'ol' : 'ul';
      return `<${tag} class="lg-list">${lst.items.map(it => `<li>${withLead(it)}</li>`).join('')}</${tag}>`;
    };
    const badgeHtml = (lst) => `<ol class="lg-badges">${lst.items.map((it, k) => `<li><span class="lg-badge">${k + 1}</span>${withLead(it)}</li>`).join('')}</ol>`;
    const lineHtml = l => /^[-*•]\s+/.test(l) ? `<p class="lg-bul">${withLead(l.replace(/^[-*•]\s+/, ''))}</p>`
      : OPT_RE.test(l) ? `<p class="lg-opt">${withLead(l)}</p>` : `<p>${withLead(l)}</p>`;
    const linesHtml = (ls) => `<div class="lg-lines">${ls.map(lineHtml).join('')}</div>`;
    // Numbered item (question / answer): the number hangs at the left, the rest is indented.
    const Q_RE = /^(\d+)[.)]\s+(.*)$/;
    const OPT_RE = /^([a-hA-H])[.)]\s+/;
    const isOptGroup = g => g && g.type === 'text' && g.lines.every(l => OPT_RE.test(l));
    const qHtml = (first, rest) => {
      const m = first.match(Q_RE);
      const head = m[2].trim() === BARE ? '' : `<p>${withLead(m[2])}</p>`;
      return `<div class="lg-q"><span class="lg-qn">${m[1]}</span><div class="lg-qb">${head}${rest.map(lineHtml).join('')}</div></div>`;
    };
    // Groups that belong to the item before them: its choices, its picture, a short follow-up text.
    let bareQ = false;
    const isPart = g => g && (isOptGroup(g) || g.type === 'image' || g.type === 'diagram' || g.type === 'table' ||
      (g.type === 'text' && !Q_RE.test(g.lines[0]) && !isHeadingLine(g.lines[0]) &&
        (bareQ || g.lines.length <= 8 && g.lines.every(l => /^[-*•]\s+/.test(l)) || g.lines.length <= 3 && g.lines.every(l => l.length < 90))));
    let section = '', studentPart = true;
    const spaceHere = () => (keyCopy && type === 'practice') || (studentPart || keyCopy) && (type === 'exitticket' || (type === 'notes' && /^try it/i.test(section)));

    let targetDone = false, titleSeen = false, afterTitle = false, lastQ = null;
    const groupSrc = g => g.type === 'text' || g.type === 'steps' ? g.lines.join('\n') : g.type === 'tryit' ? `${g.head}\n${g.lines.join('\n')}` : g.type === 'table' ? g.rows.join('\n')
      : g.type === 'image' ? `[IMAGE: ${g.desc}]` : g.type === 'diagram' ? `[DIAGRAM: ${g.spec}]` : g.type === 'title' ? `[TITLE: ${g.text}]` : g.type === 'subtitle' ? `[SUBTITLE: ${g.text}]`
      : g.type === 'h2' ? `[[SECTION]] ${g.text}` : g.type === 'h3' ? `[[SUB]] ${g.text}` : g.type === 'box' || g.type === 'vocab' ? g.lines.join('\n') : '';
    // Guided Notes: "**Term:** definition. Example: …" lines under Key Vocabulary → one table.
    const TERM_RE = /^\*\*([^*]{1,40}?):?\*\*:?\s+\S/;
    if (type === 'notes') {
      for (let gi = 0; gi < groups.length; gi++) {
        const h = groups[gi];
        const ht = h.type === 'subtitle' || h.type === 'h2' || h.type === 'h3' ? strip(h.text) : h.type === 'text' && h.lines.length === 1 ? strip(h.lines[0]) : '';
        if (!/^(key )?vocabulary:?$/i.test(ht)) continue;
        let j = gi + 1, rows = [];
        while (groups[j] && groups[j].type === 'text' && groups[j].lines.every(l => TERM_RE.test(l))) { rows = rows.concat(groups[j].lines); j++; }
        if (rows.length >= 2) groups.splice(gi + 1, j - gi - 1, { type: 'vocab', lines: rows });
      }
    }
    const hasNameLine = groups.some(g => g.type === 'text' && g.lines.some(l => /^name\b/i.test(strip(l))));

    // Guided Notes: the teacher's key is the same pages again with the answers written in the blanks.
    let keyCopy = false, tryAll = [], tryMap = {};
    FILL = null;
    if (type === 'notes') {
      const firstT = groups.findIndex(g => g.type === 'title');
      const ki = firstT < 0 ? -1 : groups.findIndex((g, k) => k > firstT && g.type === 'title' && /answer key/i.test(g.text));
      if (ki > 0) {
        let ke = groups.findIndex((g, k) => k > ki && g.type === 'title');
        if (ke < 0) ke = groups.length;
        const ans = {}, tries = [];
        let inTry = false;
        groups.slice(ki + 1, ke).map(groupSrc).join('\n').split('\n').forEach(raw => {
          const l = strip(raw);
          if (!l || /^--\s*PAGE/i.test(l)) return;
          const tm = l.match(/^try it\b\s*:?\s*(.*)$/i);
          if (tm) { inTry = true; if (tm[1]) tries.push(tm[1]); return; }
          if (inTry && /^[A-Z][^:]{0,40}:\s*\d+\.\s/.test(l)) inTry = false;
          if (inTry) { tries.push(l); return; }
          const re = /(?:^|[·:])\s*(\d+)\.\s+(.+?)(?=\s*·|\s*$|\.\s+[A-Z][^:·]{0,30}:)/g;
          let m;
          while ((m = re.exec(l))) { const n = +m[1]; if (!(n in ans)) ans[n] = m[2].trim().replace(/\.$/, ''); }
        });
        let nB = 0;
        const mark = s => s.replace(/_{4,}/g, () => `____⟦${++nB}⟧`);
        const copy = groups.slice(firstT, ki).map(g => {
          const c = { ...g, orig: g };
          ['head', 'text', 'label'].forEach(k => { if (typeof g[k] === 'string') c[k] = mark(g[k]); });
          ['lines', 'rows'].forEach(k => { if (Array.isArray(g[k])) c[k] = g[k].map(mark); });
          return c;
        });
        let ok = nB > 0;
        for (let n = 1; n <= nB && ok; n++) if (!ans[n]) ok = false;
        if (ok) {
          copy[0] = { type: 'title', text: 'Answer Key', keyCopy: true };
          copy.splice(1, 0, { type: 'subtitle', text: groups[firstT].text });
          groups.splice(ki, ke - ki, ...copy);
          FILL = ans;
          tryAll = tries;
          let cur = 0;
          tries.forEach(l => { const m = l.match(/^(\d+)[.)]\s+(.*)$/); if (m) { cur = +m[1]; tryMap[cur] = [m[2]]; } else (tryMap[cur] = tryMap[cur] || []).push(l); });
        } else {
          console.warn(`[diagramação] gabarito das Guided Notes: ${nB} lacunas, respostas ${Object.keys(ans).join(',')} — mantido como lista`);
        }
      }
    }
    // Worksheet (answers from its Answer Key text) and Exit Ticket (answers on its own key page):
    // the key is the student pages again, each item followed by its answer in red.
    let keyMode = false;
    // A Worksheet may also carry its answers pasted at the end, after an "Answer Key" line.
    const KEY_HEAD = g => g.type === 'title' || g.type === 'subtitle' ? /answer key/i.test(g.text)
      : g.type === 'text' && /^answer key:?$/i.test(strip(g.lines[0]));
    const pastedKey = type === 'practice' && groups.findIndex((g, k) => k > 0 && KEY_HEAD(g));
    if (!opts.noKey && (type === 'exitticket' || (type === 'practice' && (opts.keyText || pastedKey > 0)))) {
      const tFound = groups.findIndex(g => g.type === 'title');
      const firstT = Math.max(0, tFound);
      let ki = groups.length, keyLines = [];
      if (type === 'exitticket') {
        ki = tFound < 0 ? -1 : groups.findIndex((g, k) => k > firstT && g.type === 'title' && /answer key/i.test(g.text));
        if (ki > 0) keyLines = groups.slice(ki + 1).map(groupSrc).join('\n').split('\n');
      } else if (pastedKey > firstT) {
        ki = pastedKey;
        const kg = groups[ki];
        keyLines = (kg.type === 'text' ? kg.lines.slice(1) : []).concat(groups.slice(ki + 1).map(groupSrc).join('\n').split('\n'));
      } else keyLines = String(opts.keyText).replace(/\r/g, '').split('\n');
      const map = {}, tail = [];
      let cur = 0;
      for (const raw of keyLines) {
        const l = raw.trim();
        if (tail.length || /^next steps\b/i.test(strip(l))) { if (l) tail.push(l); continue; }
        if (!l || /^--\s*PAGE/i.test(l) || /^\[(TITLE|SUBTITLE|IMAGE|DIAGRAM)\b/i.test(l) || /^\[\[/.test(l)) continue;
        const m = l.match(/^\**(\d+)[.)]\**\s+(.*)$/);
        // A rubric written at the end of the answer goes on its own (grey) line.
        const parts = (m && +m[1] === cur + 1 ? m[2] : l).split(/\s+(?=\**(?:Rubric|Scoring)\b\**:)/);
        if (m && +m[1] === cur + 1) { cur = +m[1]; map[cur] = parts; }
        else if (cur) map[cur].push(...parts);
      }
      if (ki > 0 && cur > 0) {
        const isName = g => g.type === 'text' && g.lines.length === 1 && /^name:?$/i.test(strip(g.lines[0]));
        const copy = groups.slice(firstT, ki).filter(g => !isName(g)).map(g => ({ ...g, orig: g }));
        while (copy.length && copy[copy.length - 1].type === 'page') copy.pop();
        const head = [{ type: 'title', text: 'Answer Key', keyCopy: true }];
        if (tFound >= 0) { head.push({ type: 'subtitle', text: groups[firstT].text }); copy.shift(); }
        else if (opts.lessonName) head.push({ type: 'subtitle', text: opts.lessonName });
        groups.splice(ki, groups.length - ki, ...head, ...copy, ...(tail.length ? [{ type: 'text', lines: tail }] : []));
        tryMap = map;
        keyMode = true;
      }
    }
    // The answer itself (first line, and each "a) / b)" part) in red; the explanation after it in grey.
    const ansLine = (l, k) => {
      const t = l.replace(/^[-*•]\s+/, '• ');
      const listed = /:$/.test(strip(ls0)) && /^[-*•]\s+/.test(l);
      return k === 0 || listed || /^\**\(?[a-h]\)/i.test(strip(l)) || !keyMode ? `<p>${inline(t)}</p>` : `<p class="lg-ans-note">${inline(t)}</p>`;
    };
    let ls0 = '';
    const ansBlock = (ls, q) => { ls0 = ls[0] || ''; return { kind: 'ans', html: `<div class="lg-ans${q ? ' lg-ans-q' : ''}">${ls.map(ansLine).join('')}</div>` }; };

    const handleGroup = (g, gi) => {
      // Lesson Plan: phases run on one after another (a teacher reads it straight through);
      // the text's --PAGE-- marks only left each phase alone on a half-empty page.
      if (g.type === 'page') { if (type !== 'lessonplan' && type !== 'lesson') blocks.push({ kind: 'page' }); return; }
      if (g.type !== 'text' && g.type !== 'image' && g.type !== 'diagram' && !(g.type === 'table' && lastQ)) { lastQ = null; bareQ = false; }
      const wasAfterTitle = afterTitle;
      afterTitle = g.type === 'title';
      if (g.type === 'title') {
        if (blocks.some(b => b.kind !== 'page')) {
          const last = blocks[blocks.length - 1];
          if (last && last.kind === 'page') last.hard = true; else blocks.push({ kind: 'page', hard: true });
        }
        if (titleSeen && /answer key/i.test(g.text)) studentPart = false;
        if (g.keyCopy) { keyCopy = true; targetDone = false; }
        section = '';
      }
      if (g.type === 'title' && type === 'notes' && !titleSeen && !hasNameLine) {
        blocks.push({ kind: 'namerow', keepNext: true, html: `<div class="lg-namerow"><span>Name:<span class="lg-blank" style="width:250px"></span></span><span>Date:<span class="lg-blank" style="width:110px"></span></span><span>Period:<span class="lg-blank" style="width:60px"></span></span></div>` });
      }
      if (g.type === 'title' && titleSeen && !studentPart) { const pb = blocks[blocks.length - 1]; if (pb && pb.kind === 'page') pb.keyStart = true; }
      if (g.type === 'title') { titleSeen = true; blocks.push({ kind: 'title', html: `<h1 class="lg-title">${inline(g.text)}</h1>`, keepNext: true }); return; }
      if (g.type === 'subtitle') {
        // A real subtitle sits right under the title; any other [SUBTITLE] names a section.
        if (wasAfterTitle && !H2_NAMES.test(strip(g.text).replace(/:$/, ''))) blocks.push({ kind: 'subtitle', html: `<div class="lg-subtitle">${inline(g.text)}</div>`, keepNext: true });
        else { section = strip(g.text); blocks.push({ kind: 'lg-h2', html: `<h2 class="lg-h2">${inline(g.text)}</h2>`, keepNext: true }); }
        return;
      }
      if (g.type === 'h2') { section = strip(g.text); blocks.push({ kind: 'lg-h2', html: `<h2 class="lg-h2">${inline(g.text)}</h2>`, keepNext: true }); return; }
      if (g.type === 'h3') { blocks.push({ kind: 'lg-h3', html: `<h3 class="lg-h3">${inline(g.text)}</h3>`, keepNext: true }); return; }
      if (g.type === 'box') {
        const lab = g.label ? `<div class="lg-label">${inline(g.label)}</div>` : '';
        const bb = boxBlock(g.color, lab + linesHtml(g.lines), (g.label ? `<h3 class="lg-h3">${inline(g.label)}</h3>` : '') + linesHtml(g.lines));
        if (g.card) {
          bb.box = false; // concept cards are always boxed (not counted in the per-page box limit)
          // The cards of one "Key Concepts" set stay together (with their heading), so the
          // last card never ends up alone on a page of its own.
          const nx = groups[gi + 1];
          if (nx && nx.type === 'box' && nx.card) bb.keepNext = true;
          bb.card = true;
        }
        blocks.push(bb);
        return;
      }
      if (g.type === 'steps') {
        const items = g.lines.map(l => { const m = l.match(STEP_RE); return (m[2] ? `<strong>${inline(m[2])}</strong> ` : '') + inline(m[3]); });
        const plain = `<div class="lg-lines">${g.lines.map(l => `<p>${withLead(l)}</p>`).join('')}</div>`;
        if (items.length >= 4) blocks.push(boxBlock('blue', `<ol class="lg-badges">${items.map((it, k) => `<li><span class="lg-badge">${k + 1}</span>${it}</li>`).join('')}</ol>`, plain));
        else blocks.push({ kind: 'text', html: plain });
        return;
      }
      if (g.type === 'tryit') {
        const inner = `<div class="lg-label">${inline(g.head)}</div>${linesHtml(g.lines)}`;
        const bx = boxBlock('green', inner, `<h3 class="lg-h3">${inline(g.head)}</h3>${linesHtml(g.lines)}`);
        blocks.push(bx);
        if (type === 'notes' && keyCopy && tryAll.length) { bx.keepNext = true; blocks.push(ansBlock(tryAll, false)); }
        else if (type === 'notes' && studentPart) { bx.keepNext = true; blocks.push({ kind: 'space', html: `<div class="lg-space" style="height:${SPACE_OPEN}px"></div>` }); }
        return;
      }
      if (g.type === 'image' || g.type === 'diagram') {
        const prevB = blocks[blocks.length - 1];
        if (!lastQ && prevB && prevB.kind !== 'page' && prevB.kind !== 'title') prevB.keepNext = true;
        // The answer-key copy shows the same picture as the student page (drawn once).
        // …and with the short lines right after it that read from it (a list, a sentence or two).
        const nx = groups[gi + 1];
        const follows = !lastQ && nx && nx.type === 'text' && !isHeadingLine(nx.lines[0]) && !Q_RE.test(nx.lines[0]) && nx.lines.length <= 4;
        if (g.type === 'diagram') { blocks.push({ kind: 'diagram', html: diagramHtml(g.spec), qpart: !!lastQ, keepNext: follows || undefined }); return; }
        const fn = g.orig && g.orig.figN != null ? g.orig.figN : figN++;
        g.figN = fn;
        blocks.push({ kind: 'fig', fig: { n: fn, desc: g.desc }, html: `<div class="lg-fig${qMode || type === 'notes' ? ' lg-fig-sm' : ''}"><div class="lg-figslot" data-fig="${fn}"></div></div>`, qpart: !!lastQ, keepNext: follows || undefined });
        return;
      }
      // A table inside an item (its data) belongs to the item: the parts after it stay with it.
      if (g.type === 'table') { blocks.push({ kind: 'table', html: tableHtml(g.rows), qpart: !!lastQ || undefined }); return; }
      if (g.type === 'vocab') {
        const rows = g.lines.map(l => {
          const m = l.match(/^\*\*([^*]+?):?\*\*:?\s*(.*)$/);
          let def = m[2], ex = '';
          const e = def.match(/^(.*?)\s*Examples?:\s*(.*)$/i);
          if (e) { def = e[1]; ex = e[2]; }
          return { term: m[1].replace(/:$/, ''), def, ex };
        });
        const hasEx = rows.some(r => r.ex);
        const head = `<tr><th style="width:${hasEx ? 22 : 28}%">Term</th><th>Definition</th>${hasEx ? '<th style="width:30%">Example</th>' : ''}</tr>`;
        const body = rows.map(r => `<tr><td class="lg-term">${inline(r.term)}</td><td>${inline(r.def)}</td>${hasEx ? `<td>${inline(r.ex)}</td>` : ''}</tr>`).join('');
        blocks.push({ kind: 'vocab', html: `<table class="lg-vocab"><tbody>${head}${body}</tbody></table>` });
        return;
      }

      // Text group
      let ls = g.lines.slice();
      // "Name:" on a student handout → label with a writing line.
      if (ls.length === 1 && /^name:?$/i.test(strip(ls[0]))) {
        blocks.push({ kind: 'text', html: `<div class="lg-name">Name: <span class="lg-blank"></span></div>` });
        return;
      }
      // Choices / follow-up lines of the numbered item just above.
      if (lastQ && isPart(g) && !isHeadingLine(ls[0])) {
        blocks.push({ kind: 'qpart', qpart: true, mc: isOptGroup(g), html: `<div class="lg-part">${linesHtml(ls)}</div>` });
        return;
      }
      lastQ = null; bareQ = false;
      // Numbered items: one block per item, its number kept.
      const allNum = ls.every(l => Q_RE.test(l));
      if (Q_RE.test(ls[0]) && (!allNum || ls.length === 1 || qMode)) {
        const items = [];
        ls.forEach(l => { if (Q_RE.test(l) && (allNum || !items.length)) items.push([l]); else items[items.length - 1].push(l); });
        items.forEach((it, k) => {
          const q = { kind: 'q', html: qHtml(it[0], it.slice(1)), space: spaceHere(), mc: it.slice(1).some(l => OPT_RE.test(l)), num: +it[0].match(Q_RE)[1], keyCopy };
          bareQ = it.length === 1 && it[0].match(Q_RE)[2].trim() === BARE;
          blocks.push(q);
          lastQ = q;
        });
        if (isPart(groups[gi + 1])) lastQ.keepNext = true;
        return;
      }
      // Leading heading line (with more lines after it, or a short line before a table/list/image)
      while (ls.length && isHeadingLine(ls[0])) {
        const h = strip(ls[0]);
        const following = ls.length > 1 ? ls.slice(1) : null;
        const nextGroup = groups[gi + 1];
        const isSection = H2_NAMES.test(h.replace(/:$/, ''));
        const isLabel = /:$/.test(h) && !isSection;
        // "Step by step:" + 4+ steps, "Helpful tips:" + list → one box with its label inside
        if (isLabel && following) {
          const lst = listOf(following);
          if (lst && lst.numbered && lst.items.length >= 4) {
            blocks.push(boxBlock('blue', `<div class="lg-label">${inline(h)}</div>${badgeHtml(lst)}`, `<div class="lg-label">${inline(h)}</div>${listHtml(lst)}`));
            ls = []; break;
          }
          if (lst && /^helpful tips?:$/i.test(h)) {
            blocks.push(boxBlock('green', `<div class="lg-label">${inline(h)}</div>${badgeHtml(lst)}`, `<div class="lg-label">${inline(h)}</div>${listHtml(lst)}`));
            ls = []; break;
          }
        }
        if (!following && !nextGroup) break; // a lone last line: plain text
        let cls;
        if (isLabel) cls = 'lg-label';
        else if (isSection) cls = 'lg-h2';
        else if (!following && nextGroup && nextGroup.type === 'table') cls = 'lg-label';
        else cls = 'lg-h3';
        const tag = cls === 'lg-h2' ? 'h2' : cls === 'lg-h3' ? 'h3' : 'div';
        blocks.push({ kind: cls, html: `<${tag} class="${cls}">${inline(h)}</${tag}>`, keepNext: true });
        ls = ls.slice(1);
        if (cls === 'lg-label') break;
      }
      if (!ls.length) return;

      const lst = listOf(ls);
      if (lst) {
        if (lst.numbered && lst.items.length >= 4) blocks.push(boxBlock('blue', badgeHtml(lst), listHtml(lst)));
        // Lesson Plan: a long bullet list may continue on the next page, one bullet at a
        // time (its heading stays with the first bullet), so no half page is left empty.
        else if (type === 'lessonplan' && !lst.numbered && lst.items.length >= 3) {
          lst.items.forEach((it, k) => blocks.push({ kind: 'list', html: `<ul class="lg-list lg-split${k === lst.items.length - 1 ? ' lg-split-end' : ''}"><li>${withLead(it)}</li></ul>` }));
        }
        else blocks.push({ kind: 'list', html: listHtml(lst) });
        return;
      }

      // Special one-line elements that are always boxed (when the page allows).
      const out = [];
      let buf = [];
      const flush = () => { if (buf.length) { out.push({ kind: 'text', html: linesHtml(buf) }); buf = []; } };
      for (const l of ls) {
        const s = strip(l);
        if (!targetDone && /^(learning target:\s*)?i can\b/i.test(s)) {
          targetDone = true;
          flush(); out.push(boxBlock('blue', `<p>${withLead(l)}</p>`, `<p class="lg-lead">${inline(l)}</p>`));
        } else if (/^essential question:/i.test(s)) {
          flush(); out.push(boxBlock('green', `<p>${withLead(l)}</p>`, `<p>${withLead(l)}</p>`));
        } else if (/^key idea:/i.test(s)) {
          flush(); out.push(boxBlock('blue', `<p>${withLead(l)}</p>`, `<p>${withLead(l)}</p>`));
        } else {
          buf.push(l);
        }
      }
      flush();
      if (g.deco && out.length && out[0].kind === 'text') {
        const scene = g.lines.join(' ');
        const lk = DECO_LOOKS[(lookSeed + decoK++ * 3) % DECO_LOOKS.length];
        const look = lk.replace(/-[lr]$/, ''), side = /-l$/.test(lk) ? ' lg-deco-l' : '';
        const n = figN++;
        if (look === 'banner') {
          // Wide picture under the problem text (the text keeps the whole width).
          out[0].keepNext = true;
          blocks.push(out[0], { kind: 'deco', deco: { n, scene, look },
            html: `<div class="lg-deco lg-deco-wide"><div class="lg-figslot" data-fig="${n}"></div></div>` }, ...out.slice(1));
          return;
        }
        blocks.push({ kind: 'deco', deco: { n, scene, look }, keepNext: true,
          html: `<div class="lg-deco${side} lg-look-${look}"><div class="lg-figslot" data-fig="${n}"></div></div>` });
      }
      blocks.push(...out);
    };
    for (let gi = 0; gi < groups.length; gi++) {
      const before = blocks.length;
      handleGroup(groups[gi], gi);
      for (let b = before; b < blocks.length; b++) if (blocks[b].kind !== 'page') blocks[b].src = groupSrc(groups[gi]);
      // A part keeps the chain going when another part follows.
      const last = blocks[blocks.length - 1];
      if (last && last.qpart && isPart(groups[gi + 1]) && lastQ) last.keepNext = true;
      // A short problem right before its numbered solution steps stays on the same page as them.
      const g = groups[gi], nx = groups[gi + 1];
      if (last && blocks.length > before && g.type === 'text' && nx && (nx.type === 'steps' || nx.type === 'text' && nx.lines.length >= 2 && nx.lines.every(l => /^\d+[.)]\s/.test(l))) && !g.lines.every(l => /^\d+[.)]\s/.test(l)) && g.lines.join(' ').length <= 300) last.keepNext = true;
      // A worked solution and its "Result:" line stay on the same page.
      if (last && blocks.length > before && type === 'lesson' && g.type === 'text' && nx && nx.type === 'text' && /^result\b/i.test(strip(nx.lines[0])) && g.lines.join(' ').length <= 400) last.keepNext = true;
    }
    // Answer space after each item of a student handout (exit ticket, notes Try It): kept with the item.
    let keyQs = 0, keyMiss = false;
    for (let b = 0; b < blocks.length; b++) {
      if (blocks[b].kind !== 'q' || !blocks[b].space) continue;
      if (keyMode && blocks[b].keyCopy) { keyQs++; if (!tryMap[blocks[b].num]) { keyMiss = true; continue; } }
      let j = b, mc = blocks[b].mc;
      while (blocks[j + 1] && blocks[j + 1].qpart && (blocks[j].keepNext || j === b)) { j++; if (blocks[j].mc) mc = true; }
      for (let x = b; x <= j; x++) blocks[x].keepNext = true;
      const a = blocks[b].keyCopy && tryMap[blocks[b].num];
      blocks.splice(j + 1, 0, a ? { ...ansBlock(a, true), src: blocks[b].src }
        : { kind: 'space', html: `<div class="lg-space" style="height:${mc ? SPACE_MC : SPACE_OPEN}px"></div>`, src: blocks[b].src });
    }
    if (type === 'notes') {
      const ks = blocks.findIndex(b => b.keyStart);
      const at = ks >= 0 ? ks : blocks.length;
      blocks.splice(at, 0, { kind: 'mynotes', optional: true, html: `<div class="lg-mynotes"><div class="lg-label">My Notes &amp; Questions</div><div class="lg-rules"></div></div>` });
    }
    FILL = null;
    // Answers that don't match the items one to one: no copy (the key stays as it was written).
    if (keyMode && (keyMiss || keyQs !== Object.keys(tryMap).length)) {
      console.warn(`[diagramação] gabarito (${type}): ${keyQs} itens, respostas ${Object.keys(tryMap).join(',')} — cópia preenchida não montada`);
      return parse(text, { ...opts, noKey: true });
    }
    blocks.keyMerged = keyMode;
    blocks.flowSplit = type === 'lesson';
    return blocks;
  }

  function boxBlock(color, inner, plainInner) {
    return { kind: 'box', box: true, html: `<div class="lg-box ${color}">${inner}</div>`, plainHtml: `<div class="lg-plain">${plainInner}</div>` };
  }

  function tableHtml(rows) {
    const cells = rows
      .map(r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
      .filter(r => !r.every(c => /^:?-{2,}:?$/.test(c)));
    if (!cells.length) return '';
    const anyNumeric = cells.some(r => r.slice(1).some(isNumericCell));
    const rowHead = anyNumeric && cells.every(r => r[0] && !isNumericCell(r[0]));
    const headRow = cells.length > 1 && cells[0].every(c => !isNumericCell(c)) && cells.slice(1).some(r => r.some(isNumericCell));
    const body = cells.map((r, ri) => {
      const isHead = headRow && ri === 0;
      return `<tr${isHead ? ' class="lg-headrow"' : ''}>${r.map((c, ci) => `<td${!isHead && rowHead && ci === 0 ? ' class="lg-rowhead"' : ''}>${inline(c)}</td>`).join('')}</tr>`;
    }).join('');
    return `<div class="lg-tablewrap"><table class="lg-table"><tbody>${body}</tbody></table></div>`;
  }

  // ── Split blocks into pages by measuring them in the real browser ────────
  let _measureHost = null;
  function measureHost() {
    if (_measureHost) return _measureHost;
    // A newer copy of this code (loaded without reloading the page) replaces the older one's styles.
    document.querySelectorAll('style[data-lg-layout], div[data-lg-layout]').forEach(n => n.remove());
    const st = document.createElement('style');
    st.dataset.lgLayout = '1';
    st.textContent = fontFaceCss('/fonts/NunitoSans-latin.woff2', '/fonts/NunitoSans-latin-italic.woff2') + CSS;
    document.head.appendChild(st);
    _measureHost = document.createElement('div');
    _measureHost.dataset.lgLayout = '1';
    _measureHost.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;';
    document.body.appendChild(_measureHost);
    return _measureHost;
  }

  function el(html) {
    const d = document.createElement('div');
    d.className = 'lg-block';
    d.innerHTML = html;
    return d;
  }

  async function paginate(blocks) {
    measureHost();
    await document.fonts.load("15px 'Nunito Sans'");
    await document.fonts.load("800 15px 'Nunito Sans'");
    let pages = layoutOnce(blocks, SOFT_BREAK_FILL);
    // A nearly empty last page: lay out again, honoring fewer of the text's page breaks.
    if (pages.length > 1 && pages[pages.length - 1].offsetHeight < CONTENT_H * 0.3) {
      const tight = layoutOnce(blocks, 0.9);
      if (tight.length < pages.length) { pages.forEach(p => p.remove()); pages = tight; }
      else tight.forEach(p => p.remove());
    }
    // Still a nearly empty last page: try once with slightly less space between blocks.
    if (pages.length > 1 && pages[pages.length - 1].offsetHeight < CONTENT_H * 0.3) {
      const tight = layoutOnce(blocks, 0.9, true);
      if (tight.length < pages.length) { pages.forEach(p => p.remove()); pages = tight; }
      else tight.forEach(p => p.remove());
    }
    return pages.map(p => {
      // Safety net: a single block taller than a page is shrunk to fit.
      const ph = p.offsetHeight;
      const zoom = ph > CONTENT_H ? CONTENT_H / ph : 1;
      const figs = [...p.querySelectorAll('[data-fig]')].map(n => +n.dataset.fig);
      const srcs = [];
      [...p.children].forEach(n => { if (n._src && srcs[srcs.length - 1] !== n._src) srcs.push(n._src); });
      const h = p.querySelector('h1,h2,h3');
      return { node: p, zoom, figs, src: srcs.join('\n\n'), heading: h ? h.textContent.trim() : '' };
    });
  }

  function layoutOnce(blocks, softFill, tightGaps = false) {
    const host = measureHost();
    const pages = [];
    let cur = null;
    const newPage = () => {
      cur = document.createElement('div');
      cur.className = 'lg-content' + (tightGaps ? ' lg-tight' : '');
      host.appendChild(cur);
      pages.push(cur);
    };
    newPage();
    const fits = () => cur.offsetHeight <= CONTENT_H;
    const markFirst = page => {
      const f = page.firstElementChild?.firstElementChild;
      if (f) f.classList.add('lg-first');
    };
    const decoTotal = () => pages.reduce((a, p) => a + p.querySelectorAll('.lg-deco').length, 0);

    let k = 0;
    while (k < blocks.length) {
      const b = blocks[k];
      if (b.kind === 'page') {
        if (cur.childElementCount && (b.hard || cur.offsetHeight > CONTENT_H * softFill)) newPage();
        k++; continue;
      }
      // A unit = this block plus the blocks it must stay with (headings keep with the next block).
      const unit = [b];
      let j = k;
      while (blocks[j] && blocks[j].keepNext && blocks[j + 1] && blocks[j + 1].kind !== 'page') { unit.push(blocks[j + 1]); j++; }
      const place = (page, list = unit) => {
        let boxes = page.querySelectorAll('.lg-box').length;
        const nodes = [];
        list.forEach(u => {
          // Decorative picture: one per page, MAX_DECO per document.
          if (u.deco && (page.querySelector('.lg-deco') || decoTotal() >= MAX_DECO)) return;
          let html = u.html;
          if (u.box) { if (boxes >= MAX_BOXES_PER_PAGE) html = u.plainHtml; else boxes++; }
          const node = el(html);
          node._src = u.src || '';
          page.appendChild(node);
          nodes.push(node);
        });
        return nodes;
      };
      let nodes = place(cur);
      markFirst(cur);
      // A content figure that almost fits is drawn a little smaller (down to 55%) instead of moving.
      if (!fits() && cur.childElementCount > nodes.length) {
        const slot = nodes.map(n => n.querySelector('.lg-fig .lg-figslot')).find(Boolean);
        if (slot) {
          const h = slot.offsetHeight, nh = h - (cur.offsetHeight - CONTENT_H) - 2;
          if (nh >= h * 0.55) { slot.style.height = nh + 'px'; slot.style.width = Math.round(slot.offsetWidth * nh / h) + 'px'; }
        }
      }
      // An answer space at the bottom of the page that almost fits is made shorter (down to 55%)
      // instead of sending its item to the next page.
      if (!fits() && cur.childElementCount > nodes.length) {
        const last = nodes[nodes.length - 1];
        const sp = last && (last.classList.contains('lg-space') ? last : last.querySelector('.lg-space'));
        if (sp) {
          const h = sp.offsetHeight, nh = h - (cur.offsetHeight - CONTENT_H) - 2;
          if (nh >= h * 0.55) sp.style.height = nh + 'px';
        }
      }
      // Optional box (My Notes): fewer writing lines when the page is nearly full, left out below 2 lines.
      if (!fits() && unit.every(u => u.optional)) {
        const r = nodes.map(n => n.querySelector('.lg-rules')).find(Boolean);
        if (r) { const nh = Math.floor((r.offsetHeight - (cur.offsetHeight - CONTENT_H)) / 32) * 32; if (nh >= 64) r.style.height = nh + 'px'; }
        if (!fits()) nodes.forEach(n => n.remove());
        k = j + 1; continue;
      }
      if (!fits() && cur.childElementCount > nodes.length) {
        nodes.forEach(n => n.querySelectorAll('.lg-figslot').forEach(sl => { sl.style.height = ''; sl.style.width = ''; }));
        nodes.forEach(n => n.remove());
        // Flowing documents: a long chain that would leave much of this page empty is cut at a
        // safe point (never right after a heading, a picture or a lead-in line, never leaving one card alone).
        if (blocks.flowSplit && unit.length > 1 && CONTENT_H - cur.offsetHeight > CONTENT_H * 0.2) {
          const safeCut = m => {
            const a = unit[m - 1], b2 = unit[m];
            if (/^(lg-h2|lg-h3|title|subtitle|deco)$/.test(a.kind) || /:\s*(<\/[^>]+>\s*)*$/.test(a.html.replace(/<\/div>\s*$/, '').trim())) return false;
            if (!unit.slice(0, m).some(u => !/^(lg-h2|lg-h3|title|subtitle|deco)$/.test(u.kind))) return false;
            if (b2.kind === 'deco') return false;
            if (a.card && b2.card) { let c = 0; for (let x = m; x < unit.length && unit[x].card; x++) c++; if (c < 2) return false; }
            return true;
          };
          let cut = 0;
          for (let m = unit.length - 1; m >= 1 && !cut; m--) {
            if (!safeCut(m)) continue;
            const part = place(cur, unit.slice(0, m));
            if (fits()) cut = m; else part.forEach(n => n.remove());
          }
          if (cut) { markFirst(cur); k += cut; continue; }
        }
        newPage();
        nodes = place(cur);
        markFirst(cur);
      }
      k = j + 1;
    }
    if (!cur.childElementCount && pages.length > 1) { pages.pop(); cur.remove(); }
    return pages;
  }

  // ── Render one page to a PNG data URL (SVG foreignObject → canvas) ──────
  let _fontCssEmbedded = null;
  async function embeddedFontCss() {
    if (_fontCssEmbedded) return _fontCssEmbedded;
    const toData = async url => {
      const blob = await fetch(url).then(r => { if (!r.ok) throw new Error('fonte não carregou'); return r.blob(); });
      return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
    };
    const [n, it] = await Promise.all([toData('/fonts/NunitoSans-latin.woff2'), toData('/fonts/NunitoSans-latin-italic.woff2')]);
    _fontCssEmbedded = fontFaceCss(n, it);
    return _fontCssEmbedded;
  }
  function fontFaceCss(normalUrl, italicUrl) {
    return `@font-face{font-family:'Nunito Sans';font-style:normal;font-weight:400 800;src:url(${normalUrl}) format('woff2')}` +
           `@font-face{font-family:'Nunito Sans';font-style:italic;font-weight:400 800;src:url(${italicUrl}) format('woff2')}`;
  }

  // figUrls: { [figN]: dataUrl } — pictures already generated for this page.
  // Wavy line texture for the page margin (tile repeated across the page).
  const WAVES = 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="44" viewBox="0 0 160 44">` +
    `<path d="M0 11 C 20 1, 60 1, 80 11 S 140 21, 160 11" fill="none" stroke="${WAVE}" stroke-opacity="0.75" stroke-width="2.2"/>` +
    `<path d="M0 33 C 20 23, 60 23, 80 33 S 140 43, 160 33" fill="none" stroke="${WAVE}" stroke-opacity="0.45" stroke-width="1.6"/></svg>`);

  function frameHtml(frame) {
    const f = frame || {};
    const pw = PAGE_W - PANEL.left - PANEL.right, ph = PAGE_H - PANEL.top - PANEL.bottom;
    const tabH = 28, tabTop = Math.round(PANEL.top + PANEL.border / 2 - tabH / 2), whiteTop = PANEL.top + PANEL.radius;
    // White left column between the panel's two left curves (green around both curves).
    return `<div style="position:absolute;left:0;top:${whiteTop}px;width:${PANEL.left + PANEL.radius}px;height:${PAGE_H - PANEL.bottom - PANEL.radius - whiteTop}px;background:#fff;"></div>` +
      `<div style="position:absolute;left:${PANEL.left}px;top:${PANEL.top}px;width:${pw}px;height:${ph}px;background:#fff;` +
        `border-left:${PANEL.border}px solid ${BLUE};border-top:${PANEL.border}px solid ${BLUE};border-bottom:${PANEL.border}px solid ${BLUE};` +
        `border-top-left-radius:${PANEL.radius}px;border-bottom-left-radius:${PANEL.radius}px;box-sizing:border-box;"></div>` +
      (f.tab ? `<div style="position:absolute;left:${PANEL.left + PANEL.radius + 8}px;top:${tabTop}px;height:${tabH}px;padding:0 22px;background:${BLUE};` +
        `border-radius:14px;color:#fff;font-family:'Nunito Sans',sans-serif;font-weight:800;font-size:17px;letter-spacing:0.3px;` +
        `line-height:${tabH}px;white-space:nowrap;">${f.tab.split(/\s*\|\s*/).map(esc).join('<span style="display:inline-block;width:1.5px;height:15px;background:#fff;vertical-align:-2px;margin:0 9px;"></span>')}</div>` : '') +
      // The standard code keeps its own letters (6.RP.A.3.a, not 6.RP.A.3.A); the rest is upper case.
      `<div style="position:absolute;left:${PANEL.left + 6}px;right:40px;top:${PAGE_H - PANEL.bottom + 16}px;height:30px;` +
        `display:flex;align-items:center;gap:14px;font-family:'Nunito Sans',sans-serif;">` +
        (f.pageNum ? `<span style="font-size:22px;font-weight:900;color:#1f2937;min-width:22px;">${esc(f.pageNum)}</span>` : '') +
        (f.footLead ? `<span style="font-size:12.5px;font-weight:900;color:${BLUE};letter-spacing:0.6px;text-transform:uppercase;">${esc(f.footLead)}</span>` : '') +
        (f.footLead && f.footText ? `<span style="width:1.5px;height:16px;background:#6b7280;"></span>` : '') +
        (f.footText ? `<span style="font-size:12.5px;font-weight:700;color:#374151;letter-spacing:0.5px;text-transform:uppercase;">${esc(f.footText).replace(/\b(\d+\.[A-Za-z]+(?:\.[A-Za-z0-9]+)+)/g, '<span style="text-transform:none">$1</span>')}</span>` : '') +
      `</div>`;
  }

  // frame: { tab, pageNum, footLead, footText } — drawn by code, no header/footer overlay afterwards.
  async function renderPage(page, figUrls, { scale = 8 / 3, frame = null } = {}) {
    const fontCss = await embeddedFontCss();
    const clone = page.node.cloneNode(true);
    clone.querySelectorAll('[data-fig]').forEach(slot => {
      const url = figUrls && figUrls[slot.dataset.fig];
      if (!url) return;
      const img = document.createElement('img');
      img.setAttribute('src', url);
      if (slot.parentNode && slot.parentNode.classList && slot.parentNode.classList.contains('lg-fig')) {
        img.setAttribute('class', 'lg-fitimg');
        if (slot.style.height) img.setAttribute('style', `max-height:${slot.style.height};max-width:${slot.style.width}`);
      }
      slot.replaceWith(img);
    });
    const xhtml = new XMLSerializer().serializeToString(clone);
    const W = Math.round(PAGE_W * scale), H = Math.round(PAGE_H * scale);
    const z = page.zoom;
    const th = theme(page.type);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
      `<foreignObject x="0" y="0" width="${W}" height="${H}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${PAGE_W}px;height:${PAGE_H}px;background:${th.bg} url(&quot;${WAVES}&quot;) repeat;position:relative;overflow:hidden;transform:scale(${scale});transform-origin:0 0;">` +
      `<style>${fontCss}${CSS}</style>` + frameHtml(frame) +
      `<div style="position:absolute;left:${CONTENT_LEFT}px;top:${CONTENT_TOP}px;width:${CONTENT_W}px;--acc:${th.acc};${z < 1 ? `transform:scale(${z});transform-origin:0 0;width:${CONTENT_W / z}px;` : ''}">${xhtml}</div>` +
      `</div></foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    // The browser sometimes paints the SVG a moment after decode(): draw,
    // and if the page came out blank, wait and draw again.
    for (let attempt = 0; attempt < 8; attempt++) {
      await new Promise(r => setTimeout(r, attempt === 0 ? 40 : 150 * attempt));
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      if (!isBlank(img)) return cv.toDataURL('image/png');
    }
    throw new Error('a página diagramada saiu em branco');
  }

  function isBlank(img) {
    const c = document.createElement('canvas');
    c.width = 102; c.height = 132;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 102, 132);
    x.drawImage(img, 0, 0, 102, 132);
    const d = x.getImageData(0, 0, 102, 132).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) return false;
    return true;
  }

  function release(pages) { pages.forEach(p => p.node.remove()); }

  window.CodeLayout = {
    parse, paginate, renderPage, release, diagramsToImages,
    FIG_ASPECT: '3:2', FIG_W, FIG_H, PAGE_W, PAGE_H,
  };
})();
