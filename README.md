# LampOff fixture data

LampOff uygulaması için GDTF Share'den eşitlenen hafif 3D gövde + plan sembolü verisi (GitHub Pages ile sunulur).

- `index.json` — `{ v, t, n, f: { id: [rid, uploader, üretici, fixture, anahtar…] } }`
- `f/<id>.json` — bir fixture: `{ b, m, n, k, pan, tilt, g, ms, sym, src, up, rid, rev, mod }` (biçim `conv.js`'te)
- `k/<ilk harf>.json` — uygulamanın baktığı anahtar parçaları: `{ anahtar: [id, rid, yükleyen] }` (iki fixture'a giden anahtar yazılmaz)
- `durum.json` — eşitleyicinin hangi revizyonu işlediği (modelsiz olanlar dahil)

Eşitleme: `.github/workflows/esitle.yml` 2 saatte bir (GDTF Share şartı: önbellek ≤ 24 saat). Hesap yalnız GitHub secret'ta: `GDTF_USER`, `GDTF_PASS`.
`conv.js` = `lampoff_android/www/fx3d/conv.js` ile aynı tutulmalı (anahtarlar uygulamayla eşleşsin).

Fixture data: GDTF Share (gdtf-share.com) · Powered by GDTF. Ham GDTF dosyası burada saklanmaz.
