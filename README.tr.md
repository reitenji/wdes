# WDES · Web Design Engineering Standard

[English](README.md) · [Standart](plugins/wdes/skills/wdes/references/standard/STANDARD.md) · [Kalite kontrolleri](plugins/wdes/skills/wdes/references/standard/QUALITY_GATES.md) · [MIT](LICENSE)

WDES 1.0.1, standart odaklı sürüm. Temel standart 1.0.0.

WDES, web arayüzlerinin nasıl çalışması gerektiğini tanımlar, ihlalleri bulur ve düzeltmeleri doğrular. Projenin bileşenlerini, görsel dilini ve onaylanmış etkileşimlerini korur. **96 kural ve 7 kalite kontrolü** kullanılabilirlik, erişilebilirlik, farklı ekran boyutları, görsel tutarlılık, ön yüz mühendisliği ve performansı kapsar.

## Nasıl kullanılır?

[WDES](plugins/wdes/skills/wdes/SKILL.md) isteğe göre ilgili kuralları seçer. Asistanına günlük dille yazabilirsin.

- **Planla** — “Yeni adres formunun kabul kriterlerini çıkar.”
- **İncele** — “Ödeme ekranındaki değişiklikleri mobil kullanım ve klavye açısından incele. Koda dokunma.”
- **Düzelt** — “Kayıt başarısız olunca adresi koru ve çift gönderimi engelle. Mevcut form bileşenlerini kullan.”
- **Doğrula** — “Yavaş bağlantıda ve sunucu hatasından sonra yeniden dene. Geçen ve test edemediğin kontrolleri ayır.”

Örneğin kayıt hatasında geçerli alanların silinmesi [UX-005](plugins/wdes/skills/wdes/references/standard/UX_PATTERNS.md) ihlalidir. İnceleme, formun nerede sıfırlandığını ve hatanın nasıl tekrarlandığını gösterir. Doğrulamada klavyeyle yeniden denemenin tek kayıt oluşturduğuna bakılır. Yalnızca kaynak kod incelendiyse tarayıcı kontrolü açık kalır.

## Kurulum

**2.x–4.x sürümlerinden geçiş yapıyorsan** sürüm numaralandırması 1.0.0’dan yeniden başlıyor. Bazı araçlar bu güncellemeyi atlayabilir. Mevcut kurulumu yedekle ve yeni paketi temiz bir dizine kur. Önceki oturumları [arşivdeki araçlarla](https://github.com/reitenji/wdes/tree/archive/design-live-studio) kullanabilirsin. İsteğe bağlı komut satırı aracı ayrıca güncellenir.

[GitHub Releases](https://github.com/reitenji/wdes/releases/latest) sayfasından taşınabilir skill paketini indirip ZIP dosyasını aç. Aynı paketi depodan oluşturmak istersen Node.js 20 ve üzerini kullan.

```sh
node scripts/export-skill.mjs --out ../wdes-bundle
```

Paketteki `wdes/` klasörünü hedef projenin `.agents/skills/` dizinine, mevcut kurulumu koruyarak kopyala. Yeni bir oturumda `$wdes yardım` yaz. Diğer ortamlar ve dosya doğrulaması için [paket rehberine](docs/STANDALONE.md) bak.

İsteğe bağlı komut satırı aracı için kararlı Rust ve Cargo gerekir. Mevcut sürümü korumak için temiz bir ortam kullan.

```sh
cargo install --locked --path plugins/wdes/skills/wdes/native
wdes-native rules validate
wdes-native guide accessibility
wdes-native rules show UX-005
```

Her kuralın doğrulama adımı ve iki karşılaştırmalı örneği var. [Yöntem](plugins/wdes/skills/wdes/references/standard/QUALITY_GATES.md#how-to-read-a-rule) alanı, aracın neyi ölçebildiğini ve nerede ajan ya da insan incelemesi gerektiğini gösterir. Bir kapının sonucu yalnızca çalıştırdığın kontrolleri kapsar.

Tarayıcı kontrolleri ayrıca Node.js, Playwright ve Chromium gerektirir. [Kurulum örneği](docs/ENGLISH.md) test edilen sürümleri içerir. Kural kataloğunu ve kod incelemesini tarayıcısız kullanabilirsin.

## Örnek denetim

[Örnek politikayı](examples/minimal-policy.json) incele ve proje dışında henüz oluşturulmamış bir çıktı dizini seç. Komutları bu deponun kökünden çalıştır.

```sh
wdes-native check-policy examples/minimal-policy.json
wdes-native audit --project . --policy examples/minimal-policy.json --out ../wdes-check
wdes-native assess ../wdes-check --policy examples/minimal-policy.json
wdes-native sarif ../wdes-check --policy examples/minimal-policy.json > ../wdes-check.sarif
```

Örnek yalnızca ayarlar sayfasının kaynak dosyası için boyut sınırını denetler. Diğer altı kontrol kapsam dışıdır. Olumlu sonuç yalnızca bu kapsam için geçerlidir. Gerçek bir projede [denetim rehberine](plugins/wdes/skills/wdes/references/workflows/ENGINE.md) göre kapsamı, izin verilen komutları ve istisnaları belirle.

| Amaç | Komutlar |
|---|---|
| Kural ve proje incelemesi | `rules`, `guide`, `inventory` |
| Politika, kanıt, yeniden değerlendirme ve raporlama | `check-policy`, `audit`, `assess`, `sarif` |
| Kullanıcı akışları ve yerel sayı biçimleri | `journey`, `number-cases` |
| Bilgi hiyerarşisi, bileşen tutarlılığı ve görsel değişiklikler | `critique`, `consistency`, `visual` |

Komutlar kanıt üretir. Asistan yetki verilen düzeltmeleri yapar. Yayın kararı proje sahibine aittir.

## Geliştirme

macOS, Linux veya Windows’ta (Git Bash) katkı için güvendiğin depoyu klonlarken otomatik testleri etkinleştir.

```sh
git clone --config core.hooksPath=.githooks https://github.com/reitenji/wdes.git
```

Mevcut kopya için [kurulum adımına](CONTRIBUTING.tr.md#otomatik-testler) bak. Tam paketi elle de çalıştırabilirsin.

```sh
bash scripts/check-local.sh
```

Komut çalışma dizinini varsayılan olarak `origin/develop` ile karşılaştırır. Ana dala geçiş öncesi sonuna `origin/main` ekleyebilirsin. [Katkı rehberi](CONTRIBUTING.tr.md) gereksinimleri ve raporları açıklar. GitHub PR açıldığında yalnızca dal yönünü ve hızlı kontrolleri otomatik çalıştırır.

[Katkı rehberi](CONTRIBUTING.tr.md) · [Entegrasyonlar](docs/ADAPTERS.md) · [Değişiklik geçmişi](CHANGELOG.md)
