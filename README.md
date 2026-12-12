# Ayıcık Mahallede

Sarıyer’de geçen Türkçe 3B oyununun güncellenmiş kaynakları. Temel: BlitzHan/ayicik-mahallede, 0ae3141.

## Hemen oyna

İndirilen paketteki **Ayicik-Mahallede.html** dosyasını WebGL 2 destekleyen güncel bir tarayıcıda aç. İnternet, kurulum veya hesap gerekmez. ZIP kullanıyorsan önce çıkar. Telefonda dosya önizleyicisi JavaScript çalıştırmayabilir; tarayıcıda aç veya aşağıdaki web sürümünü kullan.

**Oyna** ilk açılışta “Ayıcık” adıyla başlar. İstersen önce “İsim ve atkı seç” bölümünü aç. Aile ayarları için sağ üstteki dişliye iki saniye basılı tut. Aile verileri ile ilerleme o tarayıcıda tutulur. Dosya ve web adresi ayrı depolama alanları olabilir; canlı sitedeki profil bu kopyaya otomatik aktarılmaz. Özel sekmede veya kayıt izni olmayan bir tarayıcıda ilerleme geçici olabilir.

- **İskele:** Başlangıçta sol üstteki **İskeleye git** düğmesi seni Sarıyer tabelasının altından sahil yoluna götürür. Burada **Mahalleye dön** aynı yoldan geri getirir. Hareket edersen otomatik takip durur. İskeleden sağa veya sola ilerle; eski mahalleye bağlanan iki yan yol ve 33 ek altın var. Araba da girebilir. Aktif görev sırasında bu düğmenin yerini görev sayacı alır.
- **Sürüş:** Kaldırım taşında daha hızlı, kumda daha yavaş ilerlersin. Çim, tahta ve garaj zemininin de tutuşu ayrıdır. Durmak için frenle, biraz daha basılı tutarsan geri gidersin. Suya düşersen son güvenli zeminine dönersin.
- **Sesler:** Mola menüsünde efekt, müzik ve anlatım seviyelerini ayrı ayarla. Hoparlör düğmesi tümünü birlikte kapatıp açar. Seviyeler tarayıcıda saklanır.
- **İlk yıldız:** Üstteki pati düğmesine dokun veya G’ye bas. Anne Ayı’nın yanına gelince **Konuş** ya da E. Dört çiçeği topla ve Anne Ayı’ya geri götür. Her hedef için tekrar patiye dokunabilirsin. Kendin hareket edersen yardım durur.
- **Mahalle:** Altın topla, bulmaca taşlarını dene, aynı renkteki anahtar ve sandığı bul. Yıldızlarla köprüler açılır. Üstteki araba garajı, tişört gardırobu, bayrak yarış pistlerini açar.
- **Telefon:** Sol alanda sürükle, sarı okla zıpla, yeşil çift okla atıl. Kamerayı sağ tarafta sürükle, çift dokunuşla hizala. Araçtayken sağdaki yeşil pedalla gaz ver, kırmızıyla fren yap veya geri git.
- **Klavye:** Yön tuşları / WASD ile hareket, boşlukla zıplama (iki kez basarsan çift zıplama), F / Shift ile atılma, E ile etkileşim, C ile kamerayı hizalama, Q/R ile döndürme. P veya Escape ile mola. Arabada boşluk turbo, H korna ve mahallede X araçtan inme.
- **Yarış:** Viraj desteği açık başlar. Gazı basılı tuttuğunda yönü toparlar; kendin çevirdiğinde direksiyon sende. Sayaçtaki düğmeyle desteği açıp kapatabilirsin. Üç tur sonunda süre, kişisel rekor ve ödül görünür. Süre, duraklatma ve menüleri saymayan oyun simülasyonunun süresidir.

## Kaynak ve web sürümü

Kaynak dizininde `python3 -m http.server 8000 --bind 127.0.0.1` çalıştır. Tarayıcıdan `http://127.0.0.1:8000/` aç. ES modülleri nedeniyle kaynak dizinindeki index.html'yi çift tıklamak yerine yerel sunucuyu veya hazır tek dosyayı kullan.

Three.js 0.170.0 ve MIT lisansı vendor dizininde bulunur. Ana oyun harici CDN kullanmaz. Web sürümü HTTPS veya localhost altında servis çalışanıyla çekirdek dosyaları ve oynadıkça istenen sesleri önbelleğe alır. İlk kez internetsiz açmak için tüm sesleri içeren tek HTML'yi kullan. Tarayıcı ses kodekleri ve cihazın Türkçe ses sentezi değişebilir.

## Geliştirici notları

Tek dosyayı yeniden üretmek istersen Node.js 22+ ve esbuild kullan:
```sh
npm install --no-save --no-package-lock esbuild@0.28.2
node araclar/paket.mjs ../Ayicik-Mahallede.html
```
Paketleme sırasında içerik bankası, sesler, stil ve modüller tek HTML içine gömülür; kaynak ağacı değişmez.

İşlev testi için Playwright Python paketini ve Chromium'u kurduktan sonra `python3 araclar/kontrol.py ../Ayicik-Mahallede.html` çalıştır. İsteğe bağlı olarak CHROMIUM değişkenini sınanacak Chromium ikilisinin yoluna ayarlayabilirsin. Bu kontrol gerçek HTML'yi çevrimdışı açar, tarayıcı üzerinden oynatır, uzun yarışları hızlandırmak için oyunun adım işlevini kullanır. Her cihazda kare hızı ve fiziksel dokunmatik davranışı ayrıca kontrol edilmelidir.

## Sesler ve görseller

Özgün karakterler, kayıt biçimi, görevler, minigameler ve yarışlar korunur. Ahşap cepheler, kiremitler, çiçekler, yol, iskele, deniz ve uzaktaki Boğaz manzarası kodla çizilir. Yeni motor, zemin efektleri ve ritimler Web Audio ile yapılır; Nine Ayı dışındaki mevcut ses dosyaları korunur.

- Konuşmalar: Nine Ayı için VoxCPM2 ile tasarlanmış sentetik N04 sesi kullanıldı. Diğer konuşmalar Microsoft Edge Neural TTS (tr-TR-EmelNeural) ile önceden üretildi. Kişisel aile kayıtları varsa öncelik yine onlardadır.
- Efektler: Kenney.nl ses paketleri (CC0).
- Müzik (CC0, OpenGameArt): "Children's March Theme" (cleytonkauffman), "Happy Adventure (Loop)" (tinyworlds), "Flowerbed Fields [Loop]" (Zane Little Music), "Happy Lullaby" (cynicmusic).

İskele ve alan testi: `python3 araclar/kiyi.py ../Ayicik-Mahallede.html`. Test, yollardaki hareketi ve araç fiziklerini denetler. Alan metriği başlangıç adası ile iskele içindir; 0,1 oyun birimi aralıkla zemin merkezlerini örnekler. Ayının yarıçapı, çarpışma engelleri ve çıkıştan yürünerek ulaşılabilen kısmı hesaba katılır. Diğer adalar, köprüler ve zıplayarak çıkılan yüzeyler sayılmaz.
