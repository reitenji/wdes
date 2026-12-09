# WDES · Web Design Engineering Standard

A project-aware Codex plugin for designing, changing and reviewing web interfaces. It combines a 96-rule catalog with executable checks for project conventions, interactions, accessibility, responsive layout and performance.

**Plugin 2.1.0 · Standard 1.0.0 · Evidence format 2**

## What’s new in 2.1

Measure where a primary task appears before the page scrolls, compare its position with a previous build, and see which route and viewport combinations actually exercised a named workflow. Numeric-input scenarios use the browser’s locale data for grouping, native digits and decimal separators. Run each case with an explicit product expectation. [English guide and example policy](plugins/wdes/skills/wdes/references/workflows/EXPERIENCE.md)

## Kurulum

GitHub hesabının bu özel depoya okuma erişimi olmalı. Codex CLI ile 2.1 sürümünü kur:

```sh
codex plugin marketplace add reitenji/wdes --ref release/2.1
codex plugin add wdes@wdes-marketplace
codex plugin list --marketplace wdes-marketplace
```

Yerel kopyayı denemek için ilk komutta `reitenji/wdes --ref release/2.1` yerine depo klasörünün tam yolunu ver. Yeni bir Codex oturumunda **wdes** becerisini seç. Eklenti kurulumu tek başına projene bağımlılık veya Git hook'u eklemez.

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

Depo kökünde Python 3.9+ ve Git ile çalışır. Aşağıdaki örnek, örnek ayarlar sayfasının kaynak dosyası boyutunu ölçer. Diğer altı kontrolün kapsam dışı gerekçeleri sonuçta görünür.

```sh
WDES=plugins/wdes/skills/wdes/scripts/wdes.py
python3 "$WDES" audit --project . --policy examples/minimal-policy.json --out ../wdes-first-run
python3 "$WDES" assess ../wdes-first-run --policy examples/minimal-policy.json
```

Her çalıştırmada yeni bir çıktı klasörü kullan. Projeye özel politikayı `.wdes/policy.json` altında tutabilirsin. Tarayıcı, proje komutu, tasarım token’ı, görsel regresyon ve sürüm karşılaştırması örnekleri [denetim kılavuzunda](plugins/wdes/skills/wdes/references/workflows/ENGINE.md).

| Sonuç | Anlamı |
|---|---|
| `eligible_for_scoped_review` · 0 | Tanımlanan kapsamda yayın incelemesine geçilebilir. |
| `blocked` · 1 | Politika en az bir doğrulanmış bulguyu engelleyici saydı. |
| `insufficient_evidence` · 2 | Gerekli kontrol çalışamadı, kanıt eksik veya doğrulama başarısız. |

## Geliştirme ve doğrulama

```sh
python3 -m unittest discover -s tests -v
python3 tools/smoke_plugin.py
python3 plugins/wdes/skills/wdes/scripts/rules.py validate
```

Smoke testi geçici bir Codex ortamı oluşturur, marketplace’i ekler, eklentiyi kurar ve kurulu kopyadan örnek denetimi çalıştırır. GitHub Actions gerçek Chrome, axe-core ve SHA-256 ile sabitlenmiş Impeccable motorunda benchmark çalıştırır. Ham sonuçlar, ekran görüntüleri ve ölçümler Actions çıktısında yer alır. Ayrıntılar [benchmark kılavuzunda](benchmarks/README.md).

Mevcut bir hook zincirine isteğe bağlı olarak [staged politika denetimini](examples/pre-commit) ekleyebilirsin. Bu örnek, Git indeksine alınan politika dosyasını okur. Var olan hook ve proje ayarları kurulumun dışındadır.

## Sürüm ve kapsam

Katalog kimlikleri ve v1 rapor biçimi korunur. Eski `rules.py validate-report` komutu raporun yapısını doğrular. Yayın kararı için `wdes.py assess` kanıt paketini yeniden değerlendirir. Görsel eleştiri, tasarım kararı, manuel erişilebilirlik incelemesi ve saha performansı ayrıca değerlendirilir.

[Değişiklikler](CHANGELOG.md) · [Mimari karar](docs/ADR-001.md) · [Araç seçimi](docs/ADAPTERS.md)
