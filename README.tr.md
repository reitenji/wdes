# WDES

**Kullandığın kod asistanıyla web arayüzleri tasarla.** Aynı sorun için farklı düzenleri karşılaştır, beğendiğin seçeneği sayfanın üzerinde geliştir ve sonucu telefonla masaüstünde doğrula.

[Demoyu dene](https://reitenji.github.io/wdes/#tr) · [Kurulum](#kurulum) · [English](README.md) · [Destek](https://github.com/reitenji/wdes/issues) · [MIT lisansı](LICENSE) · [Değişiklikler](CHANGELOG.md)

[![WDES sefer panosu, Bern treninin 5. perondan 9. perona alındığını gösteriyor](docs/wdes-review-tr.png)](https://reitenji.github.io/wdes/#tr)

Hangi trenin peronu değişti? **İlk hâli** ile **Pano** görünümlerini karşılaştır. [Serginin](https://reitenji.github.io/wdes/?example=exhibition#tr) son giriş saatini veya [ödemelerden sonra kalan tutarı](https://reitenji.github.io/wdes/?example=cash-flow#tr) bul. Telefon genişliğini dene ve seçtiğin tasarımın talebini kopyala. Demodaki veriler kurgusal. [Tek HTML dosyasını](plugins/wdes/skills/wdes/assets/preview.html) indirip çevrimdışı da açabilirsin.

## Gerçek verilerle dene

HTML dosyalarını indirip aç. Fotoğraf ve taramalar doğrudan kamuya açık kaynaklardan yüklenir. Her iki örnekte de İngilizce ve Türkçe arasında geçiş yapabilirsin.

- [İstanbul vapurları](plugins/wdes/skills/wdes/assets/studies/vapur.html) · Karaköy’den Kadıköy’e 20:40 sonrasında yolcu alan ilk seferi bul. Tarife sabit bir kayıttır. Güncel değişiklikler için işletmenin sayfasına bak.
- [Hokusai baskıları](plugins/wdes/skills/wdes/assets/studies/hokusai.html) · Büyük Dalga’nın iki baskısını karşılaştır, bir ayrıntıyı büyüt ve seçtiğin baskının The Met kaydını aç.

## Hızlı kurulum

Proje klasöründe [Skills CLI](https://github.com/vercel-labs/skills) ile kur. Claude Code veya Cursor için `codex` yerine `claude-code` ya da `cursor` yaz.

```sh
npx skills add reitenji/wdes --skill wdes --agent codex
```

Yeni bir sohbette amacını kendi sözcüklerinle anlatabilirsin.

| Ne yapmak istiyorsun? | Örnek istek |
|---|---|
| Önce görmek | WDES ile rezervasyon sayfam için iki düzen göster. Mobilde toplam ücret görünsün. Dosyalara dokunmadan önizleme hazırla. |
| Eleştiri almak | WDES ile ödeme adımını incele. Kargo ücretini nerede gözden kaçırabilirim? Ekranda göster. |
| Birlikte düzenlemek | WDES Live ile http://localhost:5173 sayfamı aç. Bölümü ben seçeyim, sen iki farklı yerleşim öner. |
| Uygulamak | Seçtiğim tasarımı mevcut bileşenlerimize uygula. Klavyeyle ödeme akışını doğrula. |

[Önizleme](plugins/wdes/skills/wdes/references/workflows/PREVIEW.md) için asistan Node.js 20 veya üzeriyle tek bir HTML dosyası oluşturur. Ek paket gerekmez. Tasarımlar arasında geçiş yapabilir, seçtiğini düzenletmek için talebi kopyalayabilirsin. Dosya kendiliğinden gönderilmez.

WDES Türkçe taleplerine Türkçe yanıt verir. Studio, Live’ın örnek dergi sayfası ve görsel karşılaştırma raporu varsayılan olarak İngilizcedir. Türkçe örnekler için `--lang tr` kullan.

## İlk tasarımını dene

![WDES Studio içinde göl evi rezervasyonunun gün ve saat seçimi, renkleri ve tasarım yönleri](docs/wdes-studio.png)

Codex'te `$wdes Göl evimizin fotoğraflarıyla rezervasyon sayfasını tasarla. Misafirler tekneyle geliyor. Üç yaklaşım göster ve sefer olmayan bir günü dene.` yaz.

Kapsamlı bir tasarımda asistan [üç farklı fikir geliştirir](plugins/wdes/skills/wdes/references/workflows/DIRECTION.md#develop-three-directions), telefonda ve masaüstünde inceler, en iyi fikrin zayıf kalan yanını düzeltir. Live’da “İlk tasarımın düzenini koru, üçüncünün kadrajını kullan” diyebilirsin. Live ve çevrimdışı önizleme için [yerel fotoğrafları](plugins/wdes/skills/wdes/references/workflows/PREVIEW.md#use-local-images) seçebilirsin.

[Tek bir bölüm](plugins/wdes/skills/wdes/references/workflows/DIRECTION.md#choose-the-scope) için `$wdes Sadece tarih seçimini yeniden tasarla. Hangi günler tekne seferi olduğunu görebileyim.` yazabilirsin. Asistan takvimi açıkken ve tarih seçildikten sonra sayfa içinde kontrol eder. Sayfanın geri kalanını korur.

Studio bir referans arşividir. 16 ürün türündeki örnekleri farklı yerleşim, renk ve boşluklarla inceleyebilirsin.

Terminalde çalışıyorsan [kurulumdan](#kurulum) sonra şu komutla başla.

```sh
wdes-native studio "Göl evi rezervasyonu" --lang tr --out ornek
```

Tarayıcıda `ornek/index.html` dosyasını aç. 9 Haziran'ı seçip dolu günden ilk uygun sefere geç. Eski saatin silindiğini ve yeni bir saat seçilene kadar onayın kapalı kaldığını kontrol et. Bu yerel örnek gerçek rezervasyon yapmaz.

`$wdes plan Mobil rezervasyon ekranını oda sayfamızı örnek alarak tasarla. Seçtiği gün doluysa misafirin nasıl ilerleyeceğini göster.` Asistan [örneği inceler](plugins/wdes/skills/wdes/references/commands/reference.md#research-the-open-decision), hangi ayrıntıyı neden koruyacağını anlatır ve sonucu nasıl sınayacağını belirtir. Studio'da **Yerleşim**, **Karakter** ve **Kontrol** bölümlerinde birer soru görürsün. Üçü de `DESIGN.md` dosyasında ve komut çıktısının `research` alanında yer alır. Harici hesap gerekmez.

**Dışa aktar** menüsünden CSS değişkenlerini, tasarım notlarını ve `system.json` dosyasını indir. Başlangıç dosyaları da `ornek` klasöründe bulunur. Seçilen tasarımı mevcut bir yerel HTML sayfasında denemek için `wdes-native refine --page index.html --system ornek/system.json --out deneme` çalıştır. Tarayıcıda seçimleri değiştirdiysen indirdiğin JSON yolunu kullan. Kaynak dosyaya yazmak için ayrıca `--apply` gerekir.

[Ürün rehberleri ve kullanım](plugins/wdes/skills/wdes/references/workflows/STUDIO.md) · [Çevrimdışı Studio ve skill paketlerinin yer aldığı başarılı çalıştırmalar](https://github.com/reitenji/wdes/actions/workflows/validate.yml)

## Tasarım kararlarını WDES'e bırak

Codex’te sayfayı ve amacı belirt.

```text
$wdes polish index.html
Sayfanın görsel kimliğini güçlendir. Metinleri, çizimleri ve işlevleri koru.
Mobil ve masaüstü düzenini iyileştir, sonucu tarayıcıda doğrula.
```

WDES önce sayfaya karakterini veren ilişkiyi bulur. Bir dergide başlığın iki satırı arasındaki vurgu, sefer panosunda ise saatlerin hizası önemli olabilir. İki düzeni gerçek içerikle dener. Biri kimliği daha iyi koruyor, diğeri kullanımı kolaylaştırıyorsa güçlü yanlarını üçüncü bir düzende birleştirir. Düzenleme istediğinde seçtiği çözümü kaynağa uygular ve tekrar kontrol eder.

Codex [tasarım akışını](plugins/wdes/skills/wdes/references/workflows/DIRECTION.md) gerçek ekran görüntüleri üzerinden yürütür. WDES 4 ayrıca statik HTML'de tasarım seçenekleri üretir, ölçer ve açıkça istendiğinde kaynağa uygular.

## WDES 4 ile dene

Kurulumdan sonra güvendiğin yerel bir projede çalış. Aşağıdaki komutlar için Node.js, tarayıcı kullananlar için ayrıca Playwright ve Chromium gerekir. Her rapor için yeni bir çıktı yolu kullan.

```sh
wdes-native identity --project . --sector dergi --audience "mobil okuyucular"
wdes-native refine --page index.html --action "#abone" --sector dergi --out deneme
```

`#abone` yerine sayfandaki ana işlemi seç. Önce `deneme/blind.html` ile seçeneklere isimsiz bak, sonra `deneme/index.html` ile ölçümleri incele. Üç seçenek, birleşik düzen ve gerekirse bir düzeltme denenir. Metin büyütme, yatay taşma, görünürlük ve satır sonları 320, 390, 768 ve 1280 pikselde sınanır. Başarılı ölçümler estetik kaliteyi garanti etmez.

```sh
wdes-native refine --page index.html --action "#abone" --sector dergi --out uygulama --apply
wdes-native refine --page index.html --undo
```

[Otomatik uygulama ve geri alma](plugins/wdes/skills/wdes/references/workflows/REFINE.md) yalnızca tek bir açık `</head>` etiketi olan statik UTF-8 HTML dosyasında çalışır. Kaydedilen sayfa yeniden ölçülür. Arada düzenlenen bir dosyanın üzerine geri alma işlemi yazmaz. React ve benzeri projelerde Codex seçilen görünümü ilgili bileşene taşır.

| Amaç | Başlangıç komutu |
|---|---|
| [Live'da CSS farkını incele, onayla veya geri al](plugins/wdes/skills/wdes/references/workflows/LIVE.md) | `wdes-native live --url index.html --edit` veya `--undo` |
| [Proje tercihini kaydet](plugins/wdes/skills/wdes/references/workflows/MEMORY.md) | `wdes-native preferences --vote identity:editorial` |
| [Giriş, etkileşim ve yükleme hareketleri üret](plugins/wdes/skills/wdes/references/workflows/REFINE.md#motion) | `wdes-native motion --motion calm --out feedback.css` |
| [Tıklama, klavye ve sonuç kontrolünü dene](plugins/wdes/skills/wdes/references/workflows/JOURNEY.md) | `wdes-native journey --page index.html --flow task.json --out task.html` |
| [Birden fazla sayfadaki bileşenleri karşılaştır](plugins/wdes/skills/wdes/references/workflows/CONSISTENCY.md) | `wdes-native consistency --page index.html --page detail.html --out drift.html` |
| [Figma, PNG veya HTML ile farkı ölç](plugins/wdes/skills/wdes/references/workflows/VISUAL.md) | `wdes-native visual --lang tr --page index.html --reference frame.png --viewport 390x844 --out fark` |

Tercihleri görmek için `wdes-native preferences`, silmek için `wdes-native preferences --reset` çalıştır. Yalnızca açıkça verilen oyların sayısı projedeki `.wdes/preferences.json` dosyasına kaydedilir. Figma bağlantısı için `--reference frame.png` yerine `--figma "<kare bağlantısı>"` ve ortamda `FIGMA_TOKEN` kullan. Erişim anahtarını dosyalara ekleme.

Bu depoda [Visual review](.github/workflows/visual.yml) her PR için iki örnek ekranın taban ve önerilen sürümlerini iki genişlikte karşılaştırır. Değişen piksel sayıları iş özetinde, görseller ve HTML raporları `visual-review` arşivindedir. Kendi projen için sayfa yollarını güncelle.

## Görsel eleştiri

`$wdes critique` ile önce kullanıcının neyi fark etmesi ve hangi iki bilgiyi ilişkilendirmesi gerektiğini belirt. Örneğin “Peronu değişen treni bulmak istiyorum. Saatleri karşılaştırmayı zorlaştırmadan değişikliği nasıl belirginleştiririz?” WDES [görsel eleştiri kılavuzunu](plugins/wdes/skills/wdes/references/workflows/CRITIQUE.md) kullanarak hiyerarşi, tipografi, boşluk ve yoğunluk, renk, tekrar ve kompozisyonu bu göreve göre değerlendirir.

Bu kaynak kopyasından derlenen CLI ile [örnek panoyu](examples/departures.html) depo kökünden inceleyebilirsin. Node.js, Playwright ve Chromium gerekir.

```sh
wdes-native critique --page examples/departures.html --intent scan \
  --lead '#change' --support '#time' --repeat '.platform' \
  --viewports 390x844,1280x800 --out ../kalkislar.html
```

`--intent` için karşılaştırmada `scan`, okumada `read`, karar verirken `choose` kullan. İlk fark edilmesi gereken öğeyi ve onunla ilişkili ikinci öğeyi tekil CSS seçicileriyle belirt. `--repeat` isteğe bağlıdır. HTML ve JSON çıktılarında ölçümler ile denenebilecek değişiklikler ayrıdır. Örneğin dört peron etiketinin zemininde uyarı metniyle aynı rengin kullanılması ölçülebilir. Bunun uyarıyı geri plana itip itmediğini görmek için olağan etiketlerde nötr zemin dene ve peronları karşılaştırmanın hâlâ kolay olup olmadığına bak. Bu öneri denetim sonucunu etkilemez.

### Mevcut ürünle uyum

Var olan bir ekranı iyileştirirken WDES önce kullanıcının değerlendirdiği sürümü bulur ve aynı işi yapan bir ürün bileşenini inceler. Öneriyi sunmadan önce değişikliği komşularıyla ve tüm ekranla birlikte değerlendirir. Yalnızca tasarım incelemesi istendiğinde kaynak dosyaları değiştirmez.

Yerel bir örnekle karşılaştırmak için aynı sayfada `--peer` kullan. Ayrı bir sayfada `--baseline once.html` ile aynı seçiciyi, gerekirse `--peer` ile o sayfadaki farklı bir seçiciyi belirt. Örneğin aşağıdaki komut, peronu değişen trenin saatini komşu trenin saatiyle karşılaştırır.

```sh
wdes-native critique --page examples/departures.html --intent scan \
  --lead '#time' --support '#change' --peer 'li:first-child time' --out ../saatler.html
```

Örnek seçimini işlev ve durum belirler. Araç seçilen öğelerdeki stil farklarını, fare üzerlerine geldiğinde değişen özellikleri ve olası ayırıcıları raporlar. Yan yana iki denetimde ayırıcı ile birlikte yeni bir dolgu belirirse seçili öğenin yanında geçişi gözle kontrol et. Dar ekranda dokunmayı kolaylaştıran bir boşluk farkı korunabilir. Araç animasyonun ara karelerini veya kullanıcının neye dikkat ettiğini ölçmez. Ayrıntılar için [ürünle uyum kontrolüne](plugins/wdes/skills/wdes/references/workflows/CRITIQUE.md#check-product-fit) bak.

## Kurulum

Her istemci için tek kurulum yolunu seç. [Taşınabilir skill](docs/STANDALONE.md) veya yukarıdaki Skills CLI kurulumu da çalışır.

**Codex eklentisi**

```sh
codex plugin marketplace add reitenji/wdes --ref main
codex plugin add wdes@wdes-marketplace
codex plugin list --marketplace wdes-marketplace
```

**Claude Code eklentisi**

```sh
claude plugin marketplace add reitenji/wdes
claude plugin install wdes@wdes-marketplace
```

Yeni oturum aç. Codex’te `$wdes preview demo`, Claude Code eklentisinde `/wdes:wdes preview demo` yaz.

**Rust olmadan Live**

Node.js 20 veya üzeri, Playwright ve yerel bir Chromium tarayıcısı gerekir. Başlatıcı, yaygın konumlara kurulmuş Chrome’u bulur. Skills CLI ile Codex kurulumu yaptıysan proje klasöründe şu komutları çalıştırabilirsin.

```sh
node .agents/skills/wdes/scripts/wdes.cjs doctor
node .agents/skills/wdes/scripts/wdes.cjs live --demo --lang tr
```

Kendi sayfan için `--demo --lang tr` yerine `--url index.html` veya `--url http://localhost:5173` kullan. Yalnızca güvendiğin yerel projeleri test verisiyle aç. Tarayıcı profili ayrıdır, ancak uygulaman kendi sunucusuyla iletişime geçebilir.

**İsteğe bağlı komut satırı aracı**

Studio, otomatik denetimler, ekran görüntüsü karşılaştırması ve onaylı dosya düzenlemeleri için Git ve güncel Rust araç zinciriyle CLI’ı kur.

```sh
cargo install --locked --git https://github.com/reitenji/wdes --branch main wdes-native
wdes-native --version
```

<details>
<summary>Yerel kopyadan kurulum ve tarayıcı gereksinimleri</summary>

Depo kökünde `cargo install --locked --path plugins/wdes/skills/wdes/native` çalıştır. Yerel eklentiyi denemek için marketplace komutunda `reitenji/wdes --ref main` yerine depo klasörünün tam yolunu ver. Katalog, rehberler, demo ve tarayıcı bağlantısı derleme sırasında uygulamaya eklenir. Yeni sürüme geçerken CLI’ı da güncelle.

`doctor` çıktısında `"playwright":false` görüyorsan terminalde veya PowerShell’de şu komutu bir kez çalıştır. Her iki Live başlatıcısı bu kurulumu tüm projelerde bulur. Projenin bağımlılıkları ve kilit dosyası değişmez.

```sh
npm install --prefix "$HOME/.wdes/tools" --no-save --package-lock=false --ignore-scripts playwright@1.56.0
```

`doctor` komutunu tekrar çalıştır. Tarayıcı bulunamazsa `WDES_CHROMIUM` değişkenine Chrome veya Edge’in tam çalıştırılabilir dosya yolunu ver. Ortak kurulum için Chromium indirmek istersen `node "$HOME/.wdes/tools/node_modules/playwright/cli.js" install chromium` çalıştır. Projedeki Playwright veya `NODE_PATH` ile belirttiğin kurulum önceliklidir. Diğer tarayıcı kontrolleri ve PostCSS için [denetim kılavuzuna](plugins/wdes/skills/wdes/references/workflows/ENGINE.md) bak.

</details>

## Canlı deneme

![WDES Live ile Dizgi dergisinin başlığı için üç seçeneğin karşılaştırılması](docs/wdes-live.png)

Codex’te **`$wdes live demo`** yaz veya terminalde `wdes-native live --demo --lang tr` çalıştır. Dergi sayfası başlık seçili olarak açılır.

1. **Tools** menüsünde **Type**, **Layout** veya **Color** sekmesini aç. Her biri seçilen öğenin stiline göre üç seçenek sunar.
2. Bir seçeneğe tıkla. Araçlar seçimi kapatıyorsa panel küçülür. Sağ ve sol oklarla diğerlerini karşılaştır. **Original** veya Esc ilk stile döner.
3. **Choose** tercihini oturuma iletir. Projede kalıcı değişiklik istiyorsan Codex’e seçimi hangi bileşene uygulayacağını söyle.

Birden fazla öğenin sırasını ve ilişkisini değiştirmek için **Concept** seç. Asistan HTML ve CSS ile ayrı bir düzen önizler. **Phone** ve **Fit** ile farklı genişlikleri karşılaştır. **Original** veya Esc ile sayfaya geri dön. Bu önizleme betik çalıştıramaz ve kaynak dosyaya yazamaz.

Asistanın önerdiği tasarımı **Choose** ile seçtikten sonra **Copy request** ile uygulama isteğini kopyalayıp aynı sohbete gönder. İstek seçtiğin tasarımı belirtir ve asistandan sonucu telefonda ve masaüstünde doğrulamasını ister. Kopyalama dosyaları değiştirmez.

Kendi sayfanda **Pick** ile bir öğe seç. Örneğin butonu seçtikten sonra **Parent** ile kartın tamamına geçebilirsin. Çubuktan **Critique** seçerek değerlendirme isteyebilirsin. Tasarım için isteğini yaz, yönünü ve kaç öneri istediğini seçip Enter’a bas. Öneriler arasında oklarla gez. **Working** sırasında düzenleme kontrolleri kilitlenir. Kartı seçtiğinde başlık, açıklama ve butonu birlikte karşılaştırabilirsin. Paneli küçültünce önizleme açık kalır.

```text
$wdes live layout http://localhost:5173
Kartların arasındaki boşlukları karşılaştıralım.

$wdes generate http://localhost:5173 Ödeme formunda sonraki adımı belirginleştir.
```

Önizleme açıkken örneğin “Başlığın yerini koru, fiyatı okumayı kolaylaştır” yazıp Enter’a bas. Asistan seçili tasarımı ve son konuşmayı dikkate alır. **Previous** ile bir önceki hâli karşılaştır. **Tools** altında elle düzenleme araçları ve asistansız çalışan yerel öneriler bulunur. [Live kılavuzunda](plugins/wdes/skills/wdes/references/workflows/LIVE.md#generate-for-a-selection) oturumun nasıl çalıştığını görebilirsin.

**Connect AI** ile açık Live oturumunu kullandığın asistana bağlayabilirsin. **Copy** ile komutu kopyala ve aynı yerel projede WDES’in yüklü olduğu sohbete yapıştır. Panelde asistanının adı göründüğünde isteğini yazıp Enter’a bas. Bağlantı kesilirse aynı komutla bekleyen son isteğe dönebilirsin. Ek API anahtarı gerekmez.

**Whole page** ile tasarımı tüm sayfaya uygulayabilirsin. Örneğin `$wdes generate http://localhost:5173 Sayfanın tamamını yolcunun değişen peronu hızla bulacağı şekilde tasarla` yaz. Asistan `live-poll --view` ile tek bir öğeyi düzenlerken bile sayfanın tamamının ekran görüntüsünü inceleyebilir. Panel ve giriş alanları gizlenir. Sayfadaki diğer bilgiler görünebileceği için test verisi kullan.

```sh
wdes-native live --url http://localhost:5173 --focus design
wdes-native live --url http://localhost:5173 --focus typeset --selector h1
wdes-native live --demo --lang tr --focus wrap
wdes-native live --project . --url index.html --once
```

Canlı panel olası erişilebilir ad, hedef boyutu, alternatif metin ve yatay taşma sorunlarını gösterir. 12 pikselin altındaki metinleri ve tek sözcükle biten kısa son satırları ayrıca incelemeni önerir. `--once` çıktısında bu öneriler `advice` alanındadır. Kapsamlı inceleme için [denetim](#denetim) çalıştır.

**Line widths** ile seçtiğin metnin satırlarını karşılaştır. WDES her satırın kaç karakterden oluştuğunu, genişliğini ve metin alanının yüzde kaçını doldurduğunu gösterir. Büyük başlangıç harfleri ve CSS ile eklenen içerik ölçüme dahil olmayabilir. Karmaşık veya uzun metinlerde ayrıntılı ölçüm atlanır.

## Karşılaştırma

Taşınabilir pakette `node .agents/skills/wdes/scripts/wdes.cjs direction --brief "rezervasyon için saat seç"` ile çevrimdışı örnek ara. Tasarım seçimi sende kalır. [Live tarayıcı kurulumuyla](plugins/wdes/skills/wdes/references/workflows/LIVE.md#open-a-session) güvendiğin yerel bir sayfayı denemek için `node .agents/skills/wdes/scripts/wdes.cjs refine --page index.html --action "#reserve" --out trial` çalıştır. Sayfada bulunan bir işlem ve yeni bir çıktı klasörü seç. Bu komut yalnızca önizleme üretir.

İlk izlenimi ölçmek için `compare --blind` komutuna `--first-screen` ekle. Değerlendiren kişi kaydırmadan görünen alanı, araç adı gizlenmiş olarak görür. Bu seçeneği kullanmazsan sayfanın tamamı görüntülenir. İnsan tercihlerini ve model yorumlarını ayrı değerlendir.

[Akış testinde](plugins/wdes/skills/wdes/references/workflows/JOURNEY.md#check-what-stays-in-view) `expect_visible`, öğenin sayfada görünür biçimde oluşturulduğunu kontrol eder. Seçimin sonucunu kaydırmadan ve başka bir öğe tarafından örtülmeden görmek gerekiyorsa ilgili adımdan hemen sonra `expect_in_view` kullan.

**İsimleri gizleyerek oy vermek için** iki ile dört yerel sayfayı aynı ekran boyutlarında hazırla. İlk ekran ve tam sayfa oylarını ayrı turlarda topla. İki seçenekli kayıtlarda görünüm bilgisi bulunmaz. Her değerlendiren aynı HTML dosyasını kendi tarayıcısında açsın. Seçeneklerin sırası rastgele belirlenir. Tipografi, görsel karakter, ana görevin anlaşılırlığı ve genel tercih ayrı ayrı oylanır. İsimleri açtıktan sonra değiştirdiğin oylar ilk turdan ayrı tutulur.

```sh
wdes-native compare --project . --page once.html --page sonra.html --label Önce --label Sonra --blind --viewports 390x844,1280x780 --out ../tur.html
wdes-native feedback oy1.json oy2.json --out ../tercihler.html
```

İkinci komut, aynı turdan indirilen iki JSON dosyasını örnek olarak kullanır. Aynı kaydın kopyaları bir kez sayılır. Eşitlikler ve atlanan ölçütler ayrı gösterilir. İsimler HTML kaynağında bulunabilir. Dosya sayısından kaç farklı kişinin oy verdiği anlaşılamaz. İnsan ve yapay zekâ oylarını ayrı dosya gruplarıyla değerlendir. [Değerlendirme kılavuzu](plugins/wdes/skills/wdes/references/workflows/FEEDBACK.md)

Codex’te `$wdes compare once.html sonra.html` yaz. Aynı sayfanın iki sürümüne yan yana bakabilir veya sürgüyü hareket ettirerek aralarındaki farkları görebilirsin. Ekran boyutunu değiştirdiğinde iki taraf da aynı ölçüye geçer.

Terminalde ilk paragrafın kaç satır tuttuğunu ve nerede başladığını karşılaştırmak için her sayfada tek bir öğe seçen bir CSS seçici kullan.

```sh
wdes-native compare --page once.html --page sonra.html --label Önce --label Sonra --selector "article p:first-of-type" --viewports 390x844,940x920,941x920,1280x780 --out inceleme.html
```

Dizgi örneğinde ekran 940 pikselden 941 piksele çıkınca ilk paragrafın genişliği 400 pikselden 274 piksele düşüyordu. Yatay taşma olmadığı için bunu yalnızca taşma kontrolüyle yakalamak mümkün değildi. Yeni düzen bu iki genişlikte 408 ve 409 piksel ölçüldü.

Başlıkla birlikte sonraki önemli öğeyi de izlemek için `--anchor` ekle. Örneğin bir etkinlik sayfasında başlığın satır sayısı ve bilet düğmesinin üst konumu ilk sayfaya göre karşılaştırılır. İki seçicinin de her sürümde farklı birer öğeyi bulması gerekir.

```sh
wdes-native compare --page once.html --page sonra.html --selector h1 --anchor "#bilet" --out afis.html
wdes-native compare --page once.html --page sonra.html --selector ".ozet" --wraps --anchor "#bilet" --out satirlar.html
wdes-native compare --page once.html --page sonra.html --selector h1 --anchor "#bilet" --text-stress --viewports 320x700,768x900 --out okunabilirlik.html
```

**Satır sonlarını karşılaştırmak için** `$wdes live wrap` komutunu kullan. Wrap sekmesinde Natural, Pretty ve Balance seçenekleri aynı metni, boyutu ve sütun genişliğini korur. Son satırı ve birlikte okunması gereken kelimeleri gözle kontrol et. Kısa satırlarda veya sabit satır sonlarında üç görünüm aynı olabilir.

`--wraps` ile her ekran görüntüsü alındıktan sonra üç seçenek sırayla ölçülür. Raporun inceleme notlarında satır doluluklarını ve varsa sonraki öğenin konumunu görebilirsin. Deneme bittiğinde sayfanın özgün stili geri gelir.

**Metin büyüdüğünde ne oluyor?** `--text-stress` önce kök yazı boyutunu %200 yapar, ardından özgün boyutta metin aralıklarını genişletir. İki denemenin yatay taşma miktarı raporda ayrı görünür. `--selector` ve `--anchor` eklersen seçili metnin ve sonraki öğenin boyutunu, ekranda kalan yüzdesini ve olası kırpılmayı da inceleyebilirsin. Ekran görüntüleri ilk düzeni gösterir. Sabit piksel boyutlu yazılar büyümeyebilir. Tarayıcı yakınlaştırmasını ayrıca dene.

[Karşılaştırma kılavuzu](plugins/wdes/skills/wdes/references/workflows/COMPARE.md) 2–4 yerel sayfa ve en fazla 8 ekran boyutu destekleyen komutu açıklar. Çevrimdışı HTML raporu tüm sayfanın görüntüsünü içerir. Paylaşmadan önce kişisel verileri kontrol et. Her çalıştırmada yeni bir dosya adı kullan.

## Tasarım komutları

`$wdes` menüyü açar. Komutu doğrudan yazabilir veya yapmak istediğin değişikliği tarif edebilirsin. Örneğin “Başlığı daha rahat okunur yap” isteğini `typeset`, “Başlık ne yaptığımızı daha iyi anlatsın” isteğini `clarify` karşılar.

| Komut | Örnek istek |
|---|---|
| [`$wdes reference`](plugins/wdes/skills/wdes/references/commands/reference.md) | Referanstaki başlık ve metin ilişkisini mevcut tipografiyle nasıl kurabiliriz? |
| [`$wdes typeset`](plugins/wdes/skills/wdes/references/commands/typeset.md) | Makale başlıklarının ağırlığını ve satır aralığını düzenle. |
| [`$wdes layout`](plugins/wdes/skills/wdes/references/commands/layout.md) | Ayarlar formundaki hizaları ve grup boşluklarını düzelt. |
| [`$wdes colorize`](plugins/wdes/skills/wdes/references/commands/colorize.md) | Seçili sekmeyi mevcut paletle belirginleştir. |
| [`$wdes clarify`](plugins/wdes/skills/wdes/references/commands/clarify.md) | Ödeme hatasında kullanıcının ne yapacağını açıkla. |
| [`$wdes adapt`](plugins/wdes/skills/wdes/references/commands/adapt.md) | Filtreleri dar ekran ve dokunmatik kullanım için uyarla. |
| [`$wdes animate`](plugins/wdes/skills/wdes/references/commands/animate.md) | Menünün açılışına azaltılmış hareket tercihini gözeten bir geçiş ekle. |
| [`$wdes harden`](plugins/wdes/skills/wdes/references/commands/harden.md) | Listeyi boş veri, hata ve uzun çevirilerle sınayıp düzelt. |
| [`$wdes optimize`](plugins/wdes/skills/wdes/references/commands/optimize.md) | Arama alanındaki yazma gecikmesini ölç ve azalt. |
| [`$wdes polish`](plugins/wdes/skills/wdes/references/commands/polish.md) | Yayından önce buton durumlarını ve görsel tutarlılığı iyileştir. |
| [`$wdes simplify`](plugins/wdes/skills/wdes/references/commands/simplify.md) | Kayıt akışını gerekli seçenekleri koruyarak sadeleştir. |
| [`$wdes bolder`](plugins/wdes/skills/wdes/references/commands/bolder.md) | Ana sayfada ürünün ayırt edici özelliğini öne çıkar. |
| [`$wdes quieter`](plugins/wdes/skills/wdes/references/commands/quieter.md) | Birbiriyle yarışan vurgu renklerini azalt. |
| [`$wdes onboard`](plugins/wdes/skills/wdes/references/commands/onboard.md) | Boş çalışma alanından ilk belgeye geçişi tasarla. |
| [`$wdes extract`](plugins/wdes/skills/wdes/references/commands/extract.md) | Tekrarlayan alanları ortak bir bileşene taşı. |
| [`$wdes delight`](plugins/wdes/skills/wdes/references/commands/delight.md) | İlk yayının tamamlandığını küçük bir ayrıntıyla hissettir. |

`$wdes critique reference` ile bir ekran görüntüsü, video, bağlantı veya DESIGN.md paylaş. Örneğin “Bu örnekte istisnalar nasıl öne çıkıyor? Bizim listede satır yoğunluğunu ve durum renklerini koruyarak neyi deneyebiliriz?” WDES önce mevcut ekranı veya üzerinde anlaşılan önizlemeyi bulur. Aynı içerik ve düzen üzerinde yalnızca ilgili ayrıntıyı dener. Örnekte gözlediği ilişkiyi, projedeki karşılığını ve öneriyi hangi durumda reddedeceğini açıklar. `wdes-native guide reference` çevrimdışı kılavuzu gösterir. Referansı inceleme ve yorumlama işini ajan yapar.

Terminalde `wdes-native guide` komutları listeler. `wdes-native guide typeset` ilgili rehberi çevrimdışı açar.

## Denetim

```text
$wdes audit — Ayarlar ekranını 320 pikselde ve masaüstünde denetle.
Kaydetme işlemini klavyeyle doğrula. Bulguları ve çalışmayan kontrolleri göster.
```

Bir iş akışını belirli bir tasarım komutuyla birleştirebilirsin. Örneğin `$wdes critique layout` yerleşimi inceler, `$wdes fix layout` istenen kapsamda değişiklik yapar.

| İstek | WDES’in yaptığı iş |
|---|---|
| `init` | Projedeki bileşenleri, token’ları, talimatları ve testleri bulup profil önerir. |
| `plan` / `build` | Mevcut tasarım diline ve davranış sözleşmelerine göre planlar veya uygular. |
| `critique` | Ekranın görsel hiyerarşisini, kullanım akışını ve içeriğini somut örneklerle değerlendirir. |
| `audit` / `verify` | Seçilen sayfa veya değişiklik için kontrolleri çalıştırır, kanıtları ve eksikleri gösterir. |
| `fix` / `rule` | Onaylanan bulguları düzeltir veya katalogdan ilgili kuralı açıklar. |
| `live` | Yerel sayfayı tarayıcıda denetler, seçilen öğede geçici stil seçeneklerini gösterir. |
| `generate` | Adını verdiğin öğe için projeye özel alternatifleri tarayıcıda karşılaştırır. |

[İnceleme örnekleri](plugins/wdes/skills/wdes/references/workflows/REVIEW_PRINCIPLES.md) yedi ilkeyi somut kullanıcı görevleriyle eşleştirir. Örneğin sıkışık bir tabloda yanlış düğmeye basma riskini Fitts Yasası ile inceleyip tıklanabilir alanları ölçebilirsin.

### Örnek politika

Depo kökünde çalıştırılan bu örnek ayarlar sayfasının kaynak dosyası boyutunu ölçer. Diğer altı kontrolün kapsam dışı gerekçeleri sonuçta görünür.

```sh
wdes-native check-policy examples/minimal-policy.json
wdes-native audit --project . --policy examples/minimal-policy.json --out ../wdes-first-run
wdes-native assess ../wdes-first-run --policy examples/minimal-policy.json
wdes-native sarif ../wdes-first-run --policy examples/minimal-policy.json
```

Her çalıştırmada yeni bir çıktı klasörü kullan. Projeye özel politikayı `.wdes/policy.json` altında tutabilirsin. Tarayıcı, proje komutu, tasarım token’ı, görsel regresyon ve sürüm karşılaştırması örnekleri [denetim kılavuzunda](plugins/wdes/skills/wdes/references/workflows/ENGINE.md).

| Sonuç | Anlamı |
|---|---|
| `eligible_for_scoped_review` · 0 | Tanımlanan kapsamda yayın incelemesine geçilebilir. |
| `blocked` · 1 | Politika en az bir doğrulanmış bulguyu engelleyici saydı. |
| `insufficient_evidence` · 2 | Gerekli kontrol çalışamadı, kanıt eksik veya doğrulama başarısız. |

## Geliştirme ve doğrulama

Özellik dalları için PR hedefi `develop`, sürüm PR’ları için hedef `main` dalıdır. [Katkı ve dal kuralları](CONTRIBUTING.tr.md)

GitHub Actions her PR’da ve `develop` ile `main` güncellemelerinde Linux x64, macOS 26 Intel ve macOS 26 Apple Silicon üzerinde çalışır. Her mimaride Rust derlemesi, eklenti kurulumu, tarayıcı kontrolleri ve benchmark tamamlandığında zorunlu `validate` kontrolü geçer.

```sh
cargo test --locked --manifest-path plugins/wdes/skills/wdes/native/Cargo.toml
cargo run --release --locked --manifest-path plugins/wdes/skills/wdes/native/Cargo.toml --example smoke_plugin
wdes-native rules validate
```

Smoke testi geçici bir Codex ortamı oluşturur, marketplace’i ekler, eklentiyi kurar ve kurulu kopyadan örnek denetimi çalıştırır. GitHub Actions gerçek Chrome, axe-core ve SHA-256 ile sabitlenmiş Impeccable motorunda benchmark çalıştırır. Ham sonuçlar, ekran görüntüleri ve ölçümler Actions çıktısında yer alır. Ayrıntılar [benchmark kılavuzunda](benchmarks/README.md).

Mevcut bir hook zincirine isteğe bağlı olarak [staged politika denetimini](examples/pre-commit) ekleyebilirsin. Bu örnek, Git indeksine alınan politika dosyasını okur. Var olan hook ve proje ayarları kurulumun dışındadır.

## Sürüm ve kapsam

WDES 4.3.2, standart 1.0.0 ve kanıt biçimi 2 kullanır. Katalog kimlikleri ve v1 rapor biçimi korunur. `wdes-native rules validate-report` komutu raporun yapısını doğrular. Yayın kararı için `wdes-native assess` kanıt paketini yeniden değerlendirir. Görsel eleştiri, tasarım kararı, manuel erişilebilirlik incelemesi ve saha performansı ayrıca değerlendirilir.

[Değişiklikler](CHANGELOG.md) · [Mimari karar](docs/ADR-001.md) · [Araç seçimi](docs/ADAPTERS.md)

WDES [MIT lisansıyla](LICENSE) dağıtılır. [Haricî araçlar](docs/ADAPTERS.md) kendi lisanslarına tabidir.
