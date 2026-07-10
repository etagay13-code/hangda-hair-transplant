-- Son "Hang Da" kalıntılarını temizle: marka her yerde MyHaar.
--
-- 20260608190000_final_myhaar_rebrand.sql site_settings ve çoğu içeriği
-- MyHaar'a çevirmişti ama faq ile page_seo.keywords atlanmıştı. Sonuç:
-- /en/services SSS'i "Hang Da" derken navbar "MyHaar Hair Transplant Clinic"
-- diyordu. Arapça satırlar (20260710000000) zaten MyHaar ile yazıldı.
--
-- site_name / site_title'a DOKUNULMUYOR — mevcut değerleri doğru.
--
-- Idempotent: WHERE koşulu eşleşme kalmayınca hiçbir satıra dokunmaz.
-- regexp_replace 'gi' bayrağı hem "Hang Da" hem "hang da" hem "HangDa"yı yakalar,
-- ve Türkçe ekini korur: "Hang Da'daki" -> "MyHaar'daki".

UPDATE faq
SET
  question = regexp_replace(question, 'Hang\s*Da', 'MyHaar', 'gi'),
  answer   = regexp_replace(answer,   'Hang\s*Da', 'MyHaar', 'gi')
WHERE question ~* 'Hang\s*Da' OR answer ~* 'Hang\s*Da';

UPDATE page_seo
SET
  title       = regexp_replace(title,       'Hang\s*Da', 'MyHaar', 'gi'),
  description = regexp_replace(description, 'Hang\s*Da', 'MyHaar', 'gi'),
  keywords    = regexp_replace(keywords,    'Hang\s*Da', 'MyHaar', 'gi')
WHERE title ~* 'Hang\s*Da'
   OR description ~* 'Hang\s*Da'
   OR keywords ~* 'Hang\s*Da';
