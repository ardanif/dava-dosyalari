// Kullanım:  DAVA_SIFRE='oyun şifresi' node tools/coz.mjs
// cases/ içindeki şifreli davaları çözüp _plain/<id>.json olarak yazar (düzenlemek için).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coz } from '../kripto.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pass = process.env.DAVA_SIFRE;
if (!pass) { console.error('DAVA_SIFRE ortam değişkeni gerekli.'); process.exit(1); }
mkdirSync(join(root, '_plain'), { recursive: true });
const idx = JSON.parse(readFileSync(join(root, 'cases/index.json'), 'utf8'));
for (const r of idx.cases) {
  const c = await coz(JSON.parse(readFileSync(join(root, 'cases', r.file), 'utf8')), pass);
  delete c.kod;
  writeFileSync(join(root, '_plain', c.id + '.json'), JSON.stringify({ ...c, order: r.order }, null, 1));
  console.log(r.id, '→', c.id);
}
