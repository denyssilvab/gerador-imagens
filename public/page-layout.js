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
.lg-fill{display:inline-block;min-width:118px;border-bottom:1.6px solid #1f2937;margin:0 3px;padding:0 6px;color:#c8102e;font-weight:800;text-align:center;line-height:1.25}
.lg-ans{color:#c8102e;font-weight:700;margin:6px 0 18px 0}
.lg-ans.lg-ans-q{padding-left:32px}
.lg-ans p{margin:0 0 4px 0}
.lg-fig img.lg-fitimg{width:auto;height:auto;max-width:${FIG_W}px;max-height:${FIG_H}px}
.lg-fig-sm img.lg-fitimg{max-width:${Math.round(FIG_W * 0.75)}px;max-height:${Math.round(FIG_H * 0.75)}px}
.lg-name .lg-blank{width:300px}
.lg-space{clear:both}
`;

  // ── Text helpers ─────────────────────────────────────────────────────────
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Answers written into the blanks of the Guided Notes answer-key copy (set while parsing).
  let FILL = null;
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/_{4,}⟦(\d+)⟧([.,;:!?)"”']*)/g, (_, n, p) => `<span style="white-space:nowrap"><span class="lg-fill">${esc(FILL && FILL[n] || '')}</span>${p}</span>`)
      .replace(/_{4,}([.,;:!?)"”']*)/g, '<span style="white-space:nowrap"><span class="lg-blank"></span>$1</span>');
  }
  // "Result: When both ..." → bold "Result:" (label of at most 4 words).
  function withLead(s) {
    const m = s.match(/^((?:[A-Z][\w'’()-]*)(?: [\w'’()-]+){0,3}:)(\s+.+)$/);
    if (m && !/^\d/.test(m[1])) return `<span class="lg-lead">${inline(m[1])}</span>${inline(m[2])}`;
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

  // ── Parse a document's text into layout blocks ───────────────────────────
  // Block: { kind, html, plainHtml?, keepNext?, box? , fig? }
  // opts: { type, deco, title, subtitle, lessonName } — type is the document (lesson, notes, practice,
  // exitticket, answerkey, lessonplan); deco turns on the decorative spot pictures.
  function parse(text, opts = {}) {
    const type = opts.type || 'lesson';
    const decoOn = opts.deco ?? type === 'lesson';
    const qMode = type === 'practice' || type === 'answerkey' || type === 'exitticket';
    const lines = String(text || '').replace(/\r/g, '').split('\n');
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
      if (/^\[(TITLE|SUBTITLE):/i.test(t)) {
        const m = t.match(/^\[(TITLE|SUBTITLE):\s*([\s\S]*?)\]$/i);
        groups.push({ type: m && m[1].toUpperCase() === 'TITLE' ? 'title' : 'subtitle', text: m ? m[2] : t });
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
        if (!u || /^--\s*PAGE/i.test(u) || /^\[(TITLE|SUBTITLE|IMAGE):/i.test(u) || /^\[\[/.test(u) || u.startsWith('|')) break;
        g.push(u); i++;
      }
      groups.push({ type: 'text', lines: g });
    }

    // A document whose title is written as plain lines ("Worksheet" + the lesson name).
    const DOC_NAME = /^(worksheet|guided notes|exit ticket|answer key|lesson plan)\b.{0,40}$/i;
    if (!groups.some(g => g.type === 'title')) {
      const fi = groups.findIndex(g => g.type !== 'page');
      const g0 = groups[fi];
      if (g0 && g0.type === 'text' && DOC_NAME.test(strip(g0.lines[0]))) {
        const add = [{ type: 'title', text: strip(g0.lines[0]) }];
        let rest = g0.lines.slice(1);
        if (rest.length && rest[0].length <= 70 && !/[.?!]$/.test(rest[0]) && !/^\d+[.)]\s/.test(rest[0])) { add.push({ type: 'subtitle', text: strip(rest[0]) }); rest = rest.slice(1); }
        groups.splice(fi, 1, ...add, ...(rest.length ? [{ type: 'text', lines: rest }] : []));
      } else if (opts.title) {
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
      if (decoOn && /^(the challenge|problem)\b|^example \d+/i.test(prevText) && /[a-z]{3}/i.test(g.lines[0]) && g.lines[0].length > 60) g.deco = true;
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
      return `<div class="lg-q"><span class="lg-qn">${m[1]}</span><div class="lg-qb"><p>${withLead(m[2])}</p>${rest.map(lineHtml).join('')}</div></div>`;
    };
    // Groups that belong to the item before them: its choices, its picture, a short follow-up text.
    const isPart = g => g && (isOptGroup(g) || g.type === 'image' ||
      (g.type === 'text' && !Q_RE.test(g.lines[0]) && !isHeadingLine(g.lines[0]) && g.lines.length <= 3 && g.lines.every(l => l.length < 90)));
    let section = '', studentPart = true;
    const spaceHere = () => (studentPart || keyCopy) && (type === 'exitticket' || (type === 'notes' && /^try it/i.test(section)));

    let targetDone = false, titleSeen = false, afterTitle = false, lastQ = null;
    const groupSrc = g => g.type === 'text' || g.type === 'steps' ? g.lines.join('\n') : g.type === 'tryit' ? `${g.head}\n${g.lines.join('\n')}` : g.type === 'table' ? g.rows.join('\n')
      : g.type === 'image' ? `[IMAGE: ${g.desc}]` : g.type === 'title' ? `[TITLE: ${g.text}]` : g.type === 'subtitle' ? `[SUBTITLE: ${g.text}]`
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
    const ansBlock = (ls, q) => ({ kind: 'ans', html: `<div class="lg-ans${q ? ' lg-ans-q' : ''}">${ls.map(l => `<p>${inline(l)}</p>`).join('')}</div>` });

    const handleGroup = (g, gi) => {
      if (g.type === 'page') { blocks.push({ kind: 'page' }); return; }
      if (g.type !== 'text' && g.type !== 'image') lastQ = null;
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
        blocks.push(boxBlock(g.color, lab + linesHtml(g.lines), (g.label ? `<h3 class="lg-h3">${inline(g.label)}</h3>` : '') + linesHtml(g.lines)));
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
      if (g.type === 'image') {
        const prevB = blocks[blocks.length - 1];
        if (!lastQ && prevB && prevB.kind !== 'page' && prevB.kind !== 'title') prevB.keepNext = true;
        // The answer-key copy shows the same picture as the student page (drawn once).
        const fn = g.orig && g.orig.figN != null ? g.orig.figN : figN++;
        g.figN = fn;
        // …and with the short lines right after it that read from it (a list, a sentence or two).
        const nx = groups[gi + 1];
        const follows = !lastQ && nx && nx.type === 'text' && !isHeadingLine(nx.lines[0]) && !Q_RE.test(nx.lines[0]) && nx.lines.length <= 4;
        blocks.push({ kind: 'fig', fig: { n: fn, desc: g.desc }, html: `<div class="lg-fig${qMode || type === 'notes' ? ' lg-fig-sm' : ''}"><div class="lg-figslot" data-fig="${fn}"></div></div>`, qpart: !!lastQ, keepNext: follows || undefined });
        return;
      }
      if (g.type === 'table') { blocks.push({ kind: 'table', html: tableHtml(g.rows) }); return; }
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
      lastQ = null;
      // Numbered items: one block per item, its number kept.
      const allNum = ls.every(l => Q_RE.test(l));
      if (Q_RE.test(ls[0]) && (!allNum || ls.length === 1 || qMode)) {
        const items = [];
        ls.forEach(l => { if (Q_RE.test(l) && (allNum || !items.length)) items.push([l]); else items[items.length - 1].push(l); });
        items.forEach((it, k) => {
          const q = { kind: 'q', html: qHtml(it[0], it.slice(1)), space: spaceHere(), mc: it.slice(1).some(l => OPT_RE.test(l)), num: +it[0].match(Q_RE)[1], keyCopy };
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
        blocks.push({ kind: 'deco', deco: { n: figN++, scene }, keepNext: true,
          html: `<div class="lg-deco"><div class="lg-figslot" data-fig="${figN - 1}"></div></div>` });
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
    }
    // Answer space after each item of a student handout (exit ticket, notes Try It): kept with the item.
    for (let b = 0; b < blocks.length; b++) {
      if (blocks[b].kind !== 'q' || !blocks[b].space) continue;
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
    const st = document.createElement('style');
    st.textContent = fontFaceCss('/fonts/NunitoSans-latin.woff2', '/fonts/NunitoSans-latin-italic.woff2') + CSS;
    document.head.appendChild(st);
    _measureHost = document.createElement('div');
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

  function layoutOnce(blocks, softFill) {
    const host = measureHost();
    const pages = [];
    let cur = null;
    const newPage = () => {
      cur = document.createElement('div');
      cur.className = 'lg-content';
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
      const place = (page) => {
        let boxes = page.querySelectorAll('.lg-box').length;
        const nodes = [];
        unit.forEach(u => {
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
      `<div style="position:absolute;left:${PANEL.left + 6}px;right:40px;top:${PAGE_H - PANEL.bottom + 16}px;height:30px;` +
        `display:flex;align-items:center;gap:14px;font-family:'Nunito Sans',sans-serif;">` +
        (f.pageNum ? `<span style="font-size:22px;font-weight:900;color:#1f2937;min-width:22px;">${esc(f.pageNum)}</span>` : '') +
        (f.footLead ? `<span style="font-size:12.5px;font-weight:900;color:${BLUE};letter-spacing:0.6px;text-transform:uppercase;">${esc(f.footLead)}</span>` : '') +
        (f.footLead && f.footText ? `<span style="width:1.5px;height:16px;background:#6b7280;"></span>` : '') +
        (f.footText ? `<span style="font-size:12.5px;font-weight:700;color:#374151;letter-spacing:0.5px;text-transform:uppercase;">${esc(f.footText)}</span>` : '') +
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
    parse, paginate, renderPage, release,
    FIG_ASPECT: '3:2', FIG_W, FIG_H, PAGE_W, PAGE_H,
  };
})();
