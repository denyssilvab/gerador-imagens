export const config = { runtime: 'edge' };

function buildUserPrompt(docType, userInput, unit, lesson, ccss) {
  return `Unit ${unit || '?'} | Lesson ${lesson || '?'} | CCSS: ${ccss || 'N/A'}\n\n${userInput}`;
}

// Messages API params shared by the streaming route and the Batch route
// (api/claude-batch.js), so a batched request is the same request.
// userSuffix = the part of the user message that changes between otherwise
// identical calls (e.g. the Supervisor review's "TARGET FILE TO OUTPUT").
// The stable part before it is cached, so repeated calls over the same
// files read it at a fraction of the input price instead of full price.
// cacheSystem: also cache the system prompt (batches: many lessons share it).
// cacheTtl '1h': for batches, whose steps can be more than 5 minutes apart.
// images: optional data URLs (image/jpeg|png) sent before the text, e.g. a
// rendered page for the automatic page check.
export function buildMessagesParams({ model = 'claude-sonnet-5-5', docType, userInput, unit, lesson, ccss, systemPrompt, userSuffix, effort, cacheSystem = false, cacheTtl, images }) {
  const cc = cacheTtl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
  const userPrompt = buildUserPrompt(docType, userInput, unit, lesson, ccss);
  const userContent = userSuffix
    ? [
        { type: 'text', text: userPrompt, cache_control: cc },
        { type: 'text', text: userSuffix },
      ]
    : userPrompt;
  let content = userContent;
  const imgs = (Array.isArray(images) ? images : [])
    .map(u => /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(u || ''))
    .filter(Boolean)
    .map(m => ({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }));
  if (imgs.length) {
    content = [...imgs, ...(typeof userContent === 'string' ? [{ type: 'text', text: userContent }] : userContent)];
  }
  const sys = (systemPrompt || '').trim();
  // Claude 5.x: thinking is always on (adaptive) and counts toward max_tokens, so
  // give the stream room. Effort: Opus 5.5 defaults to medium → ask for high for
  // content quality; Fable 5.2 recommended starting point is high too.
  const params = {
    model,
    max_tokens: 64000,
    system: cacheSystem && sys ? [{ type: 'text', text: sys, cache_control: cc }] : sys,
    messages: [{ role: 'user', content }],
  };
  if (['low', 'medium', 'high'].includes(effort)) {
    params.output_config = { effort }; // chosen in the UI ("Esforço de raciocínio")
  } else if (model === 'claude-opus-5-5' || model === 'claude-fable-5-2') {
    params.output_config = { effort: 'high' };
  }
  return params;
}

export default async function handler(req) {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  let body;
  try { body = await req.json(); }
  catch { return new Response(JSON.stringify({ error: 'JSON inválido' }), { status: 400 }); }

  const {
    apiKey,
    model = 'claude-sonnet-5-5',
    docType = 'all',
    userInput,
    unit, lesson, ccss,
    systemPrompt: customSystemPrompt,
    userSuffix,
    effort,
    images,
  } = body;

  if (!apiKey)         return json({ error: 'API key obrigatória.' }, 400);
  if (!userInput?.trim()) return json({ error: 'Descrição da aula obrigatória.' }, 400);

  const systemPrompt = customSystemPrompt?.trim() || '';

  if (String(model).startsWith('deepseek')) {
    const userPrompt = buildUserPrompt(docType, userInput, unit, lesson, ccss);
    const dsPrompt = userSuffix ? `${userPrompt}\n\n${userSuffix}` : userPrompt;
    return deepseekStream(apiKey, model, systemPrompt, dsPrompt, req.signal);
  }

  // ── Chama Anthropic com streaming ──────────────────────────────────────
  const reqBody = { ...buildMessagesParams({ model, docType, userInput, unit, lesson, ccss, systemPrompt, userSuffix, effort, images }), stream: true };
  const headers = {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'content-type': 'application/json',
  };
  // Server-side refusal fallback: if a safety classifier declines, the API reruns
  // the request on a fallback model inside the same call.
  if (['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5'].includes(model)) {
    headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    reqBody.fallbacks = 'default';
  }
  // Rate limits (429) and overload/server errors (5xx, 529) are transient:
  // retry a few times with backoff instead of failing a whole multi-call run.
  const RETRYABLE = new Set([429, 500, 502, 503, 504, 529]);
  const DELAYS_MS = [5000, 15000, 30000];
  let anthropicRes;
  for (let attempt = 0; ; attempt++) {
    anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: req.signal,
      headers,
      body: JSON.stringify(reqBody),
    });
    if (anthropicRes.ok || !RETRYABLE.has(anthropicRes.status) || attempt >= DELAYS_MS.length) break;
    const retryAfter = Number(anthropicRes.headers.get('retry-after'));
    const wait = Math.min(60000, retryAfter > 0 ? retryAfter * 1000 : DELAYS_MS[attempt]);
    console.warn(`[claude] ${model} ${docType}: HTTP ${anthropicRes.status}, nova tentativa em ${Math.round(wait / 1000)}s (${attempt + 1}/${DELAYS_MS.length})`);
    await anthropicRes.body?.cancel().catch(() => {});
    await new Promise(r => setTimeout(r, wait));
    if (req.signal?.aborted) return json({ error: 'Cancelado.' }, 499);
  }

  // Se erro antes do streaming começar, retorna JSON de erro
  if (!anthropicRes.ok) {
    const raw = await anthropicRes.text();
    let msg;
    try { msg = JSON.parse(raw).error?.message; } catch { msg = raw; }
    console.error(`[claude] ${model} ${docType}: HTTP ${anthropicRes.status} — ${msg}`);
    return json({ error: msg || `Claude API error ${anthropicRes.status}` }, anthropicRes.status);
  }

  // ── Transforma SSE do Anthropic → SSE simplificado para o frontend ──────
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const anthropicReader = anthropicRes.body.getReader();

  const stream = new ReadableStream({
    async start(controller) {
      let buffer = '';
      let lastPing = 0;
      let stopReason = null;
      const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
      const send = (obj) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

      try {
        while (true) {
          const { done, value } = await anthropicReader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (!raw || raw === '[DONE]') continue;
            let parsed;
            try { parsed = JSON.parse(raw); } catch { continue; } // partial/odd line: skip
            {
              if (parsed.type === 'message_start' && parsed.message?.usage) {
                Object.assign(usage, parsed.message.usage);
              }
              if (parsed.type === 'message_delta' && parsed.usage) {
                Object.assign(usage, parsed.usage); // cumulative output_tokens (includes thinking)
              }
              if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta') {
                send({ text: parsed.delta.text });
              } else if (parsed.type === 'message_delta' && parsed.delta?.stop_reason) {
                stopReason = parsed.delta.stop_reason;
              } else if (parsed.type === 'error') {
                throw new Error(parsed.error?.message || 'Erro na API Claude');
              } else if (Date.now() - lastPing > 5000) {
                // Thinking happens before the text: keep the stream alive meanwhile
                lastPing = Date.now();
                send({ thinking: true });
              }
            }
          }
        }
        send({ usage: {
          input: usage.input_tokens || 0,
          output: usage.output_tokens || 0,
          cacheWrite: usage.cache_creation_input_tokens || 0,
          cacheRead: usage.cache_read_input_tokens || 0,
        } });
        if (stopReason === 'refusal') {
          send({ error: 'O Claude recusou este pedido (filtro de segurança). Tente reformular ou usar outro modelo.' });
        } else if (stopReason === 'max_tokens') {
          send({ error: 'Resposta cortada: atingiu o limite de tokens. Tente dividir o pedido.' });
        } else {
          send({ done: true });
        }
      } catch (e) {
        console.error(`[claude] ${model} ${docType}: erro no stream — ${e.message}`);
        send({ error: e.message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
    },
  });
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ── DeepSeek (OpenAI-compatible chat completions) ─────────────────────────
// Streams back the same simplified SSE the frontend already reads: {text} / {done} / {error}.
// Thinking mode stays on (DeepSeek default); only the final answer (delta.content) is
// forwarded. While the model is thinking, {thinking:true} pings keep the stream alive.
async function deepseekStream(apiKey, model, systemPrompt, userPrompt, signal) {
  const messages = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: userPrompt });

  const dsRes = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model, messages, stream: true, max_tokens: 64000, stream_options: { include_usage: true } }),
  });

  if (!dsRes.ok) {
    const raw = await dsRes.text();
    let msg;
    try { msg = JSON.parse(raw).error?.message; } catch { msg = raw; }
    return json({ error: msg || `DeepSeek API error ${dsRes.status}` }, dsRes.status);
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader  = dsRes.body.getReader();

  const stream = new ReadableStream({
    async start(controller) {
      let buffer = '';
      let lastPing = 0;
      const send = (obj) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (!raw || raw === '[DONE]') continue;
            let parsed;
            try { parsed = JSON.parse(raw); } catch { continue; }
            if (parsed.error) throw new Error(parsed.error.message || 'Erro DeepSeek');
            if (parsed.usage) {
              const u = parsed.usage;
              send({ usage: {
                input: u.prompt_cache_miss_tokens ?? u.prompt_tokens ?? 0,
                output: u.completion_tokens || 0,
                cacheWrite: 0,
                cacheRead: u.prompt_cache_hit_tokens || 0,
              } });
            }
            const delta = parsed.choices?.[0]?.delta || {};
            if (delta.content) {
              send({ text: delta.content });
            } else if (delta.reasoning_content && Date.now() - lastPing > 5000) {
              lastPing = Date.now();
              send({ thinking: true });
            }
          }
        }
        send({ done: true });
      } catch (e) {
        send({ error: e.message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
    },
  });
}
