// Sotuv/qaytarish qatorlarida mahsulot nomi backenddan (02.12): items[].modification { name, product { name } } — joriy nom.
// Katalogdan to'ldirish vaqtinchalik kodi olib tashlangan; nom item.modification.product.name, ostida variant nomi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

test('nom: product.name → modification.name (bo\'sh "" o\'tkazib yuboriladi) → "topilmadi"', () => {
  const modal = manba('src/Pages/Savdo/SotuvTafsilotlariModal.tsx');
  assert.match(modal, /return item\.modification\?\.product\?\.name \|\| item\.modification\?\.name \|\| t\("common\.mahsulotNomiTopilmadi"\);/);
  // Variant nomi faqat bo'sh bo'lmasa va mahsulot nomidan farq qilsa, nom ostida.
  assert.match(modal, /variant && item\.modification\?\.product\?\.name && variant !== item\.modification\.product\.name\.trim\(\) \? variant : ""/);
  assert.equal((modal.match(/data-variant-nomi/g) ?? []).length, 2);
});

test('vaqtinchalik katalogdan to\'ldirish kodi yo\'q', () => {
  assert.equal(existsSync(new URL('../src/lib/sotuvQatorNomlari.ts', import.meta.url)), false);
  assert.ok(!manba('src/api/savdoApi.ts').includes('sotuvQatorNomlariniToldirish'));
  assert.ok(!manba('src/Pages/HisobotUchot/HisobotSotuvKorish.tsx').includes('sotuvQatorNomlariniToldirish'));
});
