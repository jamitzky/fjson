# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Çevrimiçi kullanım ve indirme

Başarılı Pages dağıtımından sonra: [Studio'yu aç](https://jamitzky.github.io/fjson/web/) · [Bağımsız HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [İndirme sayfası](https://jamitzky.github.io/fjson/).

[Tasarım manifestosu](DESIGN-MANIFEST.md), FJ@ programlarına ana sistem yetkileri vermeyen, çevrimdışı çalışan tek HTML dosyası gerektirir. [GitHub Actions](../.github/workflows/studio-pages.yml) modüler kaynaklardan IDE'yi yeniden oluşturur; yorumlayıcıyı, modülleri, örnekleri ve IDE'yi test eder, ardından yalıtılmış bir kopyayı ağ kapalıyken Chromium'da açar. Yalnızca başarılı main derlemeleri yayımlanır. `fjson-studio-offline` artefaktı HTML, lisans ve ilgili kaynak ZIP dosyasını içerir. [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) bölümünde Source olarak GitHub Actions'ı seçin.

## FJSON ve fjnice

**New** altı sekme türü sunar: `json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`. Dar ekranlarda bir sekme, geniş ekranlarda her 420 CSS pikseli için bir yan yana panel görünür; panel sayısı açık sekmelerle sınırlıdır. Sonuçlar alttaki tek panelde kalır. 1100 CSS pikselinden itibaren genel tanımlar sonuçların yanında görünür. Yatay ve dikey ayırıcılar (sonuçlar/tanımlar dahil) işaretçi veya ok tuşlarıyla ayarlanabilir. Tek satırlık menü Run ile başlar; New, Layout, Format, File, Help ve Misc ile devam eder. Layout, genişliğe ve açık sekmelere bağlı olarak Auto ve 1–12 pencere sunar. Format, fjson2fjnice, fjnice2fjson, format-fjson ve format-fjnice seçenekleriyle varsayılan 88 karakter hedef genişliğinde sıkı biçimlendirme sağlar. File, Load, Save, Load data ve Save data içerir. Help, Examples, Shell snippets, Tutorials, Doku ve Handbook öğelerini toplar. Misc, Settings (yazı boyutu, biçim genişliği, panel genişliklerini sıfırlama), Reset session ve Dark/Light temalarını içerir. Load data etkin veya yeni veri sekmesini, Save data etkin veya son kullanılan veri sekmesini kullanır. **Run** (Ctrl/⌘+Enter) etkin kod veya Shell sekmesini çalıştırır; veri sekmesinde JSON'u değerlendirmeden doğrular ve bağlar. Başlangıç sekmeleri fjson, json-data ve fjson-shell'dir. Tüm sekmeler aynı oturumu paylaşır. İlk veri sekmesi `@data`, diğerleri `@data2`, `@data3` vb. olarak bağlanır. Sekme kapanınca bağ kaldırılır. Program çalıştırılmadan önce açık veriler yeniden bağlanır. Format etkin sekmeyi biçimlendirir; dönüştürme yeni kod veya Shell sekmesi açar. Dosya işlemleri etkin sekme türünü kullanır; `.fjn` ve `.fjnice` fjnice içerir, veriler JSON kalır. Ctrl/⌘+S etkin sekmeyi kaydeder. Sıfırlama oturumu ve çıktıyı temizler. Dosya işlemleri tarayıcı üzerinden yapılır, FJ@ sistem yetkisi almaz.

73 FJSON dersi, 72 fjnice örneği, 43 eğitim adımı, 11 Shell örneği, Doku ve Handbuch çevrimdışı kullanılabilir. Shell örnekleri çalıştırılmadan bir Shell sekmesine yüklenir. Örnekler `@data` içeriğini Fred veya referans verileriyle değiştirebilir. Ortak kayıt ve Python derleyicisi [fjnice kılavuzunda](../studio/README.md) açıklanır. Core 0.3 değişmez.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

## Kaynak dosyalar ve geliştirme

[index.html](index.html), [app.mjs](app.mjs), [showcase.mjs](showcase.mjs), [tutorial.mjs](tutorial.mjs) ve [style.css](style.css) modüler sürümü oluşturur ve [../js/fjson.mjs](../js/fjson.mjs) kullanır. Değişikliklerden sonra tek dosyayı yeniden oluşturun:

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

Modüler sürüm ve [tarayıcı test sayfası](../js/browser-test.html) için depo kökünden sunucuyu başlatın:

```sh
python -m http.server 8000
```

http://localhost:8000/web/ veya http://localhost:8000/js/browser-test.html adresini açın. Tek dosya bu sunucuya ihtiyaç duymaz. Değerlendirme yerel tarayıcıda gerçekleşir; IDE FJ@ programlarına dosya, süreç veya ağ yetkileri vermez. IDE ve eğitim şu anda Almancadır; yalnızca belgeler çevrilmiştir.

Menü sırası **Run | File | New | Format | Misc | Help**; Layout, Misc içindedir. FJ@nice `+ - * / ^`, karşılaştırmalar, `.op.` ikili operatörleri, `let({bindings}, body)` ve `letrec({bindings}, body)` destekler. Kütüphane `type` ve tam imzalar/jokerlerle ikili `dispatch` sağlar. Eski operatörler geçerlidir. [Kılavuz](../studio/README.md).
