// LampOff fixture sunucusu — GDTF Share eşitleyici (Gökhan, 5 Ara 2026).
// GDTF Share API (https://gdtf-share.com/help/developers/gdtf_share_dev/gdtf_share_api_1/) ile listeyi alır,
// her fixture'ın en yeni revizyonunu indirir, conv.js ile hafif 3D gövde + plan sembolüne çevirir ve
// f/<id>.json + index.json olarak yazar; mod.js ile her fixture'ın mod / Ch bilgisini d/<id>.json + liste.json'a yazar (6 Ara) (GitHub Pages'ten uygulamaya verilir). Ham GDTF hiçbir yere yazılmaz.
// Şartlar: önbellek 24 saatten eski olamaz → iş 2 saatte bir çalışır, yalnız değişen revizyonlar iner.
// Kullanım: GDTF_USER=... GDTF_PASS=... node esitle.mjs [çıktı klasörü]   (BUDGET_MIN: süre sınırı, dk; DENEME: en çok N indirme)
import fs from 'fs'; import zlib from 'zlib'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const C = require('./conv.js'); const M = require('./mod.js');
const API = process.env.GDTF_API || 'https://gdtf-share.com/apis/public/';
const USER = process.env.GDTF_USER, PASS = process.env.GDTF_PASS;
const OUT = process.argv[2] || '.', BUDGET = (+process.env.BUDGET_MIN || 50) * 60000, MAXN = +process.env.DENEME || 0;
const T0 = Date.now();
let cookie = '';
async function api(p, o = {}) {
  const h = Object.assign({}, o.headers || {}); if (cookie) h.Cookie = cookie;
  const r = await fetch(API + p, Object.assign({ signal: AbortSignal.timeout(180000) }, o, { headers: h }));
  const sc = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [];
  if (sc.length) cookie = sc.map(c => c.split(';')[0]).join('; ');
  return r;
}
async function login() {
  const j = await (await api('login.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: USER, password: PASS }) })).json();
  if (!j.result) throw new Error('GDTF Share girişi olmadı: ' + j.error);
}
function readZip(buf) { let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return () => null;
  const count = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const files = new Map();
  for (let i = 0; i < count; i++) { if (buf.readUInt32LE(p) !== 0x02014b50) break; const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    files.set(buf.toString('utf8', p + 46, p + 46 + nlen), { method, csize, off }); p += 46 + nlen + xlen + clen; }
  return n => { const f = files.get(n); if (!f) return null; const ln = buf.readUInt16LE(f.off + 26), lx = buf.readUInt16LE(f.off + 28), d = buf.subarray(f.off + 30 + ln + lx, f.off + 30 + ln + lx + f.csize); return new Uint8Array(f.method === 8 ? zlib.inflateRawSync(d) : Buffer.from(d)); }; }
const norm = s => String(s || '').toLowerCase().replace(/[™®]/g, '').replace(/\s+/g, ' ').trim();
const idOf = it => String(it.uuid || '').toLowerCase().replace(/[^0-9a-f-]/g, '') || 'r' + it.rid;

if (!USER || !PASS) { console.log('GDTF_USER / GDTF_PASS secret yok'); process.exit(1); }
fs.mkdirSync(OUT + '/f', { recursive: true }); fs.mkdirSync(OUT + '/d', { recursive: true });
const IX = OUT + '/index.json', ST = OUT + '/durum.json', LS = OUT + '/liste.json';
// durum.json: { id: { r: rid, ok: 1|0 } } — modelsiz (dönüşmeyen) revizyonlar tekrar indirilmesin diye
let st = {}; try { st = JSON.parse(fs.readFileSync(ST, 'utf8')); } catch (_) { }
let ix = { v: 1, f: {} }; try { ix = JSON.parse(fs.readFileSync(IX, 'utf8')); } catch (_) { }
// liste.json: mod / Ch bilgisi olan bütün fixture'lar (3D modeli olmayanlar dahil) — { v, t, n, f: { id: [rid, yükleyen, üretici, model, tip] } }
let ls = { v: 1, f: {} }; try { ls = JSON.parse(fs.readFileSync(LS, 'utf8')); } catch (_) { }

await login();
const L = ((await (await api('getList.php')).json()).list) || [];
if (!L.length) { console.log('liste boş, hiçbir şey değişmedi'); process.exit(1); }
// aynı üretici + fixture için: üretici yüklemesi önce, sonra en yeni, sonra en yüksek rid
const best = new Map(), sc = x => [x.uploader === 'Manuf.' ? 1 : 0, +x.lastModified || 0, +x.rid || 0];
for (const it of L) { const k = norm(it.manufacturer) + '|' + norm(it.fixture), b = best.get(k);
  if (!b) { best.set(k, it); continue; } const A = sc(it), B = sc(b); for (let i = 0; i < 3; i++) if (A[i] !== B[i]) { if (A[i] > B[i]) best.set(k, it); break; } }
const want = new Map(); for (const it of best.values()) { let id = idOf(it); if (want.has(id)) id += '-' + it.rid; want.set(id, it); }
console.log(`${L.length} revizyon · ${want.size} fixture`);
// GDTF Share'den kalkanlar
let del = 0; for (const id of Object.keys(st)) if (!want.has(id)) { delete st[id]; delete ix.f[id]; delete ls.f[id]; for (const d of ['f', 'd']) try { fs.unlinkSync(`${OUT}/${d}/${id}.json`); } catch (_) { } del++; }
// uploader / ad değişmiş olabilir: index satırını her seferinde listeden tazele
for (const [id, it] of want) { if (ix.f[id]) { ix.f[id][1] = it.uploader || ''; ix.f[id][2] = it.manufacturer || ''; ix.f[id][3] = it.fixture || ''; } if (ls.f[id]) ls.f[id][1] = it.uploader || ''; }
// d (mod/Ch) alanı olmayanlar da iner: 6 Ara'dan önce işlenen bütün fixture'lar bir kez yeniden iner
const todo = [...want].filter(([id, it]) => !st[id] || st[id].r !== +it.rid || st[id].d === undefined).sort((a, b) => (+b[1].lastModified || 0) - (+a[1].lastModified || 0));
console.log(`yeni / değişen: ${todo.length}, kalkan: ${del}`);
let ok = 0, noModel = 0, fail = 0, n = 0, stop = false;
async function one([id, it]) {
  let buf = null;
  for (let t = 0; t < 3 && !buf; t++) {
    try { const r = await api('downloadFile.php?rid=' + it.rid);
      if (r.status === 401 || r.status === 403) { await login(); continue; }
      const b = Buffer.from(await r.arrayBuffer()); if (r.ok && b[0] === 0x50 && b[1] === 0x4B) buf = b;
    } catch (_) { await new Promise(r => setTimeout(r, 3000)); }
  }
  if (!buf) { fail++; return; }
  // mod / Ch (gömülü kütüphaneyle aynı biçim: scripts/gdtf.mjs)
  let md = null; try { md = M.parseGDTF(buf); } catch (e) { }
  const meta = { src: 'GDTF Share', up: it.uploader || '', rid: +it.rid, rev: it.revision || '', mod: +it.lastModified || 0 };
  if (md && !md.b) md.b = it.manufacturer || '';
  if (md) { fs.writeFileSync(`${OUT}/d/${id}.json`, JSON.stringify(Object.assign(md, meta))); ls.f[id] = [+it.rid, it.uploader || '', md.b, md.m, md.t]; }
  else { delete ls.f[id]; try { fs.unlinkSync(`${OUT}/d/${id}.json`); } catch (_) { } }
  const dd = md ? 1 : 0;
  let r = null; try { r = C.convert(readZip(buf)); } catch (e) { }
  if (r && r.sym && Math.max(r.sym.w, r.sym.l) < 0.1) r.sym = null;
  if (!r) { st[id] = { r: +it.rid, ok: 0, d: dd }; delete ix.f[id]; try { fs.unlinkSync(`${OUT}/f/${id}.json`); } catch (_) { } noModel++; return; }
  delete r.tri;
  // atıf: GDTF Share şartı — kimin yüklediği (Manuf. / kullanıcı) görünmeli
  Object.assign(r, meta);
  fs.writeFileSync(`${OUT}/f/${id}.json`, JSON.stringify(r));
  ix.f[id] = [+it.rid, it.uploader || '', it.manufacturer || '', it.fixture || '', ...r.k];
  st[id] = { r: +it.rid, ok: 1, d: dd }; ok++;
}
const Q = todo.slice(0, MAXN || todo.length);
await Promise.all([0, 1, 2].map(async () => {
  while (Q.length && !stop) { if (Date.now() - T0 > BUDGET) { stop = true; break; } await one(Q.shift()); n++; if (n % 100 === 0) console.log(`${n}/${todo.length} · ${((Date.now() - T0) / 60000).toFixed(1)} dk`); }
}));
ix.v = 1; ix.t = new Date().toISOString(); ix.n = Object.keys(ix.f).length; ix.kalan = todo.length - n;
ix.atif = 'Fixture data: GDTF Share (gdtf-share.com) · Powered by GDTF';
fs.writeFileSync(IX, JSON.stringify(ix)); fs.writeFileSync(ST, JSON.stringify(st));
ls.v = 1; ls.t = ix.t; ls.n = Object.keys(ls.f).length; ls.atif = ix.atif; fs.writeFileSync(LS, JSON.stringify(ls));
// uygulama için anahtar parçaları: k/<ilk harf>.json = { anahtar: [id, rid, yükleyen] }; iki fixture'a giden anahtar yazılmaz (belirsiz)
const K = new Map(); for (const [id, a] of Object.entries(ix.f)) for (const k of a.slice(4)) { if (!k || k.length < 4) continue; const v = K.get(k); K.set(k, v === undefined || v === id ? id : ''); }
const sh = k => /[a-z0-9]/.test(k[0]) ? k[0] : 'u' + k.codePointAt(0).toString(16), S = {};
for (const [k, id] of K) if (id) { const c = sh(k); (S[c] = S[c] || {})[k] = [id, ix.f[id][0], ix.f[id][1]]; }
fs.rmSync(OUT + '/k', { recursive: true, force: true }); fs.mkdirSync(OUT + '/k', { recursive: true });
for (const c in S) fs.writeFileSync(`${OUT}/k/${c}.json`, JSON.stringify(S[c]));
console.log(`bitti: ${ok} dönüştü (mod/Ch: ${ls.n} fixture), ${noModel} modelsiz, ${fail} inmedi, sırada kalan ${ix.kalan} · index ${ix.n} fixture, ${(fs.statSync(IX).size / 1048576).toFixed(2)} MB`);
if (fail > 20 && !ok) process.exit(1);
