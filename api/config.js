// Serves the browser-side Supabase config as a script: window.__APP_CONFIG__.
// SUPABASE_PUBLIC_URL is the URL the *browser* uses (may differ from the one the
// server uses inside Docker). The anon key is public by design.
module.exports = function handler(_req, res) {
  const cfg = {
    supabaseUrl:     (process.env.SUPABASE_PUBLIC_URL || process.env.SUPABASE_URL || '').replace(/\/$/, ''),
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  };
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(`window.__APP_CONFIG__ = ${JSON.stringify(cfg)};\n`);
};
