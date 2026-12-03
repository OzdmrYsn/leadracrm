// Yasal sayfa TASLAKLARI. Hukuki görüş değildir: yayından önce bir avukata inceletilmeli, köşeli parantezli
// yer tutucular şirket bilgileriyle doldurulmalıdır. Metinler ürünün bugünkü davranışını anlatır (verinin nerede
// tutulduğu, hangi çerezlerin kullanıldığı); ürün değişirse metin de güncellenir.

export type LegalSection = { heading: string; paragraphs: string[]; list?: string[] };
export type LegalDocument = { slug: string; title: string; summary: string; sections: LegalSection[] };

const COMPANY = "[ŞİRKET UNVANI]";
const ADDRESS = "[ŞİRKET ADRESİ]";
const MAIL = "[İLETİŞİM E-POSTASI]";
const KVKK_MAIL = "[KVKK BAŞVURU E-POSTASI]";

export const LEGAL_DOCUMENTS: LegalDocument[] = [
  {
    slug: "kullanim-kosullari",
    title: "Kullanım koşulları",
    summary: "LeadraCRM aboneliğinin kuralları: hizmetin kapsamı, ödeme, verinizin size ait olması ve sorumluluklar.",
    sections: [
      {
        heading: "Taraflar ve kapsam",
        paragraphs: [
          `Bu koşullar, ${COMPANY} (“LeadraCRM”, “biz”) ile LeadraCRM'e abone olan işletme (“müşteri”, “siz”) arasındaki ilişkiyi düzenler. Hizmete kaydolarak ya da hizmeti kullanarak bu koşulları kabul etmiş olursunuz.`,
          "LeadraCRM; satış hattı (pipeline), lead, kişi ve şirket kayıtları, mesajlaşma kanallarının tek gelen kutusunda toplanması, görevler, otomasyonlar ve raporlardan oluşan, internet üzerinden sunulan bir yazılım hizmetidir.",
        ],
      },
      {
        heading: "Hesap ve çalışma alanı",
        paragraphs: [
          "Kayıt olan kişi çalışma alanının ilk yöneticisidir. Yöneticiler kullanıcı davet eder, yetkileri belirler ve faturalandırmayı yönetir. Hesap bilgilerinizin doğruluğundan ve şifrenizin gizliliğinden siz sorumlusunuz.",
          "Çalışma alanına davet ettiğiniz kişilerin bu koşullara uymasından siz sorumlusunuz.",
        ],
      },
      {
        heading: "Deneme süresi, abonelik ve ödeme",
        paragraphs: [
          "Yeni çalışma alanları kart bilgisi istenmeden [DENEME SÜRESİ] gün ücretsiz denenebilir. Deneme bitince abonelik başlatılmazsa çalışma alanı salt okunur olur; verileriniz silinmez, dışa aktarabilirsiniz.",
          "Abonelik kullanıcı (koltuk) başına ve seçtiğiniz döneme (aylık ya da yıllık) göre ücretlendirilir. Güncel fiyatlar [FİYAT SAYFASI ADRESİ] adresindedir. Ödemeler [ÖDEME SAĞLAYICISI] üzerinden alınır; kart bilgileriniz LeadraCRM sunucularına ulaşmaz.",
          "Aboneliği istediğiniz an dönem sonunda bitecek şekilde iptal edebilirsiniz. Başlamış dönem için ücret iadesi [İADE KOŞULLARI] kapsamında yapılır.",
        ],
      },
      {
        heading: "Verileriniz",
        paragraphs: [
          "Çalışma alanına girdiğiniz ya da kanallarınızdan gelen bütün veriler (müşterileriniz, yazışmalar, notlar) size aittir. LeadraCRM bu verileri yalnız hizmeti sunmak için, sizin adınıza ve talimatlarınız doğrultusunda işler (veri işleyen). Müşterilerinizin kişisel verileri bakımından veri sorumlusu sizsiniz.",
          "Verilerinizi istediğiniz zaman CSV olarak dışa aktarabilirsiniz. Aboneliğiniz sona erdikten [SAKLAMA SÜRESİ] gün sonra çalışma alanınız ve içindeki veriler kalıcı olarak silinir.",
        ],
      },
      {
        heading: "Kanal bağlantıları",
        paragraphs: [
          "Telegram, WhatsApp, Instagram gibi kanalları kendi hesaplarınız ve kendi anahtarlarınızla bağlarsınız. Bu hizmetlerin kendi kullanım koşulları ve mesajlaşma kurallarına (ör. izinsiz toplu mesaj yasağı) uymak sizin sorumluluğunuzdadır.",
        ],
      },
      {
        heading: "Kabul edilemeyen kullanım",
        paragraphs: ["Hizmet şu amaçlarla kullanılamaz:"],
        list: [
          "İzinsiz ticari ileti (spam) göndermek ya da 6563 sayılı Kanun'a aykırı ileti göndermek",
          "Hukuka aykırı içerik barındırmak ya da yaymak",
          "Hizmetin güvenliğini ya da başka müşterilerin hizmeti kullanmasını bozmaya çalışmak",
          "Hizmeti kopyalamak, tersine mühendislik yapmak ya da yeniden satmak",
        ],
      },
      {
        heading: "Hizmet düzeyi ve sorumluluk",
        paragraphs: [
          "Hizmeti kesintisiz ve hatasız sunmak için makul özeni gösteririz; ancak bakım, üçüncü taraf hizmetlerdeki (barındırma, mesajlaşma kanalları, ödeme) arızalar ve öngörülemeyen durumlar nedeniyle kesinti olabilir.",
          "LeadraCRM'in bu koşullardan doğan toplam sorumluluğu, olayın gerçekleştiği tarihten önceki 12 ayda müşterinin ödediği abonelik bedeliyle sınırlıdır. [SORUMLULUK SINIRI AVUKAT TARAFINDAN GÖZDEN GEÇİRİLMELİDİR]",
        ],
      },
      {
        heading: "Değişiklikler ve uygulanacak hukuk",
        paragraphs: [
          "Bu koşulları değiştirebiliriz; önemli değişiklikleri yürürlüğe girmeden en az 30 gün önce yöneticilere e-postayla bildiririz.",
          `Bu koşullara Türk hukuku uygulanır. Uyuşmazlıklarda [YETKİLİ MAHKEME / İCRA DAİRELERİ] yetkilidir. İletişim: ${MAIL}, ${ADDRESS}.`,
        ],
      },
    ],
  },
  {
    slug: "gizlilik",
    title: "Gizlilik ve KVKK aydınlatma metni",
    summary: "6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında: hangi verileri, neden, hangi hukuki sebeple işlediğimiz ve haklarınız.",
    sections: [
      {
        heading: "Veri sorumlusu",
        paragraphs: [
          `Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun (“KVKK”) 10. maddesi uyarınca, veri sorumlusu sıfatıyla ${COMPANY} (MERSİS: [MERSİS NO], adres: ${ADDRESS}) tarafından hazırlanmıştır.`,
          "Bu metin LeadraCRM'e abone olan işletmelerin çalışanlarının (kullanıcıların) ve web sitemizi ziyaret edenlerin verilerini kapsar. Müşterilerimizin LeadraCRM'e kaydettiği kendi müşterilerinin verileri bakımından veri sorumlusu müşterimizdir; LeadraCRM bu verileri veri işleyen olarak, müşterinin talimatıyla işler.",
        ],
      },
      {
        heading: "İşlenen kişisel veriler",
        paragraphs: ["Hizmeti kullanırken şu veriler işlenir:"],
        list: [
          "Kimlik ve iletişim: ad soyad, e-posta adresi",
          "Hesap güvenliği: şifrenin geri döndürülemez özeti (şifrenin kendisi saklanmaz), oturum kayıtları, IP adresi",
          "Müşteri işlem: çalışma alanı adı, abonelik ve fatura bilgileri (kart bilgileri ödeme sağlayıcısında kalır)",
          "Kullanım: hangi kayıtta hangi işlemin yapıldığına dair işlem geçmişi",
        ],
      },
      {
        heading: "İşleme amaçları ve hukuki sebepler",
        paragraphs: [
          "Veriler; hesabın açılması ve hizmetin sunulması, güvenliğin sağlanması, faturalandırma, destek taleplerinin yanıtlanması ve yasal yükümlülüklerin yerine getirilmesi amaçlarıyla işlenir.",
          "Hukuki sebepler: sözleşmenin kurulması ve ifası (KVKK m. 5/2-c), hukuki yükümlülüğün yerine getirilmesi (m. 5/2-ç), meşru menfaat (m. 5/2-f; ör. güvenlik kayıtları). Pazarlama iletileri yalnız açık rızanızla gönderilir.",
        ],
      },
      {
        heading: "Aktarım",
        paragraphs: [
          "Veriler; barındırma ([BARINDIRMA SAĞLAYICISI], [SUNUCU KONUMU]), e-posta gönderimi ([E-POSTA SAĞLAYICISI]) ve ödeme ([ÖDEME SAĞLAYICISI]) hizmet sağlayıcılarımıza, yalnız hizmetin gerektirdiği ölçüde aktarılır. Sunucular yurt dışındaysa aktarım KVKK m. 9'daki şartlara uygun olarak yapılır. [YURT DIŞI AKTARIM DAYANAĞI AVUKAT TARAFINDAN BELİRLENMELİDİR]",
          "Yetkili kamu kurumlarının hukuka uygun talepleri dışında veriler üçüncü kişilerle paylaşılmaz, satılmaz.",
        ],
      },
      {
        heading: "Saklama süresi",
        paragraphs: [
          "Hesap verileri abonelik sürdükçe saklanır. Abonelik bittikten [SAKLAMA SÜRESİ] gün sonra çalışma alanı verileri silinir; yasal saklama süresi olan fatura kayıtları ilgili mevzuatta öngörülen süre boyunca tutulur.",
        ],
      },
      {
        heading: "Haklarınız",
        paragraphs: ["KVKK m. 11 uyarınca; verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi isteme, amacını öğrenme, aktarıldığı kişileri bilme, eksik ya da yanlışsa düzeltilmesini, şartları varsa silinmesini isteme, itiraz etme ve zararın giderilmesini talep etme haklarına sahipsiniz."],
        list: [
          `Başvurularınızı ${KVKK_MAIL} adresine kayıtlı e-posta adresinizden ya da ${ADDRESS} adresine yazılı olarak iletebilirsiniz.`,
          "Başvurular en geç 30 gün içinde ücretsiz olarak yanıtlanır.",
        ],
      },
    ],
  },
  {
    slug: "cerezler",
    title: "Çerez politikası",
    summary: "LeadraCRM yalnız oturum için gerekli çerezleri kullanır; reklam ve izleme çerezi yoktur.",
    sections: [
      {
        heading: "Kullandığımız çerezler",
        paragraphs: ["LeadraCRM yalnız hizmetin çalışması için zorunlu çerezleri kullanır. Reklam, ölçüm ya da üçüncü taraf izleme çerezi kullanılmaz; bu yüzden çerez izni istenmez."],
        list: [
          "leadra_session: oturumunuzu açık tutar. Rastgele bir değerdir; sunucuda yalnız özeti saklanır ve tarayıcıdaki betikler okuyamaz (http-only). Süresi 30 gündür ve kullandıkça uzar; çıkış yapınca silinir.",
        ],
      },
      {
        heading: "Site sohbet düğmesi ve web formu",
        paragraphs: [
          "Müşterilerimizin sitelerine eklenen sohbet düğmesi, ziyaretçinin konuşmasını sürdürebilmek için ziyaretçinin tarayıcısında rastgele bir kimlik saklar (yerel depolama). Bu kimlik ziyaretçiyi başka sitelerde izlemek için kullanılmaz. Web formu çerez kullanmaz.",
          "Bu araçları sitesine ekleyen müşterimiz, kendi sitesinin çerez ve gizlilik metninde bunu ziyaretçilerine bildirmekle yükümlüdür.",
        ],
      },
      {
        heading: "Çerezleri yönetme",
        paragraphs: ["Tarayıcınızın ayarlarından çerezleri silebilir ya da engelleyebilirsiniz; oturum çerezi engellenirse LeadraCRM'e giriş yapılamaz."],
      },
    ],
  },
];

export const LEGAL_DRAFT_NOTICE =
  "Bu sayfa bir taslaktır ve hukuki görüş değildir. Köşeli parantez içindeki yer tutucular doldurulup metin bir avukata inceletilmeden yayınlanmamalıdır.";
