# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Çevrimiçi kullanım ve indirme

Başarılı Pages dağıtımından sonra: [Studio'yu aç](https://jamitzky.github.io/fjson/web/) · [Bağımsız HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [İndirme sayfası](https://jamitzky.github.io/fjson/).

[Tasarım manifestosu](DESIGN-MANIFEST.md), FJ@ programlarına ana sistem yetkileri vermeyen, çevrimdışı çalışan tek HTML dosyası gerektirir. [GitHub Actions](../.github/workflows/studio-pages.yml) modüler kaynaklardan IDE'yi yeniden oluşturur; yorumlayıcıyı, modülleri, örnekleri ve IDE'yi test eder, ardından yalıtılmış bir kopyayı ağ kapalıyken Chromium'da açar. Yalnızca başarılı main derlemeleri yayımlanır. `fjson-studio-offline` artefaktı HTML, lisans ve ilgili kaynak ZIP dosyasını içerir. [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) bölümünde Source olarak GitHub Actions'ı seçin.

## FJSON ve fjnice

**＋ FJSON** ve **＋ fjnice** kod sekmeleri, **＋ Daten** veri sekmeleri oluşturur. İki sözdizimi aynı yorumlayıcı oturumunu paylaşır. Shell'in ayrı bir dil seçicisi vardır. **Formatieren** kodu biçimlendirir; **FJSON → fjnice** ve **fjnice → FJSON** özgün metni koruyarak yeni sekmeye dönüştürür. `.fjn` ve `.fjnice` dosyaları fjnice içerir; veri dosyaları JSON olarak kalır.

800 CSS pikselinin altında kod, veri, Shell ve sonuç panelleri kaydırılabilir sayfada dikey sıralanır. **Doku** ve **Handbuch**, çevrimdışı aranabilir belgeler ve bir el kitabı sunar.

73 özgün FJSON dersine hesaplanabilir JSON nesneleri, pipeline'lar ve kendini tanımlama dahil 59 fjnice örneği eklenmiştir. 43 eğitim adımı ve 11 Shell örneği korunur.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

Ortak [fonksiyon kaydı](../fjson/function_registry.json) 59 çekirdek biçimini ve kütüphane fonksiyonunu tanımlar. `doku()`, `doku("map")` ve `doku("suche", "liste")` iki yorumlayıcıda da çalışır. Yeni fonksiyonlar `sum`, `product`, `at`, `fold1`, `textlength` ve `divexact` içerir. Python derleyicisi ve 44 ortak uygunluk testi [fjnice kılavuzunda](../studio/README.md) açıklanır. Core 0.3 değişmez; üstveriler yetki veya biçimsel kanıt değildir.

## Çevrimdışı kullanım için tek dosya

[fjson-studio.html](fjson-studio.html), JavaScript yorumlayıcısının tamamını, IDE'yi ve CSS'yi içerir. Bu tek dosyayı indirip yerel tarayıcıda açın. Sunucu veya internet bağlantısı gerekmez.

Çalışma alanında kod solda, veriler sağda görünür; aralarındaki ayırıcı sürüklenebilir. Kod sekmeleri yalnızca sol editörü, veri sekmeleri sağ editörü değiştirir. Çalıştırma, görünür kodu tüm açık veri sekmeleriyle değerlendirir. Açma ve kaydetme işlemleri son seçilen sekme için geçerlidir.

İlk sekmeler Input ve Daten (veriler) olarak adlandırılır. ＋ FJSON, ＋ fjnice ve ＋ Daten düğmeleri yeni sekmeler oluşturur. İlk veri sekmesi `@data`, sonraki sekmeler `@data2`, `@data3` vb. olarak kullanılabilir. İsimler sekmelere bağlı kalır; sekme kapanınca bağ kaldırılır. Verileri yapıştırın veya yerel JSON dosyası yükleyin. Her çalıştırmada tüm açık veri sekmeleri yeniden bağlanır.

`{"answer": 41}` verisiyle şu kodu çalıştırın:

```json
["@plus", ["@get", "@data", "answer"], 1]
```

Sonuç 42'dir. `@get` nesne anahtarını veya dizi indeksini okur; `@length` öğeleri sayar. Geçersiz JSON verileri değerlendirmeyi hatayla durdurur. Sözdizimi renklendirmesi tanımlayıcıları, dizeleri, sayıları ve JSON işaretlerini ayırt eder.

İç içe verileri sorgulamak için `@matcho`, `@membero` ve `@patho` kullanın. [LOGIC_JSON.md](../LOGIC_JSON.md) örnekleri `@data` sekmesine yüklenen verilerle çalışır.

Beispiele menüsünde sekiz açılır kategoride 73 ders vardır: JSON temelleri, fonksiyonlar, kontrol akışı, aritmetik, aralıklar ve listeler, mantık, graf sorguları ve J bileşimi. Shell-Snippets on bir kısa ifadeyi çalıştırmadan ekler. Tutorial; temeller, fonksiyonlar, veriler, ilişkisel sorgular, graflar, modüller ve J fonksiyon bileşimi için 43 adım sunar. Her adım açıklama, gezinme ve örneği yükleyip çalıştırma olanağı sağlar. Metinler çevrimdışı HTML'ye gömülüdür.

J örnekleri, oturum sıfırlandıktan sonra da [J kütüphanesini](../J_MODULE.md) ortak oturuma yükler. [SHOWCASE.md](../SHOWCASE.md) aritmetik ve liste işlemlerini açıklar. Uzun örnekler çalıştırılabilir bir `@kommentar` bildirimi içerir. Basit listeler ve nesneler tek satırda, iç içe ifadeler girintili gösterilir.

Fred ve referans örnekleri veri kümelerini otomatik olarak `@data` sekmesine yükler. [fred.json](../examples/fred.json) ve [graph_refs.json](../examples/graph_refs.json) çevrimdışı HTML'ye gömülüdür. Gerekirse veri sekmesindeki önceki değişiklikleri kaydedin.

Code ausführen veya Ctrl/⌘+Enter soldaki kodu sağdaki verilerle çalıştırır. Sol alttaki Shell'in kendi çalıştırma düğmesi ve Ctrl/⌘+Enter kısayolu vardır. Sonuçlar ve hatalar sağ altta görünür. Yatay ve dikey ayırıcılar alt alanın yüksekliğini ve Shell/sonuç genişliklerini ayarlar; sürükleme veya ok tuşlarıyla kullanılabilir. Araç çubuğu etkin sekmede yerel JSON açar, sekmeyi dosyaya kaydeder ve yorumlayıcı oturumunu sıfırlar. Ctrl/⌘+S etkin sekmeyi kaydeder. Genel bildirimler sıfırlamaya kadar kalır. Dosya işlemleri tarayıcı arayüzünden yapılır; FJ@ programları dosya sistemi yetkisi kazanmaz.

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
