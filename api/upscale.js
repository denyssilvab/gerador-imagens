export const config = { runtime: 'edge' };

const MODELS = {
  'topaz:Standard V2':        { slug: 'topazlabs/image-upscale', model_name: 'Standard V2' },
  'topaz:Low Resolution V2':  { slug: 'topazlabs/image-upscale', model_name: 'Low Resolution V2' },
  'topaz:CGI':                { slug: 'topazlabs/image-upscale', model_name: 'CGI' },
  'topaz:High Fidelity V2':   { slug: 'topazlabs/image-upscale', model_name: 'High Fidelity V2' },
  'topaz:Text Refine':        { slug: 'topazlabs/image-upscale', model_name: 'Text Refine' },
  'google/upscaler':                     { slug: 'google/upscaler',                     scaleParam: 'upscale_factor' },
  'nightmareai/real-esrgan':             { slug: 'nightmareai/real-esrgan',             scaleParam: 'scale' },
  'philz1337x/clarity-upscaler':         { slug: 'philz1337x/clarity-upscaler',         scaleParam: 'scale_factor' },
  'recraft-ai/recraft-crisp-upscale':    { slug: 'recraft-ai/recraft-crisp-upscale',    scaleParam: null },
  'afiaka87/crystal-upscaler':           { slug: 'afiaka87/crystal-upscaler',           scaleParam: 'scale' },
  'recraft-ai/recraft-creative-upscale': { slug: 'recraft-ai/recraft-creative-upscale', scaleParam: null },
  'prunaai/image-upscale':               { slug: 'prunaai/image-upscale',               scaleParam: 'scale' },
};

const SB_URL        = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SB_PUBLIC_URL = (process.env.SUPABASE_PUBLIC_URL || SB_URL).replace(/\/$/, '');

// Replicate downloads the input image itself, so it must be reachable from the
// internet. Local Supabase (127.0.0.1, Docker hostnames…) and data: URLs are not —
// for those we send the bytes to Replicate's Files API and pass its URL instead.
function isPrivateUrl(u) {
  try {
    const h = new URL(u).hostname;
    return h === 'localhost' || h === '0.0.0.0' || h === 'host.docker.internal'
      || h.startsWith('127.') || !h.includes('.')
      || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  } catch { return false; }
}

async function loadImageBytes(src, signal) {
  if (src.startsWith('data:')) {
    const commaIdx = src.indexOf(',');
    if (commaIdx === -1) throw new Error('data URL inválida');
    const mime = (src.slice(0, commaIdx).match(/:(.*?);/) || [])[1] || 'image/png';
    const bin  = atob(src.slice(commaIdx + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, mime };
  }
  // Browser-facing Supabase URL → URL the server can reach (e.g. inside Docker).
  let url = src;
  if (SB_URL && SB_PUBLIC_URL && url.startsWith(SB_PUBLIC_URL)) url = SB_URL + url.slice(SB_PUBLIC_URL.length);
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Falha ao baixar imagem: HTTP ${res.status}`);
  const mime = (res.headers.get('content-type') || 'image/png').split(';')[0].trim();
  return { bytes: new Uint8Array(await res.arrayBuffer()), mime };
}

async function uploadToReplicateFiles(src, token, signal) {
  const { bytes, mime } = await loadImageBytes(src, signal);
  const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
  const fd = new FormData();
  fd.append('content', new Blob([bytes], { type: mime }), `upscale_input.${ext}`);
  const res = await fetch('https://api.replicate.com/v1/files', {
    method: 'POST',
    signal,
    headers: { 'Authorization': `Bearer ${token}` },
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.urls?.get) throw new Error(data.detail || data.error || `Replicate Files HTTP ${res.status}`);
  return data.urls.get;
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  let body;
  try { body = await req.json(); }
  catch { return new Response(JSON.stringify({ error: 'JSON inválido' }), { status: 400 }); }

  let { dataUrl, scale, token, upscaleModel = 'nightmareai/real-esrgan' } = body;
  if (!dataUrl || !scale || !token) {
    return new Response(JSON.stringify({ error: 'Parâmetros incompletos' }), { status: 400 });
  }

  if (dataUrl.startsWith('data:') || isPrivateUrl(dataUrl)) {
    try {
      dataUrl = await uploadToReplicateFiles(dataUrl, token, req.signal);
    } catch (e) {
      return new Response(
        JSON.stringify({ error: `Falha ao preparar imagem: ${e.message}` }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  const cfg = MODELS[upscaleModel];
  if (!cfg) {
    return new Response(JSON.stringify({ error: `Modelo desconhecido: ${upscaleModel}` }), { status: 400 });
  }

  let input;
  if (cfg.model_name) {
    input = { image: dataUrl, model_name: cfg.model_name, scale };
  } else if (cfg.scaleParam) {
    input = { image: dataUrl, [cfg.scaleParam]: scale };
  } else {
    input = { image: dataUrl };
  }

  try {
    const res = await fetch(`https://api.replicate.com/v1/models/${cfg.slug}/predictions`, {
      method: 'POST',
      signal: req.signal,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return new Response(
        JSON.stringify({ error: err.detail || err.error || `Replicate HTTP ${res.status}` }),
        { status: res.status, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const prediction = await res.json();
    return new Response(
      JSON.stringify({ predictionId: prediction.id, status: prediction.status }),
      { headers: { 'Content-Type': 'application/json' } }
    );

  } catch (e) {
    if (e.name === 'AbortError') {
      return new Response(JSON.stringify({ error: 'Cancelado' }), { status: 499 });
    }
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { 'Content-Type': 'application/json' },
    });
  }
}
