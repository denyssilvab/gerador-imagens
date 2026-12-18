// Local / Docker server — runs the same handlers Vercel serves from api/.
//   • api/db.js                 → Node (req, res) handler (Express-compatible)
//   • api/*.js with runtime edge → Web (Request) => Response handlers, bridged here
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { Readable } = require('stream');

const PORT = Number(process.env.PORT) || 3000;
const SUPABASE_URL        = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_PUBLIC_URL = (process.env.SUPABASE_PUBLIC_URL || SUPABASE_URL).replace(/\/$/, '');
const SUPABASE_ANON_KEY   = process.env.SUPABASE_ANON_KEY || '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ SUPABASE_URL e SUPABASE_ANON_KEY são obrigatórios (veja .env.example)');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(cors());

// Browser-side config (Supabase URL/key the frontend should use).
app.get('/config.js', require('./api/config'));

app.use(express.static(path.join(__dirname, 'public'), { etag: false, maxAge: 0 }));

// ── Node handler (Vercel-style req/res) ───────────────────────────────────
const dbHandler = require('./api/db');
app.all('/api/db', express.json({ limit: '50mb' }), (req, res) => dbHandler(req, res));
const slidesHandler = require('./api/slides');
app.all('/api/slides', express.json({ limit: '80mb' }), (req, res) => slidesHandler(req, res));

// ── Edge handlers (Web Request → Response) ────────────────────────────────
function edgeRoute(file) {
  const modPromise = import(path.join(__dirname, 'api', file));
  modPromise.catch(e => console.error(`[${file}] falha ao carregar:`, e)); // don't crash the server
  return async (req, res) => {
    try {
      const { default: handler } = await modPromise;

      const ac = new AbortController();
      res.on('close', () => { if (!res.writableFinished) ac.abort(); });

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) v.forEach(x => headers.append(k, x));
        else if (v != null) headers.set(k, v);
      }
      const hasBody = !['GET', 'HEAD'].includes(req.method);
      const request = new Request(`http://${req.headers.host || 'localhost'}${req.originalUrl}`, {
        method: req.method,
        headers,
        body: hasBody ? Readable.toWeb(req) : undefined,
        duplex: hasBody ? 'half' : undefined,
        signal: ac.signal,
      });

      const response = await handler(request);
      res.status(response.status);
      response.headers.forEach((v, k) => res.setHeader(k, v));
      if (!response.body) return res.end();
      res.flushHeaders();
      Readable.fromWeb(response.body).on('error', () => res.end()).pipe(res);
    } catch (e) {
      if (e?.name === 'AbortError') return;
      console.error(`[${file}]`, e);
      if (!res.headersSent) res.status(500).json({ error: e?.message || 'Erro interno' });
      else res.end();
    }
  };
}

app.all('/api/gerar-lote',     edgeRoute('gerar-lote.js'));
app.all('/api/claude',         edgeRoute('claude.js'));
app.all('/api/claude-batch',   edgeRoute('claude-batch.js'));
app.all('/api/upscale',        edgeRoute('upscale.js'));
app.all('/api/upscale-status', edgeRoute('upscale-status.js'));
app.all('/api/slide-art',      edgeRoute('slide-art.js'));

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`✅ Servidor rodando em http://localhost:${PORT}`);
  console.log(`   Supabase (servidor): ${SUPABASE_URL}`);
  console.log(`   Supabase (browser):  ${SUPABASE_PUBLIC_URL}`);
});
