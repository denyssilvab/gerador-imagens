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
.lg-list{margin:0;padding-left:26px;display:flow-root}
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
.lg-dgpair{display:flex;gap:18px;justify-content:center;margin:4px 0}
.lg-dgcell{flex:1 1 0;min-width:0}
.lg-dglab{font-weight:700;margin-bottom:2px}
.lg-dgsvg svg{display:block;width:100%;height:auto}
.lg-ld{border-collapse:collapse;display:inline-table;margin:4px auto;font-size:17px;font-variant-numeric:tabular-nums;line-height:1.38}
.lg-ld td{width:15px;min-width:15px;padding:0 1.5px;text-align:center;position:relative;white-space:nowrap}
.lg-ld td.lg-ld-pt{width:5px;min-width:5px;padding:0}
.lg-ld td.lg-ld-dvs{width:auto;text-align:right;padding-right:7px}
.lg-ld td.lg-ld-r{width:auto;text-align:left;padding-left:10px}
.lg-ld td.lg-ld-top{border-top:2px solid #1f2937}
.lg-ld td.lg-ld-brk{border-left:2px solid #1f2937;border-top-left-radius:14px}
.lg-ld td.lg-ld-ul{border-bottom:1.6px solid #1f2937}
.lg-ld td.lg-ld-q{color:inherit}
.lg-ld .lg-ld-m{position:absolute;left:-10px;top:0}
.lg-pv td{min-width:44px;font-size:17px;font-variant-numeric:tabular-nums}
.lg-pv td.lg-pv-pt{min-width:14px;padding:6px 2px;font-weight:800}
.lg-pv td.lg-pv-op{border:none;background:none;min-width:22px;padding:6px 4px;font-weight:800}
.lg-pv tr.lg-pv-sum td{border-top:3px solid #1f2937}
.lg-pv td .lg-pv-z{display:inline-block;min-width:16px;border:1.5px dashed #6b7280;border-radius:4px;color:#6b7280;padding:0 3px;line-height:1.2}
.lg-pv tr.lg-pv-carry td{font-size:12px;color:#6b7280;border-top:none;border-left:none;border-right:none;padding:0 4px;height:14px}
.lg-pre{font-family:Menlo,Consolas,monospace;font-size:14px;line-height:1.35;white-space:pre;margin:4px 0}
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
      // Single asterisks: a label like "*Result:*" prints bold, like "**Result:**"; other words in italics.
      .replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]{0,80}?[^\s*])\*(?![*\w])/g, (m, pre, t) => /:$/.test(t) ? `${pre}<strong>${t}</strong>` : `${pre}<em>${t}</em>`)
      // A hyphen used as a minus sign ("-16 < -9", "-$45", "|-282|") prints as the true minus sign −.
      .replace(/(^|[\s(\[|=,:;\/{>])-(?=\$?\.?\d)/g, '$1−')
      // …and so does a hyphen between two numbers in a calculation ("20 - 3", "(−6)(20) - (−6)(3)").
      .replace(/([\d)\]²³]|(?<![A-Za-z])[a-z])\s-\s(?=[$\d(\[−]|[a-z](?![A-Za-z]))/g, '$1 − ')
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
    // "**Case 2:** A percent that is not 10%" — a numbered case/example name, like "Case 1: …" above it.
    if (/^\**\s*(example|case)\s*\d+\s*[:.]?\s*\**\s*[^.?!]{1,60}$/i.test(line.trim()) && strip(line).length <= 64) return true;
    if (/_{3,}/.test(line)) return false; // a line with a blank to fill is a sentence, never a heading
    if (/^\*\*[^*]+\*\*\s*\S/.test(line.trim())) return false; // "**Lead.** text" is a paragraph
    const t = strip(line);
    if (/^\*\*[^*]+\*\*$/.test(line.trim()) && t.length <= 64) return true; // a bold line on its own is a heading
    if (!t || t.length > 64) return false;
    if (/^(\d+\.|[a-hA-H][.)]|-|\*|•|\|)\s/.test(t)) return false; // a list line or a choice ("A. 6 feet")
    // Only numbers and signs ("10%   25%   50%", "3/4, 5/8"): choices or values, never a heading.
    if (!/[A-Za-z]{2,}/.test(t)) return false;
    if (/^example \d+/i.test(t)) return true;
    if (/:\s+\S/.test(t) && /\d/.test(t.slice(t.indexOf(':') + 1))) return false; // "Label: 1. unit · 2. …" is a line of text
    if (/[.?!]["”')]*$/.test(t)) return false;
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
  const dgSvg = (h, body, w = DG_W) => `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${Math.ceil(h)}" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}">${body}</svg>`;
  const dgSplit = spec => spec.split('|').map(p => p.trim());
  // A colon between digits (6:00 p.m.) is part of the row's label, not the label's end.
  const dgRow = p => { const m = p.match(/^((?:[^:]|(?<=\d):(?=\d\d))+):\s*(.*)$/); return m ? { label: m[1].trim(), rest: m[2] } : null; };
  const dgList = s => s.split(',').map(x => x.trim());

  // ── More figures: statistics, coordinate plane, geometry, solids ─────────
  // dotplot     [DIAGRAM: dotplot | Hours of sleep: 6 to 10 by 1 | data: 7, 8, 8, 9]   (or several named rows to compare)
  // histogram   [DIAGRAM: histogram | x: Minutes reading, 0 to 50 by 10 | y: Number of students | counts: 2, 5, 7, 3, 1]
  // bargraph    [DIAGRAM: bargraph | x: Fruit | y: Number of votes | Apples: 5 | Bananas: 8]
  // boxplot     [DIAGRAM: boxplot | Test scores: 50 to 100 by 5 | Class A: 60, 70, 78, 85, 95]
  // scatter     [DIAGRAM: scatter | x: Hours studied, 0 to 10 by 1 | y: Score, 50 to 100 by 10 | points: (1, 55) … | trend: (0, 52), (10, 98)]
  // shape       [DIAGRAM: shape | (0, 0) 8 m (8, 0) 3 m (8, 3) (5, 3) …]  (a label after a vertex names the side to the next vertex)
  // rectangle / square / triangle / parallelogram / trapezoid / circle — by their measures
  // angles      [DIAGRAM: angles | rays: 0, 50, 180 | arcs: 0-50 = 50°, 50-180 = x°]
  // transversal [DIAGRAM: transversal | angle: 60 | labels: 1=120°, 5=x°]
  // prism       [DIAGRAM: prism | 5 cm, 3 cm, 2 cm]  (| corner: 3 cm  → the top front right corner cut off through P, Q, R)      net [DIAGRAM: net | rectangular prism | 6 cm, 4 cm, 3 cm]
  const DG_NUM = '(-?\\d+(?:\\.\\d+)?)';
  const AXIS_RE = new RegExp(`^(?:(.*?)[,\\s]+)?${DG_NUM}\\s+to\\s+${DG_NUM}(?:\\s*,?\\s*(?:by|step)\\s+(\\d+(?:\\.\\d+)?))?\\s*$`, 'i');
  const dgMinus = s => String(s).replace(/[−–]/g, '-');
  const dgAxis = (s, maxN = 24) => {
    const m = dgMinus(s).trim().match(AXIS_RE);
    if (!m) return null;
    const a = { label: (m[1] || '').trim().replace(/,$/, ''), min: +m[2], max: +m[3], step: m[4] ? +m[4] : 1 };
    const n = (a.max - a.min) / a.step;
    return a.max > a.min && a.step > 0 && n <= maxN && Math.abs(Math.round(n) - n) < 1e-9 ? a : null;
  };
  const dgFmt = v => String(+(+v).toFixed(6));
  const dgTicks = a => Array.from({ length: Math.round((a.max - a.min) / a.step) + 1 }, (_, k) => +(a.min + k * a.step).toFixed(6));
  const PT_RE = /([A-Z][′'’]{0,2})?\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  const dgPoints = s => [...dgMinus(s).matchAll(PT_RE)].map(q => ({ name: q[1] || '', x: +q[2], y: +q[3] }));
  const dgNiceAxis = (maxV, label) => {
    const top = Math.max(1, maxV);
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => top / s <= 8) || Math.ceil(top / 8);
    return { label, min: 0, max: Math.ceil(top / step) * step, step };
  };
  // A measure like "8 cm", "4 1/2 ft" or "x" → the number to draw it with (fallback when it is not a number).
  const dgMeasure = (s, fb) => { const m = String(s || '').match(/^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)/); const v = m ? dgNum(m[1]) : NaN; return v > 0 ? v : fb; };
  const dgTextR = (x, y, s, rot, o = {}) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${o.size || 15}" font-weight="${o.weight || 700}" fill="${DG_INK}" ${DG_FONT} transform="rotate(${rot} ${x} ${y})">${esc(dgShow(s))}</text>`;
  const ARROW_R = (x, y) => `<path d="M${x + 6} ${y} l-9 -5 v10 z" fill="${DG_INK}"/>`;
  const ARROW_U = (x, y) => `<path d="M${x} ${y - 6} l-5 9 h10 z" fill="${DG_INK}"/>`;
  const FILL_SOFT = '#dbe8f8';

  function parseMore(kind, parts) {
    const rows = () => parts.map(dgRow).filter(Boolean);
    // Fact family triangle: [DIAGRAM: factfamily | product: 63 | factors: -7, ?]
    if (kind === 'factfamily' || kind === 'facttriangle' || kind === 'factfamilytriangle') {
      let top = '', f = [];
      rows().forEach(r => { if (/^(product|top|total)$/i.test(r.label)) top = r.rest.trim(); else if (/^factors?$/i.test(r.label)) f = dgList(r.rest); });
      if (!top || f.length !== 2 || [top, ...f].some(v => !v || v.length > 8)) return null;
      return { kind: 'factfamily', top, left: f[0], right: f[1] };
    }
    if (kind === 'graph' || kind === 'coordplane' || kind === 'coordinateplane' || kind === 'coordinate' || kind === 'scatter' || kind === 'scatterplot') {
      const scatter = /^scatter/.test(kind);
      const d = { kind: 'graph', points: [], polys: [], trend: null, line: false, labels: scatter ? 'no' : 'auto' };
      for (const p of parts) {
        const r = dgRow(p);
        if (!r) continue;
        const lab = r.label.toLowerCase().trim();
        if (lab === 'x' || lab === 'y') { const a = dgAxis(r.rest); if (!a) return null; d[lab] = a; }
        else if (/^points?$/.test(lab)) d.points = dgPoints(r.rest);
        else if (/^(polygon|figure|shape|segment|path)s?$/.test(lab)) { const ps = dgPoints(r.rest); if (ps.length >= 2) d.polys.push({ pts: ps, closed: lab !== 'segment' && lab !== 'path' && ps.length > 2 }); }
        else if (/^(trend|trendline|line of fit|fit)$/.test(lab)) { const ps = dgPoints(r.rest); if (ps.length === 2) d.trend = ps; }
        else if (lab === 'line') d.line = /^(yes|true|on)$|^(segment|only|joins?|between|from)\b/i.test(r.rest.trim()); // "segment from A to B only": the dots are joined (never extended)
        else if (lab === 'labels') d.labels = /^(no|none|off)$/i.test(r.rest.trim()) ? 'no' : /coord/i.test(r.rest) ? 'coords' : 'auto';
      }
      if (!d.x || !d.y || d.points.length > 40 || d.polys.length > 3) return null;
      const inside = q => q.x >= d.x.min - 1e-9 && q.x <= d.x.max + 1e-9 && q.y >= d.y.min - 1e-9 && q.y <= d.y.max + 1e-9;
      if (!d.points.every(inside) || !d.polys.every(pg => pg.pts.every(inside)) || (d.trend && !d.trend.every(inside))) return null;
      return d;
    }
    if (kind === 'dotplot' || kind === 'lineplot') {
      let axis = null, mean = null, arrows = false; const sets = [];
      for (const r of rows()) {
        if (/^mean$/i.test(r.label.trim())) { mean = dgNum(r.rest.trim()); continue; }
        if (/^arrows?$/i.test(r.label.trim())) { arrows = /^(yes|true|on|labell?ed)$/i.test(r.rest.trim()) && (/^label/i.test(r.rest.trim()) ? 'labeled' : true); continue; }
        const a = dgAxis(r.label + ', ' + r.rest, 40);
        if (!axis && a && /\bto\b/i.test(r.rest)) { axis = a; continue; }
        const vals = dgList(r.rest).filter(Boolean).map(dgNum);
        if (!vals.length || vals.some(v => !isFinite(v))) return null;
        sets.push({ label: /^(data|values?)$/i.test(r.label) ? '' : r.label, vals });
      }
      if (!axis) { const a0 = parts.map(p => dgAxis(p, 40)).find(Boolean); axis = a0; }
      if (!axis || !sets.length || sets.length > 3 || sets.some(s => s.vals.length > 60)) return null;
      const onTick = v => v >= axis.min - 1e-9 && v <= axis.max + 1e-9 && Math.abs((v - axis.min) / axis.step - Math.round((v - axis.min) / axis.step)) < 1e-6;
      if (!sets.every(s => s.vals.every(onTick))) return null;
      const m = isFinite(mean) && sets.length === 1 && mean >= axis.min && mean <= axis.max ? mean : null;
      return { kind: 'dotplot', axis, sets, mean: m, arrows: m != null && arrows, arrowLabels: m != null && arrows === 'labeled' };
    }
    if (kind === 'histogram') {
      const d = { kind: 'histogram' };
      for (const r of rows()) {
        const lab = r.label.toLowerCase().trim();
        if (lab === 'x') d.x = dgAxis(r.rest);
        else if (lab === 'y') d.y = dgAxis(r.rest) || { label: r.rest.trim() };
        else if (/^(counts?|frequency|frequencies|data)$/.test(lab)) d.counts = dgList(r.rest).map(v => v === '' ? null : dgNum(v));
      }
      if (!d.x || !d.counts || d.counts.length !== Math.round((d.x.max - d.x.min) / d.x.step) || d.counts.some(v => v != null && !(v >= 0))) return null;
      const top = Math.max(...d.counts.map(v => v || 0));
      if (!d.y || d.y.max == null) d.y = dgNiceAxis(top, d.y ? d.y.label : 'Frequency');
      if (top > d.y.max) return null;
      return d;
    }
    if (kind === 'bargraph' || kind === 'bar' || kind === 'barchart') {
      const d = { kind: 'bargraph', bars: [], xLabel: '' };
      for (const r of rows()) {
        const lab = r.label.toLowerCase().trim();
        if (lab === 'x') d.xLabel = r.rest.trim();
        else if (lab === 'y') d.y = dgAxis(r.rest) || { label: r.rest.trim() };
        else { const v = r.rest.trim() === '' ? null : dgNum(r.rest); if (v != null && !(v >= 0)) return null; d.bars.push({ label: r.label, v }); }
      }
      if (d.bars.length < 1 || d.bars.length > 10) return null;
      const top = Math.max(...d.bars.map(b => b.v || 0));
      if (!d.y || d.y.max == null) d.y = dgNiceAxis(top, d.y ? d.y.label : '');
      if (top > d.y.max || d.y.min !== 0) return null;
      return d;
    }
    if (kind === 'boxplot' || kind === 'boxandwhisker') {
      let axis = null; const sets = [];
      for (const r of rows()) {
        if (!axis && /\bto\b/i.test(r.rest)) { axis = dgAxis(r.label + ', ' + r.rest, 40); if (axis) continue; }
        const v = dgList(r.rest).map(dgNum);
        if (v.length !== 5 || v.some(x => !isFinite(x)) || v.some((x, i) => i && x < v[i - 1])) return null;
        sets.push({ label: /^(data|summary|values?)$/i.test(r.label) ? '' : r.label, v });
      }
      if (!axis || !sets.length || sets.length > 3 || sets.some(s => s.v[0] < axis.min - 1e-9 || s.v[4] > axis.max + 1e-9)) return null;
      return { kind: 'boxplot', axis, sets };
    }
    // grid [DIAGRAM: grid | 10 by 10 | shaded: 37] — equal squares, the first N shaded row by row from the top left.
    if (kind === 'grid' || kind === 'hundredgrid' || kind === 'hundredsgrid' || kind === 'percentgrid' || kind === 'decimalgrid') {
      let r = 10, c = 10, sh = 0;
      for (const p of parts) {
        let m = p.match(/^(\d+)\s*(?:by|x|×)\s*(\d+)/i);
        if (m) { r = +m[1]; c = +m[2]; continue; }
        const q = dgRow(p);
        if (!q) continue;
        const v = parseInt(q.rest, 10);
        if (/^rows?$/i.test(q.label)) r = v;
        else if (/^col(umn)?s?$/i.test(q.label)) c = v;
        else if (/^(shaded|shade|filled|colou?red)$/i.test(q.label)) sh = isNaN(v) ? 0 : v;
      }
      if (!(r >= 1 && r <= 20 && c >= 1 && c <= 20 && sh >= 0 && sh <= r * c)) return null;
      return { kind: 'grid', r, c, sh };
    }
    if (kind === 'shape' || kind === 'shapes' || kind === 'polygon' || kind === 'figure' || kind === 'compositefigure') return parseShape(parts);
    if (kind === 'rectangle' || kind === 'square' || kind === 'triangle' || kind === 'righttriangle' || kind === 'parallelogram' || kind === 'trapezoid') return shapeFromMeasures(kind, parts);
    if (kind === 'circle') {
      const d = { kind: 'circle', center: '' };
      for (const r of rows()) {
        const lab = r.label.toLowerCase().trim();
        if (lab === 'radius' || lab === 'diameter') { d.what = lab; d.label = r.rest.trim(); }
        else if (lab === 'center') d.center = r.rest.trim();
      }
      return d.what ? d : null;
    }
    if (kind === 'angles' || kind === 'angle') {
      const d = { kind: 'angles', rays: [], arcs: [], rights: [], names: [], vertex: '' };
      for (const r of rows()) {
        const lab = r.label.toLowerCase().trim();
        if (lab === 'rays') d.rays = dgList(r.rest).map(Number);
        else if (lab === 'arcs' || lab === 'labels') dgList(r.rest).forEach(a => { const m = a.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*(?:=\s*(.*))?$/); if (m) d.arcs.push({ a: +m[1], b: +m[2], text: (m[3] || '').trim() }); });
        else if (lab === 'right') dgList(r.rest).forEach(a => { const m = a.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/); if (m) d.rights.push({ a: +m[1], b: +m[2] }); });
        else if (lab === 'names' || lab === 'points') d.names = dgList(r.rest);
        else if (lab === 'vertex') d.vertex = r.rest.trim();
      }
      if (d.rays.length < 2 || d.rays.length > 8 || d.rays.some(a => !isFinite(a))) return null;
      return d;
    }
    if (kind === 'transversal' || kind === 'parallellines') {
      const d = { kind: 'transversal', angle: 60, labels: [] };
      for (const r of rows()) {
        const lab = r.label.toLowerCase().trim();
        if (lab === 'angle') d.angle = dgNum(r.rest);
        else if (lab === 'labels' || lab === 'marks') dgList(r.rest).forEach(a => { const m = a.match(/^([1-8])\s*(?:=\s*(.*))?$/); if (m) d.labels.push({ k: +m[1], text: (m[2] || '').trim() || m[1] }); });
      }
      return d.angle > 15 && d.angle < 165 ? d : null;
    }
    if (kind === 'prism' || kind === 'box' || kind === 'rectangularprism' || kind === 'cube') {
      const d = { kind: 'prism', cubes: false };
      for (const p of parts) {
        const r = dgRow(p);
        if (r && /^cubes$/i.test(r.label)) {
          // "cubes: 3 x 2 x 3" = a prism packed with that many small cubes along length, width, height
          const g = r.rest.trim().match(/^(\d+)\s*(?:x|×|by|,)\s*(\d+)\s*(?:x|×|by|,)\s*(\d+)$/i);
          if (g && [g[1], g[2], g[3]].every(v => +v >= 1 && +v <= 12)) { d.grid = [+g[1], +g[2], +g[3]]; d.cubes = true; } else d.cubes = /^(yes|true|on)$/i.test(r.rest.trim());
          continue;
        }
        if (r && /^(unit|cube|edge)$/i.test(r.label)) { d.unit = r.rest.trim(); continue; }
        // "corner: 3 in": a plane slices off the top front right corner through P, Q, R, each 3 in from it
        if (r && /^(corner|corner cut|cut corner)$/i.test(r.label)) { d.corner = r.rest.trim(); continue; }
        if (r && /^(points|names|labels)$/i.test(r.label)) { d.cnames = dgList(r.rest).filter(Boolean); continue; }
        // A box with its diagonals: "corners: P, Q, R, S, P', Q', R', S'" (bottom front left, front right, back right,
        // back left, then the top corners above them), "face diagonal: d" (P to R), "space diagonal: s" (P to R'),
        // "shade: face, space" (triangle PQR hatched, triangle PRR' dotted), "legend: Triangle 1: …; Triangle 2: …"
        if (r && /^corners$/i.test(r.label)) { const v = dgList(r.rest).filter(Boolean); if (v.length === 8) d.vn = v; continue; }
        if (r && /^face diagonal$/i.test(r.label)) { d.fd = r.rest.trim(); continue; }
        if (r && /^space diagonal$/i.test(r.label)) { d.sd = r.rest.trim(); continue; }
        if (r && /^shade$/i.test(r.label)) { d.shade = r.rest.toLowerCase(); continue; }
        if (r && /^legend$/i.test(r.label)) { d.legend = r.rest.split(';').map(x => x.trim()).filter(Boolean).slice(0, 2); continue; }
        if (r && /^(length|l)$/i.test(r.label)) d.l = r.rest.trim(); else if (r && /^(width|w)$/i.test(r.label)) d.w = r.rest.trim(); else if (r && /^(height|h)$/i.test(r.label)) d.h = r.rest.trim();
        else if (!r) { const v = dgList(p.replace(/\s+by\s+|\s*[×x]\s+/gi, ',')).filter(Boolean); if (v.length === 3) [d.l, d.w, d.h] = v; else if (v.length === 1 && kind === 'cube') d.l = d.w = d.h = v[0]; }
      }
      return (d.l && d.w && d.h) || d.grid ? d : null;
    }
    if (kind === 'pyramid' || kind === 'squarepyramid') {
      const d = { kind: 'pyramid', base: '', slant: '', h: '' };
      for (const p of parts) {
        const r = dgRow(p);
        if (!r) continue;
        const lab = r.label.toLowerCase().replace(/[\s_-]/g, '');
        if (lab === 'base' || lab === 'side' || lab === 'edge') d.base = r.rest.trim(); else if (/^slant/.test(lab)) d.slant = r.rest.trim(); else if (lab === 'height' || lab === 'h') d.h = r.rest.trim();
      }
      return d.base ? d : null;
    }
    if (kind === 'net') {
      const d = { kind: 'net', solid: '' };
      for (const p of parts) {
        const r = dgRow(p);
        if (!r) { if (/pyramid/i.test(p)) d.solid = 'pyramid'; else if (/triang/i.test(p)) d.solid = 'triprism'; else if (/prism|box|cube/i.test(p)) d.solid = d.solid || 'prism'; const v = dgList(p.replace(/\s+by\s+|\s*[×x]\s+/gi, ',')).filter(s => /\d/.test(s)); if (v.length === 3) [d.l, d.w, d.h] = v; if (v.length === 1 && /cube/i.test(parts.join(' '))) d.l = d.w = d.h = v[0]; continue; }
        const lab = r.label.toLowerCase().trim();
        if (/pyramid/.test(lab + r.rest) && !d.solid) d.solid = 'pyramid';
        if (lab === 'base') d.base = r.rest.trim(); else if (/^slant/.test(lab)) d.slant = r.rest.trim(); else if (lab === 'height') d.h = r.rest.trim();
        else if (lab === 'length') d.l = r.rest.trim(); else if (lab === 'width') d.w = r.rest.trim(); else if (/^sides?$/.test(lab)) d.side = r.rest.trim();
      }
      if (d.solid === 'pyramid') return d.base && d.slant ? d : null;
      if (d.solid === 'triprism') return d.base && d.h && d.l ? d : null;
      d.solid = 'prism';
      return d.l && d.w && d.h ? d : null;
    }
    return null;
  }

  // shape: each figure part is "Name: (x, y) side label (x, y) …"; options grid, dashed, right, angles.
  function parseShape(parts) {
    const d = { kind: 'shape', figs: [], dashed: [], rights: [], angles: [], grid: false };
    for (const p of parts) {
      const r = dgRow(p);
      const lab = r ? r.label.toLowerCase().trim() : '';
      if (r && lab === 'grid') { d.grid = /^(yes|true|on)$/i.test(r.rest.trim()); continue; }
      if (r && /^(dashed|height|line)$/.test(lab)) { const ps = dgPoints(r.rest); if (ps.length === 2) d.dashed.push({ a: ps[0], b: ps[1], text: dgMinus(r.rest).replace(PT_RE, '').replace(/^\s*(to|-)?\s*/i, '').replace(/^\s*to\s*/i, '').trim(), right: lab === 'height' }); continue; }
      if (r && /^right( angles?)?$/.test(lab)) { d.rights.push(...dgList(r.rest).map(s => s.trim()).filter(Boolean)); continue; }
      if (r && /^angles?$/.test(lab)) { dgList(r.rest).forEach(a => { const m = a.match(/^(.+?)\s*=\s*(.+)$/); if (m) d.angles.push({ at: m[1].trim(), text: m[2].trim() }); }); continue; }
      const src = dgMinus(r && !/^\s*\(/.test(p) && !/^[A-Z][′'’]{0,2}\s*\(/.test(p) ? r.rest : p);
      const name = r && src === dgMinus(r.rest) ? r.label : '';
      const vs = [], sides = [];
      let last = 0, m; PT_RE.lastIndex = 0;
      while ((m = PT_RE.exec(src))) {
        if (vs.length) sides.push(src.slice(last, m.index).trim().replace(/^[,;]\s*|\s*[,;]$/g, ''));
        vs.push({ name: m[1] || '', x: +m[2], y: +m[3] });
        last = m.index + m[0].length;
      }
      if (vs.length < 2) continue;
      sides.push(src.slice(last).trim().replace(/^[,;]\s*/, ''));
      // A shape written edge by edge repeats each corner ("A(0, 0) (60, 0) B(60, 0) (36, 42) C(36, 42) (0, 0)"):
      // the repeats are one corner (no zero-length sides, which bent the angle marks), and a closing repeat
      // of the first corner is dropped.
      const same = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
      const V = [vs[0]], Sd = [];
      for (let i = 1; i < vs.length; i++) {
        if (same(V[V.length - 1], vs[i])) { V[V.length - 1].name = V[V.length - 1].name || vs[i].name; if (sides[i - 1] && Sd.length) Sd[Sd.length - 1] = Sd[Sd.length - 1] || sides[i - 1]; }
        else { Sd.push(sides[i - 1]); V.push(vs[i]); }
      }
      let close = sides[sides.length - 1];
      if (V.length > 2 && same(V[V.length - 1], V[0])) { const z = V.pop(); V[0].name = V[0].name || z.name; close = Sd.pop() || close; }
      Sd.push(close);
      d.figs.push({ name, vs: V, sides: Sd, closed: V.length > 2 });
    }
    if (!d.figs.length || d.figs.length > 3 || d.figs.some(f => f.vs.length > 16)) return null;
    return d;
  }

  function shapeFromMeasures(kind, parts) {
    const o = {};
    for (const p of parts) {
      const r = dgRow(p);
      if (r) { o[r.label.toLowerCase().trim()] = r.rest.trim(); continue; }
      const m = p.match(/^(.+?)\s+(?:by|×|x)\s+(.+)$/i);
      if (m) { o.length = m[1].trim(); o.width = m[2].trim(); }
      else if (/^right$/i.test(p.trim())) o.right = 'yes';
      else if (p.trim()) o.side = o.side || p.trim();
    }
    const fig = (vs, sides) => ({ kind: 'shape', figs: [{ name: '', vs: vs.map(([x, y]) => ({ name: '', x, y })), sides, closed: true }], dashed: [], rights: [], angles: [], grid: false });
    if (kind === 'rectangle' || kind === 'square') {
      const L = o.length || o.base || o.side, W = o.width || o.height || (kind === 'square' ? o.side : '');
      if (!L || !W) return null;
      let a = dgMeasure(L, 8), b = dgMeasure(W, 5);
      if (kind === 'square') b = a; else { if (a / b > 5) b = a / 5; if (b / a > 5) a = b / 5; }
      return fig([[0, 0], [a, 0], [a, b], [0, b]], [L, kind === 'square' ? '' : W, '', '']);
    }
    if (kind === 'triangle' || kind === 'righttriangle') {
      const B = o.base, H = o.height;
      if (!B || !H) return null;
      let b = dgMeasure(B, 10), h = dgMeasure(H, 6);
      if (h / b > 2) h = b * 2; if (b / h > 4) h = b / 4;
      const sides = dgList(o.sides || '');
      if (kind === 'righttriangle' || /^(yes|true)$/i.test(o.right || '')) {
        const d = fig([[0, 0], [b, 0], [0, h]], [B, sides[0] || o.hypotenuse || '', H]);
        d.rights.push('(0, 0)');
        return d;
      }
      const ax = b * 0.32;
      const d = fig([[0, 0], [b, 0], [ax, h]], [B, sides[1] || '', sides[0] || '']);
      d.dashed.push({ a: { x: ax, y: h }, b: { x: ax, y: 0 }, text: H, right: true });
      return d;
    }
    if (kind === 'parallelogram') {
      const B = o.base, H = o.height;
      if (!B || !H) return null;
      let b = dgMeasure(B, 10), h = dgMeasure(H, 5);
      if (h / b > 1.5) h = b * 1.5; if (b / h > 5) h = b / 5;
      const off = Math.max(b * 0.28, h * 0.45);
      const d = fig([[0, 0], [b, 0], [b + off, h], [off, h]], [B, o.side || '', '', '']);
      d.dashed.push({ a: { x: off, y: h }, b: { x: off, y: 0 }, text: H, right: true });
      return d;
    }
    if (kind === 'trapezoid') {
      const bs = dgList(o.bases || ''), H = o.height;
      const B1 = o.base1 || o['bottom base'] || bs[0], B2 = o.base2 || o['top base'] || bs[1];
      if (!B1 || !B2 || !H) return null;
      let b1 = dgMeasure(B1, 10), b2 = dgMeasure(B2, 6), h = dgMeasure(H, 4);
      if (b2 >= b1) b2 = b1 * 0.6; if (h / b1 > 1.5) h = b1 * 1.5; if (b1 / h > 5) h = b1 / 5;
      const off = (b1 - b2) / 2;
      const sides = dgList(o.sides || '');
      const d = fig([[0, 0], [b1, 0], [off + b2, h], [off, h]], [B1, sides[1] || '', B2, sides[0] || '']);
      d.dashed.push({ a: { x: off, y: h }, b: { x: off, y: 0 }, text: H, right: true });
      return d;
    }
    return null;
  }

  // ── Drawing ──
  function plotAxes(x, y, PW, PH, L, T, opts = {}) {
    // Grid with x/y tick labels; returns { sx, sy, body }.
    const sx = v => L + (v - x.min) / (x.max - x.min) * PW;
    const sy = v => T + PH - (v - y.min) / (y.max - y.min) * PH;
    const ox = sx(Math.min(Math.max(0, x.min), x.max)), oy = sy(Math.min(Math.max(0, y.min), y.max));
    const four = x.min < 0 || y.min < 0;
    const xs = dgTicks(x), ys = dgTicks(y);
    const cw = PW / (xs.length - 1), ch = PH / (ys.length - 1);
    const evX = cw < 24 ? 2 : 1, evY = ch < 18 ? 2 : 1;
    const fs = cw < 20 ? 12 : 14;
    let body = '';
    if (opts.grid !== false) {
      xs.forEach(v => { body += `<line x1="${sx(v)}" y1="${T}" x2="${sx(v)}" y2="${T + PH}" stroke="#d1d5db" stroke-width="1"/>`; });
      ys.forEach(v => { body += `<line x1="${L}" y1="${sy(v)}" x2="${L + PW}" y2="${sy(v)}" stroke="#d1d5db" stroke-width="1"/>`; });
    }
    xs.forEach((v, i) => {
      if ((i - xs.findIndex(t => t === 0 || t === xs[0])) % evX && i !== 0 && i !== xs.length - 1) return;
      if (four && v === 0) return;
      body += `<line x1="${sx(v)}" y1="${oy - 4}" x2="${sx(v)}" y2="${oy + 4}" stroke="${DG_INK}" stroke-width="1.4"/>`;
      body += dgT(sx(v), oy + 19, dgFmt(v), { size: fs });
    });
    ys.forEach((v, i) => {
      if (i % evY && i !== ys.length - 1) return;
      if (four && v === 0) return;
      if (!four && v === y.min && x.min === 0 && y.min === 0) return;
      body += `<line x1="${ox - 4}" y1="${sy(v)}" x2="${ox + 4}" y2="${sy(v)}" stroke="${DG_INK}" stroke-width="1.4"/>`;
      body += dgT(ox - 8, sy(v) + 5, dgFmt(v), { size: fs, anchor: 'end' });
    });
    if (four) body += dgT(ox - 7, oy + 17, '0', { size: fs, anchor: 'end' });
    // axes
    if (four) {
      body += `<line x1="${L - 10}" y1="${oy}" x2="${L + PW + 10}" y2="${oy}" stroke="${DG_INK}" stroke-width="2"/>${ARROW_R(L + PW + 14, oy)}<path d="M${L - 14} ${oy} l9 -5 v10 z" fill="${DG_INK}"/>`;
      body += `<line x1="${ox}" y1="${T + PH + 10}" x2="${ox}" y2="${T - 10}" stroke="${DG_INK}" stroke-width="2"/>${ARROW_U(ox, T - 14)}<path d="M${ox} ${T + PH + 14} l-5 -9 h10 z" fill="${DG_INK}"/>`;
    } else {
      body += `<line x1="${L}" y1="${oy}" x2="${L + PW + 12}" y2="${oy}" stroke="${DG_INK}" stroke-width="2"/>${ARROW_R(L + PW + 16, oy)}`;
      body += `<line x1="${ox}" y1="${T + PH}" x2="${ox}" y2="${T - 8}" stroke="${DG_INK}" stroke-width="2"/>${ARROW_U(ox, T - 14)}`;
    }
    if (x.label) body += dgT(L + PW / 2, T + PH + 46, x.label, { weight: 700 });
    else if (four) body += dgT(L + PW + 26, oy + 5, 'x', { weight: 800, anchor: 'start' });
    if (y.label) body += dgTextR(L - 50, T + PH / 2, y.label, -90);
    else if (four) body += dgT(ox, T - 24, 'y', { weight: 800 });
    return { sx, sy, body };
  }

  function graphSvg(d) {
    const nx = Math.round((d.x.max - d.x.min) / d.x.step), ny = Math.round((d.y.max - d.y.min) / d.y.step);
    const square = !d.x.label && !d.y.label || (d.x.min < 0 || d.y.min < 0) && d.x.step === d.y.step;
    let PW = 380, PH = 300;
    if (square) { const c = Math.min(34, 400 / nx, 330 / ny); PW = c * nx; PH = c * ny; }
    const L = Math.round((DG_W - PW) / 2) + (d.y.label ? 22 : 0), T = 30;
    const ax = plotAxes(d.x, d.y, PW, PH, L, T);
    let body = ax.body;
    const P = q => `${ax.sx(q.x).toFixed(1)},${ax.sy(q.y).toFixed(1)}`;
    d.polys.forEach(pg => {
      body += pg.closed ? `<polygon points="${pg.pts.map(P).join(' ')}" fill="${BLUE}" fill-opacity="0.12" stroke="${BLUE}" stroke-width="2.2" stroke-linejoin="round"/>`
        : `<polyline points="${pg.pts.map(P).join(' ')}" fill="none" stroke="${BLUE}" stroke-width="2.2"/>`;
    });
    if (d.line && d.points.length > 1) body += `<polyline points="${(new Set(d.points.map(q => q.x)).size < d.points.length ? [...d.points] : [...d.points].sort((a, b) => a.x - b.x)).map(P).join(' ')}" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
    if (d.trend) body += `<line x1="${ax.sx(d.trend[0].x)}" y1="${ax.sy(d.trend[0].y)}" x2="${ax.sx(d.trend[1].x)}" y2="${ax.sy(d.trend[1].y)}" stroke="${BLUE}" stroke-width="2.2"/>`;
    const lp = [...d.points].sort((a, b) => a.x - b.x);
    const rising = d.line && lp.length > 1 && lp.every((q, i) => !i || q.y > lp[i - 1].y && q.x > lp[i - 1].x);
    const dot = (q, polyPt) => {
      const x = ax.sx(q.x), y = ax.sy(q.y);
      let s = `<circle cx="${x}" cy="${y}" r="${d.points.length > 20 ? 4.2 : 5.5}" fill="${DG_INK}"/>`;
      let t = '';
      if (d.labels === 'coords') t = `${q.name}(${dgFmt(q.x)}, ${dgFmt(q.y)})`;
      else if (q.name) t = q.name;
      else if (d.labels === 'auto' && !polyPt && (q.x !== 0 || q.y !== 0)) t = `(${dgFmt(q.x)}, ${dgFmt(q.y)})`;
      // On a rising line, up-and-right sits on the line itself: the label goes up and to the left (the free side).
      const w = dgTextW(t, 13);
      const right = !(rising && !polyPt && x - w - 10 > L - (q.x === 0 && q.y === 0 ? 40 : 4)) && x + w + 12 < L + PW + 30;
      // A polygon vertex one row below the x-axis would print its name among the axis numbers
      // ("−4C′−3"): it goes beside the dot instead, on the side away from the middle of the polygon.
      const oy = ax.sy(Math.min(Math.max(0, d.y.min), d.y.max));
      if (t && polyPt && polyPt.pts && y - 18 < oy + 24 && y - 6 > oy + 6) {
        const mx = polyPt.pts.reduce((a, p) => a + p.x, 0) / polyPt.pts.length;
        const r2 = q.x >= mx ? x + w + 12 < L + PW + 30 : !(x - w - 10 > L - 30);
        s += dgT(r2 ? x + 9 : x - 9, y + 10, t, { size: 13, anchor: r2 ? 'start' : 'end', weight: 800 });
        return s;
      }
      if (t && !polyPt) {
        // a point's label goes to the first corner (up-right, up-left, down-right, down-left) where it covers
        // no other dot and no label already placed, so "(20, 9)" is not hidden under the dot at (25, 10)
        const box = (r, up) => { const x0 = r ? x + 8 : x - 8 - w, by = up ? y - 8 : y + 18; return { r, up, x0, x1: x0 + w, y0: by - 11, y1: by + 3 }; };
        const hits = b => b.x0 < L - 30 || b.x1 > L + PW + 30 || d.points.some(o => o !== q && (() => { const ox = ax.sx(o.x), oy2 = ax.sy(o.y); return ox + 6 > b.x0 && ox - 6 < b.x1 && oy2 + 6 > b.y0 && oy2 - 6 < b.y1; })())
          || ptLabs.some(o => o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0);
        const c = [box(right, true), box(!right, true), box(right, false), box(!right, false)];
        const b = c.find(v => !hits(v)) || c[0];
        ptLabs.push(b);
        s += dgT(b.r ? x + 8 : x - 8, b.up ? y - 8 : y + 18, t, { size: 13, anchor: b.r ? 'start' : 'end', weight: 800 });
        return s;
      }
      if (t) s += dgT(right ? x + 8 : x - 8, y - 8, t, { size: 13, anchor: right ? 'start' : 'end', weight: 800 });
      return s;
    };
    const ptLabs = [];
    d.polys.forEach(pg => pg.pts.forEach(q => { body += dot(q, pg); }));
    // a point that is also a polygon vertex prints its name in the same place as the vertex, not a second copy
    d.points.forEach(q => { body += dot(q, d.polys.find(pg => pg.pts.some(v => v.x === q.x && v.y === q.y)) || false); });
    return dgSvg(T + PH + (d.x.label ? 58 : 30), body);
  }

  function dotplotSvg(d) {
    const labW = d.sets.some(s => s.label) ? Math.max(...d.sets.map(s => dgTextW(s.label))) + 16 : 0;
    const x0 = labW + 24, x1 = DG_W - 24;
    const ticks = dgTicks(d.axis), n = ticks.length;
    const dx = (x1 - x0) / (n - 1);
    const counts = d.sets.map(s => { const c = {}; s.vals.forEach(v => { const k = Math.round((v - d.axis.min) / d.axis.step); c[k] = (c[k] || 0) + 1; }); return c; });
    const maxC = Math.max(...counts.map(c => Math.max(...Object.values(c))));
    const r = Math.min(7, dx * 0.36), gap = Math.min(r * 2 + 3, 150 / maxC);
    const ev = dx < 26 ? 2 : 1;
    const shared = d.sets.length > 1;
    let body = '', y = 0;
    // Mean marked with a dashed line; "arrows" draws the distance from the mean to each value (MAD).
    const xOf = v => x0 + (v - d.axis.min) / d.axis.step * dx;
    const dist = d.mean == null ? [] : [...new Set(d.sets[0].vals)].filter(v => Math.abs(v - d.mean) > 1e-9);
    const side = sg => dist.filter(v => Math.sign(v - d.mean) === sg).sort((a, b) => Math.abs(a - d.mean) - Math.abs(b - d.mean));
    const lv = d.arrowLabels ? 22 : 15;
    const levels = d.arrows ? Math.max(side(1).length, side(-1).length) : 0;
    if (d.mean != null) y = 22 + levels * lv;
    d.sets.forEach((s, si) => {
      const top = y + 10, lineY = top + maxC * gap + 8;
      if (d.mean != null && si === 0) {
        const xm = xOf(d.mean), yTop = 16;
        body += `<line x1="${xm}" y1="${yTop}" x2="${xm}" y2="${lineY}" stroke="${BLUE}" stroke-width="1.8" stroke-dasharray="6 4"/>`;
        body += dgT(xm, 12, `mean = ${dgFmt(d.mean)}`, { weight: 700, fill: BLUE, size: 14 });
        if (d.arrows) [1, -1].forEach(sg => side(sg).forEach((v, k) => {
          const ya = top - 4 - k * lv, xv = xOf(v);
          body += `<line x1="${xm}" y1="${ya}" x2="${xv - sg * 6}" y2="${ya}" stroke="${BLUE}" stroke-width="1.6"/><path d="M${xv} ${ya} l${-sg * 8} -4.5 v9 z" fill="${BLUE}"/>`;
          if (d.arrowLabels) body += dgT((xm + xv) / 2, ya - 5, dgFmt(Math.abs(v - d.mean)), { weight: 700, fill: BLUE, size: 13 });
        }));
      }
      Object.entries(counts[si]).forEach(([k, c]) => { for (let j = 0; j < c; j++) body += `<circle cx="${x0 + k * dx}" cy="${lineY - 4 - r - j * gap}" r="${r}" fill="${DG_INK}"/>`; });
      if (s.label) body += dgT(labW, lineY - 10, s.label, { anchor: 'end', weight: 700 });
      body += `<line x1="${x0 - 14}" y1="${lineY}" x2="${x1 + 14}" y2="${lineY}" stroke="${DG_INK}" stroke-width="1.8"/>`;
      ticks.forEach((v, k) => {
        body += `<line x1="${x0 + k * dx}" y1="${lineY - 6}" x2="${x0 + k * dx}" y2="${lineY + 6}" stroke="${DG_INK}" stroke-width="1.6"/>`;
        if (k % ev === 0 || k === n - 1) body += dgT(x0 + k * dx, lineY + 24, dgFmt(v), { size: 14 });
      });
      y = lineY + (shared ? 36 : 30);
    });
    if (d.axis.label) { body += dgT((x0 + x1) / 2, y + 16, d.axis.label, { weight: 700 }); y += 24; }
    return dgSvg(y + 4, body);
  }

  function barsSvg(d, hist) {
    const PW = 380, PH = 240, T = 24, L = Math.round((DG_W - PW) / 2) + 22;
    const y = d.y;
    const sy = v => T + PH - (v - y.min) / (y.max - y.min) * PH;
    let body = '';
    dgTicks(y).forEach(v => {
      body += `<line x1="${L}" y1="${sy(v)}" x2="${L + PW}" y2="${sy(v)}" stroke="#d1d5db" stroke-width="1"/>`;
      body += dgT(L - 8, sy(v) + 5, dgFmt(v), { size: 14, anchor: 'end' });
    });
    let xLabel = '', extra = 0;
    if (hist) {
      const n = d.counts.length, bw = PW / n;
      d.counts.forEach((c, i) => { if (c) body += `<rect x="${L + i * bw}" y="${sy(c)}" width="${bw}" height="${T + PH - sy(c)}" fill="${FILL_SOFT}" stroke="${BLUE}" stroke-width="1.8"/>`; });
      dgTicks(d.x).forEach((v, i) => { body += `<line x1="${L + i * bw}" y1="${T + PH}" x2="${L + i * bw}" y2="${T + PH + 6}" stroke="${DG_INK}" stroke-width="1.6"/>` + dgT(L + i * bw, T + PH + 22, dgFmt(v), { size: 14 }); });
      xLabel = d.x.label;
    } else {
      const n = d.bars.length, slot = PW / n, bw = slot * 0.6;
      const fs = Math.max(10, Math.min(14, slot / (Math.max(...d.bars.map(b => b.label.length)) * 0.56)));
      d.bars.forEach((b, i) => {
        const cx = L + slot * (i + 0.5);
        if (b.v) body += `<rect x="${cx - bw / 2}" y="${sy(b.v)}" width="${bw}" height="${T + PH - sy(b.v)}" fill="${FILL_SOFT}" stroke="${BLUE}" stroke-width="1.8"/>`;
        const words = b.label.split(/\s+/), lines = [];
        words.forEach(w => { if (lines.length && (lines[lines.length - 1] + ' ' + w).length * fs * 0.56 < slot - 4) lines[lines.length - 1] += ' ' + w; else lines.push(w); });
        lines.slice(0, 2).forEach((ln, k) => { body += dgT(cx, T + PH + 20 + k * (fs + 2), ln, { size: fs }); });
        extra = Math.max(extra, (Math.min(lines.length, 2) - 1) * (fs + 2));
      });
      xLabel = d.xLabel;
    }
    body += `<line x1="${L}" y1="${T + PH}" x2="${L + PW}" y2="${T + PH}" stroke="${DG_INK}" stroke-width="2"/><line x1="${L}" y1="${T + PH}" x2="${L}" y2="${T - 6}" stroke="${DG_INK}" stroke-width="2"/>`;
    if (xLabel) body += dgT(L + PW / 2, T + PH + 46 + extra, xLabel, { weight: 700 });
    if (y.label) body += dgTextR(L - 50, T + PH / 2, y.label, -90);
    return dgSvg(T + PH + (xLabel ? 56 : 32) + extra, body);
  }

  function boxplotSvg(d) {
    const labW = d.sets.some(s => s.label) ? Math.max(...d.sets.map(s => dgTextW(s.label))) + 16 : 0;
    const x0 = labW + 24, x1 = DG_W - 24;
    const ticks = dgTicks(d.axis), n = ticks.length;
    const sx = v => x0 + (v - d.axis.min) / (d.axis.max - d.axis.min) * (x1 - x0);
    const bh = 36, rowH = 58;
    let body = '';
    d.sets.forEach((s, i) => {
      const cy = 10 + bh / 2 + i * rowH;
      const [mn, q1, md, q3, mx] = s.v.map(sx);
      if (s.label) body += dgT(labW, cy + 5, s.label, { anchor: 'end', weight: 700 });
      body += `<line x1="${mn}" y1="${cy}" x2="${q1}" y2="${cy}" stroke="${DG_INK}" stroke-width="1.8"/><line x1="${q3}" y1="${cy}" x2="${mx}" y2="${cy}" stroke="${DG_INK}" stroke-width="1.8"/>`;
      body += `<line x1="${mn}" y1="${cy - 10}" x2="${mn}" y2="${cy + 10}" stroke="${DG_INK}" stroke-width="1.8"/><line x1="${mx}" y1="${cy - 10}" x2="${mx}" y2="${cy + 10}" stroke="${DG_INK}" stroke-width="1.8"/>`;
      body += `<rect x="${q1}" y="${cy - bh / 2}" width="${q3 - q1}" height="${bh}" fill="${FILL_SOFT}" stroke="${BLUE}" stroke-width="2"/>`;
      body += `<line x1="${md}" y1="${cy - bh / 2}" x2="${md}" y2="${cy + bh / 2}" stroke="${BLUE}" stroke-width="2.4"/>`;
    });
    const lineY = 10 + d.sets.length * rowH;
    const dx = (x1 - x0) / (n - 1), ev = dx < 26 ? 2 : 1;
    body += `<line x1="${x0 - 14}" y1="${lineY}" x2="${x1 + 14}" y2="${lineY}" stroke="${DG_INK}" stroke-width="1.8"/>`;
    ticks.forEach((v, k) => {
      body += `<line x1="${x0 + k * dx}" y1="${lineY - 6}" x2="${x0 + k * dx}" y2="${lineY + 6}" stroke="${DG_INK}" stroke-width="1.6"/>`;
      if (k % ev === 0 || k === n - 1) body += dgT(x0 + k * dx, lineY + 24, dgFmt(v), { size: 14 });
    });
    let h = lineY + 32;
    if (d.axis.label) { body += dgT((x0 + x1) / 2, h + 14, d.axis.label, { weight: 700 }); h += 22; }
    return dgSvg(h + 4, body);
  }

  const inPoly = (p, vs) => { let c = false; for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) { const a = vs[i], b = vs[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const dgPlace = (x, y, nx, ny, text, o = {}) => {
    // Text placed beside the point (x, y) on the side of the unit vector (nx, ny).
    const w = dgTextW(text, o.size || 15) / 2 + 3;
    const px = x + nx * (o.gap || 10) + nx * w * Math.abs(nx), py = y + ny * (o.gap || 10) + ny * 9 * Math.abs(ny) + 5;
    return dgT(px, py, text, { weight: 700, ...o });
  };

  function shapeSvg(d) {
    // Figures side by side, all at the same scale (similar figures compare at sight).
    const box = f => ({ x0: Math.min(...f.vs.map(v => v.x)), x1: Math.max(...f.vs.map(v => v.x)), y0: Math.min(...f.vs.map(v => v.y)), y1: Math.max(...f.vs.map(v => v.y)) });
    const boxes = d.figs.map(box);
    const H = Math.max(...boxes.map(b => b.y1 - b.y0)) || 1;
    const gapU = H * 0.9;
    const totW = boxes.reduce((s, b) => s + (b.x1 - b.x0), 0) + gapU * (d.figs.length - 1) || 1;
    const named = d.figs.some(f => f.name);
    const s = Math.min((DG_W - 150) / totW, (named ? 250 : 270) / H, 70);
    const W = totW * s;
    let offU = 0;
    const tr = d.figs.map((f, i) => { const b = boxes[i]; const o = offU - b.x0; offU += b.x1 - b.x0 + gapU; return o; });
    const X0 = (DG_W - W) / 2, Y0 = 34 + H * s;
    const figOf = p => { const k = d.figs.findIndex(f => f.vs.some(v => Math.abs(v.x - p.x) < 1e-9 && Math.abs(v.y - p.y) < 1e-9)); if (k >= 0) return k; const k2 = boxes.findIndex(b => p.x >= b.x0 - 1e-9 && p.x <= b.x1 + 1e-9 && p.y >= b.y0 - 1e-9 && p.y <= b.y1 + 1e-9); return k2 >= 0 ? k2 : 0; };
    const S = (p, k) => ({ x: X0 + (p.x + tr[k]) * s, y: Y0 - (p.y - 0) * s - (0) });
    // Lift so the lowest point sits at the bottom of the drawing.
    const minY = Math.min(...boxes.map(b => b.y0));
    const SP = (p, k) => { const q = S(p, k); return { x: q.x, y: q.y + minY * s }; };
    let body = '';
    if (d.grid && s >= 12) d.figs.forEach((f, k) => {
      const b = boxes[k];
      for (let x = Math.ceil(b.x0); x <= Math.floor(b.x1); x++) { const a = SP({ x, y: b.y0 }, k), c = SP({ x, y: b.y1 }, k); body += `<line x1="${a.x}" y1="${a.y}" x2="${c.x}" y2="${c.y}" stroke="#cbd5e1" stroke-width="1"/>`; }
      for (let y = Math.ceil(b.y0); y <= Math.floor(b.y1); y++) { const a = SP({ x: b.x0, y }, k), c = SP({ x: b.x1, y }, k); body += `<line x1="${a.x}" y1="${a.y}" x2="${c.x}" y2="${c.y}" stroke="#cbd5e1" stroke-width="1"/>`; }
    });
    let labels = '';
    const sidePlaced = [];
    const over = (p, q) => p.x0 < q.x1 && p.x1 > q.x0 && p.y0 < q.y1 && p.y1 > q.y0;
    const hitAny = (bx, skip) => sidePlaced.some(q => q !== skip && over(bx, q.box));
    d.figs.forEach((f, k) => {
      const pts = f.vs.map(v => SP(v, k));
      body += f.closed ? `<polygon points="${pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" fill="${BLUE}" fill-opacity="${d.grid ? 0.1 : 0.08}" stroke="${DG_INK}" stroke-width="2.2" stroke-linejoin="round"/>`
        : `<polyline points="${pts.map(p => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${DG_INK}" stroke-width="2.2"/>`;
      // orientation on screen: area sign decides which normal points outward
      let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p.x * q.y - q.x * p.y; });
      const sign = area > 0 ? 1 : -1;
      const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
      const nEdges = f.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < nEdges; i++) {
        const t = f.sides[i];
        if (!t) continue;
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        let nx = sign * (b.y - a.y) / len, ny = -sign * (b.x - a.x) / len;
        if (!f.closed) { if (ny > 0) { nx = -nx; ny = -ny; } }
        // Two short sides meeting at an inside corner (the stem of a T) would print their lengths on top of
        // each other: a label that overlaps one already placed slides along its side, away from the clash;
        // when it has no room to slide, the label in its way slides instead.
        const w = dgTextW(t) / 2 + 3;
        const boxAt = f2 => { const mx = a.x + (b.x - a.x) * f2, my = a.y + (b.y - a.y) * f2; const px = mx + nx * 10 + nx * w * Math.abs(nx), py = my + ny * 10 + ny * 9 * Math.abs(ny); return { f2, x0: px - w - 2, x1: px + w + 2, y0: py - 9, y1: py + 12 }; };
        const lab = { cands: [0.5, 0.3, 0.7, 0.15, 0.85].map(boxAt), a, b, nx, ny, t };
        lab.box = lab.cands.find(bx => !hitAny(bx, null)) || null;
        if (!lab.box) {
          const want = lab.cands[0];
          for (const q of sidePlaced.filter(q => over(q.box, want))) {
            if (sidePlaced.some(r => r !== q && over(r.box, want))) continue;
            const alt = q.cands.find(c => !over(c, want) && !hitAny(c, q));
            if (alt) { q.box = alt; lab.box = want; break; }
          }
        }
        if (!lab.box) lab.box = lab.cands[0];
        sidePlaced.push(lab);
      }
      f.vs.forEach((v, i) => {
        if (!v.name) return;
        const p = pts[i], dx = p.x - cx, dy = p.y - cy, l = Math.hypot(dx, dy) || 1;
        labels += dgPlace(p.x, p.y, dx / l, dy / l, v.name, { weight: 800, gap: 8 });
      });
      if (f.name) labels += dgT(X0 + (boxes[k].x0 + tr[k] + (boxes[k].x1 - boxes[k].x0) / 2) * s, Y0 + 50, f.name, { weight: 800 });
    });
    sidePlaced.forEach(q => { labels += dgPlace(q.a.x + (q.b.x - q.a.x) * q.box.f2, q.a.y + (q.b.y - q.a.y) * q.box.f2, q.nx, q.ny, q.t); });
    const cOf = k => { const pts = d.figs[k].vs.map(v => SP(v, k)); return { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length }; };
    const square = (p, u, v, sz = 11) => `<path d="M${p.x + u.x * sz} ${p.y + u.y * sz} L${p.x + (u.x + v.x) * sz} ${p.y + (u.y + v.y) * sz} L${p.x + v.x * sz} ${p.y + v.y * sz}" fill="none" stroke="${DG_INK}" stroke-width="1.5"/>`;
    const unit = (a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
    d.dashed.forEach(ln => {
      const k = figOf(ln.a), a = SP(ln.a, k), b = SP(ln.b, k);
      body += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${DG_INK}" stroke-width="1.8" stroke-dasharray="7 5"/>`;
      const u = unit(b, a);
      let v = { x: -u.y, y: u.x };
      const c = cOf(k);
      if ((c.x - b.x) * v.x + (c.y - b.y) * v.y < 0) v = { x: -v.x, y: -v.y };
      if (ln.right) body += square(b, u, v);
      if (ln.text) {
        // The label goes where its text crosses no side of a figure: beside the middle of the segment on
        // the inner side, else the other side, else lower or higher along the segment; else on a white halo.
        const edges = [];
        d.figs.forEach((f, kk) => { const ps = f.vs.map(q => SP(q, kk)); const ne = f.closed ? ps.length : ps.length - 1; for (let i = 0; i < ne; i++) edges.push([ps[i], ps[(i + 1) % ps.length]]); });
        const w = dgTextW(ln.text) / 2 + 3;
        const cross = (p1, p2, p3, p4) => { const o = (a1, b1, c1) => Math.sign((b1.x - a1.x) * (c1.y - a1.y) - (b1.y - a1.y) * (c1.x - a1.x)); return o(p1, p2, p3) !== o(p1, p2, p4) && o(p3, p4, p1) !== o(p3, p4, p2); };
        const hits = (m, vv) => {
          const px = m.x + vv.x * 8 + vv.x * w * Math.abs(vv.x), py = m.y + vv.y * 8 + vv.y * 9 * Math.abs(vv.y) + 5;
          const L = px - w + 2, R = px + w - 2, T = py - 13, B = py + 3;
          const rc = [{ x: L, y: T }, { x: R, y: T }, { x: R, y: B }, { x: L, y: B }];
          return edges.some(([e1, e2]) => (e1.x > L && e1.x < R && e1.y > T && e1.y < B) || rc.some((q, i) => cross(e1, e2, q, rc[(i + 1) % 4])));
        };
        let best = null;
        for (const t of [0.5, 0.35, 0.65, 0.22, 0.78]) {
          const m = { x: b.x + (a.x - b.x) * t, y: b.y + (a.y - b.y) * t };
          for (const vv of [v, { x: -v.x, y: -v.y }]) if (!best && !hits(m, vv)) best = { m, vv };
        }
        if (best) labels += dgPlace(best.m.x, best.m.y, best.vv.x, best.vv.y, ln.text, { gap: 8 });
        else labels += dgPlace((a.x + b.x) / 2, (a.y + b.y) / 2, v.x, v.y, ln.text, { gap: 8 }).replace('<text ', '<text stroke="#fff" stroke-width="5" paint-order="stroke" ');
      }
    });
    const findVertex = at => {
      const pt = dgPoints(at)[0];
      for (let k = 0; k < d.figs.length; k++) {
        const i = d.figs[k].vs.findIndex(v => pt ? Math.abs(v.x - pt.x) < 1e-9 && Math.abs(v.y - pt.y) < 1e-9 : v.name && v.name === at.trim());
        if (i >= 0) return { k, i };
      }
      return null;
    };
    const corner = (k, i) => {
      const f = d.figs[k], n = f.vs.length;
      const p = SP(f.vs[i], k), a = SP(f.vs[(i - 1 + n) % n], k), b = SP(f.vs[(i + 1) % n], k);
      const u1 = unit(p, a), u2 = unit(p, b);
      let bis = { x: u1.x + u2.x, y: u1.y + u2.y }; const bl = Math.hypot(bis.x, bis.y) || 1; bis = { x: bis.x / bl, y: bis.y / bl };
      const inner = inPoly({ x: f.vs[i].x + (bis.x) * 1e-3, y: f.vs[i].y - (bis.y) * 1e-3 }, f.vs);
      return { p, u1, u2, bis: inner ? bis : { x: -bis.x, y: -bis.y }, reflex: !inner };
    };
    d.rights.forEach(at => { const v = findVertex(at); if (v) { const c = corner(v.k, v.i); body += square(c.p, c.u1, c.u2); } });
    d.angles.forEach(an => {
      const v = findVertex(an.at);
      if (!v) return;
      const c = corner(v.k, v.i);
      const a1 = Math.atan2(c.u1.y, c.u1.x), a2 = Math.atan2(c.u2.y, c.u2.x);
      let th = Math.acos(Math.max(-1, Math.min(1, c.u1.x * c.u2.x + c.u1.y * c.u2.y)));
      if (c.reflex) th = 2 * Math.PI - th;
      const ab = Math.atan2(c.bis.y, c.bis.x);
      const dir = Math.abs(((a1 + th / 2 - ab) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) < 1e-3 ? 1 : -1;
      const R = 22, pts = [];
      for (let j = 0; j <= 24; j++) { const t = a1 + dir * th * j / 24; pts.push(`${(c.p.x + R * Math.cos(t)).toFixed(1)},${(c.p.y + R * Math.sin(t)).toFixed(1)}`); }
      body += `<polyline points="${pts.join(' ')}" fill="none" stroke="${BLUE}" stroke-width="1.8"/>`;
      const lr = R + 8 + dgTextW(an.text, 14) / 2;
      labels += dgT(c.p.x + c.bis.x * lr, c.p.y + c.bis.y * lr + 5, an.text, { size: 14, weight: 800, fill: BLUE });
    });
    return dgSvg(Y0 + (named ? 62 : 34), body + labels);
  }

  function circleSvg(d) {
    const R = 92, cx = DG_W / 2, cy = 12 + R;
    let body = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${BLUE}" fill-opacity="0.08" stroke="${DG_INK}" stroke-width="2.2"/><circle cx="${cx}" cy="${cy}" r="3.5" fill="${DG_INK}"/>`;
    if (d.what === 'radius') { body += `<line x1="${cx}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${DG_INK}" stroke-width="1.8"/>` + dgT(cx + R / 2, cy - 9, d.label); }
    else { body += `<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${DG_INK}" stroke-width="1.8"/>` + dgT(cx + R / 2, cy - 9, d.label); }
    if (d.center) body += dgT(cx - 6, cy + 20, d.center, { weight: 800, anchor: 'end' });
    return dgSvg(cy + R + 12, body);
  }

  function anglesSvg(d) {
    const len = 150, rad = a => a * Math.PI / 180;
    const ends = d.rays.map(a => ({ x: Math.cos(rad(a)) * len, y: -Math.sin(rad(a)) * len }));
    const ys = [0, ...ends.map(e => e.y)], xs = [0, ...ends.map(e => e.x)];
    const cx = DG_W / 2 - (Math.max(...xs) + Math.min(...xs)) / 2, cy = 26 - Math.min(...ys);
    let body = '';
    d.rays.forEach((a, i) => {
      const e = ends[i], ex = cx + e.x, ey = cy + e.y, ux = Math.cos(rad(a)), uy = -Math.sin(rad(a));
      body += `<line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="${DG_INK}" stroke-width="2"/>`;
      body += `<path d="M${ex + ux * 6} ${ey + uy * 6} L${ex - ux * 6 - uy * 5} ${ey - uy * 6 + ux * 5} L${ex - ux * 6 + uy * 5} ${ey - uy * 6 - ux * 5} z" fill="${DG_INK}"/>`;
      if (d.names[i]) body += dgPlace(ex, ey, ux, uy, d.names[i], { weight: 800, gap: 10 });
    });
    body += `<circle cx="${cx}" cy="${cy}" r="3.5" fill="${DG_INK}"/>`;
    if (d.vertex) body += dgT(cx - 8, cy + 20, d.vertex, { weight: 800, anchor: 'end' });
    d.rights.forEach(r => {
      const u = { x: Math.cos(rad(r.a)), y: -Math.sin(rad(r.a)) }, v = { x: Math.cos(rad(r.b)), y: -Math.sin(rad(r.b)) }, s = 14;
      body += `<path d="M${cx + u.x * s} ${cy + u.y * s} L${cx + (u.x + v.x) * s} ${cy + (u.y + v.y) * s} L${cx + v.x * s} ${cy + v.y * s}" fill="none" stroke="${DG_INK}" stroke-width="1.5"/>`;
    });
    d.arcs.forEach((r, i) => {
      let b = r.b; while (b <= r.a) b += 360;
      const R = 30 + (i % 2) * 6, pts = [];
      for (let j = 0; j <= 30; j++) { const t = rad(r.a + (b - r.a) * j / 30); pts.push(`${(cx + R * Math.cos(t)).toFixed(1)},${(cy - R * Math.sin(t)).toFixed(1)}`); }
      body += `<polyline points="${pts.join(' ')}" fill="none" stroke="${BLUE}" stroke-width="1.8"/>`;
      if (r.text) { const m = rad((r.a + b) / 2), lr = R + 14 + dgTextW(r.text, 14) / 2.2; body += dgT(cx + lr * Math.cos(m), cy - lr * Math.sin(m) + 5, r.text, { size: 14, weight: 800, fill: BLUE }); }
    });
    return dgSvg(cy + Math.max(...ys) + 30, body);
  }

  function transversalSvg(d) {
    const W = Math.min(DG_W, 440), X = (DG_W - W) / 2, yA = 60, yB = 170, a = d.angle * Math.PI / 180;
    const cxA = X + W / 2 + (yB - yA) / 2 / Math.tan(a), cxB = X + W / 2 - (yB - yA) / 2 / Math.tan(a);
    const ext = 50, ux = Math.cos(a), uy = -Math.sin(a);
    const t0 = { x: cxB - ux * ext / Math.sin(a), y: yB - uy * ext / Math.sin(a) }, t1 = { x: cxA + ux * ext / Math.sin(a), y: yA + uy * ext / Math.sin(a) };
    let body = '';
    [yA, yB].forEach(y => {
      body += `<line x1="${X}" y1="${y}" x2="${X + W}" y2="${y}" stroke="${DG_INK}" stroke-width="2"/>${ARROW_R(X + W + 4, y)}<path d="M${X - 4} ${y} l9 -5 v10 z" fill="${DG_INK}"/>`;
      body += `<path d="M${X + 40} ${y - 5} l7 5 l-7 5" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
    });
    body += `<line x1="${t0.x}" y1="${t0.y}" x2="${t1.x}" y2="${t1.y}" stroke="${DG_INK}" stroke-width="2"/>`;
    // positions: 1 upper-left, 2 upper-right, 3 lower-left, 4 lower-right (top crossing); 5-8 the same at the bottom crossing
    d.labels.forEach(l => {
      const top = l.k <= 4, j = (l.k - 1) % 4, c = top ? { x: cxA, y: yA } : { x: cxB, y: yB };
      const th = [(a + Math.PI) / 2, a / 2, Math.PI + a / 2, (3 * Math.PI + a) / 2][j];
      const r = 24 + dgTextW(l.text, 14) / 2.4;
      body += dgT(c.x + r * Math.cos(th), c.y - r * Math.sin(th) + 5, l.text, { size: 14, weight: 800, fill: BLUE });
    });
    return dgSvg(yB + 60, body);
  }

  function prismSvg(d) {
    let [l, w, h] = d.grid || [dgMeasure(d.l, 5), dgMeasure(d.w, 3), dgMeasure(d.h, 2)];
    const diag = !d.grid && !d.corner && (d.fd || d.sd);
    if (diag) {
      // a box drawn for its diagonals is a sketch: no edge so short that the triangles inside it get lost
      const m = Math.max(l, w, h);
      l = Math.max(l, 0.75 * m); h = Math.max(h, 0.55 * m); w = Math.min(Math.max(w, 0.45 * m), 0.7 * Math.max(l, h));
    }
    const k = diag ? 0.95 : 0.55, cs = Math.cos(Math.PI / 6) * k, sn = Math.sin(Math.PI / 6) * k;
    const s = Math.min((DG_W - 160) / (l + w * cs), 210 / (h + w * sn), 60);
    const dx = w * cs * s, dy = w * sn * s, L = l * s, H = h * s;
    const x0 = (DG_W - L - dx) / 2, y0 = 14 + dy + (diag && d.vn ? 10 : 0);
    const F = [[x0, y0], [x0 + L, y0], [x0 + L, y0 + H], [x0, y0 + H]];
    const P = pts => pts.map(p => p.join(',')).join(' ');
    let body = '';
    body += `<polygon points="${P([[x0, y0], [x0 + dx, y0 - dy], [x0 + L + dx, y0 - dy], [x0 + L, y0]])}" fill="${BLUE}" fill-opacity="0.14" stroke="${DG_INK}" stroke-width="2" stroke-linejoin="round"/>`;
    body += `<polygon points="${P([[x0 + L, y0], [x0 + L + dx, y0 - dy], [x0 + L + dx, y0 + H - dy], [x0 + L, y0 + H]])}" fill="${BLUE}" fill-opacity="0.2" stroke="${DG_INK}" stroke-width="2" stroke-linejoin="round"/>`;
    body += `<polygon points="${P(F)}" fill="${BLUE}" fill-opacity="0.06" stroke="${DG_INK}" stroke-width="2" stroke-linejoin="round"/>`;
    const hid = `stroke="${DG_INK}" stroke-width="1.4" stroke-dasharray="6 5"`;
    if (!d.grid) body += `<line x1="${x0 + dx}" y1="${y0 - dy}" x2="${x0 + dx}" y2="${y0 + H - dy}" ${hid}/><line x1="${x0 + dx}" y1="${y0 + H - dy}" x2="${x0 + L + dx}" y2="${y0 + H - dy}" ${hid}/><line x1="${x0 + dx}" y1="${y0 + H - dy}" x2="${x0}" y2="${y0 + H}" ${hid}/>`;
    if (d.cubes && [l, w, h].every(v => Number.isInteger(v) && v <= 12)) {
      const ln = (a, b) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${DG_INK}" stroke-width="0.9"/>`;
      for (let i = 1; i < l; i++) { body += ln([x0 + i * s, y0], [x0 + i * s, y0 + H]) + ln([x0 + i * s, y0], [x0 + i * s + dx, y0 - dy]); }
      for (let j = 1; j < h; j++) { body += ln([x0, y0 + j * s], [x0 + L, y0 + j * s]) + ln([x0 + L, y0 + j * s], [x0 + L + dx, y0 + j * s - dy]); }
      for (let m = 1; m < w; m++) { const ox = m * cs * s, oy = m * sn * s; body += ln([x0 + ox, y0 - oy], [x0 + L + ox, y0 - oy]) + ln([x0 + L + ox, y0 - oy], [x0 + L + ox, y0 + H - oy]); }
    }
    if (d.corner && !d.grid) {
      // Corner cut: P on the top front edge, Q on the top edge going back, R on the front vertical edge,
      // each the given distance from the top front right corner; the cut triangle shaded.
      const a = dgMeasure(d.corner, NaN);
      if (a > 0 && a < Math.min(l, w, h)) {
        const C = [x0 + L, y0], Pp = [x0 + L - a * s, y0], Qp = [x0 + L + a * cs * s, y0 - a * sn * s], Rp = [x0 + L, y0 + a * s];
        const [n1, n2, n3] = (d.cnames && d.cnames.length === 3) ? d.cnames : ['P', 'Q', 'R'];
        // the cut-off pieces of the three corner edges are gone: drawn thin and dashed
        [Pp, Qp, Rp].forEach(q => { body += `<line x1="${q[0]}" y1="${q[1]}" x2="${C[0]}" y2="${C[1]}" stroke="#fff" stroke-width="3.2"/><line x1="${q[0]}" y1="${q[1]}" x2="${C[0]}" y2="${C[1]}" stroke="${DG_INK}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.6"/>`; });
        body += `<polygon points="${P([Pp, Qp, Rp])}" fill="${BLUE}" fill-opacity="0.35" stroke="${BLUE}" stroke-width="2" stroke-linejoin="round"/>`;
        [[Pp, n1, 0, -10, 'middle'], [Qp, n2, -4, -11, 'end'], [Rp, n3, -9, 6, 'end']].forEach(([q, t, ox, oy, an]) => {
          body += `<circle cx="${q[0]}" cy="${q[1]}" r="4.5" fill="${DG_INK}"/>` + dgT(q[0] + ox, q[1] + oy, t, { anchor: an, weight: 800 });
        });
        const lab = (p1, ox, oy, an) => dgT((p1[0] + C[0]) / 2 + ox, (p1[1] + C[1]) / 2 + oy, d.corner, { anchor: an, size: 13, fill: BLUE, weight: 700 });
        body += lab(Pp, 0, -10, 'middle') + lab(Rp, 7, 5, 'start');
      }
    }
    let legendH = 0;
    if (diag) {
      // corners: bottom P (front left), Q (front right), R (back right), S (back left); tops P', Q', R', S' above them
      const Pb = [x0, y0 + H], Qb = [x0 + L, y0 + H], Rb = [x0 + L + dx, y0 + H - dy], Sb = [x0 + dx, y0 + H - dy];
      const up = p => [p[0], p[1] - H];
      const Rt = up(Rb), sh = d.shade || '';
      const face = /face|1|both|all/.test(sh), space = /space|2|both|all/.test(sh);
      body += `<defs><pattern id="dgHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="${DG_INK}" stroke-width="1" opacity="0.55"/></pattern><pattern id="dgDots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="${DG_INK}" opacity="0.6"/></pattern></defs>`;
      if (face) body += `<polygon points="${P([Pb, Qb, Rb])}" fill="url(#dgHatch)" stroke="none"/>`;
      if (space) body += `<polygon points="${P([Pb, Rb, Rt])}" fill="url(#dgDots)" stroke="none"/>`;
      const thick = (a, b) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${DG_INK}" stroke-width="3" stroke-linecap="round"/>`;
      const sq = (c, a, b) => {
        const u = (p) => { const vx = p[0] - c[0], vy = p[1] - c[1], n = Math.hypot(vx, vy); return [vx / n * 10, vy / n * 10]; };
        const [ax, ay] = u(a), [bx, by] = u(b);
        return `<polyline points="${c[0] + ax},${c[1] + ay} ${c[0] + ax + bx},${c[1] + ay + by} ${c[0] + bx},${c[1] + by}" fill="none" stroke="${DG_INK}" stroke-width="1.4"/>`;
      };
      if (d.fd || face || space) body += thick(Pb, Rb);
      if (d.sd || space) body += thick(Pb, Rt);
      if (face) body += sq(Qb, Pb, Rb);
      if (space || d.sd) body += sq(Rb, Pb, Rt);
      const lbl = v => v && !/^(yes|true|on)$/i.test(v) ? v : '';
      const fl = lbl(d.fd), sl = lbl(d.sd);
      if (fl) body += dgT(Pb[0] + (Rb[0] - Pb[0]) * 0.62, Pb[1] + (Rb[1] - Pb[1]) * 0.62 + 17, fl, { weight: 800 });
      if (sl) body += dgT((Pb[0] + Rt[0]) / 2 - 9, (Pb[1] + Rt[1]) / 2 - 2, sl, { anchor: 'end', weight: 800 });
      if (d.vn) {
        const [n1, n2, n3, n4, n5, n6, n7, n8] = d.vn, o = { weight: 700, size: 14 };
        body += dgT(Pb[0] - 8, Pb[1] + 14, n1, { ...o, anchor: 'end' }) + dgT(Qb[0] + 4, Qb[1] + 20, n2, o)
          + dgT(Rb[0] + 9, Rb[1] + 6, n3, { ...o, anchor: 'start' }) + dgT(Sb[0] + 6, Sb[1] - 6, n4, { ...o, anchor: 'start' })
          + dgT(Pb[0] - 8, y0 - 4, n5, { ...o, anchor: 'end' }) + dgT(Qb[0] - 6, y0 + 16, n6, { ...o, anchor: 'end' })
          + dgT(Rt[0] + 8, Rt[1] - 4, n7, { ...o, anchor: 'start' }) + dgT(Sb[0], y0 - dy - 7, n8, o);
      }
      (d.legend || []).forEach((t, i) => {
        const yy = y0 + H + 38 + i * 22, xx = (DG_W - 220) / 2;
        body += `<rect x="${xx}" y="${yy}" width="18" height="14" fill="url(#${i ? 'dgDots' : 'dgHatch'})" stroke="${DG_INK}" stroke-width="1"/>` + dgT(xx + 26, yy + 12, t, { anchor: 'start', size: 13, weight: 600 });
      });
      legendH = (d.legend || []).length ? 14 + 22 * d.legend.length : 0;
    }
    if (d.l) body += dgT(x0 + L / 2, y0 + H + (d.unit ? 36 : 24), d.l);
    if (d.h && diag) body += dgT(x0 + L + dx + 10, y0 - dy + H / 2 + 5, d.h, { anchor: 'start', weight: 700 });
    else if (d.h) body += dgT(x0 - 10, y0 + H / 2 + 5, d.h, { anchor: 'end', weight: 700 });
    if (d.w) body += dgT(x0 + L + dx / 2 + 10, y0 + H - dy / 2 + 14, d.w, { anchor: 'start', weight: 700 });
    if (d.unit) {
      // the edge of one small cube: a dimension line under the first cube of the front row
      const yy = y0 + H + 10, a = x0, b = x0 + s;
      body += `<line x1="${a}" y1="${yy}" x2="${b}" y2="${yy}" stroke="${BLUE}" stroke-width="1.6"/><line x1="${a}" y1="${yy - 5}" x2="${a}" y2="${yy + 5}" stroke="${BLUE}" stroke-width="1.6"/><line x1="${b}" y1="${yy - 5}" x2="${b}" y2="${yy + 5}" stroke="${BLUE}" stroke-width="1.6"/>`;
      body += dgT(d.l ? a - 8 : (a + b) / 2, yy + (d.l ? 5 : 20), d.unit, { anchor: d.l ? 'end' : 'middle', weight: 700, fill: BLUE, size: 14 });
    }
    return dgSvg(y0 + H + (d.unit ? (d.l ? 46 : 40) : 34) + legendH, body);
  }

  function pyramidSvg(d) {
    // Square pyramid in the same oblique view as the prism: hidden edges dashed, the slant height
    // from the apex to the middle of the front base edge, the height from the apex to the center.
    const b = dgMeasure(d.base, 6), sl = dgMeasure(d.slant, NaN), hv = dgMeasure(d.h, NaN);
    const hgt = isFinite(hv) ? hv : isFinite(sl) && sl > b / 2 ? Math.sqrt(sl * sl - b * b / 4) : b * 0.8;
    const k = 0.55, cs = Math.cos(Math.PI / 6) * k, sn = Math.sin(Math.PI / 6) * k;
    const s = Math.min((DG_W - 180) / (b + b * cs), 230 / (hgt + b * sn), 60);
    const W = (b + b * cs) * s, x0 = (DG_W - W) / 2, yb = 16 + (hgt + b * sn) * s;
    const P = (x, y) => [x0 + x * s, yb - y * s];
    const FL = P(0, 0), FR = P(b, 0), BR = P(b + b * cs, b * sn), BL = P(b * cs, b * sn);
    const C = P((b + b * cs) / 2, b * sn / 2), A = P((b + b * cs) / 2, b * sn / 2 + hgt), M = P(b / 2, 0);
    const ln = (p, q, dash, w = 2) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${DG_INK}" stroke-width="${dash ? 1.4 : w}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`;
    let body = `<polygon points="${[A, FL, FR].map(p => p.join(',')).join(' ')}" fill="${BLUE}" fill-opacity="0.08"/><polygon points="${[A, FR, BR].map(p => p.join(',')).join(' ')}" fill="${BLUE}" fill-opacity="0.18"/>`;
    body += ln(BL, FL, true) + ln(BL, BR, true) + ln(A, BL, true);
    body += ln(FL, FR) + ln(FR, BR) + ln(A, FL) + ln(A, FR) + ln(A, BR);
    if (d.slant) {
      body += `<line x1="${A[0]}" y1="${A[1]}" x2="${M[0]}" y2="${M[1]}" stroke="${BLUE}" stroke-width="1.8" stroke-dasharray="6 4"/>`;
      body += dgT((A[0] + M[0]) / 2 + 8, (A[1] + M[1]) / 2 + 12, d.slant, { anchor: 'start', weight: 700, fill: BLUE }).replace('<text ', '<text stroke="#fff" stroke-width="5" paint-order="stroke" ');
    }
    if (d.h) {
      body += `<line x1="${A[0]}" y1="${A[1]}" x2="${C[0]}" y2="${C[1]}" stroke="${DG_INK}" stroke-width="1.6" stroke-dasharray="3 4"/>`;
      body += `<path d="M${C[0]} ${C[1] - 10} h9 v10" fill="none" stroke="${DG_INK}" stroke-width="1.3"/>`;
      body += dgT(C[0] - 8, (A[1] + C[1]) / 2 + 5, d.h, { anchor: 'end', weight: 700 }).replace('<text ', '<text stroke="#fff" stroke-width="5" paint-order="stroke" ');
    }
    body += dgT((FL[0] + FR[0]) / 2, yb + 24, d.base);
    return dgSvg(yb + 34, body);
  }

  function netSvg(d) {
    const R = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${BLUE}" fill-opacity="0.08" stroke="${DG_INK}" stroke-width="2"/>`;
    const Pg = pts => `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${BLUE}" fill-opacity="0.08" stroke="${DG_INK}" stroke-width="2" stroke-linejoin="round"/>`;
    let body = '', Ht = 0;
    if (d.solid === 'prism') {
      const l = dgMeasure(d.l, 6), w = dgMeasure(d.w, 4), h = dgMeasure(d.h, 3);
      const s = Math.min((DG_W - 130) / (2 * l + 2 * w), 300 / (h + 2 * w), 40);
      const Wd = (2 * l + 2 * w) * s, x0 = (DG_W - Wd) / 2 + 20, y0 = 30 + w * s;
      const cols = [w, l, w, l]; let x = x0;
      cols.forEach(c => { body += R(x, y0, c * s, h * s); x += c * s; });
      body += R(x0 + w * s, y0 - w * s, l * s, w * s) + R(x0 + w * s, y0 + h * s, l * s, w * s);
      body += dgT(x0 + w * s + l * s / 2, y0 - w * s - 8, d.l);
      body += dgT(x0 + w * s - 8, y0 - w * s / 2 + 5, d.w, { anchor: 'end', weight: 700 });
      body += dgT(x0 - 8, y0 + h * s / 2 + 5, d.h, { anchor: 'end', weight: 700 });
      Ht = y0 + h * s + w * s + 12;
    } else if (d.solid === 'pyramid') {
      const b = dgMeasure(d.base, 6), sl = dgMeasure(d.slant, 5);
      const s = Math.min(320 / (b + 2 * sl), 40), B = b * s, S = sl * s;
      const x0 = (DG_W - B) / 2, y0 = 12 + S;
      body += R(x0, y0, B, B);
      body += Pg([[x0, y0], [x0 + B, y0], [x0 + B / 2, y0 - S]]) + Pg([[x0, y0 + B], [x0 + B, y0 + B], [x0 + B / 2, y0 + B + S]]);
      body += Pg([[x0, y0], [x0, y0 + B], [x0 - S, y0 + B / 2]]) + Pg([[x0 + B, y0], [x0 + B, y0 + B], [x0 + B + S, y0 + B / 2]]);
      body += `<line x1="${x0 + B / 2}" y1="${y0}" x2="${x0 + B / 2}" y2="${y0 - S}" stroke="${DG_INK}" stroke-width="1.6" stroke-dasharray="6 5"/>`;
      body += dgT(x0 + B / 2 + 6, y0 - S * 0.22 + 5, d.slant, { anchor: 'start', weight: 700, size: 14 });
      body += dgT(x0 + B / 2, y0 + B - 10, d.base, { weight: 700 });
      Ht = y0 + B + S + 12;
    } else {
      const b = dgMeasure(d.base, 6), h = dgMeasure(d.h, 4), L = dgMeasure(d.l, 10);
      const sd = d.side ? dgMeasure(d.side, Math.hypot(b / 2, h)) : Math.hypot(b / 2, h);
      const s = Math.min((DG_W - 80) / (2 * sd + b), 330 / (L + 2 * h), 36);
      const x0 = (DG_W - (2 * sd + b) * s) / 2, y0 = 12 + h * s;
      body += R(x0, y0, sd * s, L * s) + R(x0 + sd * s, y0, b * s, L * s) + R(x0 + (sd + b) * s, y0, sd * s, L * s);
      const mx = x0 + (sd + b / 2) * s;
      body += Pg([[x0 + sd * s, y0], [x0 + (sd + b) * s, y0], [mx, y0 - h * s]]) + Pg([[x0 + sd * s, y0 + L * s], [x0 + (sd + b) * s, y0 + L * s], [mx, y0 + (L + h) * s]]);
      body += `<line x1="${mx}" y1="${y0}" x2="${mx}" y2="${y0 - h * s}" stroke="${DG_INK}" stroke-width="1.6" stroke-dasharray="6 5"/>`;
      body += dgT(mx + 6, y0 - h * s * 0.22 + 4, d.h, { anchor: 'start', weight: 700, size: 14 });
      body += dgT(mx, y0 + 22, d.base, { weight: 700 });
      body += dgT(x0 - 8, y0 + L * s / 2 + 5, d.l, { anchor: 'end', weight: 700 });
      if (d.side) body += dgT(x0 + sd * s / 2, y0 - 8, d.side, { weight: 700 });
      Ht = y0 + (L + h) * s + 12;
    }
    return dgSvg(Ht, body);
  }

  function moreSvg(d) {
    if (d.kind === 'factfamily') {
      const cx = DG_W / 2, T = { x: cx, y: 62 }, Lf = { x: cx - 125, y: 236 }, R = { x: cx + 125, y: 236 }, r = 31;
      let body = `<polygon points="${[T, Lf, R].map(p => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${DG_INK}" stroke-width="2"/>`;
      [[T, d.top], [Lf, d.left], [R, d.right]].forEach(([p, v]) => {
        body += `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#fff" stroke="${DG_INK}" stroke-width="2.2"/>` + dgT(p.x, p.y + 7, v, { size: v.length > 4 ? 16 : 20, weight: 800 });
      });
      body += dgT(cx, T.y - r - 8, 'product', { size: 13, weight: 700, fill: '#666' }) + dgT(cx, 176, '× ÷', { size: 18, weight: 800, fill: '#666' });
      return dgSvg(280, body);
    }
    if (d.kind === 'graph') return graphSvg(d);
    if (d.kind === 'dotplot') return dotplotSvg(d);
    if (d.kind === 'histogram') return barsSvg(d, true);
    if (d.kind === 'bargraph') return barsSvg(d, false);
    if (d.kind === 'boxplot') return boxplotSvg(d);
    if (d.kind === 'grid') {
      const s = Math.min(28, (DG_W - 40) / d.c, 300 / d.r), W = s * d.c, H = s * d.r, x0 = (DG_W - W) / 2, y0 = 10;
      let body = '';
      for (let k = 0; k < d.sh; k++) {
        const i = Math.floor(k / d.c), j = k % d.c;
        body += `<rect x="${(x0 + j * s).toFixed(1)}" y="${(y0 + i * s).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" fill="#8fb3e0"/>`;
      }
      for (let i = 1; i < d.r; i++) body += `<line x1="${x0}" y1="${(y0 + i * s).toFixed(1)}" x2="${x0 + W}" y2="${(y0 + i * s).toFixed(1)}" stroke="${DG_INK}" stroke-width="1"/>`;
      for (let j = 1; j < d.c; j++) body += `<line x1="${(x0 + j * s).toFixed(1)}" y1="${y0}" x2="${(x0 + j * s).toFixed(1)}" y2="${y0 + H}" stroke="${DG_INK}" stroke-width="1"/>`;
      body += `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="none" stroke="${DG_INK}" stroke-width="2.2"/>`;
      return dgSvg(H + 20, body);
    }
    if (d.kind === 'shape') return shapeSvg(d);
    if (d.kind === 'circle') return circleSvg(d);
    if (d.kind === 'angles') return anglesSvg(d);
    if (d.kind === 'transversal') return transversalSvg(d);
    if (d.kind === 'prism') return prismSvg(d);
    if (d.kind === 'pyramid') return pyramidSvg(d);
    if (d.kind === 'net') return netSvg(d);
    return '';
  }

  function moreText(d) {
    if (d.kind === 'factfamily') return `A fact family triangle: a large triangle with a circle at each corner. The top circle contains "${dgShow(d.top)}" with the small label "product" above it; the bottom-left circle contains "${dgShow(d.left)}"; the bottom-right circle contains "${dgShow(d.right)}". The symbols "× ÷" in the middle. No other text.`;
    const pt = q => `${q.name}(${dgFmt(q.x)}, ${dgFmt(q.y)})`;
    const ax = (a, w) => `${w} axis${a.label ? ` labeled "${a.label}"` : ''}, from ${dgFmt(a.min)} to ${dgFmt(a.max)}, labeled every ${dgFmt(a.step)}`;
    if (d.kind === 'graph') {
      const four = d.x.min < 0 || d.y.min < 0;
      return `A ${four ? 'coordinate plane with all four quadrants' : 'first-quadrant coordinate plane'} with light grey grid lines. ${ax(d.x, 'Horizontal')}. ${ax(d.y, 'Vertical')}. ` +
        (d.points.length ? `Solid black dots at exactly ${d.points.map(pt).join(', ')}${d.labels === 'no' ? ', with no labels' : ''}.` + (d.line ? ' A straight line joins the dots.' : '') : '') +
        d.polys.map(pg => ` A ${pg.closed ? 'closed polygon' : 'segment'} through ${pg.pts.map(pt).join(', ')}.`).join('') +
        (d.trend ? ` A straight trend line from ${pt(d.trend[0])} to ${pt(d.trend[1])}.` : '') +
        (!d.points.length && !d.polys.length ? ' No points are plotted (an empty grid for the student).' : '') + ' No other text.';
    }
    if (d.kind === 'dotplot') return `A dot plot over a number line from ${dgFmt(d.axis.min)} to ${dgFmt(d.axis.max)}, ticks every ${dgFmt(d.axis.step)}${d.axis.label ? `, labeled "${d.axis.label}"` : ''}. ` +
      d.sets.map(s => `${s.label ? `Row "${s.label}": ` : ''}stacked dots for the values ${s.vals.map(dgFmt).join(', ')} (one dot per value).`).join(' ') + ' No other text.';
    if (d.kind === 'histogram') return `A histogram with touching bars. Horizontal axis "${d.x.label}" with bin edges ${dgTicks(d.x).map(dgFmt).join(', ')}; vertical axis "${d.y.label}" from 0 to ${dgFmt(d.y.max)}. Bar heights from left to right: ${d.counts.map(c => c == null ? 'blank' : dgFmt(c)).join(', ')}. No other text.`;
    if (d.kind === 'bargraph') return `A vertical bar graph${d.y.label ? `, vertical axis "${d.y.label}" from 0 to ${dgFmt(d.y.max)}` : ''}. Bars: ${d.bars.map(b => `"${b.label}" = ${b.v == null ? 'blank' : dgFmt(b.v)}`).join(', ')}. No other text.`;
    if (d.kind === 'boxplot') return `A box plot over a number line from ${dgFmt(d.axis.min)} to ${dgFmt(d.axis.max)}, ticks every ${dgFmt(d.axis.step)}${d.axis.label ? `, labeled "${d.axis.label}"` : ''}. ` +
      d.sets.map(s => `${s.label ? `"${s.label}": ` : ''}minimum ${s.v[0]}, first quartile ${s.v[1]}, median ${s.v[2]}, third quartile ${s.v[3]}, maximum ${s.v[4]}.`).join(' ') + ' No other text.';
    if (d.kind === 'shape') return `A flat geometric figure, black outlines, light fill${d.grid ? ', on a square unit grid' : ''}. ` +
      d.figs.map(f => `${f.name ? `Figure "${f.name}": ` : ''}vertices ${f.vs.map(pt).join(', ')}; side labels ${f.sides.map(s => s ? `"${s}"` : '(none)').join(', ')}.`).join(' ') +
      d.dashed.map(l => ` A dashed line from ${pt(l.a)} to ${pt(l.b)}${l.text ? ` labeled "${l.text}"` : ''}.`).join('') + ' No other text.';
    if (d.kind === 'grid') return `A grid of ${d.r} rows and ${d.c} columns of equal squares (${d.r * d.c} squares in all), black lines. Exactly ${d.sh} squares are shaded light blue, filling the rows from the top left, left to right; the other squares are white. No text, no numbers.`;
    if (d.kind === 'circle') return `A circle with its center marked${d.center ? ` "${d.center}"` : ''} and its ${d.what} drawn and labeled "${d.label}". No other text.`;
    if (d.kind === 'angles') return `Rays from one point at directions ${d.rays.join('°, ')}° (0° pointing right, counterclockwise). ` + d.arcs.map(a => `Arc from ${a.a}° to ${a.b}° labeled "${a.text}".`).join(' ') + ' No other text.';
    if (d.kind === 'transversal') return `Two parallel horizontal lines cut by a transversal at ${d.angle}°. Angle labels: ${d.labels.map(l => `position ${l.k} = "${l.text}"`).join(', ')}. No other text.`;
    if (d.kind === 'pyramid') return `A square pyramid drawn in 3-D perspective, hidden edges dashed, the apex above the center of the square base. One front base edge labeled "${d.base}".${d.slant ? ` A dashed segment from the apex to the midpoint of the front base edge, on the front face, labeled "${d.slant}" (the slant height).` : ''}${d.h ? ` A dashed vertical segment from the apex down to the center of the base, labeled "${d.h}" (the height).` : ''} No other text.`;
    if (d.kind === 'prism' && d.grid) return `A rectangular prism packed with identical small cubes: exactly ${d.grid[0]} cubes long, ${d.grid[1]} cubes wide and ${d.grid[2]} cubes high, every cube edge drawn on the visible faces.${d.unit ? ` Only one label: "${d.unit}" on one edge of one small cube.` : ''}${d.l ? ` The prism's edges are labeled length "${d.l}", width "${d.w}", height "${d.h}".` : ''} No other text.`;
    if (d.kind === 'prism') return `A rectangular prism drawn in perspective, hidden edges dashed, labeled length "${d.l}", width "${d.w}", height "${d.h}".${d.corner ? ` A plane cuts off the top front right corner through three points, each ${d.corner} from that corner along the three edges that meet there; the cut triangle is shaded.` : ''} No other text.`;
    if (d.kind === 'net') return d.solid === 'pyramid' ? `The net of a square pyramid: a square base labeled "${d.base}" with four triangles, slant height "${d.slant}". No other text.`
      : d.solid === 'triprism' ? `The net of a triangular prism: three rectangles of length "${d.l}" and two triangles with base "${d.base}" and height "${d.h}". No other text.`
      : `The net of a rectangular prism (six rectangles in a cross shape) labeled "${d.l}", "${d.w}", "${d.h}". No other text.`;
    return '';
  }

  // Long division worked by the code from the two numbers: "1,344 ÷ 12" (or "12 ) 1344").
  // A decimal divisor is first made whole (both numbers times 10, 100…). A decimal dividend
  // goes on with zeros (up to 3) until nothing is left; a whole one keeps its remainder (R).
  // Options: "quotient: blank" (no quotient digits), "work: no" (only the set-up).
  function longDiv(parts) {
    let a = '', b = '', blankQ = false, noWork = false, decOpt = false;
    parts.forEach(p => {
      const o = p.match(/^(quotient|work|steps|decimal)\s*:\s*(.*)$/i);
      if (o) { if (/^decimal/i.test(o[1])) decOpt = /^(yes|true|on)/i.test(o[2].trim()); else if (/^quotient/i.test(o[1])) blankQ = /blank|hide|hidden|empty|no/i.test(o[2]); else noWork = /^(no|none|hide|hidden|false)/i.test(o[2].trim()); return; }
      let m = p.match(/^([\d,.\s]*\d)\s*(?:÷|\/|divided by)\s*([\d,.\s]*\d)$/i);
      if (m) { a = m[1]; b = m[2]; return; }
      m = p.match(/^([\d,.\s]*\d)\s*(?:\)|⟌|\|)\s*([\d,.\s]*\d)$/);
      if (m) { a = m[2]; b = m[1]; }
    });
    a = a.replace(/[,\s]/g, ''); b = b.replace(/[,\s]/g, '');
    if (!/^\d*\.?\d+$/.test(a) || !/^\d*\.?\d+$/.test(b) || !(+b > 0)) return null;
    // Whole divisor: move both decimal points.
    const sh = (b.split('.')[1] || '').length;
    const move = (x, k) => { let [w, f = ''] = x.split('.'); f = f.padEnd(k, '0'); w = (w + f.slice(0, k)).replace(/^0+(?=\d)/, ''); f = f.slice(k); return f ? `${w}.${f}` : w; };
    a = move(a, sh); b = move(b, sh);
    const d = +b;
    if (!Number.isInteger(d) || d < 1 || d > 9999) return null;
    // A fraction written as a decimal (3 ÷ 8, or "decimal: yes"): go on past the decimal point with zeros until the
    // remainder is 0 (terminating) or a remainder comes back (repeating, the repeating digits get a bar).
    const toDec = !a.includes('.') && (decOpt || +a < d);
    if (toDec) a += '.';
    const hasPt = a.includes('.');
    const chars = a.split('');
    if (chars.filter(c => c !== '.').length > 9) return null;
    const D = [], col = [];
    chars.forEach((c, k) => { if (c !== '.') { D.push(+c); col.push(k); } });
    const onesIdx = hasPt ? chars.indexOf('.') - 1 : D.length - 1;
    let k0 = 0, cur = D[0];
    while (cur < d && k0 < D.length - 1) { k0++; cur = cur * 10 + D[k0]; }
    const qd = [], rows = [], seen = new Map();
    let added = 0, i = k0, rem = 0, rep = null;
    for (;;) {
      const q = Math.floor(cur / d), prod = q * d;
      rem = cur - prod; qd[i] = q;
      if (q > 0) { rows.push({ end: i, val: prod, minus: true, ul: true }); rows.push({ end: i, val: rem }); }
      else if (!rows.length) rows.push({ end: i, val: cur, hidden: true });
      if (i === D.length - 1) {
        if (!(hasPt && rem > 0)) break;
        if (toDec) {
          if (seen.has(rem)) { rep = [seen.get(rem) + 1, i]; break; }
          seen.set(rem, i);
          if (added >= 8) break;
        } else if (added >= 3) break;
        D.push(0); chars.push('0'); col.push(chars.length - 1); added++;
      }
      cur = rem * 10 + D[i + 1];
      const last = rows[rows.length - 1];
      last.end = i + 1; last.val = cur;
      i++;
    }
    // Setup only (work: no) of a fraction-to-decimal division: the student does it, so the quotient stays empty and
    // the dividend gets a fixed two zeros (their count does not tell how long the decimal is).
    if (toDec && noWork) {
      const c2 = (a + '00').split('');
      return { kind: 'longdiv', chars: c2, D: [], col: [], rows: [], qd: [], qStart: 0, d, rem: 0, ptCol: c2.indexOf('.'), onesIdx, blankQ: true, noWork, a, b, rep: null };
    }
    const qStart = Math.min(k0, onesIdx);
    for (let k = qStart; k < D.length; k++) if (qd[k] == null) qd[k] = 0;
    return { kind: 'longdiv', chars, D, col, rows, qd, qStart, d, rem: !hasPt && rem > 0 ? rem : 0, ptCol: hasPt ? chars.indexOf('.') : -1, onesIdx, blankQ, noWork, a, b, rep };
  }
  function longDivHtml(L) {
    const n = L.chars.length;
    const isPt = c => c === L.ptCol;
    const cellsOf = (map, ul, minusAt) => Array.from({ length: n }, (_, c) => {
      const cls = [isPt(c) ? 'lg-ld-pt' : '', ul && ul.has(c) ? 'lg-ld-ul' : ''].filter(Boolean).join(' ');
      const m = c === minusAt ? '<span class="lg-ld-m">\u2212</span>' : '';
      return `<td${cls ? ` class="${cls}"` : ''}>${m}${map[c] != null ? map[c] : ''}</td>`;
    }).join('');
    // Quotient row.
    const qmap = {};
    if (!L.blankQ) {
      for (let k = L.qStart; k < L.D.length; k++) qmap[L.col[k]] = L.rep && k >= L.rep[0] && k <= L.rep[1] ? `<span style="text-decoration:overline">${L.qd[k]}</span>` : L.qd[k];
      if (L.ptCol >= 0 && L.D.length - 1 > L.onesIdx) qmap[L.ptCol] = '.';
    }
    const rCell = `<td class="lg-ld-r">${L.rem && !L.blankQ ? `R ${L.rem}` : ''}</td>`;
    let html = `<tr><td class="lg-ld-dvs"></td>${cellsOf(qmap)}${rCell}</tr>`;
    // Dividend row under the bracket.
    const dv = Array.from({ length: n }, (_, c) => `<td class="lg-ld-top${c === 0 ? ' lg-ld-brk' : ''}${isPt(c) ? ' lg-ld-pt' : ''}">${L.chars[c]}</td>`).join('');
    html += `<tr><td class="lg-ld-dvs">${L.d.toLocaleString('en-US')}</td>${dv}<td></td></tr>`;
    if (!L.noWork) {
      L.rows.forEach(r => {
        if (r.hidden) return;
        const s = String(r.val), map = {}, ul = new Set();
        const first = r.end - s.length + 1;
        s.split('').forEach((ch, j) => { map[L.col[first + j]] = ch; });
        if (r.ul) for (let c = L.col[Math.max(0, first)]; c <= L.col[r.end]; c++) ul.add(c);
        html += `<tr><td></td>${cellsOf(map, ul, r.minus ? L.col[Math.max(0, first)] : -1)}<td></td></tr>`;
      });
    }
    return `<div class="lg-diagram"><table class="lg-ld"><tbody>${html}</tbody></table></div>`;
  }

  // Place-value chart of a column addition or subtraction ("3.4 + 1.75", "30 − 12.68") or of one
  // number ("0.482"), worked by the code: decimal points in one column, placeholder zeros in dashed
  // boxes, the regrouped 1s of an addition above, the answer row. Options: "answer: blank", "zeros: no".
  const PV_NAMES = { 6: 'Millions', 5: 'Hundred-thousands', 4: 'Ten-thousands', 3: 'Thousands', 2: 'Hundreds', 1: 'Tens', 0: 'Ones', '-1': 'Tenths', '-2': 'Hundredths', '-3': 'Thousandths', '-4': 'Ten-thousandths' };
  function placeValue(parts) {
    let expr = '', blank = false, zeros = true;
    parts.forEach(p => {
      const o = p.match(/^(answer|sum|difference|zeros?|placeholders?)\s*:\s*(.*)$/i);
      if (o) { if (/^(answer|sum|difference)/i.test(o[1])) blank = /blank|hide|hidden|empty|no|\?/i.test(o[2]); else zeros = !/^(no|none|hide|false)/i.test(o[2].trim()); return; }
      if (/\d/.test(p)) expr = p;
    });
    expr = expr.replace(/\$/g, '').replace(/,(?=\d{3}\b)/g, '').replace(/\s+/g, ' ').trim();
    const m = expr.match(/^(\d*\.?\d+)\s*(?:([+\-−–])\s*(\d*\.?\d+))?$/);
    if (!m) return null;
    const nums = m[3] ? [m[1], m[3]] : [m[1]];
    const op = m[2] ? (m[2] === '+' ? '+' : '−') : '';
    const dec = Math.max(...nums.map(x => (x.split('.')[1] || '').length));
    if (dec > 4) return null;
    const scaled = nums.map(x => { const [w, f = ''] = x.split('.'); return BigInt((w || '0') + f.padEnd(dec, '0')); });
    let res = null;
    if (op) { res = op === '+' ? scaled[0] + scaled[1] : scaled[0] - scaled[1]; if (res < 0n) return null; }
    const toDigits = v => { const s = v.toString().padStart(dec + 1, '0'); return { w: s.slice(0, s.length - dec), f: s.slice(s.length - dec) }; };
    const rows = nums.map((x, i) => { const [w, f = ''] = x.split('.'); return { w: (w || '0').replace(/^0+(?=\d)/, ''), f, given: f.length, op: i ? op : '' }; });
    const ansD = res != null ? toDigits(res) : null;
    const intLen = Math.max(...rows.map(r => r.w.length), ansD ? ansD.w.length : 1);
    if (intLen > (op ? 4 : 7)) return null;
    // Regrouped 1s of an addition, by place (index from the right of the whole row).
    const carries = {};
    if (op === '+') {
      const a = rows[0], b = rows[1], len = intLen + dec;
      const da = (a.w.padStart(intLen, '0') + a.f.padEnd(dec, '0')), db = (b.w.padStart(intLen, '0') + b.f.padEnd(dec, '0'));
      let c = 0;
      for (let k = len - 1; k >= 0; k--) { const t = +da[k] + +db[k] + c; c = t >= 10 ? 1 : 0; if (c && k > 0) carries[k - 1] = 1; }
    }
    return { kind: 'placevalue', rows, ans: ansD, intLen, dec, op, blank, zeros, carries, nums };
  }
  function placeValueHtml(P) {
    const places = [];
    for (let k = P.intLen - 1; k >= 0; k--) places.push(k);
    const decPlaces = []; for (let k = 1; k <= P.dec; k++) decPlaces.push(-k);
    const head = `<tr class="lg-headrow"><td class="lg-pv-op"></td>${places.map(k => `<td>${PV_NAMES[k]}</td>`).join('')}${P.dec ? `<td class="lg-pv-pt">.</td>${decPlaces.map(k => `<td>${PV_NAMES[k]}</td>`).join('')}` : ''}</tr>`;
    let carry = '';
    if (Object.keys(P.carries).length && !P.blank) carry = `<tr class="lg-pv-carry"><td class="lg-pv-op"></td>${[...places.map((_, i) => i), ...(P.dec ? ['pt'] : []), ...decPlaces.map((_, i) => P.intLen + i)].map(i => i === 'pt' ? '<td class="lg-pv-pt"></td>' : `<td>${P.carries[i] ? '1' : ''}</td>`).join('')}</tr>`;
    const row = (w, f, given, opSym, cls) => {
      const wd = w.padStart(P.intLen, ' ');
      const cells = places.map((_, i) => `<td>${wd[i] === ' ' ? '' : wd[i]}</td>`).join('');
      const fd = decPlaces.map((_, i) => {
        if (i < f.length) return `<td>${f[i]}</td>`;
        return `<td>${P.zeros && given != null ? '<span class="lg-pv-z">0</span>' : ''}</td>`;
      }).join('');
      return `<tr${cls ? ` class="${cls}"` : ''}><td class="lg-pv-op">${opSym || ''}</td>${cells}${P.dec ? `<td class="lg-pv-pt">${given === 0 && !P.zeros ? '' : '.'}</td>${fd}` : ''}</tr>`;
    };
    let body = head + carry + P.rows.map(r => row(r.w, r.f, r.given, r.op)).join('');
    if (P.ans) body += P.blank ? `<tr class="lg-pv-sum"><td class="lg-pv-op"></td>${places.map(() => '<td></td>').join('')}${P.dec ? `<td class="lg-pv-pt">.</td>${decPlaces.map(() => '<td></td>').join('')}` : ''}</tr>`
      : row(P.ans.w, P.ans.f, null, '', 'lg-pv-sum');
    return `<div class="lg-tablewrap"><table class="lg-table lg-pv"><tbody>${body}</tbody></table></div>`;
  }

  function parseDiagram(spec) {
    const parts = dgSplit(spec);
    const kind = (parts.shift() || '').toLowerCase().replace(/[\s_-]/g, '');
    if (kind === 'tape' || kind === 'tapediagram') {
      // One row naming a single big or decimal number ("Label: 5,200,000 = downloads", "Label: 0.0006 = …"):
      // that is a place value, not equal boxes; it is drawn as a place-value chart of the number.
      const one = parts.length === 1 && dgRow(parts[0]);
      const pvNum = one && one.rest.trim().match(/^(\d{1,3}(?:,\d{3})+|\d*\.\d+)(?![\d,.])/);
      if (pvNum) return placeValue([pvNum[1]]);
      const rows = parts.map(dgRow).filter(Boolean).map(r => {
        // "3 boxes = 3/5 mile", "3 equal parts, labeled 3/5 mile", "3 parts (3/5 mile)" → "3 = 3/5 mile"
        const rest = r.rest.trim().replace(/^(\d+)\s+(?:equal\s+)?(?:boxes|box|parts|part|units|unit|sections|section|pieces|piece|equal)\b/i, '$1')
          .replace(/^(\d+)\s*\(([^)]*)\)$/, '$1 = $2').replace(/^(\d+)\s*,\s*(?:labeled|label|total|bracket)?\s*:?\s*(.+)$/i, '$1 = $2');
        const m = rest.match(/^(\d+)\s*(?:[x×]\s*([^=]+?))?\s*(?:=\s*(.+))?$/i);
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
      let ticks = null, min = NaN, max = NaN, step = 1, points = [], ineq = null, stop = '', caption = '';
      const arrows = [];
      parts.forEach(p => {
        let m = p.match(/^(-?[\d./\s]+?)\s+to\s+(-?[\d./\s]+)$/i);
        if (m) { min = dgNum(m[1]); max = dgNum(m[2]); return; }
        const r = dgRow(p);
        if (!r) return;
        if (/^step$/i.test(r.label)) step = dgNum(r.rest);
        else if (/^ticks?$/i.test(r.label)) ticks = dgList(r.rest);
        // "P (position 0.74; label only with P)" is the same point as "P=0.74"
        else if (/^points?$/i.test(r.label)) points = dgList(r.rest.replace(/([A-Za-z][A-Za-z ]{0,9}?)\s*\((?:at|position|value|located at)?\s*(-?[\d./]+)\b[^)]*\)/gi, '$1=$2')).filter(Boolean).map(x => { const q = x.match(/^([A-Za-z][A-Za-z ]{0,9}?)\s*=\s*(.+)$/); return q ? { name: q[1], v: q[2].trim() } : { name: '', v: x }; });
        // "arrow: -3 to 4 = +7": an addition arrow drawn above the line, from the start to the end, with its label
        else if (/^arrows?$/i.test(r.label)) { const q = r.rest.trim().match(/^(-?[\d./\s]+?)\s+to\s+(-?[\d./\s]+?)(?:\s*=\s*(.+))?$/i); if (q) arrows.push({ a: q[1].trim(), b: q[2].trim(), text: (q[3] || '').trim().replace(/(^|[\s(])-(?=\d)/g, '$1−') }); }
        else if (/^(inequality|graph|solution)$/i.test(r.label)) {
          // "x < 20" / "20 > x": open circle (< >) or closed circle (≤ ≥) and a shaded ray
          const t = r.rest.trim().replace(/<=|=</g, '≤').replace(/>=|=>/g, '≥');
          let q = t.match(/^[A-Za-z]\w*\s*([<>≤≥])\s*(-?[\d./]+)$/), op, v;
          if (q) { op = q[1]; v = q[2]; } else if ((q = t.match(/^(-?[\d./]+)\s*([<>≤≥])\s*[A-Za-z]\w*$/))) { op = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' }[q[2]]; v = q[1]; }
          if (op) ineq = { v, closed: /[≤≥]/.test(op), left: /[<≤]/.test(op) };
        }
        else if (/^stop$/i.test(r.label)) stop = r.rest.trim();
        else if (/^(label|caption)$/i.test(r.label)) caption = r.rest.trim();
      });
      if (!ticks) {
        if (!isFinite(min) || !isFinite(max) || !(step > 0) || max <= min) return null;
        const n = Math.round((max - min) / step);
        if (n < 1 || n > 24 || Math.abs(min + n * step - max) > 1e-9) return null;
        ticks = Array.from({ length: n + 1 }, (_, k) => String(+(min + k * step).toFixed(6)));
      }
      if (ticks.length < 2 || ticks.length > 25) return null;
      return { kind: 'numberline', ticks, points, ineq, stop, caption, arrows };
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
    if (kind === 'placevalue' || kind === 'placevaluechart' || kind === 'columnaddition' || kind === 'columnsubtraction' || kind === 'column') return placeValue(parts);
    if (kind === 'longdivision' || kind === 'longdiv' || kind === 'division') {
      const d = longDiv(parts);
      if (d) return d;
      return null;
    }
    if (kind === 'ratiotable' || kind === 'table') {
      const rows = parts.map(dgRow).filter(Boolean).map(r => ({ label: r.label, vals: dgList(r.rest) }));
      if (rows.length < 2 || rows.length > 4 || rows.some(r => r.vals.length !== rows[0].vals.length) || rows[0].vals.length > 10) return null;
      return { kind: 'ratiotable', rows };
    }
    return parseMore(kind, parts);
  }

  function diagramHtml(spec) {
    const d = parseDiagram(spec);
    if (!d) return null;
    if (d.kind === 'longdiv') return longDivHtml(d);
    if (d.kind === 'placevalue') return placeValueHtml(d);
    if (d.kind === 'ratiotable') {
      const body = d.rows.map(r => `<tr><td class="lg-rowhead">${inline(r.label)}</td>${r.vals.map(v => `<td>${esc(dgShow(v))}</td>`).join('')}</tr>`).join('');
      return `<div class="lg-tablewrap"><table class="lg-table lg-ratiotable"><tbody>${body}</tbody></table></div>`;
    }
    let svg = '';
    // Part-whole tape: a whole row followed by plain part rows whose boxes add up to it
    // (Whole: 10 | Biked: 4 | Left: 6) → the parts sit side by side under the whole, each labeled below.
    const pwTape = d.kind === 'tape' && d.rows.length >= 3 && d.rows.every(r => !r.each && !r.total) &&
      d.rows[0].n === d.rows.slice(1).reduce((s, r) => s + r.n, 0) &&
      /whole|total|\bnow\b|in all|altogether|entire|full|\(/i.test(d.rows[0].label);
    if (pwTape) {
      const whole = d.rows[0], parts = d.rows.slice(1);
      const labW = dgTextW(whole.label) + 12;
      const bw = Math.min(56, (DG_W - labW - 4) / whole.n), bh = 38, y2 = 4 + bh + 14;
      const lines = (t, w) => { if (dgTextW(t, 14) <= w) return [t]; const pm = t.match(/^(.+?)\s+(\(.*\))$/); if (pm) return [pm[1], pm[2]]; const ws = t.split(' '); let best = [t], bd = 1e9;
        for (let k = 1; k < ws.length; k++) { const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' '), dd = Math.abs(a.length - b.length); if (dd < bd) { bd = dd; best = [a, b]; } } return best; };
      let body = dgT(labW - 12, 4 + bh / 2 + 5, whole.label, { anchor: 'end', weight: 700 });
      for (let k = 0; k < whole.n; k++) body += `<rect x="${labW + k * bw}" y="4" width="${bw}" height="${bh}" fill="#fff" stroke="${DG_INK}" stroke-width="1.8"/>`;
      let x = labW, maxL = 1;
      parts.forEach(p => {
        const w = p.n * bw;
        for (let k = 0; k < p.n; k++) body += `<rect x="${x + k * bw}" y="${y2}" width="${bw}" height="${bh}" fill="#fff" stroke="${DG_INK}" stroke-width="1.2"/>`;
        body += `<rect x="${x}" y="${y2}" width="${w}" height="${bh}" fill="none" stroke="${DG_INK}" stroke-width="3"/>`;
        const L = lines(p.label, w - 4);
        maxL = Math.max(maxL, L.length);
        L.forEach((t, j) => { body += dgT(x + w / 2, y2 + bh + 20 + j * 17, t, { size: 14, weight: 700 }); });
        x += w;
      });
      svg = dgSvg(y2 + bh + 12 + maxL * 17, body);
    } else if (d.kind === 'tape') {
      const totW = d.rows.some(r => r.total) ? Math.max(...d.rows.map(r => dgTextW(r.total))) + 26 : 0;
      const maxN = Math.max(...d.rows.map(r => r.n));
      // A long row label goes on two lines when one line would leave the boxes too narrow for their text.
      const needBw = Math.max(0, ...d.rows.filter(r => r.each).map(r => dgTextW(r.each, 13) + 6));
      const split = t => { const w = t.split(' '); if (w.length < 3) return [t]; let best = [t], bd = 1e9;
        for (let k = 1; k < w.length; k++) { const a = w.slice(0, k).join(' '), b = w.slice(k).join(' '), dd = Math.abs(a.length - b.length); if (dd < bd) { bd = dd; best = [a, b]; } } return best; };
      let labs = d.rows.map(r => [r.label]);
      let labW = Math.max(...labs.map(l => Math.max(...l.map(x => dgTextW(x))))) + 12;
      if (needBw && (DG_W - labW - totW - 4) / maxN < needBw) {
        labs = d.rows.map(r => split(r.label));
        labW = Math.max(...labs.map(l => Math.max(...l.map(x => dgTextW(x))))) + 12;
      }
      // Boxes still too narrow for their text: let the diagram use the full content width.
      const W = needBw && (DG_W - labW - totW - 4) / maxN < needBw ? Math.min(CONTENT_W, labW + totW + 4 + needBw * maxN) : DG_W;
      const bw = Math.min(56, (W - labW - totW - 4) / maxN), bh = 38, gap = 16;
      // Text size that fits inside a box (shrinks only as much as needed, never below 9px).
      const fitSize = t => { let z = bw < 34 ? 12 : 14; while (z > 9 && dgTextW(t, z) + 4 > bw) z -= 0.5; return z; };
      let body = '';
      d.rows.forEach((r, i) => {
        const y = 4 + i * (bh + gap);
        const L = labs[i];
        L.forEach((t, j) => { body += dgT(labW - 12, y + bh / 2 + 5 + (j - (L.length - 1) / 2) * 17, t, { anchor: 'end', weight: 700 }); });
        for (let k = 0; k < r.n; k++) {
          body += `<rect x="${labW + k * bw}" y="${y}" width="${bw}" height="${bh}" fill="#fff" stroke="${DG_INK}" stroke-width="1.8"/>`;
          if (r.each) body += dgT(labW + k * bw + bw / 2, y + bh / 2 + 5, r.each, { size: fitSize(r.each) });
        }
        if (r.total) {
          const x = labW + r.n * bw + 8;
          body += `<path d="M${x} ${y + 2} q6 0 6 6 v${bh / 2 - 10} l5 4 l-5 4 v${bh / 2 - 10} q0 6 -6 6" fill="none" stroke="${DG_INK}" stroke-width="1.6"/>`;
          body += dgT(x + 16, y + bh / 2 + 5, r.total, { anchor: 'start', weight: 700 });
        }
      });
      svg = dgSvg(8 + d.rows.length * (bh + gap) - gap, body, W);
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
      // Crowded labels: use the whole text width, then a smaller font, then stagger every other label.
      const widest = px => Math.max(...d.rows.flatMap(r => r.vals.map(v => v ? dgTextW(dgShow(v), px) : 0)));
      let W = DG_W, size = 15;
      const dxFor = w => (w - 30 - (labW + 18)) / (n - 1);
      if (widest(15) > dxFor(W) - 6) W = CONTENT_W;
      while (size > 12 && widest(size) > dxFor(W) - 6) size--;
      const x0 = labW + 18, x1 = W - 30, dx = (x1 - x0) / (n - 1);
      const rowW = r => Math.max(...r.vals.map(v => v ? dgTextW(dgShow(v), size) : 0));
      const stA = rowW(d.rows[0]) > dx - 6, stB = rowW(d.rows[1]) > dx - 6, stagger = stA || stB;
      const yA = stA ? 50 : 34, yB = yA + 70;
      // Ticks are evenly spaced; where the values are not (0, 10, 20, 30, 100), the gap gets a break mark.
      const numRow = d.rows.map(r => r.vals.map(v => dgNum(String(v).replace(/[$%,\s]/g, '')))).find(a => a.every(isFinite));
      const breaks = [];
      if (numRow && numRow.every((v, k) => !k || v > numRow[k - 1])) {
        const steps = numRow.slice(1).map((v, k) => v - numRow[k]);
        const unit = Math.min(...steps);
        steps.forEach((st, k) => { if (st > unit * 1.001) breaks.push(k); });
      }
      let body = '';
      [[yA, d.rows[0], -14, stA ? -16 : 0], [yB, d.rows[1], 28, stB ? 16 : 0]].forEach(([y, r, off, alt]) => {
        body += dgT(labW - 6, y + 5, r.label, { anchor: 'end', weight: 700 });
        body += `<line x1="${x0 - 14}" y1="${y}" x2="${x1 + 16}" y2="${y}" stroke="${DG_INK}" stroke-width="1.8"/>`;
        body += `<path d="M${x1 + 22} ${y} l-9 -5 v10 z" fill="${DG_INK}"/>`;
        breaks.forEach(k => {
          const xm = x0 + (k + 0.5) * dx;
          body += `<rect x="${xm - 4}" y="${y - 3}" width="8" height="6" fill="#fff"/>` +
            `<line x1="${xm - 7}" y1="${y + 7}" x2="${xm - 1}" y2="${y - 7}" stroke="${DG_INK}" stroke-width="1.8"/>` +
            `<line x1="${xm + 1}" y1="${y + 7}" x2="${xm + 7}" y2="${y - 7}" stroke="${DG_INK}" stroke-width="1.8"/>`;
        });
        r.vals.forEach((v, k) => {
          const x = x0 + k * dx;
          body += `<line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y + 8}" stroke="${DG_INK}" stroke-width="1.8"/>`;
          if (v) body += dgT(x, y + off + (k % 2 ? alt : 0), v, { size });
        });
      });
      if (d.hi >= 1 && d.hi <= n) {
        const x = x0 + (d.hi - 1) * dx;
        const rw = Math.max(26, Math.min(44, widest(size) + 8, stagger ? 2 * dx - 8 : 44));
        const top = yA - 34 - (stA ? 16 : 0), bot = yB + 36 + (stB ? 16 : 0);
        body += `<rect x="${x - rw / 2}" y="${top}" width="${rw}" height="${bot - top}" rx="8" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
      }
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Math.ceil(yB + 42 + (stB ? 16 : 0))}" viewBox="0 0 ${W} ${Math.ceil(yB + 42 + (stB ? 16 : 0))}">${body}</svg>`;
    } else if (d.kind === 'numberline') {
      const n = d.ticks.length;
      const arrs = d.arrows || [];
      // Jumps that chain (each starts where the one before ended) share one level; any other arrow gets a level above.
      const lev = [];
      // A jump that starts where the last one ended, going the same way, stays on its level; one that turns back would
      // lie on top of it, so it goes up a level.
      const way = ar => Math.sign(dgNum(ar.b) - dgNum(ar.a));
      arrs.forEach((ar, k) => { lev.push(k && dgNum(ar.a) === dgNum(arrs[k - 1].b) && way(ar) === way(arrs[k - 1]) ? lev[k - 1] : (k ? Math.max(...lev) + 1 : 0)); });
      const nLev = arrs.length ? Math.max(...lev) + 1 : 0;
      const x0 = 34, x1 = DG_W - 34, dx = (x1 - x0) / (n - 1), y = 44 + nLev * 26 + (arrs.some(a => a.text) ? 4 : 0);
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
      // Labels too wide for the gaps (−2 to 2 by 0.2): label every 2nd (or 3rd…) tick, counted from 0, so none overlap.
      const wMax = Math.max(...d.ticks.map(t => dgTextW(dgShow(t), small ? 13 : 15)));
      let every = 1;
      while (every < n && wMax + 6 > dx * every) every++;
      const z = every > 1 ? Math.max(0, nums.findIndex(v => v === 0)) : 0;
      d.ticks.forEach((t, k) => {
        const x = x0 + k * dx, lab = every === 1 || (k - z) % every === 0;
        const h = lab ? 8 : 5;
        body += `<line x1="${x}" y1="${y - h}" x2="${x}" y2="${y + h}" stroke="${DG_INK}" stroke-width="1.8"/>`;
        if (t && lab) body += dgT(x, y + 28, t, { size: small ? 13 : 15 });
      });
      d.points.forEach(p => {
        const x = posOf(p.v);
        if (x == null) return;
        body += `<circle cx="${x}" cy="${y}" r="6" fill="${BLUE}"/>`;
        // With arrows above the line, the point names go under the numbers.
        if (p.name) body += dgT(x, arrs.length ? y + 50 : y - 14, p.name, { weight: 800, fill: BLUE });
      });
      arrs.forEach((ar, k) => {
        const xa = posOf(ar.a), xb = posOf(ar.b);
        if (xa == null || xb == null || xa === xb) return;
        const ay = y - 22 - lev[k] * 26, dir = xb > xa ? 1 : -1, chained = k && lev[k] === lev[k - 1];
        body += (chained ? '' : `<line x1="${xa}" y1="${y - 6}" x2="${xa}" y2="${ay}" stroke="${BLUE}" stroke-width="1.5" stroke-dasharray="3 3"/>`) +
          `<line x1="${xa}" y1="${ay}" x2="${xb - dir * 9}" y2="${ay}" stroke="${BLUE}" stroke-width="3"/>` +
          `<path d="M${xb} ${ay} l${-dir * 11} -6 v12 z" fill="${BLUE}"/>`;
        if (ar.text) body += dgT((xa + xb) / 2, ay - 7, ar.text, { size: 14, weight: 800, fill: BLUE });
      });
      const xi = d.ineq && posOf(d.ineq.v);
      if (xi != null && xi !== false) {
        // "stop" ends the shading only on the side it goes to (h > 5 with "stop: 0" still runs right, to the arrow).
        let xs = d.stop ? posOf(d.stop) : null;
        if (xs === false || (xs != null && (d.ineq.left ? xs >= xi : xs <= xi))) xs = null;
        const xe = xs != null ? xs : d.ineq.left ? x0 - 18 : x1 + 18;
        body += `<line x1="${xi}" y1="${y}" x2="${xe}" y2="${y}" stroke="${BLUE}" stroke-width="5"/>`;
        if (xs != null) body += `<line x1="${xs}" y1="${y - 9}" x2="${xs}" y2="${y + 9}" stroke="${BLUE}" stroke-width="4"/>`;
        else body += d.ineq.left ? `<path d="M${x0 - 32} ${y} l14 -8 v16 z" fill="${BLUE}"/>` : `<path d="M${x1 + 32} ${y} l-14 -8 v16 z" fill="${BLUE}"/>`;
        body += `<circle cx="${xi}" cy="${y}" r="7.5" fill="${d.ineq.closed ? BLUE : '#fff'}" stroke="${BLUE}" stroke-width="3"/>`;
      }
      if (d.caption) body += dgT(DG_W / 2, y + (arrs.length && d.points.some(p => p.name) ? 74 : 56), d.caption, { weight: 700 });
      const under = arrs.length && d.points.some(p => p.name) ? 18 : 0;
      svg = dgSvg(y + (d.caption ? 64 : 40) + under, body);
    } else svg = moreSvg(d);
    if (!svg) return null;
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
        (d.points.length ? ` Solid dots at ${d.points.map(p => (p.name ? `${p.name} = ` : '') + p.v).join(', ')}, each labeled with its letter above.` : '') +
        ((d.arrows || []).length ? ' ' + d.arrows.map(a => `A bold arrow just above the line from ${a.a} to ${a.b}, with an arrowhead at ${a.b}${a.text ? `, labeled "${a.text}"` : ''}.`).join(' ') : '') +
        (d.ineq ? ` A${d.ineq.closed ? ' solid filled' : 'n open (white inside)'} circle at ${d.ineq.v}, and a thick line from it to the ${d.ineq.left ? 'left' : 'right'}${d.stop ? `, ending at ${d.stop} with a short vertical end cap` : ', ending in an arrowhead'}.` : '') +
        (d.caption ? ` The caption "${d.caption}" below the line.` : '') + ' No other text.';
    }
    if (d.kind === 'placevalue') return `A place-value chart table for ${d.nums.join(` ${d.op} `)}, decimal points lined up in one column, thin black borders. No other text.`;
    if (d.kind === 'longdiv') return `A long division layout (US style, divisor ${d.d} to the left of the division bracket, dividend ${d.chars.join('')} under it${d.blankQ ? ', quotient left empty' : ''}), digits in neat columns. No other text.`;
    const more = moreText(d);
    if (more) return more;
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

  // An [IMAGE] that only describes a number line with an inequality graph or whole-number dots
  // ("number line from 0 to 30 … open circle at 20 … thick line from 0 to 20 …") → [DIAGRAM: numberline …], exact and free.
  // An [IMAGE] of a number line with a start dot and addition arrows ("dot sits on −3 with the label "Start: −3".
  // A bold arrow … begins at −3, points right, and ends with an arrowhead at 4. The arrow is labeled "+7"")
  // → [DIAGRAM: numberline … | points: Start=-3 | arrow: -3 to 4 = +7], exact and free.
  function imgArrowline(desc) {
    const d = desc.replace(/\s+/g, ' ').replace(/[−–]/g, '-');
    if (!/\bnumber line\b/i.test(d) || /double number line|two (?:horizontal )?number lines|coordinate|tape|thermometer|ruler|curved|jump|hop|brace|bracket|shad/i.test(d)) return null;
    if (!/\barrowhead at\b|\bno arrow\b/i.test(d) || !/\bdots? sits?\b/i.test(d)) return null;
    const N = '(-?\\d+(?:\\.\\d+)?)';
    const rng = d.match(new RegExp(`number line from ${N} to ${N}`, 'i'));
    if (!rng) return null;
    const min = +rng[1], max = +rng[2];
    const ev = d.match(/every (\d+(?:\.\d+)?) units?/i);
    const step = /one tick (?:per|for each) (?:unit|integer|whole number)|tick (?:at|for) every integer|every integer tick/i.test(d) ? 1
      : /one tick (?:per|for each) half[- ]unit|marked in halves/i.test(d) ? 0.5 : ev ? +ev[1] : NaN;
    const n = Math.round((max - min) / step);
    if (!(step > 0) || n < 1 || n > 24 || Math.abs(min + n * step - max) > 1e-9) return null;
    const pts = [], arrows = [], inR = v => v >= min - 1e-9 && v <= max + 1e-9;
    for (const m of d.matchAll(new RegExp(`dot sits (?:on|at|exactly [^.]*?, at) ${N},?(?: with the label "([^"]+)")?`, 'gi'))) {
      const v = +m[1], lab = (m[2] || '').replace(/:.*$/, '').trim();
      if (!inR(v)) return null;
      pts.push((/^[A-Za-z][A-Za-z ]{0,9}$/.test(lab) ? `${lab}=` : '') + v);
    }
    for (const m of d.matchAll(new RegExp(`arrow[^.]*?begins at ${N}[^.]*?ends with an arrowhead at ${N}[^.]*\\.(?: The arrow is labell?ed "([^"]+)")?`, 'gi'))) {
      const a = +m[1], b = +m[2];
      if (!inR(a) || !inR(b) || a === b) return null;
      arrows.push(`arrow: ${a} to ${b}${m[3] ? ` = ${m[3].replace(/\s*\([^)]*\)\s*$/, '').trim()}` : ''}`);
    }
    if (!pts.length || (!arrows.length && !/\bno arrow\b/i.test(d))) return null;
    return `[DIAGRAM: ${[`numberline | ${min} to ${max} | step: ${step}`, `points: ${pts.join(', ')}`, ...arrows].join(' | ')}]`;
  }
  // An [IMAGE] of a fact family triangle (circles at the top, bottom-left and bottom-right vertices) → [DIAGRAM: factfamily …].
  function imgFactFamily(desc) {
    const d = desc.replace(/\s+/g, ' ').replace(/[−–]/g, '-');
    if (!/fact family triangle|triangle showing three related numbers/i.test(d)) return null;
    const v = w => (d.match(new RegExp(`${w} vertex containing "([^"]+)"`, 'i')) || [])[1];
    const t = v('top'), l = v('bottom-left'), r = v('bottom-right');
    if (!t || !l || !r || [t, l, r].some(x => !/^(-?\d+(\.\d+)?(\/\d+)?|\?)$/.test(x.trim()))) return null;
    return `[DIAGRAM: factfamily | product: ${t} | factors: ${l}, ${r}]`;
  }
  function imgNumberline(desc) {
    const d = desc.replace(/\s+/g, ' ');
    if (!/\bnumber lines?\b/i.test(d) || /double number line|parallel|coordinate|tape|bar model|thermometer|ruler|arrow from|jump|hop|curved/i.test(d)) return null;
    const rng = d.match(/from (-?\d+(?:\.\d+)?) to (-?\d+(?:\.\d+)?)/i);
    if (!rng) return null;
    const min = +rng[1], max = +rng[2];
    const labs = d.match(/labell?ed ((?:-?\d+(?:\.\d+)?,?\s*(?:and\s+)?){3,})/i);
    let step = NaN;
    if (labs) { const v = labs[1].split(/[,\s]+/).filter(x => /\d/.test(x)).map(Number); step = v[1] - v[0]; }
    if (!(step > 0)) { const ev = d.match(/every (\d+(?:\.\d+)?) units?/i); step = ev ? +ev[1] : /per whole number|every whole number/i.test(d) ? 1 : NaN; }
    const n = Math.round((max - min) / step);
    if (!(step > 0) || n < 1 || n > 24 || Math.abs(min + n * step - max) > 1e-9) return null;
    const one = (seg, label) => {
      const parts = [`numberline | ${min} to ${max} | step: ${+step.toFixed(6)}`];
      const c = seg.match(/\b(solid|filled|closed|open)\b[^.]*?\bcircle(?: \([^)]*\))? at (-?\d+(?:\.\d+)?)/i);
      const dots = seg.match(/dots? (?:placed )?at ((?:-?\d+(?:\.\d+)?,?\s*(?:and\s+)?)+)/i);
      if (c) {
        const v = +c[2], closed = !/open/i.test(c[1]);
        let left = null, stop = '';
        const dir = seg.match(/thick[^.]*?line (?:starting at the circle at|from) -?\d+(?:\.\d+)?(?:,? and running| running)? to the (right|left)/i);
        if (dir) left = /left/i.test(dir[1]);
        else {
          const ft = seg.match(/thick[^.]*?line from (-?\d+(?:\.\d+)?) to (-?\d+(?:\.\d+)?)/i);
          if (!ft) return null;
          const a = +ft[1], b = +ft[2], other = a === v ? b : b === v ? a : NaN;
          if (!isFinite(other)) return null;
          left = other < v;
          if (/end cap|stops? at|ends? at/i.test(seg) || (other !== min && other !== max)) stop = String(other);
        }
        parts.push(`inequality: x ${left ? (closed ? '≤' : '<') : (closed ? '≥' : '>')} ${v}`);
        if (stop) parts.push(`stop: ${stop}`);
      } else if (dots) {
        const v = dots[1].split(/[,\s]+/).filter(x => /\d/.test(x));
        if (!v.length) return null;
        parts.push(`points: ${v.join(', ')}`);
      } else return null;
      if (label) parts.push(`label: ${label}`);
      return `[DIAGRAM: ${parts.join(' | ')}]`;
    };
    const cap = (d.match(/caption "([^"]+)"/i) || [])[1] || '';
    if (/^\W*(?:math figure[^.]*\.\s*)?two (?:horizontal )?number lines/i.test(d) || /\btwo (?:horizontal )?number lines stacked/i.test(d)) {
      const segs = d.split(/\b(?=(?:top|bottom) number line\b)/i).slice(1);
      if (segs.length !== 2) return null;
      const out = segs.map(sg => one(sg, (sg.match(/label "([^"]+)"/i) || [])[1] || ''));
      return out.every(Boolean) ? out.join('\n') : null;
    }
    if (/\b(two|three|2|3) (?:horizontal )?number lines\b/i.test(d)) return null;
    return one(d, cap);
  }
  // An [IMAGE] of a rectangular prism packed with small cubes ("exactly 3 small cubes long, 2 … wide, and 3 … high",
  // at most one label on one small cube) → [DIAGRAM: prism | cubes: 3 x 2 x 3 | unit: …], exact count and free.
  function imgCubes(desc) {
    const d = desc.replace(/\s+/g, ' ');
    if (!/prism[^.]*?(?:packed|built|made|filled)[^.]*?cubes/i.test(d) || /separat|missing|removed|partial|empty|transparent|explod|apart|half-filled|one layer only|hidden cubes? shown|cut ?away/i.test(d)) return null;
    const n = '(\\d+)\\s*(?:\\([a-z]+\\)\\s*)?(?:small |unit |identical )?(?:cubes?\\s*)?';
    const m = d.match(new RegExp(n + 'long,?\\s*' + n + 'wide,?\\s*(?:and\\s*)?' + n + '(?:high|tall)', 'i'));
    if (!m || ![m[1], m[2], m[3]].every(v => +v >= 1 && +v <= 12)) return null;
    const q = [...d.matchAll(/"([^"]+)"/g)].map(x => x[1]);
    const lab = re => (d.match(re) || [])[1];
    const L = lab(/"([^"]+)" along the length/i), W = lab(/"([^"]+)" along the width/i), H = lab(/"([^"]+)" along the height/i);
    const U = lab(/"([^"]+)" on one edge/i) || (q.length === 1 && !L ? q[0] : '');
    if (q.length !== [L, W, H, U].filter(Boolean).length || (L || W || H) && !(L && W && H)) return null;
    return `[DIAGRAM: prism | cubes: ${m[1]} x ${m[2]} x ${m[3]}${L ? ` | length: ${L} | width: ${W} | height: ${H}` : ''}${U ? ` | unit: ${U}` : ''}]`;
  }
  // An [IMAGE] of a square pyramid in 3-D with a base edge label and a slant height and/or height label → [DIAGRAM: pyramid …].
  function imgPyramid(desc) {
    const d = desc.replace(/\s+/g, ' ');
    if (!/square pyramid/i.test(d) || /\bnet\b|unfold|two pyramids|prism|cube|cone|water|sand|cut|shadow/i.test(d)) return null;
    const q = [...d.matchAll(/"([^"]+)"/g)].map(x => x[1]);
    // Each label is read with the words just before it, in the same sentence.
    let base = '', slant = '', h = '';
    for (const m of d.matchAll(/labell?ed "([^"]+)"/gi)) {
      const ctx = d.slice(0, m.index).split(/\.\s/).pop();
      if (/midpoint|slant/i.test(ctx)) slant = slant || m[1]; else if (/center|height|vertical/i.test(ctx)) h = h || m[1]; else if (/edge|side|base/i.test(ctx)) base = base || m[1];
    }
    if (!base || q.length !== [base, slant, h].filter(Boolean).length) return null;
    return `[DIAGRAM: pyramid | base: ${base}${slant ? ` | slant height: ${slant}` : ''}${h ? ` | height: ${h}` : ''}]`;
  }
  // An [IMAGE] of a rectangular box with named corners, a face diagonal and a space diagonal from the bottom front
  // left corner (the two right triangles of the 3-D Pythagorean Theorem) → [DIAGRAM: prism | … | corners | face
  // diagonal | space diagonal | shade], so the space diagonal really runs from corner to opposite corner.
  function imgBoxDiag(desc) {
    const d = desc.replace(/\s+/g, ' ').replace(/[’′]/g, "'");
    if (!/\b(?:rectangular )?(?:box|prism|bin|case|crate|trunk|room)\b/i.test(d) || /\bnet\b|unfold|cylinder|cone|pyramid|sphere|cubes\b|water|cut/i.test(d)) return null;
    const N = "([A-Z]'?)";
    const bm = d.match(new RegExp(`bottom corners (?:are )?(?:labell?ed |named )?${N} \\(front left\\),? ${N} \\(front right\\),? (?:and )?${N} \\(back right\\),? (?:and )?${N} \\(back left\\)`, 'i'));
    if (!bm) return null;
    const bot = [bm[1], bm[2], bm[3], bm[4]];
    const tm = d.match(new RegExp(`top corners (?:are )?(?:labell?ed |named )?${N},? ${N},? ${N},? (?:and )?${N}`, 'i'));
    const top = tm ? [tm[1], tm[2], tm[3], tm[4]] : bot.map(x => x + "'");
    if (new Set([...bot, ...top]).size !== 8) return null;
    const [A, B, C] = bot, G = top[2];
    const esc = s => s.replace(/'/g, "'");
    const seg = (a, b) => `(?:${esc(a)}${esc(b)}|${esc(b)}${esc(a)})(?![A-Z'])`;
    const quotedAfter = re => { const m = d.match(re); return m ? m[1] : ''; };
    // edge lengths: by name ("edge AB is labeled "7 in"") or by position ("bottom front edge labeled "4 in"")
    const byName = (a, b) => quotedAfter(new RegExp(`\\b(?:edge )?${seg(a, b)}[^."]{0,20}?labell?ed "([^"]+)"`));
    let L = byName(A, B) || quotedAfter(/bottom front edge[^."]{0,20}?labell?ed "([^"]+)"/i);
    let W = byName(B, C) || byName(A, bot[3]) || quotedAfter(/bottom (?:side|right|depth) edge[^."]{0,20}?labell?ed "([^"]+)"/i);
    let H = [0, 1, 2, 3].map(i => byName(bot[i], top[i])).find(Boolean) || quotedAfter(/vertical edge[^."]{0,20}?labell?ed "([^"]+)"/i);
    if (!L || !W || !H) return null;
    const has = (a, b) => new RegExp(`\\b${seg(a, b)}`).test(d);
    const space = has(A, G), faceD = has(A, C);
    if (!space) return null;
    const lab = (a, b) => quotedAfter(new RegExp(`\\b${seg(a, b)}[^."]{0,60}?labell?ed "([^"]+)"`));
    const fl = lab(A, C), sl = lab(A, G);
    // shaded triangles, named with or without dashes ("P-Q-R", "ACG")
    const tris = [...d.matchAll(/triangle (?:\d+ (?:is )?)?([A-Z]'?(?:-?[A-Z]'?){2})/gi)].map(m => new Set(m[1].replace(/-/g, '').match(/[A-Z]'?/g)));
    const isT = (t, ps) => ps.every(p => t.has(p)) && t.size === 3;
    const shF = tris.some(t => isT(t, [A, B, C])), shS = tris.some(t => isT(t, [A, C, G]));
    const lg = d.match(/legend[^"]*"([^"]+)"[^"]*?"([^"]+)"/i);
    const legend = lg ? [lg[1], lg[2]] : [];
    const q = [...d.matchAll(/"([^"]+)"/g)].map(x => x[1]);
    if (q.some(x => ![L, W, H, fl, sl, ...legend].includes(x))) return null;
    const shade = [shF && 'face', shS && 'space'].filter(Boolean).join(', ');
    return `[DIAGRAM: prism | length: ${L} | width: ${W} | height: ${H} | corners: ${[...bot, ...top].join(', ')} | face diagonal: ${fl || (faceD || shF || shS ? 'yes' : '')} | space diagonal: ${sl || 'yes'}${shade ? ` | shade: ${shade}` : ''}${legend.length ? ` | legend: ${legend.join('; ')}` : ''}]`;
  }
  // An [IMAGE] of a dot plot ("one at 5, two stacked vertically at 10 …", optional dashed mean line and arrows)
  // → [DIAGRAM: dotplot …], so every dot sits exactly on its tick.
  function imgDotplot(desc) {
    const d = desc.replace(/\s+/g, ' ');
    if (!/dot plot|line plot/i.test(d) || /two dot plots|histogram|box plot|box-and-whisker|\bbars?\b/i.test(d)) return null;
    const rng = d.match(/from (-?\d+(?:\.\d+)?) to (-?\d+(?:\.\d+)?)/i);
    if (!rng) return null;
    const min = +rng[1], max = +rng[2];
    let step = /one tick per unit|every whole number|per whole number|tick (?:mark )?at every (?:whole )?(?:number|unit)/i.test(d) ? 1 : NaN;
    const ev = d.match(/(?:ticks?|tick marks?) every (\d+(?:\.\d+)?)/i); if (ev) step = +ev[1];
    if (!(step > 0)) return null;
    const W = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const vals = [];
    for (const m of d.matchAll(/(?<!stack of |of the |the )\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)(?: dots?)?(?: stacked(?: vertically)?)? (?:at|above) (-?\d+(?:\.\d+)?)\b/gi)) {
      const c = W[m[1].toLowerCase()] || +m[1];
      for (let i = 0; i < c; i++) vals.push(+m[2]);
    }
    const ex = d.match(/exactly (\d+)(?: \([a-z]+\))? (?:solid |black |solid black )*dots/i);
    if (!vals.length || (ex && +ex[1] !== vals.length) || vals.some(v => v < min || v > max)) return null;
    const lab = (d.match(/axis label "([^"]+)"/i) || d.match(/labell?ed "([^"]+)" (?:below|under)/i) || [])[1] || 'Value';
    const mean = (d.match(/mean = (-?\d+(?:\.\d+)?)/i) || [])[1];
    return `[DIAGRAM: dotplot | ${lab.replace(/[|:]/g, ' ')}: ${min} to ${max} by ${step} | data: ${vals.join(', ')}${mean ? ` | mean: ${mean}` : ''}${mean && /arrow/i.test(d) ? (/arrow[^.]*labell?ed "\d/i.test(d) ? ' | arrows: labeled' : ' | arrows: yes') : ''}]`;
  }
  // An [IMAGE] that only describes a table ("Header row: a | b … Row 1: 2 | 3 …") → markdown rows, plus the title
  // it names ("Table title above the table: "…""). "(blank corner cell)" is an empty cell. Null if it is not a table.
  function imgTable(desc) {
    let d = String(desc || '').replace(/\s+/g, ' ');
    if (!/header row:/i.test(d) || !/\brow 1:/i.test(d)) return null;
    let title = '';
    d = d.replace(/[.,;]?\s*(?:the\s+)?(?:table\s+)?title(?:\s+(?:above|over|on top of)\s+the\s+table)?:\s*["“]?([^"”\]]+?)["”]?\s*\.?\s*$/i, (_, x) => { title = x.trim(); return ''; });
    const head = d.match(/header row:\s*(.+?)\s*(?=\brow 1:)/i);
    const rows = [...d.matchAll(/\brow \d+:\s*(.+?)\s*(?=\brow \d+:|table rendered|no other|$)/gi)].map(m => m[1].replace(/[.,;]?\s+[A-Z][^|]*\b(grid ?lines?|contrast|typography|black|white|borders?|fonts?|styling)\b[^|]*$/, '').replace(/[.,;]\s*$/, ''));
    const blank = c => /^\(?\s*(blank|empty)(\s+(corner|top[- ]left))?(\s+cell)?\s*\)?$/i.test(c) ? '' : c;
    const cells = [head && head[1].replace(/[.,;]\s*$/, ''), ...rows].filter(Boolean).map(r => r.split('|').map(c => blank(c.trim())));
    if (!head || rows.length < 1 || cells.some(c => c.length < 2 || c.length !== cells[0].length)) return null;
    return { title, rows: [cells[0], cells[0].map(() => '---'), ...cells.slice(1)].map(c => `| ${c.join(' | ')} |`) };
  }
  // "[IMAGE: Not needed]" / "[IMAGE: none]" is a placeholder, not a picture to draw: the line is dropped.
  const imgNumberlines = t => String(t || '').replace(/^\[IMAGE:\s*(?:not needed|none|no image(?: needed)?|n\/?a|omitted|nothing)\.?\s*\]\s*\n?/gim, '')
    .replace(/^\[IMAGE:\s*(.*)\]\s*$/gim, (m, d) => imgDotplot(d) || imgFactFamily(d) || imgArrowline(d) || imgNumberline(d) || imgCubes(d) || imgPyramid(d) || imgBoxDiag(d) || m);

  function parse(text, opts = {}) {
    text = imgNumberlines(text);
    if (opts.keyText) opts = { ...opts, keyText: imgNumberlines(opts.keyText) };
    const type = opts.type || 'lesson';
    const decoOn = opts.deco ?? type === 'lesson';
    const lookSeed = hashStr(opts.lessonName || (String(text || '').match(/\[TITLE:\s*([^\]]+)\]/i) || [])[1] || String(text || '').slice(0, 200));
    let decoK = 0;
    const qMode = type === 'practice' || type === 'answerkey' || type === 'exitticket';
    // A plain "Step 1. text" line is a method step like "**Step 1.** text".
    // An item number alone on its line ("6." before its parts a), b), c)) is an item with no words of its own.
    const lines0 = String(text || '').replace(/\r/g, '').split('\n').map(l => l.replace(/^(\s*)Step\s+(\d+)\s*[.:]\s+(?=\S)/i, '$1**Step $2.** ')
      .replace(/^\s*(\d{1,2}[.)])\s*$/, `$1 ${BARE}`));
    // Markdown quotes ("> …"): a run that opens with a bold title line alone is a card ([BOX] … [/BOX]);
    // any other quote line is printed as ordinary text, without the ">".
    const lines = [];
    for (let k = 0; k < lines0.length; k++) {
      // "[BOX: Title. text …]" (one line or several, closed by "]"): a card. The words before the first ". " are its title
      // when they are short ("Key idea. …"); a first line that ends without a period is a title by itself.
      const bx = lines0[k].match(/^\s*\[BOX:\s*(.*)$/i);
      // "[BOX: Title]" on its own line, the body below, closed by "[END BOX]" (or "[/BOX]"): a card with that
      // title (the closing marker was printed as text, and the body sat outside the card).
      const bt = bx && bx[1].match(/^([^\]]{1,80})\]\s*$/);
      const endAt = bt ? lines0.findIndex((l, x) => x > k && x - k <= 40 && /^\s*\[(END\s*BOX|\/BOX)\]\s*$/i.test(l)) : -1;
      if (bt && endAt > k && !lines0.slice(k + 1, endAt).some(l => /^\s*\[BOX\b/i.test(l))) {
        lines.push('', '[BOX]', `**${bt[1].trim()}**`, ...lines0.slice(k + 1, endAt), '[/BOX]', '');
        k = endAt;
        continue;
      }
      if (bx) {
        const run = [bx[1]];
        let e = k;
        while (!/\]\s*$/.test(run[run.length - 1]) && e + 1 < lines0.length && lines0[e + 1].trim() && e - k < 15) run.push(lines0[++e]);
        if (/\]\s*$/.test(run[run.length - 1])) {
          run[run.length - 1] = run[run.length - 1].replace(/\]\s*$/, '');
          let first = run[0].trim(), rest = run.slice(1).map(x => x.trim()).filter(Boolean), title = '';
          const tm = first.match(/^([^.:]{2,40}?)[.:]\s+(\S.*)$/);
          if (tm && tm[1].split(/\s+/).length <= 5) { title = tm[1]; rest.unshift(tm[2]); }
          else if (rest.length && !/[.!?:]$/.test(first) && first.split(/\s+/).length <= 6) title = first;
          else rest.unshift(first);
          lines.push('', '[BOX]', ...(title ? [`**${title}**`] : []), ...rest, '[/BOX]', '');
          k = e;
          continue;
        }
      }
      if (!/^\s*>/.test(lines0[k])) { lines.push(lines0[k]); continue; }
      const run = [];
      while (k < lines0.length && /^\s*>/.test(lines0[k])) { run.push(lines0[k].replace(/^\s*>\s?/, '')); k++; }
      k--;
      const body = run.filter(x => x.trim());
      if (body.length > 1 && /^\*\*[^*]+\*\*:?$/.test(body[0].trim())) lines.push('', '[BOX]', ...body, '[/BOX]', '');
      else lines.push(...run);
    }
    // A figure inside a card ("> [DIAGRAM: prism | …]") cannot be drawn in the box: it goes right after the card.
    for (let a = 0; a < lines.length; a++) {
      if (lines[a].trim() !== '[BOX]') continue;
      const b = lines.findIndex((l, x) => x > a && l.trim() === '[/BOX]');
      if (b < 0) break;
      const figs = [];
      for (let x = b - 1; x > a; x--) if (/^\s*\[(DIAGRAM|IMAGE):.*\]\s*$/i.test(lines[x])) figs.unshift(lines.splice(x, 1)[0].trim());
      if (figs.length) { const e = b - figs.length; lines.splice(e + 1, 0, '', ...figs.flatMap(f => [f, ''])); }
      a = b - figs.length;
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
      if (/^--\s*PAGE\s*\d+\s*--$/i.test(t)) { groups.push({ type: 'page', mark: +t.match(/\d+/)[0] }); i++; continue; }
      // A fenced block (``` … ```): a long division in it ("12 ) 1 3 4 4") is worked and drawn by the
      // code from its two numbers; anything else is printed as it is, spaces kept, without the fences.
      if (/^`{3}/.test(t)) {
        const raw = [];
        i++;
        while (i < lines.length && !/^\s*`{3}/.test(lines[i]) && !/^--\s*PAGE/i.test(lines[i].trim())) { raw.push(lines[i]); i++; }
        if (i < lines.length && /^\s*`{3}/.test(lines[i])) i++;
        const dl = raw.map(x => x.trim().match(/^([\d\s,.]*\d)\s*(?:\)|⟌)\s*(\d[\d\s,.]*)$/)).find(Boolean);
        const spec = dl ? `long division | ${dl[2].replace(/[\s,]/g, '')} ÷ ${dl[1].replace(/[\s,]/g, '')}` : '';
        if (spec && diagramHtml(spec)) groups.push({ type: 'diagram', spec });
        else if (raw.some(x => x.trim())) groups.push({ type: 'pre', lines: raw });
        continue;
      }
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
        // The first line is the card's title, unless it is a step or list line like the ones after it.
        const hasLab = body.length > 1 && !/^(\*\*\s*)?(step\s+\d+|\d+[.)]\s|[-*•]\s)/i.test(body[0]);
        if (hasLab) body[0] = body[0].replace(/^\*\*(.+)\*\*:?$/, '$1');
        if (body.length) groups.push({ type: 'box', card: true, color: 'blue', label: hasLab ? body[0] : '', lines: hasLab ? body.slice(1) : body });
        continue;
      }
      if (/^\[\/box\]$/i.test(t)) { i++; continue; } // a stray closing marker: not printed
      mk = t.match(/^\[\[(BOX|CALLOUT)(?::\s*(.*?))?\]\]$/i);
      if (mk) {
        const end = new RegExp(`^\\[\\[/${mk[1]}\\]\\]$`, 'i');
        const body = [];
        i++;
        // A box or callout left without its closing marker ends where the next page, section,
        // subsection, box or callout starts (else it would swallow the rest of the plan).
        const stop = /^(--\s*PAGE|\[\[(SECTION|SUB|TITLE|BOX|CALLOUT)\b)/i;
        while (i < lines.length && !end.test(lines[i].trim()) && !stop.test(lines[i].trim())) { if (lines[i].trim()) body.push(lines[i].trim()); i++; }
        if (i < lines.length && end.test(lines[i].trim())) i++;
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
        if (!u || /^`{3}/.test(u) || /^--\s*PAGE/i.test(u) || /^\[(TITLE|SUBTITLE|IMAGE|DIAGRAM):/i.test(u) || /^\d+[.)]\s+\[(IMAGE|DIAGRAM):/i.test(u) || /^\[\[/.test(u) || u.startsWith('|')) break;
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
    // An [IMAGE] that only describes a table ("Header row: a | b … Row 1: 2 | 3 …") is drawn as a real table, exact and free.
    for (let k = groups.length - 1; k >= 0; k--) {
      const g = groups[k];
      if (g.type !== 'image') continue;
      const t = imgTable(g.desc);
      if (!t) continue;
      groups.splice(k, 1, ...(t.title ? [{ type: 'text', lines: [`**${t.title}**`] }] : []), { type: 'table', rows: t.rows });
    }

    // Consecutive "**Step 1: ...** text" paragraphs → one steps group.
    const STEP_RE = /^\*\*\s*Step\s+(\d+)\s*[.:]?\s*(.*?)\*\*\s*(.*)$/i;
    for (let gi = 0; gi < groups.length; gi++) {
      const isStep = g => g && g.type === 'text' && g.lines.every(l => STEP_RE.test(l));
      if (!isStep(groups[gi])) continue;
      let lines = groups[gi].lines.slice(), j = gi + 1;
      while (isStep(groups[j])) { lines = lines.concat(groups[j].lines); j++; }
      groups.splice(gi, j - gi, { type: 'steps', lines });
    }
    // The same heading twice in a row ("[SUBTITLE: Try It]" then "Try It") is printed once.
    const headText = g => !g ? null : (g.type === 'subtitle' || g.type === 'h2' || g.type === 'h3') ? strip(g.text)
      : g.type === 'text' && g.lines.length === 1 && isHeadingLine(g.lines[0]) ? strip(g.lines[0]) : null;
    for (let gi = groups.length - 1; gi > 0; gi--) {
      const a = headText(groups[gi - 1]), b = headText(groups[gi]);
      if (a && b && a.replace(/[:\s]+$/, '').toLowerCase() === b.replace(/[:\s]+$/, '').toLowerCase()) groups.splice(gi, 1);
    }
    // A section heading that repeats the section it is already in ("Examples Applied" again
    // before Example 3) is printed once.
    {
      let cur = null;
      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        if (g.type === 'title') { cur = null; continue; }
        const h = g.type === 'h2' || g.type === 'subtitle' || (g.type === 'text' && g.lines.length === 1 && isHeadingLine(g.lines[0])) ? strip(g.type === 'text' ? g.lines[0] : g.text).replace(/[:\s]+$/, '').toLowerCase() : null;
        if (!h || !H2_NAMES.test(h)) continue;
        if (h === cur && h !== 'try it' && h !== 'practice') { groups.splice(gi, 1); gi--; continue; }
        cur = h;
      }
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
      // A bare math object ("A circle has a circumference of 16π cm", "Find …") is no story: no picture.
      const bare = /^(?:(?:a|an|the|this|each)\s+(?:circle|triangle|rectangle|square|shape|figure|number|line|angle|prism|pyramid|polygon|parallelogram|trapezoid|rhombus|cylinder|cone|sphere|point|expression|sector|semicircle|quadrilateral)s?\b|find\b|solve\b|simplify\b|evaluate\b)/i.test(strip(g.lines[0]));
      // A chance object whose parts are counted (a spinner with 10 equal sections, a number cube) would be drawn
      // with the wrong number of parts: no decorative picture.
      const counted = /\b(spinner|number cubes?|dice|die|equal (sections|parts|sectors))\b/i.test(strip(g.lines.join(' ')));
      if (decoOn && !ownPic && !bare && !counted && /^(the challenge|problem)\b|^example \d+/i.test(prevText) && /[a-z]{3}/i.test(g.lines[0]) && g.lines[0].length > 60) g.deco = true;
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
        (bareQ || g.lines.length <= 12 && g.lines.every(l => /^_{2,}\s*\S/.test(l)) ||
          g.lines.length <= 2 && /^\**\s*(misconception check|hint|remember)\b/i.test(g.lines[0]) && g.lines.every(l => l.length < 220) || g.lines.length <= 8 && g.lines.every(l => /^[-*•]\s+/.test(l)) || g.lines.length <= 6 && g.lines.every(l => /^\**\(?[a-h]\)\**\s/.test(l) && l.length < 400) || g.lines.length <= 3 && g.lines.every(l => l.length < 90 || /\?/.test(l) && l.length < 240))));
    // A short statement right under an item (or its figure or table) ("Marisol says, …") whose question
    // follows it ("Is Marisol correct?") still belongs to the item.
    const isLead = gi => { const g = groups[gi], pv = groups[gi - 1], nx = groups[gi + 1];
      return !!(/^(practice|exitticket|notes)$/.test(type) && g && g.type === 'text' && pv && /^(diagram|image|table|text)$/.test(pv.type) && g.lines.length <= 3 &&
        !Q_RE.test(g.lines[0]) && !isHeadingLine(g.lines[0]) && (nx && nx.type === 'text' && isPart(nx) && (/\?/.test(nx.lines.join(' ')) || nx.lines.every(l => /^\**\(?[a-h]\)/.test(l))) ||
        // …or the statement carries the task itself ("Priya said, … Explain Priya's mistake.")
        g.lines.every(l => l.length < 400) && /(^|[.!?"”]\s+)(Explain|Is|Are|Does|Do|Did|Was|Were|Write|Find|Tell|Show|Describe|Give|Justify|Decide|Determine|Correct|Who|What|Which|How|Why)\b/.test(g.lines.join(' ')))); };
    let section = '', studentPart = true;
    const spaceHere = () => (keyCopy && type === 'practice') || (studentPart || keyCopy) && (type === 'exitticket' || (type === 'notes' && /^try it/i.test(section)));

    let targetDone = false, titleSeen = false, afterTitle = false, lastQ = null, holdQ = null;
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
        // "9. 6 (both blanks)": one answer written into two blanks in a row; renumber the answers by blank.
        const BOTH = /\s*\((?:both|the two|for both) blanks?\)\s*$/i;
        if (!ok && nB > 0 && Object.values(ans).some(v => BOTH.test(v))) {
          const ks = Object.keys(ans).map(Number).sort((a, b) => a - b), ex = {};
          let b = 0;
          ks.forEach(n => { const v = ans[n].replace(BOTH, ''); ex[++b] = v; if (BOTH.test(ans[n])) ex[++b] = v; });
          if (b === nB && ks.every((n, i) => n === i + 1)) { Object.keys(ans).forEach(k => delete ans[k]); Object.assign(ans, ex); ok = true; }
        }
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
        // A figure the code can draw (a number line with the answer points) stays in the answer; others are dropped.
        const dg = l.match(/^\[DIAGRAM:\s*(.*)\]$/i);
        if (dg && cur && diagramHtml(dg[1])) { map[cur].push(l); continue; }
        // A table described as an [IMAGE] stays in the answer as a real table.
        const ti = cur && l.match(/^\[IMAGE:\s*(.*)\]$/i), tt = ti && imgTable(ti[1]);
        if (tt) { if (tt.title) map[cur].push(`**${tt.title}**`); map[cur].push(...tt.rows); continue; }
        if (!l || /^--\s*PAGE/i.test(l) || /^\[(TITLE|SUBTITLE|IMAGE|DIAGRAM)\b/i.test(l) || /^\[\[/.test(l)) continue;
        // "6." alone on its line (its answers a), b), c) below) also opens item 6.
        const m = l.match(/^\**(\d+)[.)]\**(?:\s+(.*))?$/);
        // A rubric written at the end of the answer goes on its own (grey) line.
        const parts = (m && +m[1] === cur + 1 ? (m[2] || '') : l).split(/\s+(?=\**(?:Rubric|Scoring)\b\**:)/).filter(x => x.trim());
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
      const dg = l.match(/^\[DIAGRAM:\s*(.*)\]$/i);
      if (dg) return diagramHtml(dg[1]) || '';
      const t = l.replace(/^[-*•]\s+/, '• ');
      const listed = /:$/.test(strip(ls0)) && /^[-*•]\s+/.test(l);
      // A line that states the answer ("Answer: 7 pieces", "The whole route is **1/2 mile**") is red too.
      const states = /^\**\s*(answer|result)s?\b/i.test(l) || /\*\*[^*:]+\*\*(?!:)/.test(l);
      return k === 0 || listed || states || /^\**\(?[a-h]\)/i.test(strip(l)) || !keyMode ? `<p>${inline(t)}</p>` : `<p class="lg-ans-note">${inline(t)}</p>`;
    };
    let ls0 = '';
    // Lines written as a table (| x | 5(x + 1) |) inside an answer print as a real table.
    const ansLines = ls => { let out = '', tb = []; ls.forEach((l, k) => {
      if (/^\s*\|.*\|\s*$/.test(l)) { tb.push(l.trim()); return; }
      if (tb.length) { out += tableHtml(tb); tb = []; } out += ansLine(l, k); });
      return out + (tb.length ? tableHtml(tb) : ''); };
    const ansBlock = (ls, q) => { ls0 = ls[0] || ''; return { kind: 'ans', html: `<div class="lg-ans${q ? ' lg-ans-q' : ''}">${ansLines(ls)}</div>` }; };

    // A table or figure right after a Try It box is part of its problems: it goes before the box's answer or writing space.
    const pushFig = blk => { const pb = blocks[blocks.length - 1];
      if (pb && pb.tryAfter) { blk.keepNext = true; blocks.splice(blocks.length - 1, 0, blk); } else blocks.push(blk); };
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
        if (type === 'notes' && keyCopy && tryAll.length) { bx.keepNext = true; blocks.push({ ...ansBlock(tryAll, false), tryAfter: true }); }
        else if (type === 'notes' && studentPart) { bx.keepNext = true; blocks.push({ kind: 'space', tryAfter: true, html: `<div class="lg-space" style="height:${SPACE_OPEN}px"></div>` }); }
        return;
      }
      if (g.type === 'image' || g.type === 'diagram') {
        const prevB = blocks[blocks.length - 1];
        if (!lastQ && prevB && prevB.kind !== 'page' && prevB.kind !== 'title') prevB.keepNext = true;
        // The answer-key copy shows the same picture as the student page (drawn once).
        // …and with the short lines right after it that read from it (a list, a sentence or two).
        const nx = groups[gi + 1];
        const follows = !lastQ && nx && nx.type === 'text' && !isHeadingLine(nx.lines[0]) && !Q_RE.test(nx.lines[0]) && nx.lines.length <= 4;
        if (g.type === 'diagram' && g.pair) {
          const cells = g.pair.map(([lab, sp]) => { const h = diagramHtml(sp); return h ? `<div class="lg-dgcell"><div class="lg-dglab">${inline(lab)}</div>${h.replace('class="lg-diagram"', 'class="lg-dgsvg"')}</div>` : ''; });
          if (cells.every(Boolean)) { pushFig({ kind: 'diagram', html: `<div class="lg-dgpair">${cells.join('')}</div>`, qpart: !!lastQ, keepNext: follows || undefined }); return; }
        }
        if (g.type === 'diagram') { pushFig({ kind: 'diagram', html: diagramHtml(g.spec), qpart: !!lastQ, keepNext: follows || undefined }); return; }
        const fn = g.orig && g.orig.figN != null ? g.orig.figN : figN++;
        g.figN = fn;
        pushFig({ kind: 'fig', fig: { n: fn, desc: g.desc }, html: `<div class="lg-fig${qMode || type === 'notes' ? ' lg-fig-sm' : ''}"><div class="lg-figslot" data-fig="${fn}"></div></div>`, qpart: !!lastQ, keepNext: follows || undefined });
        return;
      }
      if (g.type === 'pre') { blocks.push({ kind: 'text', html: `<div class="lg-pre">${esc(g.lines.join('\n').replace(/^\n+|\s+$/g, ''))}</div>` }); return; }
      // A table inside an item (its data) belongs to the item: the parts after it stay with it.
      if (g.type === 'table') { pushFig({ kind: 'table', html: tableHtml(g.rows), qpart: !!lastQ || undefined }); return; }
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
      if (lastQ && (isPart(g) && !isHeadingLine(ls[0]) || isLead(gi))) {
        blocks.push({ kind: 'qpart', qpart: true, mc: isOptGroup(g), html: `<div class="lg-part">${linesHtml(ls)}</div>` });
        return;
      }
      // A list numbered 1, 2, 3… right under a later item (a matching list inside item 4) belongs to that item.
      // Under item 1 the list could be the items themselves: it belongs to item 1 only when the next
      // numbered item after it is 2 (not ls.length + 1).
      const nextNum = () => { for (let x = gi + 1; x < groups.length; x++) { const l0 = (groups[x].lines || [])[0]; const m = l0 && strip(l0).match(Q_RE); if (m) return +m[1]; } return 0; };
      // An instruction line may stand between the item and its list ("Match each job (1, 2, 3) with …").
      const ownQ = lastQ || (holdQ && holdQ.gi === gi - 1 ? holdQ.q : null);
      if (ownQ && (ownQ.num > 1 || (nextNum() === ownQ.num + 1 && nextNum() !== ls.length + 1)) && ls.length >= 2 && ls.every((l, i) => +(l.match(Q_RE) || [])[1] === i + 1) &&
          gi > 0 && groups[gi - 1].type !== 'page') { // short lines ("1) at least 40 minutes") are not headings here
        // Through an instruction line: keep the item, that line and the list together.
        if (!lastQ) { ownQ.keepNext = true; if (blocks[blocks.length - 1]) blocks[blocks.length - 1].keepNext = true; }
        blocks.push({ kind: 'qpart', qpart: true, html: `<div class="lg-part">${linesHtml(ls)}</div>` });
        lastQ = ownQ;
        return;
      }
      holdQ = lastQ && !Q_RE.test(ls[0]) ? { q: lastQ, gi } : null;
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
    // The text's own page number (--PAGE N--) of each block: other documents cite those numbers,
    // and pageMarks() turns them into the printed page numbers.
    // Two graphs one after the other, each under a short label of its own ("Kai:" [graph] "Zoe:" [graph]),
    // are compared: they are drawn side by side, each at half width, so they never land on two pages.
    const labTxt = x => x && (x.type === 'text' && x.lines.length === 1 ? x.lines[0] : x.type === 'h3' ? x.text : null);
    const lab1 = x => { const t = labTxt(x); return t != null && /^[^.?!=]{1,30}:?$/.test(strip(t).trim()) && strip(t).trim().split(/\s+/).length <= 4; };
    const graph1 = x => x && x.type === 'diagram' && /^\s*graph\b/i.test(x.spec);
    for (let gi = 0; gi + 3 < groups.length; gi++) {
      if (lab1(groups[gi]) && graph1(groups[gi + 1]) && lab1(groups[gi + 2]) && graph1(groups[gi + 3])) {
        groups.splice(gi, 4, { ...groups[gi + 1], pair: [[labTxt(groups[gi]), groups[gi + 1].spec], [labTxt(groups[gi + 2]), groups[gi + 3].spec]] });
      }
    }
    let mark = 1;
    for (let gi = 0; gi < groups.length; gi++) {
      const before = blocks.length;
      if (groups[gi].type === 'page' && groups[gi].mark) mark = groups[gi].mark;
      handleGroup(groups[gi], gi);
      for (let b = before; b < blocks.length; b++) if (blocks[b].kind !== 'page') { blocks[b].src = groupSrc(groups[gi]); if (studentPart) blocks[b].mark = mark; }
      // A part keeps the chain going when another part follows.
      const last = blocks[blocks.length - 1];
      if (last && last.qpart && (isPart(groups[gi + 1]) || isLead(gi + 1)) && lastQ) last.keepNext = true;
      // A short problem right before its numbered solution steps stays on the same page as them.
      const g = groups[gi], nx = groups[gi + 1];
      if (last && blocks.length > before && g.type === 'text' && nx && (nx.type === 'steps' || nx.type === 'text' && nx.lines.length >= 2 && nx.lines.every(l => /^\d+[.)]\s/.test(l))) && !g.lines.every(l => /^\d+[.)]\s/.test(l)) && g.lines.join(' ').length <= 300) last.keepNext = true;
      // A short sentence right under a heading stays with what follows it (never alone at a page foot).
      const pb = blocks[before - 1];
      if (last && blocks.length === before + 1 && pb && (pb.kind === 'lg-h2' || pb.kind === 'lg-h3') && g.type === 'text' && nx && nx.type !== 'page' && g.lines.join(' ').length <= 200) last.keepNext = true;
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
      // Everything up to the next item (its matching list, a quoted claim, the task line after a figure)
      // still belongs to this one: the answer or the writing space goes after all of it.
      // A short label inside the item ("Marcus's work:"), a matching list or box also belongs to it, but only
      // when another item follows: after the last item, "Next steps:" and its list are the teacher's notes.
      const moreQs = k => { for (let x = k; x < blocks.length; x++) { if (blocks[x].kind === 'q') return true; if (/^lg-h[23]$/.test(blocks[x].kind) || blocks[x].keyStart) return false; } return false; };
      const ownBlock = x => /^(qpart|text|diagram|fig|table)$/.test(x.kind) ||
        (/^(lg-label|list|box)$/.test(x.kind) && !/^\s*(next steps|scoring|teacher)/i.test((x.html || '').replace(/<[^>]+>/g, ' ')) &&
          // A label that introduces a figure ("Design A:" over its drawing) belongs to the item even when it is the last one.
          (moreQs(blocks.indexOf(x)) || (x.kind === 'lg-label' && /^(diagram|fig)$/.test((blocks[blocks.indexOf(x) + 1] || {}).kind))));
      while (blocks[j + 1] && ownBlock(blocks[j + 1]) &&
        !/\b(questions?|problems?|items?|exercises?)\s+\d+\s*(–|-|to|and|through)\s*\d+|^\s*directions\b/i.test((blocks[j + 1].html || '').replace(/<[^>]+>/g, ' '))) j++;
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

  // Words for a figure on the page (its picture has no words a citation could match).
  const FIG_NAMES = { doubleline: 'double number line', tape: 'tape diagram', ratiotable: 'ratio table', numberline: 'number line',
    grid: 'hundred grid', graph: 'graph', counters: 'counters tokens', coordinate: 'coordinate plane', dotplot: 'dot plot',
    histogram: 'histogram', boxplot: 'box plot', bargraph: 'bar graph', scatter: 'scatter plot' };
  function figWords(src) {
    const out = [];
    for (const m of String(src || '').matchAll(/\[(DIAGRAM|IMAGE):\s*([^\]|]*)/gi)) {
      const k = m[2].trim().toLowerCase().replace(/[^a-z]/g, '');
      out.push(/diagram/i.test(m[1]) ? (FIG_NAMES[k] || m[2].trim()) : m[2].trim());
    }
    return out.join(' ');
  }

  async function paginate(blocks) {
    measureHost();
    await document.fonts.load("15px 'Nunito Sans'");
    await document.fonts.load("800 15px 'Nunito Sans'");
    let pages = layoutOnce(blocks, SOFT_BREAK_FILL);
    // A nearly empty page: the last one, or one in the middle that holds a line or two before
    // a section that starts a new page (a sentence pushed off the page before it).
    const sparse = ps => ps.length > 1 && ps.some((p, k) => p.offsetHeight < CONTENT_H * (k === ps.length - 1 ? 0.3 : 0.12));
    // A nearly empty last page: lay out again, honoring fewer of the text's page breaks.
    if (pages.length > 1 && pages[pages.length - 1].offsetHeight < CONTENT_H * 0.3) {
      const tight = layoutOnce(blocks, 0.9);
      if (tight.length < pages.length) { pages.forEach(p => p.remove()); pages = tight; }
      else tight.forEach(p => p.remove());
    }
    // Still a nearly empty page: try once with slightly less space between blocks.
    if (sparse(pages)) {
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
      const markH = {}, markT = {};
      [...p.children].forEach(n => {
        if (!n._mark) return;
        markH[n._mark] = (markH[n._mark] || 0) + n.offsetHeight;
        markT[n._mark] = (markT[n._mark] || '') + ' ' + n.textContent + ' ' + figWords(n._src);
      });
      return { node: p, zoom, figs, src: srcs.join('\n\n'), heading: h ? h.textContent.trim() : '', markH, markT };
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
          node._mark = u.mark;
          node._kind = u.kind;
          page.appendChild(node);
          nodes.push(node);
        });
        return nodes;
      };
      const alone = !cur.childElementCount;
      let nodes = place(cur);
      markFirst(cur);
      // A content figure that almost fits is drawn a little smaller (down to 55%) instead of moving.
      if (!fits() && cur.childElementCount > nodes.length) {
        const slot = nodes.map(n => n.querySelector('.lg-fig .lg-figslot')).find(Boolean);
        if (slot) {
          const h = slot.offsetHeight, nh = h - (cur.offsetHeight - CONTENT_H) - 2;
          if (nh >= h * 0.55) { slot.style.height = nh + 'px'; slot.style.width = Math.round(slot.offsetWidth * nh / h) + 'px'; }
        }
        // The same for a drawn diagram (angle figure, number line…) inside an item.
        const svg = !slot && nodes.map(n => n.querySelector('.lg-diagram > svg')).find(Boolean);
        if (svg) {
          const h = svg.getBoundingClientRect().height, w = svg.getBoundingClientRect().width, nh = h - (cur.offsetHeight - CONTENT_H) - 2;
          if (h && nh >= h * 0.7) { svg.style.height = nh + 'px'; svg.style.width = Math.round(w * nh / h) + 'px'; }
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
        nodes.forEach(n => n.querySelectorAll('.lg-figslot, .lg-diagram > svg').forEach(sl => { sl.style.height = ''; sl.style.width = ''; }));
        nodes.forEach(n => n.remove());
        // A page that holds only its title and target (an Answer Key's start) is not left alone:
        // the item goes on here and its answer continues on the next page.
        const kids = [...cur.children];
        if (kids.some(c => c._kind === 'title') && kids.every(c => /^(title|subtitle|box|text)$/.test(c._kind)) && unit.length > 1 && unit.some(u => u.kind === 'q') && CONTENT_H - cur.offsetHeight > CONTENT_H * 0.3) {
          let cut = 0;
          for (let m = unit.length - 1; m >= 1 && !cut; m--) {
            const a = unit[m - 1];
            if (/^(lg-h2|lg-h3|title|subtitle|deco|lg-label)$/.test(a.kind) || !unit.slice(0, m).some(u => u.kind === 'q')) continue;
            const part = place(cur, unit.slice(0, m));
            if (fits()) cut = m; else part.forEach(n => n.remove());
          }
          if (cut) { markFirst(cur); k += cut; newPage(); continue; }
        }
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
      // Still taller than a whole page (a long item with its long answer), also when it starts a page:
      // instead of shrinking it all, keep as many of its blocks as fit here and go on with the rest on the next page.
      // (Alone on its page and only a little too tall, it is shrunk a little instead: at most 10%.)
      if (!fits() && cur.childElementCount === nodes.length && (alone ? cur.offsetHeight > CONTENT_H / 0.9 : true)) {
        if (unit.length > 1) {
          // Never right after a heading or a lead-in line ("Marcus's work:"); no such cut keeps the old shrink.
          const okCut = m => !/^(lg-h2|lg-h3|title|subtitle|deco|lg-label)$/.test(unit[m - 1].kind) &&
            !/:\s*(<\/[^>]+>\s*)*$/.test((unit[m - 1].html || '').replace(/<\/div>\s*$/, '').trim());
          nodes.forEach(n => n.remove());
          let cut = 0;
          for (let m = unit.length - 1; m >= 1 && !cut; m--) {
            if (!okCut(m)) continue;
            const part = place(cur, unit.slice(0, m));
            if (fits()) cut = m; else part.forEach(n => n.remove());
          }
          if (cut) { markFirst(cur); k += cut; if (k < blocks.length) newPage(); continue; }
          nodes = place(cur);
          markFirst(cur);
        }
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

  // Printed pages of each text page (--PAGE N--) once laid out:
  // { N: [{ page, share, text }, ...] } — every printed page holding part of text page N,
  // with the part of N it holds (0-1) and that part's words.
  function pageMarks(pages) {
    const tot = {}, map = {};
    pages.forEach(p => Object.entries(p.markH || {}).forEach(([m, h]) => { tot[m] = (tot[m] || 0) + h; }));
    Object.keys(tot).forEach(m => {
      map[m] = pages.map((p, i) => ({ page: i + 1, share: tot[m] ? ((p.markH || {})[m] || 0) / tot[m] : 0, text: (p.markT || {})[m] || '' }))
        .filter(x => x.share > 0);
    });
    return map;
  }

  window.CodeLayout = {
    parse, paginate, renderPage, release, pageMarks, diagramsToImages, diagramHtml,
    FIG_ASPECT: '3:2', FIG_W, FIG_H, PAGE_W, PAGE_H,
  };
})();
