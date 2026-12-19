// ── Lesson Slides (aba "Slides") ───────────────────────────────────────────
// 1. Lesson Guide (+ Guided Notes / Exit Ticket) → Claude writes a slide spec (JSON)
// 2. Illustrations: built-in, library (Supabase slide_art) or generated (OpenAI)
// 3. /api/slides renders the .pptx (click-by-click reveals as fade builds)
(function () {
  const BUILTIN = {
    timer: 'Stopwatch', talk: 'Speech bubbles (Turn & Talk)', board: 'Mini whiteboard + marker', bulb: 'Light bulb (key idea)',
    check: 'Green check', cross: 'Red X', detective: 'Magnifying glass with ?', ticket: 'Exit ticket', stand: 'A / D cards',
    speed: 'Speedometer', tag: 'Price tag', faucet: 'Faucet with drops',
    maya: 'Maya (girl walking)', jordan: 'Jordan (boy with cap & backpack)', walk: 'Sneaker on a path',
    bike: 'Bicycle', mower: 'Riding lawn mower', hose: 'Garden hose + bucket', sunflower: 'Sunflower in pot', dressing: 'Oil & vinegar bottles',
  };
  // One small style reference per image: a character for people, an object otherwise.
  // (Low quality + one 256-px reference looks the same as Medium + 3 full-size refs at a fraction of the cost.)
  const PERSON_RE = /\b(girl|boy|man|woman|teacher|student|kid|child|person|people|chef|coach|player|baker|farmer|driver|runner|friend)s?\b/i;
  const IMG_PRICE = { low: 0.015, medium: 0.08, high: 0.25 }; // rough USD per image with the reference (2026-12-18: medium measured ≈ $0.08)

  const st = { spec: null, art: {}, library: [], busy: false, sources: { lesson: '', notes: '', exit: '' } };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = (m, t = '') => (typeof toast === 'function' ? toast(m, t) : alert(m));

  // ── prompt ────────────────────────────────────────────────────────────────
  const SCHEMA = `
SLIDE TYPES (field "type"). Every slide may have "notes" (teacher script: a string, or an array with one string per click/build) and "optional": true (shown as IF TIME · OPTIONAL).
Fields named "text", "prompt", "reveal", "question", "setup", "explanation", "callout", "emphasis" accept {{highlight}} markers for key numbers/phrases.
Fields named "math", "q", "a", "wrong", "correct", "lines", "values", "options", "side", "top", "bottom" are MATH STRINGS: tokens separated by single spaces; a fraction is written a/b (it is drawn stacked); mixed numbers are "1 1/2"; use × ÷ = + − and units as plain words. Example: "3/4 ÷ 1/4 = 3/4 × 4 = 3".
phase ∈ warmup | challenge | ido | wedo | youdo | checkin | wrapup (sets colors and the section label).

- title: { subtitle, hook: a short, curious question about the lesson's story for the cover (≤ 55 chars, may use {{highlight}}), art: [2-4 art ids, the main character first] }
- donow: { skill, problems: [{q, a}] (2-3), reminder, after, badge? }  → 2 builds (problems, answers)
- goal: { target, question }
- divider: { phase, word, sub, art }
- cards: { phase, title, badge, cards: [{art, title, text}] (2-4), prompt?, reveal?, hide_text? }  → prompt then reveal = 2 builds; hide_text: true hides the card texts until the reveal (use when the texts are answers)
- define: { phase, title, term, text, note?, callout?, art?, side?: [math, math] }
- problem: { phase, title, text, art, predict?: {question, options: [2 short options]}, task?: {text, hint} }  → predict slide then task slide
- numberline: { phase, title, rows: [{label, values}] x2 (same length, 3-7), step_labels?: [top, bottom], captions: [one per value] }  → one build per value
- reveal: { phase, lead, big (short, ≤ 22 chars), art, check }
- equation: { phase, title, badge, complex?: {top, bottom}, lines: [math] (1-3), captions: [lines+1] }  → builds: complex fraction, then each line
- keyidea: { text, math? }
- steps: { phase, title, steps: [{title (≤ 4 words), sub (≤ 8 words)}] (3-5) }
- worked: { phase, mode: "together"|"youdo", title, text, art, think?: {text, hint} (youdo), lines: [{label, math}] (2-5), result, check }
     together → builds line by line; youdo → problem+whiteboard slide, then solution slide
- table: { phase, title, text, art, rows: [{label, values}] x2 or x3 (2-5 values), given: [[row,col],...], arrow_label?, prompt, result }  → 2 builds
- mistake: { phase, title, setup, wrong, prompt, correct, explanation, art }  → 2 builds. ONLY for a real student error (the "wrong" work is crossed out with a red X).
- agree: { statement, answer: "agree"|"disagree", explanation }  (thumbs up/down, no movement)
- mcq: { question, options: [4 math strings], correct: index 0-3, answer_label }  (Four Corners: students walk to a corner)
- uses: { title, items: [{art, title, text}] (3-4) }
- takeaway: { text, emphasis, chips: [3 short tips] }
- exit: { text }
- visual: { phase, title, badge?, kind, data, steps: [{show: [element ids], hl?: [ids], caption}] (2-6) }  → an ANIMATED ILLUSTRATION drawn with shapes: one build per step; each step reveals the elements in "show" (they stay visible) and highlights them (or the ids in "hl"); caption = short narration of that step (≤ 70 chars, {{highlight}} ok). Kinds and their element ids:
     polygon (triangles, rectangles, parallelograms, trapezoids, any figure): data {points: [[x,y],...] in real units (y up, e.g. a 8×5 triangle [[0,0],[8,0],[3,5]]), labels?: ["A","B","C"], sides?: [{id, from, to, label}] (vertex indexes), height?: {id, from: vertex, to: [i,j] base side, label}, pieces?: [{id, points, dx, dy, join?}] (a piece cut off and slid by dx,dy; for a COPY that is added, draw it apart from the figure and set join: false so the original stays and the shaded area stays the original figure)}
        ids: "shape" (the outline; if no step shows it, it is always visible), each side id, the height id (dashed, with right-angle mark), "area" (shades the figure), "grid" (unit squares), piece id (piece shaded in place), piece id + "_moved" (piece slid to its new place).
     tape (tape diagrams / ratio bars): data {rows: [{id, label, parts, color?: pink|blue|green|orange, value?: text inside each part, total?: text under a bracket}] (1-3 rows)}  ids: row id, row id + "_values", row id + "_total".
     objects (counting, grouping, sharing equally, unit rates, ratios of things): data {items: [{id, label, count (≤ 12), art?: art id of ONE small object, or color + token (short text like "$1") for a token, total?}] (1-3 rows), group?: {id, n: number of equal groups, label: what one group is worth, e.g. "1 pencil = $2"}}  ids: item id, item id + "_total", group id (draws n dashed boxes, one per group, across the rows).
     numberline (integers, distances, jumps): data {min, max, tick?, label_every?, points: [{id, v, label}], jumps: [{id, from, to, label}]}  ids: point ids, jump ids.
     track (motion at a constant speed): data {art: a vehicle/person art id, unit: "mi"|"km"|"m", step: distance per time unit, count: number of time units (≤ 8), time_unit: "h"|"min"|"s"}  ids: "at0", "at1", … (the art moves to the highest shown position; distances appear as it passes).
     coordinate (coordinate plane): data {xmin, xmax, ymin, ymax, points: [{id, x, y, label?}], segments: [{id, from: point id, to: point id, label}]}  ids: point ids, segment ids.
`;
  function systemPrompt(example, library = []) {
    return `You turn a US middle school math lesson (Lesson Guide, plus Guided Notes and Exit Ticket when given) into an engaging, projectable slide deck for the teacher. Output ONLY one JSON object, no prose, no code fences.

TOP-LEVEL JSON: { "meta": {grade, lesson, title, ccss, domain}, "art": [{id, label, prompt}], "slides": [...] }

CONTENT RULES
- Follow the lesson's own content, numbers, examples, vocabulary and order. Do not invent new examples, except: the Do Now (2-3 short prerequisite-review problems) and the check-in questions (agree/mcq), which must reuse the lesson's own ideas, numbers and common mistakes.
- Every number and answer must be mathematically correct. Recompute each line.
- Keep on-slide text short (projected for a classroom). Full explanations go in "notes".
- Aim for a 45-50 minute class: Do Now → goal → warm-up → challenge/discovery → key idea → we do → you do (2-3 examples) → spot the mistake (if the guide has a common error) → check-in → wrap-up → exit ticket. Mark lower-priority examples "optional": true.
- The Do Now reviews a real prerequisite skill from an earlier grade that today's lesson uses (e.g. multiplication facts, fractions, equivalent fractions, integers), at grade level. Never trivial one-digit addition.
- Exactly ONE movement activity per lesson (mcq = Four Corners). Other checks use whiteboards, fingers or thumbs.
- Predict before solving whenever the lesson has a challenge problem.
- Reveal answers on the next build, never on the same slide as the question.
- Use the lesson's diagrams: double number line → numberline; ratio/value table → table; step-by-step methods → steps + worked (together).
- The deck must be VISUAL. SHOW the math, don't only tell it: add "visual" blocks (typically 3-6, as many as the lesson supports) wherever the idea can be drawn and animated — a figure whose sides, height or area are built up (geometry), a piece cut and moved (area formulas), objects being shared or grouped (unit rates, division, ratios), tape diagrams (ratios, parts of a whole), jumps on a number line (integers, distance), something moving along a track (speed), points on a coordinate plane. Put the visual right where the guide explains that idea (usually the challenge and the we-do). Each step reveals ONE new thing in the order a teacher would draw it, and the numbers must match the lesson exactly. Skip visuals for ideas with nothing to draw. For objects, an "art" icon must show ONE object (declare a new single-object art if needed); quantities of money or units use tokens (color + token).

ART
- Built-in art ids (free, already drawn): ${Object.entries(BUILTIN).map(([k, v]) => `${k} (${v})`).join('; ')}.${library.length ? `
- Library art ids (free, drawn for earlier lessons): ${library.map(x => `${x.slug} (${x.label})`).join('; ')}.` : ''}
- New art costs money: before declaring one, reuse a built-in or library id that fits. Declare new art only for what the slide really needs (main characters, the lesson's key objects).
- Use a built-in only when its subject truly matches the card/slide (a sneaker is not "sports", a price tag is not "music"). Otherwise declare new art.
- Every art id used in "slides" must be a built-in or declared in "art".
- For lesson-specific characters/objects, add entries to "art" with a short kebab-case id, a label and an English "prompt" describing ONE subject (e.g. "a middle school boy with curly hair holding a pizza box, full body, side view"). Reuse a built-in when it fits. Keep new art to 5 or fewer. Characters named in the lesson get their own art (reuse the same id on every slide about them).

${SCHEMA}

EXAMPLE OUTPUT for a different lesson (structure and tone to imitate):
${example}`;
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  async function toDataUrl(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const b = await r.blob();
    return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
  }
  function parseJSON(text) {
    let t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('A resposta não contém JSON.');
    return JSON.parse(t.slice(a, b + 1));
  }
  function artIdsUsed(spec) {
    const ids = new Set();
    const walk = (o) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
        if (k === 'art') (Array.isArray(v) ? v : [v]).forEach(x => typeof x === 'string' && ids.add(x));
        else walk(v);
      }
    };
    walk(spec.slides || []);
    return ids;
  }
  function claudeKeyAndModel() {
    const apiKey = typeof getClaudeApiKey === 'function' ? getClaudeApiKey() : null;
    const model = $('claude-model')?.value || 'claude-sonnet-5-5';
    return { apiKey, model };
  }
  function openaiKey() { return typeof getApiKeyByProvider === 'function' ? getApiKeyByProvider('openai') : null; }

  async function callClaude(userInput, sys, onProgress) {
    const { apiKey, model } = claudeKeyAndModel();
    if (!apiKey) throw new Error('Adicione uma API Key Anthropic no cofre (Configurações).');
    const res = await fetch('/api/claude', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, model, docType: 'slides', userInput, systemPrompt: sys, effort: 'medium' }) });
    if (!(res.headers.get('content-type') || '').includes('text/event-stream')) {
      const raw = await res.text(); let d; try { d = JSON.parse(raw); } catch { throw new Error(raw.slice(0, 200)); }
      throw new Error(d.error || 'Erro na API');
    }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '', out = '', usage = null;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        let p; try { p = JSON.parse(line.slice(6)); } catch { continue; }
        if (p.error) throw new Error(p.error);
        if (p.usage) usage = p.usage;
        if (p.text) { out += p.text; onProgress?.(out.length); }
      }
    }
    return { text: out, usage, model };
  }

  // ── UI ───────────────────────────────────────────────────────────────────
  function mount() {
    const pg = $('pg-slides'); if (!pg || pg.dataset.ready) return;
    pg.dataset.ready = '1';
    pg.innerHTML = `
    <div style="max-width:1100px;margin:0 auto;display:flex;flex-direction:column;gap:18px;padding:4px 0 40px;">
      <div class="card"><div class="card-head"><h2>1 · Aula</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-ghost btn-sm" id="sl-from-app">↙ Usar aula da aba Gerar Conteúdo</button>
          <button class="btn btn-ghost btn-sm" onclick="document.getElementById('sl-files').click()">⬆ Enviar .txt da aula</button>
          <input type="file" id="sl-files" accept=".txt" multiple style="display:none" />
        </div></div>
        <div class="card-body" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
          <label style="font-size:12px;color:var(--muted);">Série<select id="sl-grade" style="width:100%;margin-top:4px;"><option>6th Grade</option><option selected>7th Grade</option><option>8th Grade</option></select></label>
          <label style="font-size:12px;color:var(--muted);">Lesson nº<input id="sl-lesson" style="width:100%;margin-top:4px;" placeholder="1" /></label>
          <label style="font-size:12px;color:var(--muted);">CCSS<input id="sl-ccss" style="width:100%;margin-top:4px;" placeholder="7.RP.A.1" /></label>
          <label style="font-size:12px;color:var(--muted);">Título<input id="sl-title" style="width:100%;margin-top:4px;" placeholder="Unit Rate with Fraction Ratios" /></label>
          <label style="font-size:12px;color:var(--muted);">Tema<select id="sl-theme" style="width:100%;margin-top:4px;"><option value="">Automático (pela unidade)</option><option value="sunset">Sunset (Ratios)</option><option value="arctic">Arctic (Number System)</option><option value="mint">Mint (Expressions & Equations)</option><option value="grape">Grape (Geometry)</option><option value="berry">Berry (Statistics)</option><option value="ocean">Ocean (Functions)</option><option value="classic">Classic</option></select></label>
          <label style="font-size:12px;color:var(--muted);">Layout dos slides<select id="sl-style" style="width:100%;margin-top:4px;"><option value="pop">Pop (cartões com contorno)</option><option value="studio">Studio (painel lateral)</option><option value="notebook">Notebook (caderno, post-its)</option><option value="flash">Flashcards (cartas que viram)</option><option value="focus">Focus (uma ideia por slide)</option></select></label>
          <label style="font-size:12px;color:var(--muted);">Capa<select id="sl-cover" style="width:100%;margin-top:4px;"><option value="">Automática (varia por aula)</option><option value="hero">Personagens</option><option value="panel">Painel com o tema</option><option value="question">Pergunta-gancho</option><option value="scene">Cena</option><option value="sticker">Cartão</option></select></label>
          <div style="grid-column:1/-1;font-size:12px;color:var(--muted);" id="sl-src-status">Nenhum texto carregado. O Lesson Guide é obrigatório; Guided Notes e Exit Ticket ajudam a alinhar os slides.</div>
          <textarea id="sl-lesson-text" placeholder="…ou cole aqui o texto do Lesson Guide" style="grid-column:1/-1;min-height:110px;font-family:monospace;font-size:11px;"></textarea>
        </div></div>

      <div class="card"><div class="card-head"><h2>2 · Roteiro dos slides</h2>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="sl-gen-status" style="font-size:12px;color:var(--muted);"></span>
          <button class="btn btn-primary btn-sm" id="sl-gen">✦ Gerar roteiro com Claude</button>
        </div></div>
        <div class="card-body">
          <div id="sl-outline" style="font-size:13px;color:var(--muted);">O Claude lê a aula e monta o roteiro: fases, dinâmicas, revelações clique a clique e notas do professor.</div>
          <details style="margin-top:12px;"><summary style="cursor:pointer;font-size:12px;color:var(--muted);">Editar JSON do roteiro (avançado)</summary>
            <textarea id="sl-json" style="width:100%;min-height:220px;font-family:monospace;font-size:11px;margin-top:8px;"></textarea>
            <button class="btn btn-ghost btn-sm" id="sl-json-apply" style="margin-top:6px;">Aplicar JSON</button>
          </details>
        </div></div>

      <div class="card"><div class="card-head"><h2>3 · Ilustrações</h2>
        <div style="display:flex;gap:8px;align-items:center;">
          <select id="sl-img-model" style="font-size:12px;"><option value="gpt-image-2" selected>GPT Image 2</option><option value="gpt-image-2.5-flare">GPT Image 2.5 Flare</option><option value="gpt-image-1">GPT Image 1</option></select>
          <select id="sl-img-quality" style="font-size:12px;"><option value="low" selected>Low</option><option value="medium">Medium</option><option value="high">High</option></select>
          <button class="btn btn-primary btn-sm" id="sl-gen-missing">🖼 Gerar faltantes</button>
        </div></div>
        <div class="card-body"><div id="sl-art" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;font-size:13px;color:var(--muted);">Gere o roteiro primeiro.</div></div></div>

      <div class="card"><div class="card-head"><h2>4 · Baixar</h2>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="sl-dl-status" style="font-size:12px;color:var(--muted);"></span>
          <select id="sl-mode" style="font-size:12px;"><option value="native" selected>Animações por clique (1 slide)</option><option value="builds">Revelações em slides separados</option></select>
          <button class="btn btn-primary btn-sm" id="sl-download">⬇ Baixar .pptx</button>
        </div></div>
        <div class="card-body" style="font-size:12px;color:var(--muted);line-height:1.6;">Abra no Google Slides (Drive → Abrir com Google Slides) ou no PowerPoint. <b>Animações por clique</b>: cada parte da explicação aparece com fade a cada clique, dentro do mesmo slide (funciona no Google Slides e no PowerPoint). <b>Slides separados</b>: cada revelação vira um slide; use se alguma animação não funcionar. As notas do professor ficam em cada slide, marcadas por clique.</div></div>
    </div>`;
    $('sl-from-app').onclick = fromApp;
    $('sl-files').onchange = (e) => loadFiles(e.target.files);
    $('sl-gen').onclick = generateSpec;
    $('sl-json-apply').onclick = () => { try { setSpec(JSON.parse($('sl-json').value)); say('Roteiro atualizado.', 'ok'); } catch (e) { say('JSON inválido: ' + e.message, 'err'); } };
    $('sl-gen-missing').onclick = generateMissing;
    $('sl-download').onclick = download;
    try { const saved = JSON.parse(localStorage.getItem('slides_spec') || 'null'); if (saved?.slides) setSpec(saved, true); } catch {}
  }

  function fromApp() {
    const get = (k) => (typeof reviewedContent !== 'undefined' && reviewedContent[k]) || (typeof savedContent !== 'undefined' && savedContent[k]) || '';
    st.sources = { lesson: get('lesson'), notes: get('notes'), exit: get('exitticket') };
    if (!st.sources.lesson) return say('Nenhum Lesson Guide gerado nesta sessão.', 'warn');
    $('sl-lesson').value = $('content-lesson')?.value || '';
    $('sl-ccss').value = $('content-ccss')?.value || '';
    $('sl-title').value = $('content-lesson-name')?.value || titleFrom(st.sources.lesson);
    gradeFromCcss();
    $('sl-lesson-text').value = st.sources.lesson;
    srcStatus();
  }
  function gradeFromCcss() {
    const g = /^([678])\./.exec($('sl-ccss').value.trim());
    if (g) $('sl-grade').value = `${g[1]}th Grade`;
  }
  function titleFrom(t) { const m = /\[TITLE:\s*([^\]]+)\]/.exec(t || ''); return m ? m[1].trim() : ''; }
  async function loadFiles(files) {
    for (const f of files) {
      const t = await f.text(), n = f.name.toLowerCase();
      if (n.includes('lesson guide')) { st.sources.lesson = t; $('sl-lesson-text').value = t; }
      else if (n.includes('guided notes')) st.sources.notes = t;
      else if (n.includes('exit ticket')) st.sources.exit = t;
      const m = /(\d+)\s*-\s*(.+?)\s*\(([^)]+)\)\.txt$/i.exec(f.name);
      if (m && n.includes('lesson guide')) { $('sl-lesson').value = String(+m[1]); $('sl-title').value = m[2].trim(); $('sl-ccss').value = m[3].trim(); }
    }
    if (!$('sl-title').value) $('sl-title').value = titleFrom(st.sources.lesson);
    gradeFromCcss();
    srcStatus();
  }
  function srcStatus() {
    const s = st.sources;
    $('sl-src-status').textContent = `Carregado: ${s.lesson || $('sl-lesson-text').value ? '✓ Lesson Guide' : '✗ Lesson Guide'} · ${s.notes ? '✓' : '—'} Guided Notes · ${s.exit ? '✓' : '—'} Exit Ticket`;
  }

  async function generateSpec() {
    if (st.busy) return;
    const lesson = $('sl-lesson-text').value.trim() || st.sources.lesson;
    if (!lesson) return say('Carregue o Lesson Guide primeiro.', 'warn');
    st.busy = true; $('sl-gen').disabled = true;
    const status = $('sl-gen-status');
    try {
      status.textContent = 'Lendo a aula…';
      const example = JSON.stringify(await (await fetch('/slides-example.json')).json());
      const meta = { grade: $('sl-grade').value, lesson: $('sl-lesson').value.trim(), title: $('sl-title').value.trim() || titleFrom(lesson), ccss: $('sl-ccss').value.trim() };
      const input = `META: ${JSON.stringify(meta)}\n\n=== LESSON GUIDE ===\n${lesson}` +
        (st.sources.notes ? `\n\n=== GUIDED NOTES (students fill these in during the lesson) ===\n${st.sources.notes}` : '') +
        (st.sources.exit ? `\n\n=== EXIT TICKET (end of lesson; do not reveal its answers) ===\n${st.sources.exit}` : '');
      await loadLibrary();
      const { text, usage, model } = await callClaude(input, systemPrompt(example, st.library.filter(x => !BUILTIN[x.slug])), (n) => { status.textContent = `Escrevendo o roteiro… ${Math.round(n / 1000)}k caracteres`; });
      const spec = parseJSON(text);
      spec.meta = { ...meta, ...(spec.meta || {}), grade: meta.grade, lesson: meta.lesson || spec.meta?.lesson, ccss: meta.ccss || spec.meta?.ccss };
      setSpec(spec);
      let cost = '';
      if (usage) {
        const usd = typeof _callCostUSD === 'function' ? _callCostUSD(model, usage) : null;
        st.lastUsage = { model, ...usage, usd };
        cost = ` · ${usage.input} tokens in / ${usage.output} out` + (usd != null ? ` · ≈ $${usd.toFixed(3)}` : '');
      }
      status.textContent = `✓ ${spec.slides.length} blocos${cost}`;
    } catch (e) {
      status.textContent = '';
      say('Falha ao gerar o roteiro: ' + e.message, 'err');
    } finally { st.busy = false; $('sl-gen').disabled = false; }
  }

  function setSpec(spec, silent) {
    if (!spec?.slides?.length) throw new Error('Roteiro sem slides');
    st.spec = spec;
    try { localStorage.setItem('slides_spec', JSON.stringify(spec)); } catch {}
    $('sl-json').value = JSON.stringify(spec, null, 2);
    if (spec.meta) { $('sl-lesson').value ||= spec.meta.lesson || ''; $('sl-ccss').value ||= spec.meta.ccss || ''; $('sl-title').value ||= spec.meta.title || ''; }
    renderOutline();
    syncArt().catch(e => !silent && say(e.message, 'err'));
  }

  const BUILDS = {
    donow: () => 2, cards: s => (s.prompt && s.reveal ? 2 : 1), problem: s => (s.predict && s.task ? 2 : 1),
    numberline: s => Math.max(...(s.rows || []).map(r => (r.values || []).length), 2), equation: s => (s.lines || []).length + 1,
    worked: s => (s.mode === 'together' ? (s.lines || []).length + 1 : 1), table: () => 2, mistake: () => 2, agree: () => 2, mcq: () => 2,
  };
  function renderOutline() {
    const sl = st.spec.slides;
    let total = 0;
    const rows = sl.map((s, i) => {
      const b = (BUILDS[s.type] || (() => 1))(s); total += (s.type === 'worked' && s.mode !== 'together') ? 2 : 1;
      const label = s.title || s.word || s.lead || s.statement || s.question || s.target || (s.type === 'title' ? st.spec.meta?.title : '') || '';
      return `<tr style="border-top:1px solid var(--border);${s.optional ? 'opacity:.6;' : ''}">
        <td style="padding:5px 8px;color:var(--muted);">${i + 1}</td>
        <td style="padding:5px 8px;"><code>${esc(s.type)}</code>${s.phase ? ` <span style="color:var(--muted);font-size:11px;">${esc(s.phase)}</span>` : ''}</td>
        <td style="padding:5px 8px;color:var(--text);">${esc(String(label).replace(/\{\{|\}\}/g, '')).slice(0, 110)}${s.optional ? ' <em style="color:var(--amber);">(opcional)</em>' : ''}</td>
        <td style="padding:5px 8px;color:var(--muted);text-align:right;">${b > 1 ? (b - 1) + (b > 2 ? ' cliques' : ' clique') : ''}</td></tr>`;
    }).join('');
    $('sl-outline').innerHTML = `<div style="margin-bottom:8px;color:var(--text);">${sl.length} blocos → <b>${total} slides</b> com animações por clique</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">${rows}</table>`;
  }

  // ── art ──────────────────────────────────────────────────────────────────
  async function loadLibrary() {
    try {
      const r = await authFetch('/api/db?action=slide-art-list');
      const d = await r.json(); st.library = d.items || [];
    } catch { st.library = []; }
  }
  async function syncArt() {
    await loadLibrary();
    const declared = Object.fromEntries((st.spec.art || []).map(a => [a.id, a]));
    const ids = new Set([...Object.keys(declared), ...artIdsUsed(st.spec)]);
    const prev = st.art; st.art = {};
    for (const id of ids) {
      const d = declared[id] || {};
      const lib = st.library.find(x => x.slug === id);
      if (prev[id]?.dataUrl && prev[id].status !== 'builtin') st.art[id] = { ...prev[id], prompt: d.prompt || prev[id].prompt, label: d.label || prev[id].label };
      else if (lib) st.art[id] = { label: d.label || lib.label, prompt: d.prompt || lib.prompt || '', status: 'library', url: lib.url };
      else if (BUILTIN[id] && !d.prompt) st.art[id] = { label: BUILTIN[id], status: 'builtin', url: `/slide-art/${id}.png` };
      else if (BUILTIN[id]) st.art[id] = { label: d.label || BUILTIN[id], prompt: d.prompt, status: 'builtin', url: `/slide-art/${id}.png` };
      else st.art[id] = { label: d.label || id, prompt: d.prompt || id.replace(/-/g, ' '), status: 'missing' };
    }
    renderArt();
  }
  function renderArt() {
    const ids = Object.keys(st.art).sort((a, b) => (st.art[a].status === 'builtin') - (st.art[b].status === 'builtin'));
    const missing = ids.filter(id => st.art[id].status === 'missing').length;
    const q = $('sl-img-quality').value;
    $('sl-gen-missing').textContent = missing ? `🖼 Gerar faltantes (${missing} × ~$${IMG_PRICE[q]})` : '🖼 Nada faltando';
    $('sl-art').innerHTML = ids.map(id => {
      const a = st.art[id];
      const src = a.dataUrl || a.url;
      const chip = { builtin: ['Pronta', '#4ade80'], library: ['Biblioteca', '#60a5fa'], generated: ['Nova · não salva', '#fbbf24'], saved: ['Salva', '#60a5fa'], missing: ['Faltando', '#f87171'], working: ['Gerando…', '#a5b4fc'] }[a.status] || ['', ''];
      return `<div style="border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--surface2);display:flex;flex-direction:column;gap:6px;">
        <div style="display:flex;justify-content:space-between;gap:6px;"><b style="color:var(--text);font-size:12px;">${esc(a.label)}</b><span style="font-size:10px;color:${chip[1]};white-space:nowrap;">${chip[0]}</span></div>
        <div style="height:120px;border-radius:8px;background:#fffaf0;display:flex;align-items:center;justify-content:center;overflow:hidden;">${src ? `<img src="${esc(src)}" style="max-height:112px;max-width:100%;">` : '<span style="color:#999;font-size:12px;">sem imagem</span>'}</div>
        <code style="font-size:10px;color:var(--muted);">${esc(id)}</code>
        ${a.status === 'builtin' ? '' : `<textarea data-prompt="${esc(id)}" style="font-size:11px;min-height:52px;">${esc(a.prompt || '')}</textarea>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button class="btn btn-ghost btn-sm" data-gen="${esc(id)}" style="font-size:11px;">${src ? '↻ Gerar de novo' : '✦ Gerar'}</button>
          <button class="btn btn-ghost btn-sm" data-up="${esc(id)}" style="font-size:11px;">⬆ Enviar PNG</button>
          ${a.status === 'generated' ? `<button class="btn btn-primary btn-sm" data-save="${esc(id)}" style="font-size:11px;">💾 Salvar na biblioteca</button>` : ''}
        </div>`}
      </div>`;
    }).join('') || 'Nenhuma ilustração no roteiro.';
    $('sl-art').querySelectorAll('[data-prompt]').forEach(t => t.oninput = () => { st.art[t.dataset.prompt].prompt = t.value; });
    $('sl-art').querySelectorAll('[data-gen]').forEach(b => b.onclick = () => genArt(b.dataset.gen).then(renderArt));
    $('sl-art').querySelectorAll('[data-save]').forEach(b => b.onclick = () => saveArt(b.dataset.save));
    $('sl-art').querySelectorAll('[data-up]').forEach(b => b.onclick = () => uploadArt(b.dataset.up));
  }
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  // References go flattened on white (a transparent PNG can read as black to the model).
  const _refs = {};
  async function styleRefs(prompt) {
    const id = PERSON_RE.test(prompt || '') ? 'maya' : 'sunflower';
    if (_refs[id]) return _refs[id];
    const im = await loadImg(`/slide-art/${id}.png`), k = 256 / Math.max(im.width, im.height);
    const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return (_refs[id] = [c.toDataURL('image/png')]);
  }
  // Scales to 640 px and, when the model drew on white, makes the white that
  // touches the edges transparent (flood fill), with a soft 1-px edge.
  async function finishArt(dataUrl, knockOut) {
    const im = await loadImg(dataUrl), S = 640;
    const c = document.createElement('canvas'); c.width = S; c.height = Math.round(S * im.height / im.width);
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    if (knockOut) {
      const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H), px = d.data;
      const light = (i) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
      const seen = new Uint8Array(W * H), q = [];
      for (let x = 0; x < W; x++) { q.push(x, (H - 1) * W + x); }
      for (let y = 0; y < H; y++) { q.push(y * W, y * W + W - 1); }
      while (q.length) {
        const i = q.pop(); if (seen[i] || light(i) < 225) continue;
        seen[i] = 1; px[i * 4 + 3] = 0;
        const x = i % W, y = (i / W) | 0;
        if (x > 0) q.push(i - 1); if (x < W - 1) q.push(i + 1); if (y > 0) q.push(i - W); if (y < H - 1) q.push(i + W);
      }
      for (let i = 0; i < W * H; i++) {
        if (seen[i]) continue;
        const x = i % W, y = (i / W) | 0;
        const nb = (x > 0 && seen[i - 1]) || (x < W - 1 && seen[i + 1]) || (y > 0 && seen[i - W]) || (y < H - 1 && seen[i + W]);
        if (nb && light(i) > 150) px[i * 4 + 3] = Math.round(255 * (255 - light(i)) / 105);
      }
      g.putImageData(d, 0, 0);
    }
    // trim the empty margin (keeps a small pad) so the subject fills its box on the slide
    const W = c.width, H = c.height, px = g.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c.toDataURL('image/png');
    const pad = 8; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
    const t = document.createElement('canvas'); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1;
    t.getContext('2d').drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
    return t.toDataURL('image/png');
  }
  window._slidesFinishArt = finishArt;
  async function genArt(id) {
    const key = openaiKey();
    if (!key) { say('Adicione uma API Key da OpenAI no cofre (Configurações).', 'warn'); return; }
    const a = st.art[id]; const prevStatus = a.status;
    a.status = 'working'; renderArt();
    try {
      const r = await fetch('/api/slide-art', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: key, prompt: a.prompt, refs: await styleRefs(a.prompt), model: $('sl-img-model').value, quality: $('sl-img-quality').value }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      a.dataUrl = await finishArt(d.dataUrl, !d.transparent); a.status = 'generated';
      if (d.usage) { (st.imageUsage ||= []).push({ id, model: $('sl-img-model').value, quality: $('sl-img-quality').value, ...d.usage }); console.info('[custo] slide-art', id, JSON.stringify(d.usage)); }
    } catch (e) { a.status = prevStatus; say(`Ilustração "${a.label}": ${e.message}`, 'err'); }
  }
  async function generateMissing() {
    const ids = Object.keys(st.art).filter(id => st.art[id].status === 'missing');
    if (!ids.length) return say('Nenhuma ilustração faltando.', 'ok');
    for (let i = 0; i < ids.length; i += 3) { await Promise.all(ids.slice(i, i + 3).map(genArt)); renderArt(); }
    say('Ilustrações geradas. Revise e salve as boas na biblioteca.', 'ok');
  }
  async function saveArt(id) {
    const a = st.art[id];
    try {
      const r = await authFetch('/api/db?action=slide-art-save', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: id, label: a.label, prompt: a.prompt, tags: [st.spec?.meta?.grade, st.spec?.meta?.ccss].filter(Boolean), dataUrl: a.dataUrl }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      a.status = 'saved'; a.url = d.item.url; renderArt(); say('Salva na biblioteca.', 'ok');
    } catch (e) { say('Falha ao salvar: ' + e.message, 'err'); }
  }
  function uploadArt(id) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      st.art[id].dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
      st.art[id].status = 'generated'; renderArt();
    };
    inp.click();
  }

  // ── download ─────────────────────────────────────────────────────────────
  async function download() {
    if (!st.spec) return say('Gere o roteiro primeiro.', 'warn');
    const status = $('sl-dl-status');
    const missing = Object.entries(st.art).filter(([, a]) => a.status === 'missing').map(([id]) => id);
    if (missing.length && !confirm(`Faltam ${missing.length} ilustrações (${missing.join(', ')}). Baixar mesmo assim? Esses espaços ficarão vazios.`)) return;
    try {
      status.textContent = 'Preparando imagens…';
      const images = {};
      for (const [id, a] of Object.entries(st.art)) {
        if (a.status === 'builtin') continue;
        if (a.dataUrl) images[id] = a.dataUrl;
        else if (a.url) images[id] = await toDataUrl(a.url);
      }
      status.textContent = 'Montando o .pptx…';
      const r = await fetch('/api/slides', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spec: { ...st.spec, meta: { ...(st.spec.meta || {}), theme: $('sl-theme').value || undefined, cover: $('sl-cover').value || undefined, style: $('sl-style').value } }, images, mode: $('sl-mode').value }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || `HTTP ${r.status}`); }
      const blob = await r.blob();
      const m = st.spec.meta || {};
      const name = `${m.grade || ''} - Lesson ${String(m.lesson || '').padStart(2, '0')} - ${m.title || 'Slides'} - Slides.pptx`.replace(/[\/\\:*?"<>|]/g, '');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      const skipped = decodeURIComponent(r.headers.get('X-Skipped') || '');
      status.textContent = `✓ ${r.headers.get('X-Slide-Count') || ''} slides${skipped ? ' · ignorados: ' + skipped : ''}`;
    } catch (e) { status.textContent = ''; say('Falha ao montar: ' + e.message, 'err'); }
  }

  // mount when the page is shown (and on load if it was the last page)
  window.slidesMount = mount;
  if (document.getElementById('pg-slides')?.classList.contains('active')) mount();
  window._slides = st; // for the automation (cdp.js) and debugging
})();
