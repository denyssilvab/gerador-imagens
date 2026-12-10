export const config = { runtime: 'edge' };

import { buildMessagesParams } from './claude.js';

// Message Batches API (50% of the standard price, processed asynchronously —
// most batches end within 1 hour, at most 24 h). The browser drives a batch
// job step by step: POST ?action=create|status|results|cancel.
// Each request is built with the same buildMessagesParams as the streaming
// route, so a batched generation/review is the same request at half price.

const API = 'https://api.anthropic.com/v1/messages/batches';
const BATCH_ID_RE = /^msgbatch_[A-Za-z0-9_-]+$/;
const CUSTOM_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const action = new URL(req.url).searchParams.get('action');

  let body;
  try { body = await req.json(); }
  catch { return json({ error: 'JSON inválido' }, 400); }

  const { apiKey } = body;
  if (!apiKey) return json({ error: 'API key obrigatória.' }, 400);
  const headers = {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'content-type': 'application/json',
  };

  try {
    if (action === 'create') {
      const list = Array.isArray(body.requests) ? body.requests : [];
      if (!list.length) return json({ error: 'Nenhum pedido no lote.' }, 400);
      const requests = [];
      for (const r of list) {
        if (!CUSTOM_ID_RE.test(r.custom_id || '')) return json({ error: `custom_id inválido: ${r.custom_id}` }, 400);
        if (String(r.model || '').startsWith('deepseek')) return json({ error: 'O modo em lote funciona só com modelos Claude.' }, 400);
        if (!r.userInput?.trim()) return json({ error: `Pedido ${r.custom_id} sem conteúdo.` }, 400);
        requests.push({ custom_id: r.custom_id, params: buildMessagesParams(r) });
      }
      const res = await fetch(API, { method: 'POST', headers, body: JSON.stringify({ requests }) });
      const data = await readJson(res);
      if (!res.ok) return apiError(res, data, 'create');
      return json(summary(data));
    }

    const id = String(body.id || '');
    if (!BATCH_ID_RE.test(id)) return json({ error: 'ID de lote inválido.' }, 400);

    if (action === 'status') {
      const res = await fetch(`${API}/${id}`, { headers });
      const data = await readJson(res);
      if (!res.ok) return apiError(res, data, 'status');
      return json(summary(data));
    }

    if (action === 'cancel') {
      const res = await fetch(`${API}/${id}/cancel`, { method: 'POST', headers });
      const data = await readJson(res);
      if (!res.ok) return apiError(res, data, 'cancel');
      return json(summary(data));
    }

    if (action === 'results') {
      const res = await fetch(`${API}/${id}`, { headers });
      const batch = await readJson(res);
      if (!res.ok) return apiError(res, batch, 'results');
      if (batch.processing_status !== 'ended' || !batch.results_url) return json({ error: 'O lote ainda não terminou.' }, 409);
      const rr = await fetch(batch.results_url, { headers });
      if (!rr.ok) return apiError(rr, await readJson(rr), 'results');
      const lines = (await rr.text()).split('\n').filter(l => l.trim());
      const results = lines.map(line => {
        let r;
        try { r = JSON.parse(line); } catch { return null; }
        const res = r.result || {};
        if (res.type === 'succeeded') {
          const m = res.message || {};
          const u = m.usage || {};
          return {
            custom_id: r.custom_id,
            ok: true,
            text: (m.content || []).filter(b => b.type === 'text').map(b => b.text).join(''),
            stopReason: m.stop_reason || null,
            usage: {
              input: u.input_tokens || 0,
              output: u.output_tokens || 0,
              cacheWrite: u.cache_creation_input_tokens || 0,
              cacheWrite1h: u.cache_creation?.ephemeral_1h_input_tokens || 0,
              cacheRead: u.cache_read_input_tokens || 0,
            },
          };
        }
        const err = res.error?.error || res.error || {};
        return { custom_id: r.custom_id, ok: false, error: res.type === 'errored' ? (err.message || 'erro no pedido') : res.type };
      }).filter(Boolean);
      return json({ id, results });
    }

    return json({ error: `Ação desconhecida: ${action}` }, 400);
  } catch (e) {
    console.error(`[claude-batch] ${action}:`, e);
    return json({ error: e?.message || 'Erro interno' }, 500);
  }
}

function summary(d) {
  return { id: d.id, status: d.processing_status, counts: d.request_counts || {}, endedAt: d.ended_at || null };
}

async function readJson(res) {
  const raw = await res.text();
  try { return JSON.parse(raw); } catch { return { raw }; }
}

function apiError(res, data, action) {
  const msg = data?.error?.message || data?.raw || `Claude Batch API error ${res.status}`;
  console.error(`[claude-batch] ${action}: HTTP ${res.status} — ${msg}`);
  return json({ error: msg }, res.status);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
