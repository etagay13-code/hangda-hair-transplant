-- Form gönderimlerini dışarı taşıyan entegrasyon katmanı.
--
-- Bugüne kadar:
--   • form_redirects.email_to / email_cc alanları admin panelinde giriliyordu
--     ama kodda hiç okunmuyordu — hiçbir bildirim maili gitmedi.
--   • Tek bir webhook_url vardı, `void fetch(...)` ile gönderiliyordu (serverless'ta
--     yanıt döndüğü an fonksiyon dondurulabildiği için hiç çıkmayabiliyordu) ve
--     başarısız olursa iz bırakmıyordu.
--
-- Bu migration iki tablo ekliyor:
--
--   integrations           — sağlayıcıdan bağımsız çıkış hedefleri.
--                            `provider` şimdilik 'webhook' | 'email'.
--                            Generic webhook, Zapier / Make / n8n üzerinden
--                            pratikte her CRM'e bağlanır.
--
--   integration_deliveries — her gönderim denemesinin kaydı (outbox deseni).
--                            Başarısızlar next_retry_at ile tekrar denenir,
--                            böylece alıcı geçici olarak düşse bile lead kaybolmaz.
--
-- Sırlar (webhook secret'ı, Resend anahtarı) `config` jsonb içinde tutulur.
-- RLS ile yalnızca authenticated (admin) erişebilir; public rol hiçbir satırı
-- göremez. Sunucu tarafı service_role ile RLS'i baypas eder.

-- ===============================================================
-- integrations
-- ===============================================================
CREATE TABLE IF NOT EXISTS integrations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,                    -- admin panelinde görünen etiket
  provider text NOT NULL,                -- 'webhook' | 'email'
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Hangi formlardan tetiklensin. Boş dizi = hepsi.
  form_names text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT integrations_provider_check CHECK (provider IN ('webhook', 'email'))
);

CREATE INDEX IF NOT EXISTS idx_integrations_active ON integrations (is_active);

-- ===============================================================
-- integration_deliveries  (outbox)
-- ===============================================================
CREATE TABLE IF NOT EXISTS integration_deliveries (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid NOT NULL REFERENCES integrations (id) ON DELETE CASCADE,
  contact_id uuid REFERENCES contacts (id) ON DELETE SET NULL,
  form_name text,
  status text NOT NULL DEFAULT 'pending',   -- pending | sent | failed
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  payload jsonb NOT NULL,                   -- gönderilen gövde (yeniden denemede kullanılır)
  next_retry_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deliveries_status_check CHECK (status IN ('pending', 'sent', 'failed'))
);

-- Retry tarayıcısının sıcak sorgusu: "vakti gelmiş, hâlâ bitmemiş teslimatlar".
CREATE INDEX IF NOT EXISTS idx_deliveries_retry
  ON integration_deliveries (next_retry_at)
  WHERE status <> 'sent';

CREATE INDEX IF NOT EXISTS idx_deliveries_integration
  ON integration_deliveries (integration_id, created_at DESC);

-- ===============================================================
-- RLS — sırlar public role sızmamalı
-- ===============================================================
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_deliveries ENABLE ROW LEVEL SECURITY;

-- Bilinçli olarak public SELECT policy'si YOK: anon anahtar bu tabloları
-- hiç göremez. Sunucu (service_role) RLS'i baypas eder.
DROP POLICY IF EXISTS "Admin all integrations" ON integrations;
CREATE POLICY "Admin all integrations" ON integrations
  FOR ALL USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin all deliveries" ON integration_deliveries;
CREATE POLICY "Admin all deliveries" ON integration_deliveries
  FOR ALL USING (auth.role() = 'authenticated');

-- ===============================================================
-- Geçiş: mevcut form_redirects ayarlarını integrations'a taşı
-- ===============================================================
-- Aktif bir webhook_url varsa entegrasyon olarak devral.
INSERT INTO integrations (name, provider, config, form_names, is_active)
SELECT
  'Webhook — ' || fr.form_name,
  'webhook',
  jsonb_build_object('url', fr.webhook_url),
  ARRAY[fr.form_name]::text[],
  true
FROM form_redirects fr
WHERE fr.webhook_url IS NOT NULL
  AND length(trim(fr.webhook_url)) > 0
  AND NOT EXISTS (
    SELECT 1 FROM integrations i
    WHERE i.provider = 'webhook'
      AND i.config ->> 'url' = fr.webhook_url
  );

-- email_to dolu olan formlar için e-posta entegrasyonu oluştur.
-- (Bu alanlar bugüne kadar hiç kullanılmıyordu; artık gerçekten gönderiliyor.)
INSERT INTO integrations (name, provider, config, form_names, is_active)
SELECT
  'E-posta — ' || fr.form_name,
  'email',
  jsonb_strip_nulls(jsonb_build_object('to', fr.email_to, 'cc', fr.email_cc)),
  ARRAY[fr.form_name]::text[],
  true
FROM form_redirects fr
WHERE fr.email_to IS NOT NULL
  AND length(trim(fr.email_to)) > 0
  AND NOT EXISTS (
    SELECT 1 FROM integrations i
    WHERE i.provider = 'email'
      AND i.form_names = ARRAY[fr.form_name]::text[]
  );
