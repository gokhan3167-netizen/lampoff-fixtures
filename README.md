# LampOff fixture data

LampOff uygulaması için GDTF Share'den eşitlenen hafif 3D gövde + plan sembolü ve mod / Ch verisi (GitHub Pages ile sunulur).

- `index.json` — `{ v, t, n, f: { id: [rid, uploader, üretici, fixture, anahtar…] } }`
- `f/<id>.json` — bir fixture: `{ b, m, n, k, pan, tilt, g, ms, sym, src, up, rid, rev, mod }` (biçim `conv.js`'te)
- `liste.json` — mod / Ch bilgisi olan bütün fixture'lar (3D modeli olmayanlar dahil): `{ v, t, n, f: { id: [rid, uploader, üretici, model, tip] } }`
- `d/<id>.json` — bir fixture'ın modları, `scripts/gdtf.mjs`'in gömülü kütüphanesiyle aynı biçim: `{ b, m, t, modes, pr, tr, ba, sz, src, up, rid, rev, mod }` (`mod.js`)
- `k/<ilk harf>.json` — uygulamanın baktığı anahtar parçaları: `{ anahtar: [id, rid, yükleyen] }` (iki fixture'a giden anahtar yazılmaz)
- `durum.json` — eşitleyicinin hangi revizyonu işlediği (modelsiz olanlar dahil)

Eşitleme: `.github/workflows/esitle.yml` saatte bir (kopyası `esitle.yml`) (GDTF Share şartı: önbellek ≤ 24 saat). Hesap yalnız GitHub secret'ta: `GDTF_USER`, `GDTF_PASS`.
`conv.js` = `lampoff_android/www/fx3d/conv.js` ile, `mod.js` = `lampoff_android/scripts/gdtf.mjs` › `parseGDTF` ile aynı tutulmalı.

Fixture data: GDTF Share (gdtf-share.com) · Powered by GDTF. Ham GDTF dosyası burada saklanmaz.
