# WDES'e katkı

[English](CONTRIBUTING.md)

1. Güncel `develop` dalından değişikliğe özel bir dal aç. Örneğin `feature/kural-arama`.
2. Commit'lerini bu dala gönder ve GitHub'da hedefi (`base`) **develop** olan bir pull request (PR) aç. **PR branch flow** ve **validate** başarılı olduğunda PR'ı birleştir.
3. Sürüm hazır olduğunda aynı deponun **develop** dalından **main** dalına ayrı bir PR aç. İki kontrolü bu PR'da da doğrula. Sürüm PR'ında **Create a merge commit** seçmek, sonraki sürüm karşılaştırmalarında `develop` geçmişini korur.

**PR branch flow** kaynak dalı ve depoyu kontrol eder. **validate** kodu ve eklentiyi test eder. GitHub'da dal koruması kapalıyken bu kontroller sonuç bildirir. Doğrudan push'u veya başarısız bir kontrolle birleştirmeyi engellemek için aşağıdaki depo ayarı gerekir.

## Otomatik testler

Yeni kopyada [klonlama komutunu](README.tr.md#geliştirme) kullan. Güvendiğin mevcut kopyayı güncelledikten sonra depo kökünde bir kez çalıştır.

```sh
git config --local core.hooksPath .githooks
```

Önce `git config --get core.hooksPath` ve `.git/hooks/` altında başka etkin hook olup olmadığına bak. Bir hook yöneticisi kullanıyorsan mevcut ayarını koruyup [ortak hook’u](.githooks/pre-push) ona bağla. Git açık daldaki hook’ları çalıştırır. Güvenmediğin dallarda önce kodu incele.

Her push’ta gönderilen farklı dal uçları geçici bir kopyada test edilir. Kaydedilmemiş değişiklikler teste girmez. Hata olursa gönderim durur. Silme işlemleri atlanır. Karşılaştırma için `git fetch origin` ile uzak dal bilgilerini güncel tut. Hook değişiklikleri depoyla gelir. Git etkinleştirme ayarını her klonda yerel saklar.

## Yerel kontroller

Güvendiğin depo kopyasında `bash scripts/check-local.sh` çalıştır. Git, rustfmt ve Clippy içeren kararlı Rust, Node.js 20+, npm ve curl gerekir. Desteklenen ortamlar macOS Intel, macOS Apple Silicon, Linux x64 ve Windows x64. Windows’ta Git for Windows ile gelen Git Bash, yerel Node.js, kararlı MSVC Rust ve C++ derleme araçları gerekir. Önce `git fetch origin` ile karşılaştırma dalını güncelle. Komut varsayılan olarak `origin/develop` kullanır. Başka bir dalı ilk argüman olarak verebilirsin.

Komut sabit sürümlü test araçlarını indirir, eklentiyi geçici bir Codex dizininde dener ve tek bir görünmez Chromium süreci kullanır. Mevcut çalıştırılabilir dosyaların varsa `WDES_CHROMIUM` ve `WDES_IMPECCABLE_BIN` (0.1.35) ile belirtebilirsin. Başta yazdırılan dizinde denetim, taşınabilir paket, benchmark ve dört görsel rapor bulunur. Farkları ilgili `index.html` dosyasından incele.

GitHub PR'larda dal yönünü, biçimlendirmeyi, CLI davranışını ve paketlemeyi denetler. Main'e push tam paketi tetiklemez. Sürüm öncesi tüm platformları doğrulamak gerektiğinde **Actions → Validate WDES → Run workflow** ile güvenilir bir dal seç. Bu çalışma seçilen Git kaydından kurulumu da sınar.

## GitHub'da dal koruması

Herkese açık GitHub.com depolarında klasik dal koruması GitHub Free planına dahildir. Özel depolarda bu özellik kişisel hesaplarda Pro, kuruluşlarda Team veya Enterprise Cloud planıyla kullanılabilir. [GitHub dal koruması](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/managing-a-branch-protection-rule).

1. İlk kurulumda `develop` hedefli bir PR'da **PR branch flow** ve **validate** kontrollerini çalıştır. GitHub zorunlu kontrol seçerken son yedi gün içindeki başarılı çalıştırmaları kullanır. [GitHub kontrol belgeleri](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks).
2. **Settings → Branches → Add classic branch protection rule** ekranını aç. **Branch name pattern** alanına `develop` yaz.
3. **Require a pull request before merging** seçeneğini aç. Tek kişiyle çalışırken **Require approvals** seçeneğini kapalı bırak. Böylece PR zorunlu olur ve onay sayısı sıfır kalır.
4. **Require status checks to pass before merging** altında **PR branch flow** ve **validate** kontrollerini ekle. İkisi için de kaynak uygulama olarak **GitHub Actions** seç.
5. **Do not allow bypassing the above settings** seçeneğini açarak yöneticileri de korumaya dahil et. **Allow force pushes** ve **Allow deletions** seçeneklerini kapalı bırak.
6. **Create** ile kaydet ve aynı ayarlarla **Branch name pattern** değeri `main` olan ikinci kuralı oluştur. Her iki dal için daha önce oluşturulmuş bir kural varsa ilgili kuralı **Edit** ile güncelle.
