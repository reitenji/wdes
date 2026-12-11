# WDES · Web Design Engineering Standard

A project-aware Codex plugin for designing, changing and reviewing web interfaces. It combines a 96-rule catalog with executable checks for project conventions, interactions, accessibility, responsive layout and performance.

**Plugin 3.0.0 · Standard 1.0.0 · Evidence format 2**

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
