-- Felemenkçe ve Türkçe için eksik içerik: ekip üyeleri + blog yazıları.
--
-- team_members ve blog_posts tabloları en baştan yalnızca 'en' satırı
-- taşıyordu. Sonuç:
--   /nl/about, /tr/about  -> ekip bölümü İngilizce fallback'e düşüyordu
--   /nl/blog,  /tr/blog   -> "Nog geen artikelen." / "Henüz yazı yok."
-- Arapça satırlar 20260710000000 ile eklenmişti; bu migration nl/tr'yi tamamlar.
--
-- Idempotent:
--   blog_posts   -> UNIQUE (slug, locale), ON CONFLICT DO NOTHING
--   team_members -> UNIQUE kısıtı YOK, o yüzden locale bazlı NOT EXISTS koruması
--
-- Blog yazıları İngilizce slug'ları yeniden kullanır (UNIQUE anahtar
-- (slug, locale)), böylece /nl/blog/<slug> ve /tr/blog/<slug> çözülür.

-- ===============================================================
-- team_members (nl) — 3 üye
-- ===============================================================
INSERT INTO team_members (name, title, bio, specialization, locale, order_index, is_active)
SELECT v.name, v.title, v.bio, v.specialization, 'nl', v.order_index, true
FROM (VALUES
  ('Dr. M. Yilmaz', 'Hoofdchirurg haarherstel', 'Meer dan 18 jaar ervaring in haarherstel. Grondlegger van het gecombineerde Saffier FUE + DHI haarlijnprotocol van MyHaar. Lid van ISHRS.', 'Saffier FUE · DHI · Herstel bij vrouwelijk patroon', 1),
  ('Dr. A. Demir', 'Senior chirurg', 'Ruim 12 jaar ervaring met FUE- en DHI-ingrepen. Gespecialiseerd in vergevorderde Norwood-gevallen en correctiechirurgie.', 'Complexe gevallen · Correcties · Baard & wenkbrauw', 2),
  ('Aylin K.', 'Hoofd patiëntcoördinatie', 'Spreekt Engels, Nederlands, Turks en Duits. Twaalf jaar ervaring in de begeleiding van internationale patiënten, van het eerste contact tot de levenslange nazorg.', 'Internationale coördinatie · Nazorg', 3)
) AS v(name, title, bio, specialization, order_index)
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE locale = 'nl');

-- ===============================================================
-- blog_posts (nl) — 2 yazı
-- ===============================================================
INSERT INTO blog_posts (slug, title, excerpt, content, cover_image_url, author, category, tags, locale, is_published, published_at, meta_title, meta_description) VALUES
  ('sapphire-fue-vs-dhi-which-is-right-for-you', 'Saffier FUE versus DHI: welke techniek is geschikt voor u?', 'Een vergelijking onder leiding van een chirurg van de twee populairste haartransplantatietechnieken, met een helder kader om te kiezen op basis van uw haaruitvalpatroon, uw doelen qua dichtheid en uw levensstijl.', '<p class="lead">Kiezen tussen Saffier FUE en DHI is een van de eerste vragen die elke patiënt stelt. Het eerlijke antwoord is dat beide technieken in de juiste handen uitstekende resultaten kunnen opleveren — het verschil zit in waarvoor ze geoptimaliseerd zijn.</p>
<h2>Het kernverschil</h2>
<p>Bij Saffier FUE opent uw chirurg eerst kanaaltjes in het ontvangstgebied met saffieren mesjes en plaatst vervolgens de grafts in die kanaaltjes. Bij DHI gebeuren het openen van de kanaaltjes en het inbrengen in één beweging met Choi implanter pennen. Beide technieken gebruiken dezelfde geoogste follikels; het verschil zit puur in de stap van het inbrengen.</p>
<h2>Wanneer Saffier FUE wint</h2>
<p>Saffier FUE is het veelzijdigere werkpaard. Het maakt een zeer hoge dichtheid per vierkante centimeter mogelijk, is goed geschikt voor grote sessies (3.500+ grafts) en is de standaard voor littekencorrecties, baardwerk en patiënten met krullend of grof haar. De kleinere, V-vormige saffieren incisies genezen sneller dan de kanaaltjes van FUE met stalen mesjes.</p>
<h2>Wanneer DHI wint</h2>
<p>DHI is het precisie-instrument bij uitstek voor zeer fijn werk — reconstructie van de voorste haarlijn, herstel van wenkbrauwen en scheervrije behandelingen voor vrouwen. Doordat grafts minder tijd buiten het lichaam doorbrengen, zijn de overlevingspercentages uitstekend. De keerzijde is dat DHI-sessies iets langzamer verlopen en doorgaans zijn beperkt tot 3.000–3.500 grafts per dag.</p>
<h2>Een aanbeveling onder leiding van een chirurg</h2>
<p>Voor de meeste patiënten met Norwood III–V haaruitval is de voorkeur van MyHaar standaard Saffier FUE voor het grootste deel van het werk, met een DHI-afwerking op de voorste rij van de haarlijn. Deze combinatie speelt in op de sterke punten van elke techniek. Uw consult omvat een gepersonaliseerde aanbeveling op basis van uw donormapping, uw haarkenmerken en uw ontwerpdoelen.</p>
<h2>Wat er tussen de technieken eigenlijk niet verandert</h2>
<p>De ervaring van de chirurg, de vaardigheid van het implantatieteam, het ontwerp van uw haarlijn, de nauwkeurigheid van het oogsten in het donorgebied en de nazorg zijn belangrijker dan het etiket van de techniek. Een slecht ontworpen DHI-haarlijn ziet er altijd slechter uit dan een prachtig ontworpen Saffier FUE-haarlijn.</p>', '/services/about-hair-transplant.jpg', 'Dr. MyHaar Chirurgisch Team', 'Technieken', ARRAY['DHI', 'Saffier FUE', 'techniek', 'vergelijking']::text[], 'nl', true, '2026-05-18T10:53:52.819217+00:00', 'Saffier FUE versus DHI haartransplantatie — Wat is het beste?', 'Vergelijking onder leiding van een chirurg van Saffier FUE versus DHI haartransplantatietechnieken. Ontdek welke geschikt is voor uw haaruitvalpatroon.'),
  ('recovery-week-by-week-what-to-expect', 'Herstel week voor week: wat u kunt verwachten na een haartransplantatie', 'Een volledig herstelverloop week voor week van het nazorgteam van MyHaar — wat normaal is, wat niet, en wanneer u ons moet bellen.', '<p class="lead">Het herstel na een haartransplantatie is eenvoudig, maar niet onzichtbaar. Hier leest u precies wat u in elke fase kunt verwachten, zodat u uw vrije dagen, reizen en persoonlijke afspraken met vertrouwen kunt plannen.</p>
<h2>Dag 0–3: direct na de ingreep</h2>
<p>Lichte zwelling rond het voorhoofd en de slapen is normaal en piekt op dag drie. Wij bieden een protocol tegen zwelling, waaronder een hoofdband en een aanbevolen slaaphouding. Op elke plek waar een graft is geplaatst, vormen zich puntvormige korstjes. Vermijd aanraken, krabben of het aanbrengen van producten die niet in uw nazorgpakket zitten.</p>
<h2>Dag 4–10: de korstjesfase</h2>
<p>Op dag vier begint u met een specifiek wasprotocol: een milde schuimshampoo die zonder wrijven wordt aangebracht en wordt afgespoeld met lauw water onder lage druk. De korstjes komen in de daaropvolgende week op natuurlijke wijze los. Rond dag tien is de hoofdhuid grotendeels glad en keren de meeste patiënten zich comfortabel weer in sociale situaties.</p>
<h2>Week 2–8: shockverlies</h2>
<p>Dit is de fase die patiënten verrast. Tussen week twee en week acht valt het merendeel van de getransplanteerde haren tijdelijk uit. Dit is geen mislukking — de follikels blijven onder de huid in leven en gaan een rustfase in vóór de hergroei. Het uitvallen verloopt gelijkmatig en is te verwachten.</p>
<h2>Maand 3–6: de hergroei begint</h2>
<p>Nieuwe groei begint rond de derde maand door te komen. De nieuwe haren zijn aanvankelijk fijn en ongepigmenteerd, maar worden in de daaropvolgende maanden dikker en donkerder. Rond de zesde maand zou u een duidelijk zichtbare verbetering in bedekking moeten zien.</p>
<h2>Maand 6–12: dramatische transformatie</h2>
<p>Het grootste deel van de zichtbare transformatie vindt plaats tussen de zesde en de twaalfde maand. De dichtheid neemt verder toe, de haarlijn rijpt en het getransplanteerde haar begint zich te gedragen als uw eigen haar.</p>
<h2>Maand 12–18: definitieve rijping</h2>
<p>De resterende 10–20% verfijning van de dichtheid vindt plaats tussen de twaalfde en de achttiende maand. Op dit moment beoordelen wij het eindresultaat. Onze schriftelijke groeigarantie van 18 maanden dekt deze volledige periode.</p>', '/services/about-hair-transplant.jpg', 'Dr. MyHaar Chirurgisch Team', 'Nazorg', ARRAY['herstel', 'nazorg', 'tijdlijn']::text[], 'nl', true, '2026-05-25T10:53:52.819217+00:00', 'Haartransplantatie herstel: verloop week voor week | MyHaar', 'Volledig herstelverloop van het nazorgteam van MyHaar. Wat u dag voor dag en maand voor maand kunt verwachten na uw haartransplantatie.')
ON CONFLICT (slug, locale) DO NOTHING;

-- ===============================================================
-- team_members (tr) — 3 üye
-- ===============================================================
INSERT INTO team_members (name, title, bio, specialization, locale, order_index, is_active)
SELECT v.name, v.title, v.bio, v.specialization, 'tr', v.order_index, true
FROM (VALUES
  ('Dr. M. Yılmaz', 'Baş Saç Restorasyon Cerrahı', '18 yılı aşkın saç restorasyonu deneyimi. MyHaar''ın Safir FUE + DHI kombine saç çizgisi protokolünün öncüsü. ISHRS üyesi.', 'Safir FUE · DHI · Kadın tipi saç restorasyonu', 1),
  ('Dr. A. Demir', 'Kıdemli Cerrah', '12 yılı aşkın süredir FUE ve DHI işlemleri uyguluyor. İlerlemiş Norwood vakaları ve düzeltme cerrahisinde uzman.', 'İleri vakalar · Düzeltme ameliyatları · Sakal & kaş', 2),
  ('Aylin K.', 'Baş Hasta Koordinatörü', 'İngilizce, Felemenkçe, Türkçe ve Almanca konuşuyor. On iki yıldır uluslararası hastaları ilk temastan ömür boyu takibe kadar koordine ediyor.', 'Uluslararası koordinasyon · Takip bakımı', 3)
) AS v(name, title, bio, specialization, order_index)
WHERE NOT EXISTS (SELECT 1 FROM team_members WHERE locale = 'tr');

-- ===============================================================
-- blog_posts (tr) — 2 yazı
-- ===============================================================
INSERT INTO blog_posts (slug, title, excerpt, content, cover_image_url, author, category, tags, locale, is_published, published_at, meta_title, meta_description) VALUES
  ('sapphire-fue-vs-dhi-which-is-right-for-you', 'Safir FUE mi DHI mi: hangi teknik size uygun?', 'En popüler iki saç ekimi tekniğinin cerrah gözünden karşılaştırması; saç dökülme deseninize, yoğunluk hedeflerinize ve yaşam tarzınıza göre net bir seçim çerçevesiyle.', '<p class="lead">Safir FUE ile DHI arasında seçim yapmak, her hastanın sorduğu ilk sorulardan biridir. Dürüst yanıt şu: doğru ellerde her iki teknik de olağanüstü sonuçlar verebilir — fark, neyi optimize ettiklerinde yatar.</p>
<h2>Temel fark</h2>
<p>Safir FUE''de cerrahınız önce safir bıçaklarla alıcı bölgede kanalları açar, ardından greftleri bu kanallara yerleştirir. DHI''de ise kanal açma ve yerleştirme işlemi Choi implanter kalemleriyle tek harekette gerçekleşir. Her iki teknik de aynı toplanan folikülleri kullanır; fark yalnızca yerleştirme aşamasındadır.</p>
<h2>Safir FUE''nin öne çıktığı durumlar</h2>
<p>Safir FUE daha çok yönlü bir çözümdür. Santimetrekare başına çok yüksek yoğunluğa olanak tanır, geniş seanslar (3.500+ greft) için uygundur ve iz düzeltmeleri, sakal ekimi ile kıvırcık veya kalın telli saça sahip hastalar için standart yöntemdir. Daha küçük, V şeklindeki safir kesiler, çelik bıçaklı FUE kanallarına göre daha hızlı iyileşir.</p>
<h2>DHI''nin öne çıktığı durumlar</h2>
<p>DHI, çok ince işler için tercih edilen hassasiyet aracıdır — ön saç çizgisi rekonstrüksiyonu, kaş ekimi ve kadınlar için tıraşsız işlemler. Greftler vücut dışında daha az zaman geçirdiği için tutunma oranları mükemmeldir. Bunun karşılığında DHI seansları biraz daha yavaştır ve genellikle günde 3.000–3.500 greftle sınırlıdır.</p>
<h2>Cerrah gözünden bir öneri</h2>
<p>Norwood III–V dökülmesi olan çoğu hasta için MyHaar''ın tercih ettiği varsayılan yaklaşım, işin ana gövdesinde Safir FUE, saç çizgisinin en ön sırasında ise DHI ile bitiş yapmaktır. Bu kombinasyon her tekniğin güçlü yönünü değerlendirir. Danışmanlığınız; donör haritalamanıza, saç özelliklerinize ve tasarım hedeflerinize dayalı kişiselleştirilmiş bir öneri içerecektir.</p>
<h2>Teknikler arasında aslında değişmeyenler</h2>
<p>Cerrahın deneyimi, yerleştirme ekibinin becerisi, saç çizginizin tasarımı, donör bölge toplama hassasiyeti ve ameliyat sonrası bakım, teknik etiketinden daha önemlidir. Kötü tasarlanmış bir DHI saç çizgisi, güzel tasarlanmış bir Safir FUE saç çizgisinden her zaman daha kötü görünecektir.</p>', '/services/about-hair-transplant.jpg', 'Dr. MyHaar Cerrahi Ekibi', 'Teknikler', ARRAY['DHI', 'Safir FUE', 'teknik', 'karşılaştırma']::text[], 'tr', true, '2026-05-18T10:53:52.819217+00:00', 'Safir FUE mi DHI mi Saç Ekimi — Hangisi Daha İyi?', 'Safir FUE ile DHI saç ekimi tekniklerinin cerrah gözünden karşılaştırması. Saç dökülme deseninize hangisinin uygun olduğunu öğrenin.'),
  ('recovery-week-by-week-what-to-expect', 'Hafta hafta iyileşme: saç ekimi sonrası ne beklemelisiniz?', 'MyHaar takip bakımı ekibinden eksiksiz, hafta hafta bir iyileşme takvimi — neyin normal olduğu, neyin olmadığı ve bizi ne zaman aramanız gerektiği.', '<p class="lead">Saç ekimi sonrası iyileşme süreci basittir ama görünmez değildir. İşten izin, seyahat ve kişisel etkinliklerinizi güvenle planlayabilmeniz için her aşamada tam olarak ne beklemeniz gerektiğini burada anlatıyoruz.</p>
<h2>0–3. günler: ameliyattan hemen sonra</h2>
<p>Alın ve şakaklar çevresinde hafif şişlik normaldir ve üçüncü günde zirveye ulaşır. Bir bandı ve önerilen uyku pozisyonunu içeren şişlik önleyici bir protokol sunuyoruz. Ekim yapılan her greft bölgesinde noktasal kabuklanma oluşur. Dokunmaktan, kaşımaktan veya takip bakımı kitinizde bulunmayan herhangi bir ürünü uygulamaktan kaçının.</p>
<h2>4–10. günler: kabuk dönemi</h2>
<p>Dördüncü günde belirli bir yıkama protokolüne başlayacaksınız: ovalamadan uygulanan yumuşak bir köpük şampuan, düşük basınçlı ılık suyla durulanır. Kabuklar takip eden hafta boyunca doğal olarak dökülür. Onuncu güne gelindiğinde saç derisi büyük ölçüde pürüzsüzdür ve çoğu hasta sosyal ortamlara rahatça döner.</p>
<h2>2–8. haftalar: şok dökülme</h2>
<p>Bu, hastaları şaşırtan aşamadır. İkinci ve sekizinci haftalar arasında, ekilen kılların çoğu geçici olarak dökülür. Bu bir başarısızlık değildir — foliküller cildin altında canlı kalır ve yeniden uzamadan önce bir dinlenme evresine girer. Dökülme tekdüzedir ve beklenen bir durumdur.</p>
<h2>3–6. aylar: yeniden uzama başlıyor</h2>
<p>Yeni uzama, üçüncü ay civarında ortaya çıkmaya başlar. Başlangıçta ince ve pigmentsiz olan yeni kıllar, sonraki birkaç ay içinde kalınlaşır ve koyulaşır. Altıncı aya gelindiğinde kapanmada belirgin, gözle görülür bir iyileşme görmelisiniz.</p>
<h2>6–12. aylar: çarpıcı dönüşüm</h2>
<p>Gözle görülür dönüşümün çoğu, altıncı ve on ikinci aylar arasında gerçekleşir. Yoğunluk artmaya devam eder, saç çizgisi olgunlaşır ve ekilen saç kendi doğal saçınız gibi davranmaya başlar.</p>
<h2>12–18. aylar: son olgunlaşma</h2>
<p>Yoğunluk inceltmesinin kalan %10–20''si, on ikinci ve on sekizinci aylar arasında gerçekleşir. Nihai sonucu bu aşamada değerlendiririz. 18 aylık yazılı çıkış garantimiz bu sürecin tamamını kapsar.</p>', '/services/about-hair-transplant.jpg', 'Dr. MyHaar Cerrahi Ekibi', 'Takip Bakımı', ARRAY['iyileşme', 'takip bakımı', 'zaman çizelgesi']::text[], 'tr', true, '2026-05-25T10:53:52.819217+00:00', 'Saç Ekimi İyileşmesi: Hafta Hafta Takvim | MyHaar', 'MyHaar takip bakımı ekibinden eksiksiz bir iyileşme takvimi. Saç ekiminiz sonrası gün gün ve ay ay ne beklemeniz gerektiği.')
ON CONFLICT (slug, locale) DO NOTHING;

