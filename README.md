<p align="center">
  <img src="docs/screenshots/tanitim.png" alt="LeadraCRM tanıtım sayfası: kanal simgelerinin altında “Her mesaj bir satışa dönüşsün” başlığı, iki düğme ve gelen kutusunu gösteren ürün turu" width="100%">
</p>

# LeadraCRM

**Kendi başınıza kurduğunuz satış CRM'i.** Aşamalarınızı adlandırırsınız, tablonuzu ya da formunuzu bağlarsınız; gelen her kayıt panonuza lead olarak düşer. Kurulum için uzman gerekmez, arayüzün tamamı Türkçedir.

LeadraCRM küçük satış ekipleri içindir: gelen talepleri tek panoda toplar, kimin neyle ilgilendiğini gösterir, yapılacakları hatırlatır ve hangi işin nerede takıldığını raporlar.

> **Durum: erken sürüm.** Uygulama kendi bilgisayarınızda uçtan uca çalışır ve uçtan uca testlerle denetlenir. Kayıt ve giriş, kullanıcı daveti, abonelik ve koltuk, mesajlaşma kanalları (WhatsApp Business, Instagram, Messenger, Telegram, Viber) ve site sohbet penceresi kuruludur; ancak e-posta gönderimi, ödeme ve bütün mesajlaşma kanalları yalnız yerel taklitlere karşı denenmiştir, gerçek hizmetlerle doğrulanmamıştır. TikTok, SMS ve e-posta kutusu henüz yoktur. Ayrıntı için [Durum](#durum) bölümüne bakın.

## İçindekiler

- [Ekran ekran LeadraCRM](#ekran-ekran-leadracrm)
- [Durum](#durum)
- [Kurulum](#kurulum)
- [Komutlar](#komutlar)
- [Nasıl kuruldu](#nasıl-kuruldu)
- [Klasör yapısı](#klasör-yapısı)
- [Tasarım sistemi](#tasarım-sistemi)
- [Testler](#testler)
- [Güvenlik](#güvenlik)
- [Ortam değişkenleri](#ortam-değişkenleri)
- [Yol haritası](#yol-haritası)
- [Marka ve lisans](#marka-ve-lisans)

## Ekran ekran LeadraCRM

Aşağıdaki görüntülerin tamamı uygulamanın kendisinden, depodaki örnek veriyle çekildi. Kişi ve şirket adları uydurmadır.

### Bugün

Uygulama sizi günün özetiyle karşılar: son yedi günün yeni ve kazanılan lead'leri, satış hattınız ve yoldaki satışın tutarı, bugünün ve geciken görevleriniz, yanıt bekleyen konuşmalar. Satış hattı aşamaların renginde yumuşak karolarla çizilir; her karonun genişliği aşamadaki tutarla orantılıdır. Yeni bir çalışma alanında yönetici burada beş adımlık bir kurulum listesi görür (panoyu kur, kaynak bağla, ilk lead, hazır otomasyon, ekibi davet et); adımlar yapıldıkça kendiliğinden işaretlenir. Liste ilk girişteki yanıtlara uyar: seçilen kanallar kaynak adımında yazar, tek kişilik hesapta davet adımı yoktur.

![Bugün ekranı: selamlama, iki özet rakam, karolardan bir satış hattı, görevler ve yanıt bekleyenler](docs/screenshots/bugun.png)

### Pano

Satış hattınız sütunlar hâlinde durur. Panonun başındaki karo şeridi her aşamanın lead sayısını ve tutarını gösterir; bir karoya basınca o sütuna gidilir. Her sütunun başında aşamanın renginde ince bir çizgi vardır.

Panoya kendiliğinden hazır aşama konmaz. Her panoda yalnız üç sabit aşama bulunur: Gelen talepler, Kazanıldı ve Kaybedildi. Aradaki adımları siz yazarsınız: yeni bir hesapta ya da yeni bir panoda "Panonuzu kurun" bölümü açılır, satışınızın adımlarını sırasıyla yazıp dizersiniz ve her adım bir sütun olur. Hazır aşama isteyen yönetici bunu ilk girişteki sorularda seçer (bkz. [Hesap oluşturma](#hesap-oluşturma)).

Kartta neyin görüneceğini de pano başına siz seçersiniz. Pano menüsündeki "Kartta görünenler" penceresinde kişi adı, şirket, telefon, e-posta, tutar, etiketler, sorumlu, kaynak, görev uyarısı, son mesaj, son hareket zamanı, açılış tarihi ve kendi alanlarınız arasından seçim yapılır; yandaki önizleme panodaki ilk kartı seçiminizle gösterir. Kapattığınız bilgi kayıtta durur, yalnız kartta gösterilmez.

- Kartı sürükleyerek ya da kart menüsünden (klavyeyle de) başka aşamaya taşırsınız.
- İlk aşamanın başındaki "Hızlı ekle" ile panodan ayrılmadan lead açarsınız.
- Birden çok satış hattı açabilir, listedeki sıralarını değiştirebilirsiniz; aşamaları ekler, adlandırır, renklendirir, sıralar ve silersiniz.
- "Gelen talepler" sütunu yeni talepleri bekletir: kabul eder, reddeder ya da var olan bir lead'e bağlarsınız.
- Hazır süzgeçler (Benim, Görevsiz, Okunmamış), özel süzgeç (sorumlu, aşama, tarih, etiket) ve kayıtlı süzgeçler vardır.
- Görevi olmayan lead kartında uyarı çıkar.

![Pano: üstte aşamaların pastel karolardan şeridi, altında sütunlar ve gölgeli lead kartları](docs/screenshots/pano.png)

![Pano kurulumu: sabit aşamalar kilitli, aradaki üç adım kullanıcının yazdığı sırayla](docs/screenshots/pano-kurulumu.png)

![Kartta görünenler penceresi: gruplu onay kutuları ve canlı kart önizlemesi](docs/screenshots/kartta-gorunenler.png)

Bir lead "Kazanıldı"ya taşındığında pano bunu kutlar: renkli parçalar düşer, üstte lead'in adı ve tutarı belirir. Hareketi azaltmayı seçen kullanıcılarda yalnız şerit görünür.

![Kazanılan satış kutlaması: üstte lacivert bir kutuda “Kazanıldı”, “Mutfak yenileme” ve “₺64.000”, panonun üstünde düşen renkli parçalar](docs/screenshots/kutlama.png)

### Lead kartı

Solda lead'in bilgileri, sağda o lead'le ilgili her şeyin akışı durur. Üstteki aşama şeridi lead'in nerede olduğunu gösterir: geçilen aşamalar işaretli, bulunulan aşama çerçeveli, sıradaki aşamada "Buraya taşı" yazar.

- Ad, tutar, aşama ve sorumlu yerinde düzenlenir.
- Kişi ve şirket bağlanır ya da ayrılır; renkli etiketler eklenir.
- Kendi tanımladığınız özel alanlar (metin, sayı, seçim, çoklu seçim, tarih, onay kutusu, bağlantı) burada görünür. Tarihler gg.aa.yyyy yazılır.
- Bir alanı belirli aşamalar için zorunlu yapabilirsiniz: alan boşken lead o aşamaya taşınmaz ve hangi alanın eksik olduğu söylenir. Yeni talebi kabul etmek alan istemez.
- Akışta mesajlar, notlar, görevler ve aşama değişiklikleri tarih sırasıyla yer alır.
- Silinen lead geri alınabilir; kaybedilen lead için kayıp nedeni seçilir.

![Lead kartı: solda alanlar, görev, kişi, şirket ve etiketler; sağda mesaj ve not akışı](docs/screenshots/lead-karti.png)

### Lead listesi

Aynı lead'lerin tablo görünümü. Sıralar, süzer, birden çok lead seçip toplu olarak sorumlu, aşama ya da etiket değiştirir, silersiniz. Listeyi dosyaya aktarabilir, elinizdeki müşteri listesini sütunları eşleyerek dosyadan içe alabilirsiniz.

![Lead listesi: sıralanabilir tablo ve süzgeç çubuğu](docs/screenshots/liste.png)

### Gelen kutusu

Bütün konuşmalar tek listede. Konuşmayı bir ekip üyesine atar, kapatır, ilgili lead'i açarsınız. Aynı konuşmaya lead kartından da yazılır. Telegram ve WhatsApp konuşmalarına görsel ya da belge (PDF, Word, Excel; en çok 5 MB) eklenir; müşterinin gönderdiği görsel ve belgeler (Telegram, WhatsApp, Messenger, Instagram, Viber) de akışta önizlenir ve indirilir. Yöneticinin Ayarlar'da yazdığı sohbet şablonları yazma kutusundan eklenir; `{ad}`, `{temsilci}` gibi yer tutucular kendiliğinden dolar.

> Görüntüdeki konuşmalar örnek veridir. Telegram ve site sohbetinde gönderim gerçektir; örnek verideki diğer kanallar taklittir.

![Gelen kutusu: solda konuşma listesi, sağda seçili konuşmanın mesajları](docs/screenshots/gelen-kutusu.png)

### Takvim ve görevler

Görevler gün, hafta ve ay görünümünde. Her görevin son tarihi, sorumlusu ve türü vardır; Takip ve Toplantı hazır gelir, yönetici kendi türlerini ekler. Görev sonuç yazılarak tamamlanır. Gecikenler ayrı bölümde durur.

![Takvim: ay görünümünde görevler](docs/screenshots/takvim.png)

### Kaynaklar

Lead'in nereden geleceğini buradan bağlarsınız. Bugün bağlanabilenler: **Google Sheets, Google Forms, site sohbet düğmesi, web formu, Telegram (kendi botunuzun belirteciyle), Zapier, Make, n8n, kendi sisteminiz (gizli bir adrese veri gönderen her şey) ve dosyadan içe aktarma.** Her kaynak için lead'in düşeceği aşamayı ve eklenecek etiketi seçersiniz.

Telegram'da bota yazan kişi gelen taleplere düşer, yanıt gelen kutusundan gider; gönderilemeyen mesajda neden yazar ve yeniden denenir. WhatsApp Business numaranız kendi Meta uygulamanızın üç bilgisiyle (telefon numarası kimliği, kalıcı erişim anahtarı, uygulama gizli anahtarı) bağlanır; bağlanınca Meta paneline girilecek bildirim adresi ve doğrulama belirteci gösterilir. Gelen her bildirimin imzası denetlenir; iletildi ve okundu durumları mesajın altında görünür. Müşterinin son mesajının üstünden 24 saat geçtiyse yazma kutusu WhatsApp'ın bu kuralını hatırlatır. Instagram işletme hesabınız ve Facebook sayfanız (Messenger) aynı yoldan, sayfanın erişim anahtarı ve uygulamanın gizli anahtarıyla bağlanır; Meta'nın 24 saat kuralı bu kanallarda da yazma kutusunda hatırlatılır. Viber botunuz, Telegram gibi tek anahtarla bağlanır. TikTok, e-posta ve SMS aynı ekranda "Sırada" başlığı altında listelenir; henüz bağlanamaz.

![Kaynaklar: bağlı kaynaklar ve hemen bağlanabilecek kaynakların listesi](docs/screenshots/kaynaklar.png)

#### Site sohbet düğmesi

Sitenize tek satır kod eklersiniz; sağ altta bir sohbet düğmesi belirir. Ziyaretçi yazınca mesaj gelen kutunuza, kişi "Gelen talepler" sütununa düşer; yanıtınız aynı pencerede görünür ve ziyaretçi okuduğunda mesajınız "okundu" olur.

- Pencerenin başlığını ve karşılama metnini siz yazarsınız; pencereyi kodu silmeden geçici olarak gizleyebilirsiniz.
- Kodu eklemeden önce pencereyi bir önizleme sayfasında denersiniz.
- Siteniz yoksa aynı pencereyi bir bağlantı olarak paylaşırsınız (sosyal medya profili, e-posta imzası).
- Pencere sitenizde kendi çerçevesinde çalışır: sitenizin görünümünü bozmaz, sayfanızın içeriğini okumaz.

> Yalnız bu bilgisayarda denendi; gerçek bir siteye eklenmesi için uygulamanın yayında olması gerekir. Dosya gönderme ve pencerenin yalnız belirli alan adlarında çalışması henüz yok.

![Site sohbet penceresi: örnek bir sayfanın sağ altında açık pencere, ziyaretçinin mesajı ve ekibin yanıtı](docs/screenshots/site-sohbeti.png)

#### Web formu

Soruları, zorunlu olanları, lead'in düşeceği aşamayı ve etiketi seçersiniz; form kendi bağlantısıyla açılır ya da sitenize çerçeve koduyla eklenir. Dolduran kişi lead olur. Botlara karşı gizli bir tuzak alan, çok hızlı gönderim denetimi ve adres başına sınır vardır; aynı gönderim iki kez gelirse tek lead açılır.

#### Google hesabıyla tablo bağlama

Google hesabınızla oturum açarsınız, tabloyu ve sayfayı seçersiniz, sütunlar kendiliğinden okunur. Bağlandıktan sonra tabloya eklenen her satır, Google'ın gönderdiği bildirimle elle eşitlemeye gerek kalmadan lead olur. Bildirim gelmezse zamanlanmış iş ve "Şimdi eşitle" düğmesi aynı işi yapar.

Uygulama yalnız sizin seçtiğiniz dosyaya erişim ister (`drive.file` izni); Google yenileme anahtarı veritabanında şifreli saklanır.

> Bu akış şimdilik yalnız depodaki yerel Google taklidiyle denendi; görüntüdeki sarı uyarı bunu söyler. Gerçek Google anahtarlarıyla doğrulanması gerekir.

![Google Sheets bağlantı penceresi: hesap, tablo, sayfa, sütunlar, aşama ve etiket seçimi](docs/screenshots/google-tablo.png)

![Bağlı kaynaklar listesinde canlı izlenen tablo](docs/screenshots/bagli-tablo.png)

### Otomasyonlar

Otomasyon ekranı satış hattını panodaki gibi soldan sağa sütunlarla gösterir; her sütunun altında o aşamanın tetikleyicileri durur. Sütunların arasındaki "+" ile yeni aşama eklenir, aşamanın adı ve rengi sütun başlığından değiştirilir, menüsünden sola ya da sağa taşınır ya da silinir.

Bir tetikleyici, lead aşamaya taşındığında, orada oluşturulduğunda ya da ikisinde birden çalışır: görev ekler, sorumlu belirler (belirli bir kişi ya da ekip içinde sırayla dağıtım), etiketleri düzenler ya da lead'i başka aşamaya taşır. Koşul eklenirse yalnız bütün koşulları tutan lead'lere uygulanır: etiketi olan ya da hiç etiketi olmayan, sorumlusu seçilen kişilerden biri olan, tutarı bir aralıkta olan, seçilen kaynaktan (kanal, form, tablo, dosyadan aktarma, elle) gelen ya da bir özel alanı dolu, boş veya belli bir değerde olan lead'ler. Tetikleyici hemen ya da 5 dakika ile 7 gün arasında bir süre sonra çalışır; süre dolduğunda lead aşamadan çıkmışsa atlanır. "Şu an bu aşamada olan lead'lere de uygula" seçeneği kaydederken aşamadaki lead'lere bir kez uygular. Ekranın altındaki hazır tarifler (yeni talebe bir saat içinde dönüş, talepleri sırayla dağıtma, tekliften sonra takip, kazanılan satışa teşekkür) tetikleyici penceresini dolu açar.

Gecikmeli tetikleyicileri zamanlanmış iş çalıştırır: üretimde `POST /api/jobs/automations` dakikada bir, `Authorization: Bearer <CRON_SECRET>` başlığıyla çağrılmalıdır. Geliştirmede uygulama bu işi kendisi 30 saniyede bir çalıştırır.

![Otomasyonlar: aşama sütunları ve altlarında tetikleyiciler](docs/screenshots/otomasyonlar.png)

### Planlar ve fiyat

Üç plan vardır; fiyat kullanıcı (koltuk) başına, aylık ve dolar cinsindendir. Yıllık ödemede 12 ay, 10 ay fiyatına kullanılır (%17 indirim).

| Plan | Aylık | Yıllıkta aylık karşılığı | Lead (kullanıcı başına) | Mesajlaşma kanalı | Aşama tetikleyicileri |
| --- | --- | --- | --- | --- | --- |
| Temel | $10 | $8,33 | 2.500 | 3 | Yok |
| Gelişmiş | $15 | $12,50 | 5.000 | 10 | Var |
| Pro | $22,50 | $18,75 | 10.000 | Sınırsız | Var |
| Kurumsal | Görüşmeyle | | Sınırsız | Sınırsız | Var |

14 günlük deneme Pro planın bütün özellikleriyle açılır. Sınır yalnız kullanıcının kendi eylemine uygulanır: elle lead ekleme, dosyadan aktarma ve kanal bağlama. Kanaldan, formdan ya da tablodan gelen talep sınır dolsa da kaydedilir. Kullanım yeni planın sınırına sığmıyorsa plan düşürülemez. Otomasyonsuz plana geçilince tetikleyiciler silinmez, yalnız çalışmaz. Fiyatlar ve sınırlar [`src/lib/plans.ts`](src/lib/plans.ts) dosyasındadır.

### Raporlar

Seçtiğiniz dönem (7, 30 ya da 65 gün) ve kişi için: yeni, kazanılan, kaybedilen ve açık lead'ler; günlük yeni lead grafiği (tablo olarak da okunur), kazanma oranı, aşamalara göre dağılım, kayıp nedenleri, kişilere göre sonuçlar ve son etkinlikler.

![Raporlar: özet kutuları, günlük yeni lead grafiği, kazanma oranı ve aşama dağılımı](docs/screenshots/raporlar.png)

### Kişiler ve şirketler

Kişi ve şirket listeleri sıralanır, süzülür, aranır. Her kişinin ve şirketin kendi kartı, bağlı lead'leri ve özel alanları vardır. `Ctrl K` ile açılan genel arama lead, kişi ve şirketlerde birlikte arar.

![Kişiler listesi](docs/screenshots/kisiler.png)

### Ekip ve yetkiler

Yönetici her üyenin rolünü ve grubunu belirler, üyeyi pasifleştirebilir. Çalışma alanı ayarlarında para birimi, saat dilimi, saat biçimi (12 ya da 24 saat) ve tarih biçimi seçilir. Yetkiler bir matristen verilir: her bölüm ve eylem için dört düzeyden biri seçilir (örneğin "yalnız kendi lead'lerini görsün"). Bu kurallar yalnız arayüzde değil, veritabanında da uygulanır. Yeni kullanıcı e-postayla davet edilir; davet koltuk sayısına göre denetlenir.

![Ayarlar: kullanıcılar ve yetkiler](docs/screenshots/kullanicilar.png)

![Çalışma alanı ayarları: ad, para birimi, saat dilimi, saat ve tarih biçimi](docs/screenshots/ayarlar.png)

### Hesap oluşturma

Kayıt formu çalışma alanını Türkçe aşamalar, yönetici üyeliği ve hazır kayıp nedenleriyle kurar. Ziyaretçi tanıtım sayfasında aşamalarının adını yazdıysa hesap o aşamalarla açılır. Şifre scrypt ile saklanır, e-posta doğrulanır, şifre sıfırlanabilir. Tanıtım sayfasındaki e-posta kutusu kayıt formunu o adresle dolu açar. Profil ayarlarından şifre değiştirilir (diğer cihazlardaki oturumlar kapanır), giriş e-postası yeni adrese giden bağlantıyla değiştirilir ve başka cihazlardaki oturumlar tek düğmeyle kapatılır.

> E-posta gönderimi yalnız yerel giden kutusuyla denendi; üretimde bir e-posta anahtarı gerekir.

![Hesap oluşturma sayfası](docs/screenshots/kayit.png)

İlk girişte yöneticiye bir kez dört kısa soru sorulur: kaç kişinin kullanacağı, en çok ne için kullanılacağı, sektör ve rol, müşterilerin hangi kanallardan ulaştığı. Her soru boş geçilebilir, pencere kapatılınca sorular bir daha sorulmaz. Son adımda iki yol vardır:

- **Hazır ayarlarla devam et:** sektöre uygun aşamalar (örneğin emlakta İlk görüşme, Yer gösterildi, Teklif, Sözleşme) ve iki görev tetikleyicisi kurulur: ilk aşamaya bir saat süreli "İlk dönüşü yap", teklif aşamasına ertesi güne "Teklifin dönüşünü sor". Kurulacak sütunlar ve tetikleyiciler düğmeye basmadan önce gösterilir. Panoda zaten aşama varsa aşamalara dokunulmaz.
- **Kendim kuracağım:** pano boş açılır, aşamaları yönetici yazar.

Yanıtlar Bugün ekranındaki kurulum listesini de değiştirir: seçilen kanallar kaynak adımında yazar, yalnız çalışan yöneticinin listesinde ekip daveti adımı çıkmaz.

![İlk giriş sorularının son adımı: solda hazır ayarların kuracağı sütunlar ve tetikleyiciler, sağda kendi kurulumu](docs/screenshots/ilk-giris.png)

### Telefonda

Ekranlar 390 piksel genişlikte de kullanılır; sol menü simge şeridine iner, panonun aşama şeridi yana kayar. Uygulama telefonun ana ekranına eklenebilir (web uygulaması tanımı ve simgeleri hazır).

<p align="center">
  <img src="docs/screenshots/mobil-tanitim.png" alt="Telefonda tanıtım sayfası" width="30%">
  &nbsp;
  <img src="docs/screenshots/mobil-bugun.png" alt="Telefonda Bugün ekranı" width="30%">
  &nbsp;
  <img src="docs/screenshots/mobil-pano.png" alt="Telefonda pano" width="30%">
</p>

### Tanıtım sayfası

Ziyaretçi hesap açmadan önce kendi panosunu kurar: aşamalarının adını yazar, bir kanal seçer (o kanaldan örnek bir talep ilk aşamaya düşer), sonra kartları ilerletir ya da sürükler. Bu pano yalnız tarayıcıda çalışır, hiçbir yere veri göndermez. Türkiye bölümündeki küçük arama Türkçe harfleri doğru eşleştirir ("ışık" yazınca "Işık" bulunur). Sayfada uydurma kullanıcı yorumu, kullanıcı sayısı ya da puan yoktur. Altbilgide kullanım koşulları, gizlilik (KVKK) ve çerez sayfalarının taslakları vardır.

<details>
<summary>Tanıtım sayfasının tamamını göster</summary>

![Tanıtım sayfasının tamamı](docs/screenshots/tanitim-tam.png)

</details>

## Durum

| Alan | Durum |
| --- | --- |
| Pano, lead kartı, lead listesi, süzgeçler, toplu işlemler | Çalışıyor |
| Kişiler, şirketler, özel alanlar, etiketler | Çalışıyor |
| Aşamaya göre zorunlu alan | Çalışıyor |
| İlk kurulum listesi, hazır otomasyon tarifleri | Çalışıyor |
| İlk giriş soruları, sektöre göre hazır ayarlar | Çalışıyor |
| Görevler ve takvim | Çalışıyor |
| Aşama tetikleyicileri, koşullar, gecikme, sırayla dağıtım | Çalışıyor (alan değiştiren ve web kancası gönderen tetikleyici yok) |
| Raporlar | Çalışıyor (kaynağa göre kırılım yok) |
| Ekip, gruplar, yetki matrisi | Çalışıyor |
| Dosyadan içe ve dosyaya dışa aktarma | Çalışıyor |
| Dışarıdan lead alma (gizli adres), Zapier, Make, n8n, Google Forms | Çalışıyor |
| Google hesabıyla tablo bağlama | Yalnız yerel Google taklidiyle denendi; gerçek anahtarlarla doğrulanmadı |
| Telegram kanalı | Çalışıyor; yalnız yerel Telegram taklidiyle denendi |
| Site sohbet penceresi | Çalışıyor; gerçek bir sitede denenmedi. Dosya gönderme ve alan adı kısıtı yok |
| Gelen kutusu | Kanallardan gerçek gönderim (yerel taklitlerle denendi). Ek gönderme yalnız Telegram ve WhatsApp'ta; gelen görsel ve belgeler bütün mesajlaşma kanallarında indirilir. Üretimde ekler için `STORAGE_DIR` gerekir |
| Kayıt, giriş, e-posta doğrulama, şifre sıfırlama | Çalışıyor (uygulamanın kendi şifreli girişi); e-posta yalnız yerel giden kutusuyla denendi. Üretimde `APP_SECRET` ve bir e-posta anahtarı gerekir |
| Kullanıcı daveti | Çalışıyor; koltuk denetimiyle |
| Abonelik, plan ve koltuk | Deneme, üç plan, plan değiştirme, plan sınırları, koltuk, aylık ya da yıllık dönem, tek tıkla iptal çalışıyor; gerçek ödeme sağlayıcısı bağlı değil (yalnız geliştirme taklidi). Kurumsal plan için iletişim adresi henüz yok |
| WhatsApp Business (Cloud API) | Çalışıyor; yalnız yerel Meta taklidiyle denendi, gerçek bir Meta uygulamasıyla doğrulanmadı. Onaylı şablon gönderimi ve dosya yok |
| Instagram ve Messenger | Çalışıyor; yalnız yerel Meta taklidiyle denendi. Canlıda Meta uygulama incelemesi gerekir. Kişi adı bildirimde gelmediği için kişi "Messenger kişisi 1234" diye açılır |
| Viber botu | Çalışıyor; yalnız yerel Viber taklidiyle denendi |
| TikTok, SMS, e-posta kutusu | Yok |
| Web formu | Çalışıyor; gerçek bir sitede denenmedi |
| Sohbet şablonları | Çalışıyor |
| Sohbet botu | Yok |
| Telefona kurulum (web uygulaması) | Çalışıyor; simgeler geçici |
| Yasal sayfalar (koşullar, gizlilik, çerezler) | Yer tutuculu taslak; hukuki görüş değildir, bir hukukçunun tamamlaması gerekir |
| Canlı ortam (barındırma, alan adı) | Yok |
| Dil | Yalnız Türkçe |

## Kurulum

Gerekenler: **Node 22** ve **Postgres 16** (`initdb`, `pg_ctl`, `psql` yolda olmalı; macOS'ta `brew install postgresql@16`).

```bash
git clone https://github.com/OzdmrYsn/leadracrm.git
cd leadracrm
npm install
cp .env.example .env.local
npm run dev
```

`npm run dev` ilk çalıştırmada proje klasöründe yerel bir Postgres kümesi kurar (`.pgdata/`, 54329 numaralı kapı), göçleri ve örnek veriyi yükler.

- Tanıtım sayfası: <http://localhost:3000>
- Uygulama: <http://localhost:3000/w/demo/home>

Geliştirmede oturum, örnek çalışma alanının yöneticisi olarak hazır gelir; giriş yapmanız gerekmez.

## Komutlar

```bash
npm run dev          # geliştirme sunucusu (yerel veritabanını da başlatır)
npm run build        # üretim derlemesi
npm run db:reset     # yerel veritabanını silip göçleri ve örnek veriyi baştan yükler
npm run db:test      # şema ve erişim kuralı denetimleri (geçici bir Postgres kümesinde)
npm run typecheck    # tip denetimi
npm run lint         # lint
npm run e2e          # uçtan uca testler (Playwright)
npm run tokens       # tasarım token'ları → src/styles/tokens.css
npm run brand-icons  # kaynak karolarındaki marka işaretlerini yeniden üretir
```

## Nasıl kuruldu

| Katman | Seçim |
| --- | --- |
| Uygulama | Next.js 16 (App Router), React 19, TypeScript |
| Arayüz | Tailwind CSS 4 (yalnız kendi token'larıyla), Radix UI, Lucide simgeleri |
| Veri | Postgres; satır düzeyi güvenlik (RLS); `postgres` sürücüsü |
| İstemci verisi | TanStack Query |
| Sürükle bırak | dnd-kit |
| Doğrulama | zod (her uçta, sunucuda) |
| Test | Playwright ve axe |

```mermaid
flowchart LR
  subgraph K["Lead kaynakları"]
    S["Google Sheets ve Forms"]
    Z["Zapier, Make, n8n"]
    O["Kendi sisteminiz"]
    C["Dosya (CSV)"]
  end
  S --> I["Gizli adres: /api/intake"]
  Z --> I
  O --> I
  S -. "Drive bildirimi" .-> H["/api/google/drive-hook"]
  C --> M["İçe aktarma"]
  T["Tarayıcı"] <--> R["Route handler'lar (zod ile doğrulama)"]
  I --> D[("Postgres + RLS")]
  H --> D
  M --> D
  R <--> D
```

- **Çalışma alanı yalıtımı veritabanındadır.** Her istek kullanıcının kimliğiyle bir işlem açar; hangi satırın görüleceğine Postgres'in satır düzeyi güvenlik kuralları karar verir. Bir sorguda süzgeç unutulsa bile başka çalışma alanının verisi dönmez. Şemada 52 tablo ve 53 kural vardır; tabloların bir kısmı sıradaki özellikler için şimdiden hazırdır.
- **Arayüz metinleri tek dosyadadır** (`src/i18n/tr.ts`). Ürünün adı da yalnız orada yazar.
- **Her dış kaynak aynı kapıdan girer.** Tablo, form ya da otomasyon aracı fark etmez: kayıt doğrulanır, tekrar gelen kayıt ayıklanır, lead seçilen aşamaya düşer ve o aşamanın tetikleyicileri çalışır.

## Klasör yapısı

```
src/
  app/                 sayfalar ve API uçları (98 route handler)
    w/[ws]/            çalışma alanı ekranları: home, pipelines, leads, inbox, calendar, sources ...
    widget/[id]/       site sohbet penceresi (müşteri sitesindeki çerçevenin içi) ve önizlemesi
    api/               w/ (uygulama), intake/ (dış kaynaklar), widget/ (site sohbeti), hooks/ (kanal ve ödeme bildirimleri), google/, auth/, jobs/, dev/
  features/            ekranlar: board, lead, inbox, sources, home, landing, insights ...
  components/          app/ (kabuk), ui/ (temel bileşenler), brand/ (logo)
  server/              pg/ (sorgular), channels/ (kanal adaptörleri), billing/ (abonelik), google/, auth, password, mail, rate-limit, secret-box
  i18n/tr.ts           bütün arayüz metinleri
  styles/tokens.css    üretilen dosya; elle düzenlenmez
supabase/
  migrations/          veritabanı şeması ve erişim kuralları
  seed.sql             örnek veri
e2e/                   uçtan uca testler
replica/
  design/tokens.json   tasarım token'larının kaynağı
  schema-test/         şema ve erişim kuralı denetimleri
public/widget.js       müşteri sitesine eklenen sohbet betiği
docs/screenshots/      bu sayfadaki görüntüler
```

Kod yorumlarında adı geçen diğer `replica/*.md` dosyaları iç planlama notlarıdır ve bu depoda yer almaz.

## Tasarım sistemi

Görsel dil açık ve sakindir: lacivert yazı ve lacivert ana düğmeler, nane tonlarında yumuşak yüzeyler, etkin ve olumlu durumlar için koyu yeşil. Sol menü beyazdır; seçili satır nane zeminde yeşil yazıyla belirir. Düğmeler ve arama kutuları hap biçimindedir; kartlar ve paneller çerçevesiz, büyük yuvarlak köşeli (16 ile 20 piksel) ve hafif gölgelidir. Aşamalar pastel karolarla ve renk noktalarıyla gösterilir. Tanıtım sayfası ve uygulama aynı dili kullanır.

- Ayrıntılı tasarım sistemi (renkler, yazı ölçüleri, aralıklar, bileşenler ve kurallar) `DESIGN.md` dosyasındadır.
- Bütün renk, yazı, aralık, köşe ve gölge değerleri `replica/design/tokens.json` dosyasındadır. `npm run tokens` bunları `src/styles/tokens.css` dosyasına çevirir.
- Tailwind'in hazır renk paleti kapalıdır; bileşenlerde ham renk kodu yoktur.
- Kullanıcının seçtiği renkler (aşama, etiket) renk kodu değil, 1 ile 8 arası bir palet anahtarıdır (mavi, camgöbeği, mercan, yeşil, mor, gül, hardal, gri).
- Ekranlar axe ile taranır; metin ve zemin çiftleri WCAG AA kontrast eşiğini geçer.
- Hareket, hareketi azaltmayı seçen kullanıcılarda kapanır; hiçbir içerik bir canlandırmanın bitmesine bağlı değildir.
- Yazı tipi: Plus Jakarta Sans (SIL Open Font License), tanıtım sayfasında ve uygulamada.
- Temel bileşenler geliştirme ortamında `/design` adresinde tek sayfada görülür.

## Testler

45 dosyada 372 uçtan uca test vardır. Her test örnek veriyi sıfırlar ve şunlardan birini görürse başarısız olur: tarayıcı konsolunda hata, sunucudan 5xx yanıtı, beklenmeyen 4xx yanıtı. Ekranlar axe ile WCAG 2.2 AA'ya göre taranır; ikinci bir kullanıcının verisinin görünmediği ayrıca denetlenir.

```bash
npx playwright install chromium   # yalnız ilk seferde
npm run e2e
npm run db:test
```

## Güvenlik

- Gizli anahtarlar yalnız ortam değişkenlerinde durur; `.env.local` depoya girmez.
- Her uç, girdiyi sunucuda zod ile doğrular ve yetkiyi veritabanında denetler.
- Kayıt, giriş ve dış kaynak uçlarında hız sınırı vardır.
- Dış kaynak adresleri gizli bir anahtar taşır; anahtar yenilenebilir.
- Google yenileme anahtarı veritabanında AES-256-GCM ile şifreli saklanır (`APP_SECRET`).
- Şifreler scrypt özetiyle saklanır; oturum çerezi http-only'dir ve veritabanında yalnız özeti durur. Kanal anahtarları şifreli saklanır ve hiçbir yanıtta dönmez.
- Site sohbetinde ziyaretçi yalnız kendi konuşmasını görür: onu tanıtan rastgele kimlik kendi tarayıcısında üretilir ve adres çubuğuna yazılmaz. Ekip içi notlar ziyaretçiye hiç dönmez; herkese açık uçlarda hız sınırı vardır.
- Abonelik durumu yalnız ödeme sağlayıcısının imzalı bildirimiyle değişir. Abonelik etkin değilken veritabanı işlemleri salt okunur açılır: veri okunur ve dışa aktarılır, yazılamaz.
- **Geliştirme kolaylıkları üretimde çalışmaz:** `/api/dev/*` uçları, taklit hizmetler, `/dev/*` ve `/design` sayfaları 404 döner; oturum açmadan örnek yönetici sayılma yolu kapalıdır. Üretimde uygulama sırrı ve e-posta anahtarı tanımlı değilse kayıt ve giriş 503 döner.

Bir güvenlik açığı bulursanız lütfen herkese açık bir kayıt açmak yerine depo sahibine özelden yazın.

## Ortam değişkenleri

Bütün adlar ve açıklamaları [`.env.example`](.env.example) dosyasındadır. Yerel geliştirme için yalnız `DATABASE_URL` gerekir ve hazır gelir.

| Değişken | Ne için |
| --- | --- |
| `DATABASE_URL` | Postgres bağlantısı |
| `APP_SECRET` | Dış hizmet anahtarlarını şifrelemek için; üretimde zorunlu |
| `APP_URL` | Uygulamanın dışarıdan görünen adresi |
| `CRON_SECRET` | Zamanlanmış işleri (tablo eşitleme, gecikmeli tetikleyiciler) çağıranın göndereceği sır |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google hesabıyla tablo bağlama |
| `NEXT_PUBLIC_GOOGLE_API_KEY`, `NEXT_PUBLIC_GOOGLE_APP_ID` | Google dosya seçici |
| `RESEND_API_KEY`, `MAIL_FROM` | Doğrulama, şifre sıfırlama ve davet e-postaları; yokken geliştirmede yerel giden kutusu |
| `TELEGRAM_API_URL` | İsteğe bağlı; verilmezse geliştirmede yerel Telegram taklidi kullanılır |
| `WHATSAPP_API_URL`, `META_API_URL`, `VIBER_API_URL` | İsteğe bağlı; verilmezse geliştirmede yerel WhatsApp, Meta (Messenger ve Instagram) ve Viber taklitleri kullanılır, üretimde resmî adresler |
| `STORAGE_DIR` | Sohbet eklerinin yazılacağı klasör; üretimde verilmezse ek gönderilemez, geliştirmede `.data/uploads` |
| `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY`, `INNGEST_*` | Henüz kullanılmıyor |

Google anahtarları yokken geliştirme ortamında yerel bir Google taklidi çalışır; böylece tablo bağlama akışı anahtarsız denenebilir.

## Yol haritası

1. Gerçek hizmetlerle doğrulama: e-posta gönderimi, Telegram, Google bağlantısı.
2. Ödeme sağlayıcısının bağlanması (fiyatlar kesinleşti: Temel, Gelişmiş, Pro).
3. Mesajlaşma kanallarının gerçek hesaplarla doğrulanması, WhatsApp onaylı şablonları; TikTok, SMS ve e-posta kutusu.
4. Profilden şifre değiştirme, iki adımlı doğrulama, hesap silme.
5. Yasal sayfaların bir hukukçu tarafından tamamlanması.
6. Canlı ortam.

## Marka ve lisans

- "LeadraCRM" adı ve depodaki üç basamaklı işaret geçicidir; marka tescili yapılmamıştır.
- Kaynaklar ekranında görünen üçüncü taraf adları ve logoları (Google Sheets, Zapier, WhatsApp ve diğerleri) sahiplerinin markalarıdır. Yalnız hangi hizmetin bağlandığını göstermek için kullanılır; bu şirketlerle bir ortaklık ya da onay ilişkisi anlamına gelmez. İşaretlerin çizimleri [Simple Icons](https://simpleicons.org) paketinden (CC0) üretilir.
- Simgeler [Lucide](https://lucide.dev) (ISC lisansı) paketindendir.
- Bu depo için henüz bir açık kaynak lisansı seçilmedi. Lisans eklenene kadar kodun tüm hakları sahibinde saklıdır.
