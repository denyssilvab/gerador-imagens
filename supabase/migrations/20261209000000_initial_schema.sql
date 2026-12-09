-- Consolidated schema for the local Supabase stack.
-- Equivalent to running, in order: migration.sql, migration_auth.sql,
-- migration_api_keys.sql, migration_folders.sql, migration_subfolders.sql,
-- migration_hidden_history.sql, migration_raw_content.sql, migration_storage.sql.

-- ── Folders ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS folders (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  parent_id  BIGINT REFERENCES folders(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, name)
);

-- ── Images ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS images (
  id                  BIGSERIAL PRIMARY KEY,
  key                 TEXT NOT NULL UNIQUE,
  user_id             UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path        TEXT,
  url                 TEXT,
  filename            TEXT,
  page_num            INTEGER,
  title               TEXT,
  custom_title        TEXT,
  doc_type            TEXT,
  upscaled_url        TEXT,
  original_url        TEXT,
  folder_id           BIGINT REFERENCES folders(id) ON DELETE SET NULL,
  raw_content         TEXT,
  hidden_from_history BOOLEAN DEFAULT FALSE,
  metadata            JSONB DEFAULT '{}',
  created_at          TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_images_hidden ON images (user_id, hidden_from_history);
CREATE INDEX IF NOT EXISTS idx_images_user_created ON images (user_id, created_at DESC);

-- ── Contents ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contents (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  doc_type    TEXT NOT NULL,
  unit        TEXT,
  lesson      TEXT,
  lesson_name TEXT,
  ccss        TEXT,
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── API keys ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS api_keys (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  key_id      TEXT NOT NULL,
  name        TEXT NOT NULL,
  provider    TEXT NOT NULL,
  key_value   TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, key_id)
);

-- ── RLS ──────────────────────────────────────────────────────────────────────
ALTER TABLE folders  ENABLE ROW LEVEL SECURITY;
ALTER TABLE images   ENABLE ROW LEVEL SECURITY;
ALTER TABLE contents ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_folders"  ON folders  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "user_images"   ON images   FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "user_contents" ON contents FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "user_api_keys" ON api_keys FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ── Storage bucket + policies ────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

CREATE POLICY "auth_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "auth_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "public_read" ON storage.objects FOR SELECT TO anon
  USING (bucket_id = 'images');

CREATE POLICY "auth_update" ON storage.objects FOR UPDATE TO authenticated
  USING ((storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "auth_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'images' AND (storage.foldername(name))[1] = auth.uid()::text);
