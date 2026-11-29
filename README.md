# Kağıttan Oyuna

Kağıda 4 renkle çizilen 2D platform bölümünü telefon kamerasıyla fotoğraflayıp saniyeler içinde oynanabilir oyuna çeviren PWA. Görüntü işleme tamamen tarayıcıda (OpenCV.js, Web Worker) çalışır; AI API maliyeti yoktur.

| Renk | Oyun nesnesi |
| --- | --- |
| Siyah | Zemin, platform, duvar |
| Kırmızı | Tuzak (başlangıca döndürür) |
| Yeşil | Bitiş bayrağı |
| Mavi | Başlangıç noktası |

## Çalıştırma

```bash
npm install        # postinstall, opencv.js'i public/opencv/ altına kopyalar
npm run dev        # http://localhost:3000/debug
npm test           # pipeline + şema testleri (Node'da gerçek OpenCV ile)
npm run build
```

`/debug` sayfasında fotoğraf çek / seç ya da "Örnek fotoğraf" ile sentetik bir çekim üret. Her pipeline adımının ara görüntüsü, adım süreleri ve oluşan bölüm JSON'u gösterilir; "Oyna" ile bölüm açılır (klavye: ok tuşları / WASD / boşluk, dokunmatik: ekrandaki tuşlar).

## Yapı

```
src/
  vision/      fotoğraf -> grid (saf TS; cv dışarıdan verilir)
    pipeline.ts        adımları sıraya dizer, süre ölçer, Mat belleğini temizler
    steps/             detectPaper, warp, normalizeLight, classifyColors, denoise, toGrid
    validate.ts        başlangıç/bitiş düzeltmeleri
    config.ts          HSV aralıkları ve eşikler
    worker.ts          Web Worker (Comlink), opencv.js'i yükler
    dev/synthetic.ts   sentetik "çekilmiş fotoğraf" üretici (test ve demo)
  levels/      LevelData şeması (zod), RLE codec, greedy mesh, buildLevel
  game/        Phaser 3 Arcade sahnesi, dokunmatik girdi, kodla üretilen dokular
  components/  GameView, TouchControls, GridPreview, RawCanvas
  app/debug/   geliştirici test sayfası
tests/         Vitest
```

## Pipeline özeti

1. Uzun kenarı 1280 px'e küçült.
2. Kağıdı bul: Otsu eşik ve Canny kenar adaylarından alanı büyük olan dörtgen.
3. Perspektif düzelt: 1152 × 768 tuvale, kenarlardan %2 kırparak. Dikey kağıt yataya çevrilir; ters algılanırsa zemin-altta sezgisiyle otomatik döner.
4. Işık normalizasyonu (flat-field): 1/8 ölçekte dilate + blur ile arka plan tahmini, görüntü arka plana bölünür.
5. HSV sınıflandırma: doygunluk eşiği kağıt istatistiğinden (ortalama + 4σ) hesaplanır; çok koyu pikseller siyah, orta koyular adaptif eşikle doğrulanır.
6. Gürültü: OPEN 3×3, CLOSE 5×5, küçük lekeleri at, siyahı 1 px kalınlaştır.
7. Grid: 48 × 32 hücre; doluluk eşiği siyah %12, kırmızı %20. Dolu blokların komşu hücreye taşması kenar şeridi analiziyle ayıklanır.
8. Mavi ve yeşilin en büyük lekesinin merkezi başlangıç ve bitiş olur.
