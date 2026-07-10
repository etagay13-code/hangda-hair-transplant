-- faq tablosundaki çift kayıtları temizle ve tekrarını engelle.
--
-- `faq` tablosunda UNIQUE kısıtı yok (001_schema.sql). Seed birden fazla kez
-- çalıştığı için en/nl/tr'de 8'er soru iki kez kayıtlı: 21 satır, 13 benzersiz.
-- Anasayfadaki Faq.tsx tekilleştirme yapmadığından ziyaretçi aynı soruyu iki
-- kez görüyordu. (/services sayfası soruyu metne göre tekilleştirdiği için
-- orada belli olmuyordu.) Arapça satırlar (20260710000000) zaten benzersiz.
--
-- Kopyaların answer / category / order_index / is_active alanları birebir aynı
-- (24 grubun 24'ünde de), yani hangi satırın tutulduğu fark etmiyor.
--
-- `min(id)` yerine row_number() kullanılıyor: `id` uuid tipinde ve min/max
-- toplayıcısının uuid desteği sürüme bağlı; ORDER BY ise her sürümde çalışır.
--
-- Idempotent: kopya kalmayınca DELETE hiçbir satıra dokunmaz, CREATE INDEX de
-- IF NOT EXISTS ile korunuyor.

DELETE FROM faq
WHERE id IN (
  SELECT id
  FROM (
    SELECT id, row_number() OVER (PARTITION BY locale, question ORDER BY id) AS rn
    FROM faq
  ) ranked
  WHERE ranked.rn > 1
);

-- Bir daha oluşmasın. DELETE'ten sonra çalıştığı için çakışma vermez.
CREATE UNIQUE INDEX IF NOT EXISTS uq_faq_locale_question
  ON faq (locale, question);
