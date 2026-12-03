# Kurdiyen Futbol

Arkadaşlarınla bir tarayıcı odasında oynayabileceğin mobil öncelikli, 2D futbol. HTML5 Canvas sahayı çizer. Node.js ve Socket.IO odaları ve fizik simülasyonunu çalıştırır.

## Yerelde çalıştırma

1. ZIP dosyasını aç ve terminalde `kurdiyen-futbol` klasörüne gir.
2. Node.js 22 veya daha yeni bir sürümle çalıştır.

   ```bash
   npm install
   npm start
   ```

3. Tarayıcıda [localhost:3000](http://localhost:3000/) adresini aç. İki ayrı oyuncuyla denemek için bir gizli pencere daha aç.
4. **Oda oluştur** düğmesiyle bir oda aç. Lobiden süreyi, oyuncu sayısını ve skor limitini ayarla. **Linki kopyala** ile açılan davetten diğer pencereyi odaya al.
5. Limon veya Mercan takımını seç. Oda sahibi **Maçı başlat** düğmesine basar. Birden fazla oyuncu bağlıysa her iki takımda da en az bir oyuncu gerekir. Tek oyuncuyla topu ve kontrolleri deneyebilirsin.

Mobilde soldaki joystick ile hareket et. Sağda **Pas** ve **Şut** var. Klavyede WASD veya yön tuşları, pas için **E** ve şut için **Boşluk** kullanılır. Boş topu önüne alarak sür. Rakibin taşıdığı topa önden temas ettiğinde topu kaparsın. Pas, yönündeki yakındaki takım arkadaşına yardım eder ve uygun takım arkadaşı yoksa baktığın yöne gider.

**Geri** veya tarayıcı geri tuşu maçtan çıkışta onay ister. Lobiden **Maça dön** ile yeniden sahaya girersin. Bağlantı kesilirse oyuncu sahadan düşer. Aynı sekme 60 saniye içinde yeniden bağlanırsa ayrılmış yeri, takımı ve oda kimliğini geri alır.

## Arkadaşların için Render’da ücretsiz yayın

1. Bu klasördeki kaynakları bir GitHub veya GitLab deposuna yükle. `package-lock.json` dosyasını ekle. `node_modules/` ve ZIP dosyasını depoya ekleme.
2. [Render Dashboard](https://dashboard.render.com/) sayfasında **New → Web Service** ile depoyu bağla.
3. **Language / Runtime** alanında **Node**, **Instance Type** alanında **Free** seç. Proje deponun kökündeyse **Root Directory** alanını boş bırak. Bir alt klasördeyse o klasörü gir.
4. **Build Command** için `npm ci --omit=dev`, **Start Command** için `npm start` yaz. Ortam değişkenlerine `NODE_VERSION=22.22.0` ve sağlık kontrolü yoluna `/healthz` ekleyebilirsin. Sunucu, Render’ın verdiği `PORT` değerinde dinler.
5. **Deploy Web Service** ile yayına al. Render’ın verdiği HTTPS adresini telefonda açıp bir oda oluştur. **Linki kopyala** düğmesinin verdiği `https://…onrender.com/?room=…` bağlantısını arkadaşlarına gönder. Oda koduyla da aynı siteye girip **Odaya katıl** seçilebilir.

Ücretsiz servis boşta uyuyabilir. Sonraki ziyaretin açılması yaklaşık bir dakika sürebilir. Odalar ve maçlar tek Node.js sürecinin belleğinde tutulur ve süreç yeniden başladığında kapanır. Bu dağıtımı tek instance olarak çalıştır. [Render ücretsiz planı](https://render.com/docs/free) · [WebSocket desteği](https://render.com/docs/websocket)

Aynı Wi-Fi üzerindeysen Render olmadan da deneyebilirsin. Sunucunun çalıştığı bilgisayarın yerel IP adresini kullanarak `http://YEREL-IP:3000/` adresinden oda oluştur ve o adresteki daveti paylaş.

## Dosya yapısı

```text
kurdiyen-futbol/
├── README.md
├── VIDEO-ANALIZI.md
├── package.json
├── package-lock.json
├── public/
│   ├── index.html
│   ├── style.css
│   ├── physics.js       Fizik, hareket, diskler ve top sahipliği
│   ├── game.js          Canvas çizimi ve anlık durum enterpolasyonu
│   ├── network.js       Socket.IO istemcisi ve yeniden bağlanma
│   ├── ui.js            Ekranlar, geri geçmişi ve kontroller
│   └── assets/
│       ├── icon/icon.png
│       └── fonts/
├── server/
│   ├── index.js         HTTP ve Socket.IO başlangıcı
│   ├── network.js       Odalar, girdi ve sunucu döngüsü
│   └── game.js          Santra, maç süresi, gol ve sonuç
└── test/
    ├── physics.test.js
    └── network.test.js
```

İkonu değiştirmek için `public/assets/icon/icon.png` dosyasını yeni PNG ile değiştir. Sekme ikonu ve üst çubuktaki ikon aynı referansı kullanır.

## Fizik ve doğrulama

Sunucu hareketi 60 Hz sabit adımla hesaplar ve 20 Hz anlık durum yollar. İstemci yalnızca hareket vektörü ve pas/şut eylemi gönderir. Çizim uzaktaki oyuncuları yaklaşık 96 ms’lik tamponla enterpole eder ve yerel oyuncuyu son sunucu durumundan en fazla 85 ms görsel olarak öngörür. Temaslar, top sahipliği, süre ve skor sunucuda belirlenir.

`npm test` komutu disk temasını, önden çalmayı ve yandan itmeyi, sürüş ve durmayı, sekmeyi, pası ve şutu, skor ve zaman limitini, ayrıca iki Socket.IO istemcisiyle oda akışını ve yeniden bağlanmayı doğrular. Görüntü ölçümleri ve uygulanan ayarlar [video analizi](VIDEO-ANALIZI.md) dosyasındadır.
