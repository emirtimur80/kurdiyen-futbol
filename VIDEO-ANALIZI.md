# Kurdiyen Futbol · Video analizi

Kaynak, yüklenen Stickman Party futbol klibi. Video akışı 720 × 1280, 60 fps ve 3.722 kare. Ses dahil dosya yaklaşık 62,1 saniye. Zaman damgaları video içindeki konumlardır.

| İnceleme | Görünen davranış |
| --- | --- |
| İlk santra, 00:00,5–00:03,0 | Dikey ve büyük ölçüde sabit kamera. İki saha oyuncusu her yarıda karşılıklı diziliyor. Her kalede bir kaleci var. Sayaç 90'dan başlıyor. |
| Saha, 00:03,0 ve 00:07,0 | Çizgi merkezleri yaklaşık x=94–625, y=211–1062. Saha 531 × 851 görüntü pikseli. Orta yuvarlak yarıçapı yaklaşık 132 px. Kale açıklığı yaklaşık 180 px. Top çapı yaklaşık 38–40 px. |
| Taşıma ve yön değiştirme, 00:03,0–00:05,5 | Turkuaz oyuncu topa ulaşıyor, yön değiştiriyor ve top öndeki konumunu takip ediyor. Serbest top ile sürülen top arasında belirgin bir hız ve konum farkı var. |
| Uzun taşıma, 00:07,5–00:09,2 | Kırmızı-sarı oyuncu orta sahadan aşağı doğru ilerlerken top önde kalıyor. 7,5–9,0 arası karelerde yaklaşık 42–50 px merkez ayrımı görülüyor. |
| Kaleci, 00:05,5–00:07,0 ve 00:24,8–00:27,1 | Kale önünde top kısa süre kaleciye bitişik kalıyor. Kaleciler kale boyunca yatay konum değiştiriyor. |
| Mücadele, 00:38,45–00:41,5 ve 00:50,5–00:53,0 | Birden çok gövde topa çok yaklaşıyor. 39–41 civarında takipçi yakındayken turkuaz taşıma bir süre sürüyor. 50,5–53 aralığında topun önde yeniden belirdiği mücadeleler var. Örtüşen gövdeler ve görünmeyen kontrol girdileri, kesin bir temas açısı veya sahiplik bayrağı çıkarmaya izin vermiyor. |
| Serbest top, 00:42–00:47 | Top önce yan sınıra gidiyor, sonra oyuncu grubundan çıkıp karşı kaleye kadar yuvarlanıyor. |
| Goller ve sonuç, yaklaşık 00:34,8, 00:46,8 ve 00:58,1 | Kısa gol bildirimi, bekleme ve orta noktadan yeniden başlama. Üçüncü golde sayaç yaklaşık 30 saniye gösterirken kazanan ekranı açılıyor. Varsayılan süre ve skor limiti için dayanak. |
| Arayüz | İki yanda döndürülmüş skor/sayaç, sol yanda duraklatma ve portrenin sağ altında tek görünür joystick. Bu klipte ayrı pas ve şut düğmeleri ile çevrimiçi lobi görünmüyor. |

Videoda oyuncular kısa yaylar çizerek yön değiştiriyor. Joystick'in güvenilir bırakma anı, fizik kütleleri, gerçek hitbox'lar ve sahiplik değişimlerinin iç durumu görüntüden çıkarılamıyor. Oyunda üst skor şeridi, solda joystick, sağda pas ve şut, çevrimiçi lobi ve yalnızca önden top çalma kullanıcı isteğine göre uygulanacak. 

## Kare takibi ve ölçüm

Video baştan sona tarandı. Görsel inceleme için 0,5 saniye aralıklı kontakt sayfaları, ölçüm için seçili bölümlerde 1/60 saniyelik kareler kullanıldı. Turkuaz gövdenin parlak bölgesi ve topun siyah-beyaz deseni takip edildi. Hız, 10 karedeki merkez farkından hesaplandı. Temas ve örtülme karelerinde gövde merkezi birkaç piksel kayabilir ve bazı top eşleşmeleri elendi.

| Yer | Ölçüm |
| --- | --- |
| 00:04,15–00:05,27, yukarı sürüş | Seçili 10 karelik aralıkların medyanı yaklaşık 208 px/sn. |
| 00:44,83–00:46,99, serbest koşu | Medyan yaklaşık 215 px/sn. Kesintisiz koşu aralıklarının çoğu yaklaşık 190–235 px/sn. |
| 00:57,00–00:57,96, topa sahip hücum | Medyan yaklaşık 194 px/sn. Oyuncu yukarı çıkarken yön de değiştiriyor. |
| 00:03,14–00:05,28, 00:41,48–00:42,25 ve 00:56,90–00:57,97 | Görülebilir taşıma örneklerinde 37 merkez ayrımının ortadaki yarısı 50–58 px. Medyan 53 px. |
| 00:42,50–00:43,33 | Serbest topun merkezi yaklaşık x=330’dan x=136’ya gidip x=158’e dönüyor. Sınırdan dönüş görünür. Kesin sekme katsayısı için topun temas karesi ve kamera koordinatları yeterince güvenilir değil. |

## Yan yana karşılaştırma ve son ayarlar

Oyundan iki takımda ikişer oyuncu bulunan gerçek bir çevrimiçi maç karesi alındı. Referansın 00:04,167 karesiyle karşılaştırmada iki sahada da kale açıklıkları sahanın yaklaşık üçte biri, orta yuvarlak yaklaşık yarısı genişlikte. Top her iki sahnede de taşıyıcının önünde. Oyunda özgün diskler, Limon ve Mercan renkleri, üstte skor ve iki altta mobil kontrol alanı kullanıldı.

| Ölçüt | Kurdiyen Futbol |
| --- | --- |
| Saha ve kale | 510 × 810 fizik birimi, 168 birim kale, 125 birim orta yuvarlak yarıçapı. |
| Top ve taşıma | Top yarıçapı 18, oyuncu yarıçapı 26. İlk 47 birim taşıma ayrımı 50’ye çıkarıldı. Referans sahasını 810 birim yüksekliğe ölçekleyince gözlenen 53 px medyanı yaklaşık 50,5 birim ediyor. |
| Düz hız ve durma | İlk 218 birim/sn üst hız 210’a indirildi. Yön ve hız ayrı yumuşatılır. Girdi bırakıldığında kısa bir kayma sonrası oyuncu durur ve top önünde kalır. Duvar topu durdurduğunda oyuncunun duvara dönük hız bileşeni sıfırlanır. |
| Serbest top | Oyuncu/top kütleleri 4,4 ve 0,85. Serbest topa saniyede 0,59 üstel sönüm uygulanır. Topun sınır ve direk sekme katsayısı 0,80. Pas 490, şut 810 birim/sn taban hızla ayrılır. Bunlar hissi ayarlamak için seçilen oyun parametreleri. |
| Top çalma | Ön temas için yön vektörüyle topa bakan vektörün skaler çarpımı en az 0,66, yaklaşık ±49° olmalı. Disklerin temasına 0,75 birim tolerans verilir. Yandan temas taşıyıcıyı iter. Çalma topu yeni taşıyıcının önüne alır ve 180 ms boyunca tekrar çalınmayı engeller. |
| Maç akışı | Varsayılan 90 saniye ve 3 gol. Santra, gol bildirimi ve yeniden diziliş sunucuda çalışır. Otomatik kaleciler hat boyunca hareket eder ve topu sektirir. |

39–41 saniyedeki kenardan yaklaşma ile 50–53 saniyedeki önden mücadeleler ayrı test sahnelerine dönüştürüldü. Önden gövde teması, önde olup temas etmeme, yandan itme ve takım arkadaşının sahipliği değiştirmemesi otomatik olarak sınandı. Testler sahnelerin fiziksel koşullarını doğrular. Videodaki gizli girdiler ve sahiplik durumları bilinmediğinden bu temaslar için kare bazında aynı sonuç iddiası yoktur.
