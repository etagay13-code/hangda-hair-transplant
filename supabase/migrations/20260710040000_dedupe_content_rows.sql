-- testimonials / gallery / team_members tablolarındaki çift kayıtları temizle.
--
-- 20260710020000 faq'ı temizlemişti; aynı hastalık üç tabloda daha var.
-- Ortak sebep: bu tablolarda UNIQUE kısıtı yok (001_schema.sql) ve seed
-- birden fazla kez çalışmış.
--
--   testimonials  en/nl/tr: 6 satır → 3 benzersiz   (9 fazla)
--   gallery       en:       5 satır → 4 benzersiz   (1 fazla)
--   team_members  en:       6 satır → 3 benzersiz   (3 fazla)
--
-- Görünür etkisi: /en/about her ekip üyesini iki kez listeliyordu,
-- /en/gallery MH-0025 vakasını iki kez gösteriyordu, ve anasayfadaki
-- yorumlar mobil kaydırmada tekrar ediyordu.
--
-- Silme ölçütü: PARTITION BY ile TÜM içerik sütunları. Yani yalnızca her
-- alanı birebir aynı olan satırlar siliniyor — aynı isimli ama farklı içerikli
-- bir kayıt varsa dokunulmaz. (Silmeden önce 13 fazla satırın 13'ünün de tüm
-- alanlarda özdeş olduğu doğrulandı.)
--
-- `min(id)` yerine row_number(): id uuid ve min/max'in uuid desteği sürüme
-- bağlı; ORDER BY her sürümde çalışır.
--
-- Idempotent: kopya kalmayınca DELETE hiçbir satıra dokunmaz.

DELETE FROM testimonials
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (
      PARTITION BY locale, name, country, rating, comment, technique,
                   grafts, image_url, video_url, is_active, is_featured
      ORDER BY id
    ) AS rn
    FROM testimonials
  ) ranked WHERE ranked.rn > 1
);

DELETE FROM gallery
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (
      PARTITION BY locale, patient_code, category, technique, grafts,
                   months_after, before_image_url, after_image_url,
                   description, is_active, order_index
      ORDER BY id
    ) AS rn
    FROM gallery
  ) ranked WHERE ranked.rn > 1
);

DELETE FROM team_members
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (
      PARTITION BY locale, name, title, bio, image_url, specialization,
                   order_index, is_active
      ORDER BY id
    ) AS rn
    FROM team_members
  ) ranked WHERE ranked.rn > 1
);

-- Tekrarı engelle. Bu ikisinde doğal bir kimlik var:
--   team_members: bir dilde aynı kişi iki kez listelenmez
--   gallery: patient_code vaka kimliğidir (NULL olabildiği için kısmi index)
-- testimonials'ta doğal anahtar yok (aynı isim farklı yorum bırakabilir),
-- o yüzden orada index yerine bileşen tarafında tekilleştirme yapılıyor.
CREATE UNIQUE INDEX IF NOT EXISTS uq_team_members_locale_name
  ON team_members (locale, name);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gallery_locale_patient_code
  ON gallery (locale, patient_code)
  WHERE patient_code IS NOT NULL;
