// Inventarizatsiya: qoldiqni Excel'dan yuklash — shablon, dry-run hisoboti, importni tasdiqlash, zeroMissing, qatorsiz qoralama.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as lib from '../src/lib/inventarizatsiyaImporti.ts';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

const namuna = {
  dryRun: true, total: 7, matched: 3, notFound: 1, ambiguous: 1, errors: 2,
  summary: { surplus: 3, shortage: 0, unchanged: 0 }, zeroed: 0, imported: 0, warnings: [],
  rows: [
    { row: 6, status: 'notFound', productId: null, modificationId: null, name: null, unit: null, systemQty: null, actualQty: null, diff: null, entered: null, message: 'Mahsulot topilmadi: xyz', code: 'errors.inventory.stock_take_import_row_not_found' },
    { row: 2, status: 'matched', productId: 'p1', modificationId: 'm1', name: 'silk moy 500ml', unit: 'dona', systemQty: '5', actualQty: '708', diff: '703', entered: null, message: null, code: null },
    { row: 3, status: 'matched', productId: 'p2', modificationId: 'm2', name: 'cola', unit: 'dona', systemQty: '0', actualQty: '150', diff: '150', entered: { unit: 'Karobka', quantity: '10' }, message: null, code: null },
    { row: 4, status: 'ambiguous', productId: null, modificationId: null, name: null, unit: null, systemQty: null, actualQty: null, diff: null, entered: null, message: 'lexi 600ml — 2 ta mahsulotga mos keladi', code: 'errors.inventory.stock_take_import_row_ambiguous' },
    { row: 5, status: 'error', productId: 'p3', modificationId: 'm3', name: 'sement', unit: 'kg', systemQty: null, actualQty: null, diff: null, entered: null, message: 'Birlik topilmadi', code: 'errors.inventory.stock_take_import_row_unit_unknown' },
  ],
};

test('hisobot: maydonlar o\'qiladi, qatorlar fayl tartibida, entered saqlanadi', () => {
  const h = lib.importHisobotiniOqish(namuna);
  assert.equal(h.dryRun, true);
  assert.deepEqual([h.total, h.matched, h.notFound, h.ambiguous, h.errors], [7, 3, 1, 1, 2]);
  assert.deepEqual(h.summary, { surplus: 3, shortage: 0, unchanged: 0 });
  assert.deepEqual(h.rows.map((r) => r.row), [2, 3, 4, 5, 6]);
  assert.deepEqual(h.rows[1].entered, { unit: 'Karobka', quantity: '10' });
  assert.equal(h.rows[0].diff, '703');
  // { data: ... } konverti ham o'qiladi; hisobot bo'lmagan javob — null.
  assert.equal(lib.importHisobotiniOqish({ data: namuna }).total, 7);
  assert.equal(lib.importHisobotiniOqish({ id: 'x' }), null);
  assert.equal(lib.importHisobotiniOqish(null), null);
});

test('muammoli qatorlar: topilmagan, noaniq va xatoli; zeroMissing to\'sig\'i sanog\'i', () => {
  const h = lib.importHisobotiniOqish(namuna);
  assert.deepEqual(lib.muammoliQatorlar(h).map((r) => [r.row, r.status]), [[4, 'ambiguous'], [5, 'error'], [6, 'notFound']]);
  // Ogohlantirish bo'lmasa: mahsuloti aniqlanmagan (modificationId yo'q) muammoli qatorlar.
  assert.equal(lib.aniqlanmaganQatorlarSoni(h), 2);
  const ogohlantirishli = lib.importHisobotiniOqish({ ...namuna, zeroed: 3, warnings: [
    { code: lib.ZERO_MISSING_KODI, message: "3 ta mahsulot qoldig'i 0 ga tushiriladi", count: 3 },
    { code: lib.ZERO_UNRESOLVED_KODI, message: '', count: 5 },
  ] });
  assert.equal(ogohlantirishli.zeroed, 3);
  assert.equal(ogohlantirishli.warnings.length, 2);
  assert.equal(lib.aniqlanmaganQatorlarSoni(ogohlantirishli), 5);
});

test('400 zero_refused tanasidagi hisobot ham o\'qiladi', () => {
  const tana = { success: false, statusCode: 400, code: lib.ZERO_REFUSED_KODI, message: 'rad etildi', count: 2, ...namuna, dryRun: false };
  const h = lib.importHisobotiniOqish(tana);
  assert.equal(h.dryRun, false);
  assert.equal(h.notFound, 1);
});

test('fayl tekshiruvi: faqat .xlsx, 8 MB gacha', () => {
  assert.equal(lib.importFayliXatosi({ name: 'qoldiq.XLSX', size: 1000 }), null);
  assert.equal(lib.importFayliXatosi({ name: 'qoldiq.xls', size: 1000 }), 'onlyXlsx');
  assert.equal(lib.importFayliXatosi({ name: 'qoldiq.csv', size: 10 }), 'onlyXlsx');
  assert.equal(lib.importFayliXatosi({ name: 'katta.xlsx', size: 8 * 1024 * 1024 + 1 }), 'tooLarge');
  assert.equal(lib.importFayliXatosi({ name: 'chegara.xlsx', size: 8 * 1024 * 1024 }), null);
});

test('Content-Disposition fayl nomi va matnli sonlar', () => {
  assert.equal(lib.dispositionFaylNomi(`attachment; filename="inventarizatsiya.xlsx"; filename*=UTF-8''%D0%B8%D0%BD%D0%B2.xlsx`), 'инв.xlsx');
  assert.equal(lib.dispositionFaylNomi('attachment; filename="shablon.xlsx"'), 'shablon.xlsx');
  assert.equal(lib.dispositionFaylNomi(''), '');
  assert.equal(lib.sonQiymati('0.350'), 0.35);
  assert.equal(lib.sonQiymati(null), null);
  assert.equal(lib.sonQiymati('abc'), null);
});

test('API: shablon blob, import multipart + dryRun/zeroMissing, xato oynada (toast emas)', () => {
  const api = manba('src/api/omborApi.ts');
  assert.match(api, /"\/inventory\/stock-takes\/import\/template", \{\s*params: \{ warehouseId, withStock \},\s*responseType: "blob",\s*xatoniYashirish: true,/);
  assert.match(api, /`\/inventory\/stock-takes\/\$\{id\}\/import`, form, \{\s*params: \{ dryRun: sozlama\.dryRun, zeroMissing: sozlama\.zeroMissing \},\s*\/\/[^\n]*\n\s*headers: \{ "Content-Type": null \},\s*xatoniYashirish: true,/);
  assert.match(api, /form\.append\("file", file\)/);
  // Tekshiruvda umumiy "Saqlandi" toasti chiqmaydi (hech narsa yozilmaydi).
  assert.match(api, /muvaffaqiyatniYashirish: sozlama\.dryRun,/);
  // Katta fayl / shablon: umumiy 30 s emas, 120 s (ikkalasida).
  assert.equal((api.match(/timeout: 120_000,/g) ?? []).length, 2);
});

test('oyna: avval dryRun, tasdiqlashda xuddi shu fayl dryRunsiz; zero_refused hisobot; muammolilar Excel', () => {
  const oyna = manba('src/Pages/Ombor/InventarizatsiyaImporti.tsx');
  assert.match(oyna, /importQilish\(hujjatId, tanlangan, \{ dryRun: true, zeroMissing: nolga \}\)/);
  assert.match(oyna, /importQilish\(hujjatId, fayl, \{ dryRun: false, zeroMissing \}\)/);
  assert.match(oyna, /xatoKodi\(error\) === ZERO_REFUSED_KODI/);
  assert.match(oyna, /await onYuklandi\(\)/);
  assert.match(oyna, /muammolilarniExcelgaSaqlash\(\s*muammoliQatorlar\(hisobot\)/);
  // Belgi o'zgarsa qayta tekshiriladi.
  assert.match(oyna, /if \(fayl && bosqich === "tekshiruv"\) void tekshirish\(fayl, qiymat\)/);
});

test('qoralama oynasida tugmalar faqat DRAFT va ruxsatli rolda; qatorsiz qoralama yaratiladi', () => {
  const modal = manba('src/Pages/Ombor/InventoryHujjatModal.tsx');
  assert.match(modal, /\{qoralama && inventarizatsiyaImportiMumkin\(profil\) && <>\s*<InventarizatsiyaShablonTugmasi/);
  assert.match(modal, /importOchiq && hujjat && tur === "inventarizatsiya" && qoralama && inventarizatsiyaImportiMumkin\(profil\)/);
  const sahifa = manba('src/Pages/Ombor/Inventarizatsiya.tsx');
  assert.match(sahifa, /if \(action === "save" && !qoralamaHujjati\) \{\s*void boshQoralamaYaratish\(false\);/);
  assert.match(sahifa, /type: YARATISH_TURI,\s*responsibleId: responsibleId \|\| undefined,\s*note: note\.trim\(\) \|\| undefined,\s*\.\.\.isOpeningMaydoni\(boshlangich\),\s*items: \[\],/);
  assert.match(sahifa, /importniOchish=\{importUchunId === tanlanganId\}/);
  // Bir martalik: forma (tahrir) ochilganda bayroq tozalanadi — hujjat qayta ochilganda yuklash oynasi o'zi chiqmaydi.
  assert.match(sahifa, /function formaniOchish\(\) \{\s*store\.xatolikniTozalash\(\);\s*\/\/[^\n]*\n\s*setImportUchunId\(null\);/);
  const oyna = manba('src/Pages/Ombor/InventarizatsiyaImporti.tsx');
  assert.match(oyna, /function boshqaFayl\(\) \{\s*inputRef\.current\?\.click\(\);\s*\}/);
  assert.match(oyna, /filtr === "muammoli" \? "stockTakeImport\.moreRows" : "stockTakeImport\.moreRowsPlain"/);
  const roles = manba('src/lib/roles.ts');
  assert.match(roles, /return rol === "OMBORCHI" \|\| rol === "ADMIN" \|\| rol === "DIREKTOR";/);
});

test('tarjimalar va xato kodlari: uz va ru bir xil kalitlar', () => {
  const uz = JSON.parse(manba('src/i18n/locales/uz/ombor_hujjat.json')).stockTakeImport;
  const ru = JSON.parse(manba('src/i18n/locales/ru/ombor_hujjat.json')).stockTakeImport;
  const kalitlar = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? kalitlar(v, `${p}${k}.`) : [`${p}${k}`]));
  assert.deepEqual(kalitlar(uz).sort(), kalitlar(ru).sort());
  const kodlar = manba('src/api/xatoKodlari.ts');
  for (const kod of ['errors.inventory.no_lines', 'errors.inventory.stock_take_import_draft_only', 'errors.inventory.stock_take_import_zero_refused']) assert.ok(kodlar.includes(`"${kod}"`), kod);
});
