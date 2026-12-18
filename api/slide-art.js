export const config = { runtime: 'edge' };

// One illustration for Lesson Slides, in the house style. gpt-image-1 models
// return a transparent background; the others (gpt-image-2…) do not support it,
// so they draw on plain white and the browser removes the white from the edges
// (response field "transparent" says which). When reference images are sent, uses /v1/images/edits so the
// model copies their line weight, palette and proportions (style lock).

const STYLE = [
  'Flat vector clip-art illustration for a middle school math slide.',
  'Thick dark navy (#1d2a5c) outlines of even width on every shape, rounded joins.',
  'Bold simple shapes, flat fills, no gradients, no shading, no texture.',
  'Limited palette: pink #ff4fa3, yellow #ffd23f, cyan #6fe3ef, green #5cc489, orange #ff7a1a, purple #7b4fd6, navy #1d2a5c, white.',
  'One centered subject, fully inside the frame, generous empty margin.',
  'No text, no letters, no numbers, no watermark.',
  'Friendly, inclusive, age-appropriate.',
].join(' ');

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}

function dataUrlToBlob(u) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(u || '');
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }

  const { apiKey, prompt, refs = [], model = 'gpt-image-2', quality = 'medium' } = body;
  if (!apiKey) return json({ error: 'API key da OpenAI obrigatória.' }, 400);
  if (!prompt?.trim()) return json({ error: 'Descrição da ilustração obrigatória.' }, 400);

  const transparent = /^gpt-image-1/.test(model);
  const bg = transparent ? 'Transparent background.' : 'Plain solid pure white (#ffffff) background with nothing else on it: no floor, no ground shadow, no frame.';
  const fullPrompt = `${STYLE} ${bg}\n\nSubject: ${prompt.trim()}` +
    (refs.length ? '\n\nMatch the drawing style of the reference images exactly (outline weight, palette, proportions), but draw only the new subject.' : '');
  const q = ['low', 'medium', 'high'].includes(quality) ? quality : 'medium';

  let res;
  const blobs = refs.map(dataUrlToBlob).filter(Boolean).slice(0, 4);
  if (blobs.length) {
    const fd = new FormData();
    fd.append('model', model);
    fd.append('prompt', fullPrompt);
    fd.append('size', '1024x1024');
    fd.append('quality', q);
    if (transparent) fd.append('background', 'transparent');
    fd.append('output_format', 'png');
    blobs.forEach((b, i) => fd.append('image[]', b, `ref${i}.png`));
    res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST', signal: req.signal,
      headers: { Authorization: `Bearer ${apiKey}` }, body: fd,
    });
  } else {
    res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST', signal: req.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, prompt: fullPrompt, n: 1, size: '1024x1024', quality: q, ...(transparent ? { background: 'transparent' } : {}), output_format: 'png' }),
    });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) return json({ error: data.error?.message || `OpenAI HTTP ${res.status}` }, res.status);
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) return json({ error: 'Nenhuma imagem retornada pela OpenAI' }, 502);
  return json({ ok: true, dataUrl: `data:image/png;base64,${b64}`, usage: data.usage || null, transparent });
}
