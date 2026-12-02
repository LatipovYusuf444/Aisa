// Mahsulot importi: warnings / warningsTruncated (bloklamaydigan ogohlantirishlar) va ustunlar yo'riqnomasi (qo'shimcha birlik, narx valyutalari).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

test('tur: warnings errors bilan bir xil shaklda, ikkalasi ixtiyoriy (eski backend)', () => {
  const tur = manba('src/types/catalog.ts');
  assert.match(tur, /warnings\?: MahsulotImportNatijasi\["errors"\];\s*warningsTruncated\?: boolean;/);
});

test('import oynasi: ogohlantirish kartasi, jadval xatolar ostida, yo\'riqnoma fayl tanlash yonida', () => {
  const oyna = manba('src/Pages/Mahsulotlar/index.tsx');
  assert.match(oyna, /\.\.\.\(natija\.warnings\?\.length\?\[\[t\("excelImport\.stats\.warnings"\),natija\.warnings\.length,/);
  assert.match(oyna, /<ImportOgohlantirishlari qatorlar=\{natija\.warnings\?\?\[\]\} qisqartirilgan=\{natija\.warningsTruncated===true\}\/>/);
  assert.match(oyna, /\{t\("excelImport\.maxSizeHint"\)\}<\/p>\s*<ImportUstunlari\/>/);
  // Ogohlantirishlar xatolar jadvalidan keyin keladi.
  assert.ok(oyna.indexOf('rowErrorsTitle') < oyna.indexOf('<ImportOgohlantirishlari'));
});

test('yo\'riqnoma: yangi ustunlar (narx valyutalari, qo\'shimcha birlik 1..3) ro\'yxatda', () => {
  const k = manba('src/Pages/Mahsulotlar/MahsulotImportQoshimcha.tsx');
  for (const ustun of ['Sotuv narx valyuta', 'Tan narx valyuta', 'Ulgurji narx valyuta', "Qo'shimcha birlik 1", 'Koeffitsient 1', "Qo'shimcha birlik narxi 1", "Qo'shimcha birlik shtrix-kodi 1", 'Nomi*', 'Birlik*', 'Sotuv narx*', 'Tizim ID', 'Valyuta']) {
    assert.ok(k.includes(`"${ustun}"`), ustun);
  }
  // Ogohlantirish jadvali bloklamasligi aytilgan, 500 chegarasi yozuvi.
  assert.match(k, /qisqartirilgan && <div[^>]*>\{t\("excelImport\.warningsTruncated"\)\}<\/div>/);
});

test('dry-run da umumiy "Saqlandi" toasti chiqmaydi', () => {
  assert.match(manba('src/api/catalogApi.ts'), /headers: \{ "Content-Type": null \},\s*\/\/[^\n]*\n\s*muvaffaqiyatniYashirish: dryRun,/);
});

test('tarjimalar: uz va ru excelImport kalitlari bir xil', () => {
  const kalitlar = (o, p = '') => Object.entries(o).flatMap(([key, v]) => (v && typeof v === 'object' ? kalitlar(v, `${p}${key}.`) : [`${p}${key}`]));
  const uz = JSON.parse(manba('src/i18n/locales/uz/mahsulotlar.json')).excelImport;
  const ru = JSON.parse(manba('src/i18n/locales/ru/mahsulotlar.json')).excelImport;
  assert.deepEqual(kalitlar(uz).sort(), kalitlar(ru).sort());
  for (const kalit of ['stats.warnings', 'warningsTruncated', 'rowWarningsTitle', 'rowWarningsHint', 'columns.title', 'columns.notes.extraUnits', 'columns.notes.prices']) assert.ok(kalitlar(uz).includes(kalit), kalit);
});
