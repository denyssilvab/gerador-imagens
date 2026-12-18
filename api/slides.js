// POST { spec, images: { artId: dataUrl }, mode: "native" | "builds" } → .pptx (Lesson Slides).
const { renderDeck } = require('./slides-render');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { spec, images, mode } = req.body || {};
    const { buffer, slides, skipped } = await renderDeck(spec, images, { mode });
    const name = String(spec?.meta?.filename || spec?.meta?.title || 'Lesson Slides').replace(/[^\w .()-]/g, '').trim() || 'Lesson Slides';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.pptx"`);
    res.setHeader('X-Slide-Count', String(slides));
    if (skipped.length) res.setHeader('X-Skipped', encodeURIComponent(skipped.join(' | ')).slice(0, 1500));
    res.end(buffer);
  } catch (e) {
    console.error('[slides]', e);
    res.status(400).json({ error: e.message || 'Falha ao montar os slides' });
  }
};
