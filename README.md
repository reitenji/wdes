# WDES · Web Design Engineering Standard

A project-aware Codex plugin for designing, changing and reviewing web interfaces. It combines a 96-rule catalog with executable checks for project conventions, interactions, accessibility, responsive layout and performance.

**Plugin 3.1.0 · Standard 1.0.0 · Evidence format 2**

## 3.1 ile gelenler

Tek bir `$wdes` becerisiyle işe göre komut seçebilirsin. Örneğin `$wdes typeset` başlık ve gövde yazılarının okunabilirliğine, `$wdes clarify` ise metnin anlamına odaklanır. `$wdes live typeset` ile bir öğeyi tarayıcıda seçip tipografi seçeneklerini karşılaştırabilirsin. [Canlı kullanım](#canlı-kontrol)

## 3.0 ile gelenler

Kural sorguları, proje envanteri, denetim, kanıt doğrulama ve SARIF çıktısı tek bir Rust uygulamasında çalışıyor. 2.x sürümünde oluşturduğun kanıt paketlerini aynı politika dosyasıyla yeniden değerlendirebilirsin.

İnceleme rehberi, yedi tasarım ve mühendislik ilkesini WDES kurallarıyla eşleştiriyor. Örneğin sıkışık bir tabloda yanlış düğmeye basma riskini Fitts Yasası ile inceleyebilir, etkileşim alanlarını ölçerek bulguyu doğrulayabilirsin. [İlkeler ve doğrulama örnekleri](plugins/wdes/skills/wdes/references/workflows/REVIEW_PRINCIPLES.md)

## Kurulum

Codex CLI ile `main` dalındaki sürümü kurmak için aşağıdaki komutları kullan.

```sh
codex plugin marketplace add reitenji/wdes --ref main
codex plugin add wdes@wdes-marketplace
codex plugin list --marketplace wdes-marketplace
```

Yerel kopyayı denemek için ilk komutta `reitenji/wdes --ref main` yerine depo klasörünün tam yolunu ver. Yeni bir Codex oturumunda **wdes** becerisini seç.

### Komut satırı aracını kurmak

Güncel kararlı Rust araç zinciri ve Git ile WDES deposunun kökünde aşağıdaki komutları çalıştır. Codex eklentisi yönergeleri sağlar. Çalıştırılabilir denetimler için `wdes-native` komutunun PATH üzerinde bulunması gerekir.

```sh
cargo install --locked --path plugins/wdes/skills/wdes/native
wdes-native --version
wdes-native guide typeset
wdes-native rules search contrast --category A11Y --json
wdes-native inventory .
```

Katalog ve tarayıcı bağlantı kodu derleme sırasında uygulamaya eklenir. Sürüm güncellendiğinde kurulum komutunu yeniden çalıştır. Tarayıcı kontrolleri Node.js, Playwright ve Chromium kullanır. CSS token kontrolleri Node.js ve PostCSS kullanır. Erişilebilirlik ve görsel karşılaştırma ayarları [denetim kılavuzunda](plugins/wdes/skills/wdes/references/workflows/ENGINE.md) yer alır.

## İlk kullanım

```text
$wdes audit — Ayarlar ekranını 320 pikselde ve masaüstünde denetle.
Kaydetme işlemini klavyeyle doğrula. Bulguları ve çalışmayan kontrolleri göster.
```

| İstek | WDES’in yaptığı iş |
|---|---|
| `init` | Projedeki bileşenleri, token’ları, talimatları ve testleri bulup profil önerir. |
| `plan` / `build` | Mevcut tasarım diline ve davranış sözleşmelerine göre planlar veya uygular. |
| `critique` | Ekranın görsel hiyerarşisini, kullanım akışını ve içeriğini somut örneklerle değerlendirir. |
| `audit` / `verify` | Seçilen sayfa veya değişiklik için kontrolleri çalıştırır, kanıtları ve eksikleri gösterir. |
| `fix` / `rule` | Onaylanan bulguları düzeltir veya katalogdan ilgili kuralı açıklar. |
| `live` | Yerel sayfayı tarayıcıda denetler, seçilen öğede geçici stil seçeneklerini gösterir. |

## İşe göre komutlar

Codex’te yalnızca `$wdes` yazarak menüyü açabilirsin. Terminalde `wdes-native guide` listeyi, `wdes-native guide typeset` ilgili çalışma rehberini gösterir. Komutları doğal dille de kullanabilirsin.

| Komut | Örnek istek |
|---|---|
| `$wdes typeset` | Makale başlıklarının ağırlığını ve satır aralığını düzenle. |
| `$wdes layout` | Ayarlar formundaki hizaları ve grup boşluklarını düzelt. |
| `$wdes colorize` | Seçili sekmeyi mevcut paletle belirginleştir. |
| `$wdes clarify` | Ödeme hatasında kullanıcının ne yapacağını açıkla. |
| `$wdes adapt` | Filtreleri dar ekran ve dokunmatik kullanım için uyarla. |
| `$wdes animate` | Menünün açılışına azaltılmış hareket tercihini gözeten bir geçiş ekle. |
| `$wdes harden` | Listeyi boş veri, hata ve uzun çevirilerle sınayıp düzelt. |
| `$wdes optimize` | Arama alanındaki yazma gecikmesini ölç ve azalt. |
| `$wdes polish` | Yayından önce buton durumlarını ve görsel tutarlılığı iyileştir. |
| `$wdes simplify` | Kayıt akışını gerekli seçenekleri koruyarak sadeleştir. |

## Canlı kontrol

Yerel geliştirme sunucun açıkken Codex’e örneğin şu isteği gönder.

```text
$wdes live typeset http://localhost:5173
Seçeceğim başlık için iki farklı satır aralığını karşılaştır.
```

**Pick** ile öğeyi seç. Codex’in hazırladığı seçenekleri sırayla dene. **Original** veya Esc ile ilk haline dön. **Choose** seçimini Codex’e bildirir. Değişikliğin kaynak dosyaya uygulanmasını istiyorsan isteğine bunu da ekle.

Canlı mod Node.js, proje klasöründen erişilebilen Playwright ve Chromium kullanır. Mevcut Chrome veya Edge uygulamanın tam yolunu `WDES_CHROMIUM` ile verebilirsin. Playwright’ı proje dışında kullanıyorsan `NODE_PATH` o kurulumun `node_modules` klasörünü göstermeli. Depodaki örnek dosyayı tek başına denemek için aşağıdaki komutları kullan.

```sh
wdes-native live --project . --url benchmarks/fixture/settings.html
wdes-native live --project . --url benchmarks/fixture/settings.html --selector h1 --once
```

İlk komut paneli açar. Terminalden tek başına çalıştırıldığında tasarım seçenekleri oturumun geçici JSON dosyasından gelir. İkinci komut tarayıcı penceresi açmadan ölçümleri döndürür. Canlı kontrol erişilebilir ad, hedef boyutu, görselin alternatif metni ve yatay sayfa taşmasıyla ilgili olası sorunları gösterir. Politika tabanlı denetim ayrıca çalıştırılır. [Oturum ve seçenek dosyası](plugins/wdes/skills/wdes/references/workflows/LIVE.md)

## İlk denetimi çalıştır

Bu örnek ayarlar sayfasının kaynak dosyası boyutunu ölçer. Diğer altı kontrolün kapsam dışı gerekçeleri sonuçta görünür.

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

Özellik dalları için PR hedefi `develop`, sürüm PR’ları için hedef `main` dalıdır. [Katkı ve dal kuralları](CONTRIBUTING.md)

GitHub Actions her PR’da ve `develop` ile `main` güncellemelerinde Linux x64, macOS 26 Intel ve macOS 26 Apple Silicon üzerinde çalışır. Her mimaride Rust derlemesi, eklenti kurulumu, tarayıcı kontrolleri ve benchmark tamamlandığında zorunlu `validate` kontrolü geçer.

```sh
cargo test --locked --manifest-path plugins/wdes/skills/wdes/native/Cargo.toml
cargo run --release --locked --manifest-path plugins/wdes/skills/wdes/native/Cargo.toml --example smoke_plugin
wdes-native rules validate
```

Smoke testi geçici bir Codex ortamı oluşturur, marketplace’i ekler, eklentiyi kurar ve kurulu kopyadan örnek denetimi çalıştırır. GitHub Actions gerçek Chrome, axe-core ve SHA-256 ile sabitlenmiş Impeccable motorunda benchmark çalıştırır. Ham sonuçlar, ekran görüntüleri ve ölçümler Actions çıktısında yer alır. Ayrıntılar [benchmark kılavuzunda](benchmarks/README.md).

Mevcut bir hook zincirine isteğe bağlı olarak [staged politika denetimini](examples/pre-commit) ekleyebilirsin. Bu örnek, Git indeksine alınan politika dosyasını okur. Var olan hook ve proje ayarları kurulumun dışındadır.

## Sürüm ve kapsam

Katalog kimlikleri ve v1 rapor biçimi korunur. `wdes-native rules validate-report` komutu raporun yapısını doğrular. Yayın kararı için `wdes-native assess` kanıt paketini yeniden değerlendirir. Görsel eleştiri, tasarım kararı, manuel erişilebilirlik incelemesi ve saha performansı ayrıca değerlendirilir.

[Değişiklikler](CHANGELOG.md) · [Mimari karar](docs/ADR-001.md) · [Araç seçimi](docs/ADAPTERS.md)
