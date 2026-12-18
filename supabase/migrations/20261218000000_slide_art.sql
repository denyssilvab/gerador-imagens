-- Illustration library for Lesson Slides (aba "Slides").
-- Separate from `images` so the per-lesson cleanup (bulk-delete of images
-- loaded in Gerar Imagens / Dashboard) never removes saved illustrations.
CREATE TABLE IF NOT EXISTS slide_art (
  id           BIGSERIAL PRIMARY KEY,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  slug         TEXT NOT NULL,
  label        TEXT,
  tags         TEXT[] DEFAULT '{}',
  prompt       TEXT,
  storage_path TEXT,
  url          TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, slug)
);
ALTER TABLE slide_art ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "user_slide_art" ON slide_art FOR ALL TO authenticated
    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
