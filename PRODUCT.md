# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Her ölçekten işletme: 1-10 kişilik bir dükkândan 1000+ kişilik satış örgütüne kadar (kullanıcının sözü, 2026-12-02). Ortak noktaları müşteriyi mesajlaşma kanallarından ve formlardan karşılamaları ve satışı aşama aşama yürütmeleridir. Ürün kalıp dayatmaz: pipeline'ları, aşamaları (sütunları), kanalları, alanları ve yetkileri her çalışma alanının yöneticisi kendisi kurar.

İki rol vardır: çalışma alanını kuran ve yöneten yönetici; günün büyük kısmını gelen kutusunda ve panoda geçiren temsilci. (Depodan çıkarım: rol ve yetki yapısı kodda.)

## Product Purpose

LeadraCRM, mesajla ve formla gelen müşteri taleplerini tek yerde toplayan, her talebi satış hattında bir lead olarak yürüten ve ekibin takibini (görev, hatırlatma, otomasyon) unutturmayan bir satış CRM'idir. Abonelikle satılan çok kiracılı bir hizmettir: müşteri indirmez, abone olur, kendi entegrasyonlarını bağlar ve kullanmaya başlar.

Başarı: bir işletmenin danışmansız kurulup aynı gün kullanmaya başlaması; hiçbir talebin cevapsız ya da takipsiz kalmaması.

## Positioning

Türkiye'ye göre yapılmış (kullanıcının seçtiği ayırt edici nokta): arayüz baştan Türkçe yazıldı, Türkçe harf ve sıralama kurallarına uyar (İ/ı), para birimi ₺, tarih ve saat Türkiye alışkanlığında; kişisel veri KVKK düşünülerek işlenir; Türkiye'de yaygın kanallar (WhatsApp, Instagram, Telegram, site sohbeti, web formu) birinci sınıf kaynaktır.

## Operating Context

- Gün, gelen kutusu ile pano arasında geçer: mesaj gelir, lead açılır, aşama ilerler, görev planlanır.
- Ekranlar masaüstünde uzun süre açık kalır; telefondan da bakılır (kurulabilir web uygulaması var).
- Kanallar "kendi anahtarını getir" kipinde bağlanır: yönetici kendi bot belirtecini ya da Meta uygulama anahtarını girer.
- Yönetici kurulumu kendisi yapar: pipeline ve aşamalar, özel alanlar, etiketler, kayıp nedenleri, kullanıcılar ve yetkiler, otomasyonlar, kaynaklar, sohbet şablonları, faturalandırma.

## Capabilities and Constraints

- Var olanlar (kodda): pano ve liste, lead/kişi/şirket kayıtları, gelen kutusu (Telegram, site sohbeti; diğer kanallar sırada), görevler ve takvim, otomasyonlar, raporlar, dış kaynaklar (Google Sheets, Google Formlar, Zapier, Make, n8n, genel adres, web formu, CSV), sohbet şablonları, roller ve yetkiler, koltuk başına abonelik (ödeme sağlayıcısı henüz seçilmedi).
- Arayüz dili şimdilik yalnız Türkçe; metinler tek katalogda (`src/i18n/tr.ts`).
- Kararlaştırılmamış: fiyatlar, ödeme sağlayıcısı, gerçek kanal hesapları (WhatsApp, Instagram), yayın ortamı.

## Brand Commitments

- Ad: LeadraCRM (kullanıcının seçimi, 2026-11-14). Ad tek yerde durur (`src/i18n/tr.ts`, `app.name`).
- Ürün, örnek alındığı yabancı ürünün adını, rengini, metnini ve kodunu taşımaz.
- Kullanıcının tasarım tepkileri (2026-11-14 → 2026-12-02): dört görünüm reddedildi; koyu ve gösterişli denemeler beğenilmedi; "bütün yapay zeka siteleri birbirine benziyor" (2026-12-02). Kalıp görünümden kaçınmak bağlayıcıdır.

## Evidence on Hand

- Örnek veri: yerel geliştirme veritabanındaki "Örnek Atölye" çalışma alanı (mobilya atölyesi; uydurma kişi ve lead'ler).
- Gerçek müşteri, yorum, rakam ya da basın yok. Tanıtım sayfasında uydurma kanıt, kullanıcı sayısı ya da onaylanmamış fiyat kullanılmaz.

## Product Principles

1. Kendi başına kurulur: her ayar yöneticinin kendi yapabileceği biçimde tasarlanır; platform sahibinin elle müdahalesine dayanılmaz.
2. Hiçbir talep kaybolmaz: yeni mesaj, cevapsız konuşma, görevsiz lead ve geciken iş her zaman görünür.
3. Türkçe ve Türkiye önce gelir: dil, para, tarih, yasal çerçeve ve kanallar yerel alışkanlığa göre kurulur.
4. Ölçek değişir, düzen değişmez: 3 lead'lik bir pano da 3000 lead'lik bir pano da aynı arayüzle okunur.

## Accessibility & Inclusion

WCAG 2.1 AA: metin kontrastı, görünür klavye odağı, en az 24 px tıklama alanı, anlamın yalnız renkle verilmemesi, ekran okuyucu adları. Uçtan uca testler her ekranda axe taraması yapar (`e2e/support.ts`).
