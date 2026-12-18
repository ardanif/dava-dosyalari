// Kullanım:  DAVA_SIFRE='oyun şifresi' node tools/sifrele.mjs [_plain/dava.json ...]
// Dosya verilmezse _plain/ içindeki bütün davaları işler.
// Her davayı şifreleyip cases/<kod>.json olarak yazar ve cases/index.json'u günceller.
// Yeni davalar "sirada" olarak eklenir; var olanların durumu ve sırası korunur.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sifrele, coz } from '../kripto.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pass = process.env.DAVA_SIFRE;
if (!pass) { console.error('DAVA_SIFRE ortam değişkeni gerekli.'); process.exit(1); }

const plainDir = join(root, '_plain'), casesDir = join(root, 'cases'), idxPath = join(casesDir, 'index.json');
mkdirSync(casesDir, { recursive: true });
const idx = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, 'utf8')) : { cases: [] };

// Şifre doğru mu? Var olan bir dosyayı çözmeyi dene.
if (idx.cases.length) {
  try { await coz(JSON.parse(readFileSync(join(casesDir, idx.cases[0].file), 'utf8')), pass); }
  catch { console.error('Bu şifre mevcut davaları açmıyor. Aynı oyun şifresini kullan.'); process.exit(1); }
}

function check(c) {
  const e = [];
  if (!c.id || !/^[a-z0-9-]+$/.test(c.id)) e.push('id küçük harf, rakam ve tire olmalı');
  if (!c.title) e.push('title boş');
  if (!Array.isArray(c.suspects) || !c.suspects.length) e.push('suspects gerekli');
  if (!Array.isArray(c.envelopes) || !c.envelopes.length) e.push('envelopes gerekli');
  if (!c.final || !c.suspects?.some(s => s.id === c.final.killer)) e.push('final.killer bir şüpheli id olmalı');
  (c.final?.questions || []).forEach((q, i) => { if (!Array.isArray(q.options) || typeof q.answer !== 'number' || !q.options[q.answer]) e.push(`final.questions[${i}].answer geçersiz`); });
  (c.envelopes || []).slice(0, -1).forEach((en, i) => {
    const g = en.gate;
    if (!g?.question || !(g.answers || []).length) e.push(`envelopes[${i}].gate soru ve answers gerekli`);
    else if (g.options?.length && !g.answers.every(a => g.options.includes(a))) e.push(`envelopes[${i}].gate answers seçeneklerde yok`);
  });
  if (!c.solution?.confession || !c.solution?.explanation) e.push('solution eksik');
  return e;
}

const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(plainDir).filter(f => f.endsWith('.json')).map(f => join(plainDir, f));
let maxOrder = Math.max(0, ...idx.cases.map(c => c.order || 0));
const all = files.map(f => [f, JSON.parse(readFileSync(f, 'utf8'))]).sort((a, b) => (a[1].order ?? 1e15) - (b[1].order ?? 1e15));
for (const [f, c] of all) {
  const err = check(c);
  if (err.length) { console.error(`✗ ${f}: ${err.join('; ')}`); process.exitCode = 1; continue; }
  const kod = createHash('sha256').update('dava:' + c.id).digest('hex').slice(0, 12);
  const { status, order, ...icerik } = c; // durum ve sıra şifreli dosyada değil, index'te
  writeFileSync(join(casesDir, kod + '.json'), JSON.stringify(await sifrele({ ...icerik, kod }, pass)));
  let row = idx.cases.find(r => r.id === kod);
  if (!row) { row = { id: kod, file: kod + '.json', order: ++maxOrder, status: status === 'yayinda' ? 'yayinda' : 'sirada', added: new Date().toISOString().slice(0, 10) }; idx.cases.push(row); console.log(`+ yeni: ${c.title} → ${kod} (${row.status})`); }
  else console.log(`↻ güncellendi: ${c.title} → ${kod}`);
}
idx.cases.sort((a, b) => a.order - b.order);
writeFileSync(idxPath, JSON.stringify(idx, null, 1) + '\n');
