// 28.11 — Tovar qidiruvi har bir so'zni alohida izlaydi (backend bilan bir xil): "akfix 705", "705 kley", "kley akfix" —
// hammasi "AKFIX MDF 705 KLEY 200 gr" ni topadi; bitta so'z avvalgidek ishlaydi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qidiruvSozlari, sozlarMos } from '../src/lib/sozlabQidirish.ts';
import { qidirish } from '../src/Components/layout/headerQidiruv.ts';
import { katalogFiltrlash } from '../src/Pages/Savdo/katalogTanlovi.ts';
import { qidiruvgaMos } from '../src/lib/ishlabChiqarish.ts';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
const AKFIX = 'AKFIX MDF 705 KLEY 200 gr';

test('sozlarMos: har bir so\'z alohida, istalgan tartibda; bitta so\'z va bo\'sh qidiruv avvalgidek', () => {
  for (const q of ['akfix 705', '705 kley', 'kley akfix', 'AKFIX  mdf   KLEY', '705', 'kley', 'akf 70']) assert.ok(sozlarMos(AKFIX, q), q);
  for (const q of ['akfix 706', 'akfix sement', 'kley 300']) assert.ok(!sozlarMos(AKFIX, q), q);
  assert.ok(sozlarMos(AKFIX, ''), 'bo\'sh qidiruv — hammasi');
  assert.ok(sozlarMos(AKFIX, '   '));
  // Maydonlar yig'indisi: so'zlar turli maydonda bo'lishi mumkin (nom + shtrix-kod + artikul).
  assert.ok(sozlarMos([AKFIX, '4780001234567', 'AK-705'], 'kley ak-705'));
  assert.ok(sozlarMos([AKFIX, null, undefined], 'mdf'));
  // O'zbekcha apostroflar bir xil.
  assert.ok(sozlarMos('Qog‘oz lenta', "qog'oz"));
  assert.ok(sozlarMos("Qog'oz lenta", 'qogʻoz lenta'));
  assert.deepEqual(qidiruvSozlari('  Akfix   705 '), ['akfix', '705']);
  assert.deepEqual(qidiruvSozlari(''), []);
});

test('header qidiruvi (mahalliy): "akfix 705" va "705 kley" ham topadi, aniq shtrix-kod birinchi', () => {
  const qator = (id, nom, barcode) => ({
    kalit: `${id}::w1`, warehouseId: 'w1', warehouseName: 'Asosiy', qoldiq: 5,
    item: { modificationId: id, productId: `p-${id}`, modification: { id, name: 'Asosiy variant', barcode, product: { id: `p-${id}`, name: nom } } },
  });
  const qatorlar = [qator('m1', AKFIX, '4780001'), qator('m2', 'AKFIX Silikon 280 ml', '4780002'), qator('m3', 'Tikkurila Kley 705', '4780003')];
  const idlar = (soz) => qidirish(qatorlar, soz).map((q) => q.item.modificationId);
  assert.deepEqual(idlar('akfix 705'), ['m1']);
  assert.deepEqual(idlar('705 kley'), ['m1', 'm3']);
  assert.deepEqual(idlar('kley akfix'), ['m1']);
  assert.deepEqual(idlar('akfix'), ['m1', 'm2'], 'bitta so\'z avvalgidek');
  assert.deepEqual(idlar('4780003'), ['m3']);
});

test('Katalog oynasi (Yangi sotuv): so\'zlar alohida, kirill/lotin farqisiz saqlanadi', () => {
  const variantlar = [
    { value: 'a::w', searchLabel: AKFIX, kodlar: ['4780001'] },
    { value: 'b::w', searchLabel: 'Кley Akfix 900', kodlar: [] },
    { value: 'c::w', searchLabel: 'Sement M400', kodlar: [] },
  ];
  const p = (qidiruv) => ({ qidiruv, faqatQoldiq: false, kategoriya: null, qoldiqSoni: () => 1, modificationId: (k) => k });
  const nomlar = (q) => katalogFiltrlash(variantlar, p(q)).map((x) => x.option.value);
  assert.deepEqual(nomlar('akfix 705'), ['a::w']);
  assert.deepEqual(nomlar('kley akfix'), ['a::w', 'b::w']);
  assert.deepEqual(nomlar('клей 705'), ['a::w'], 'kirillcha yozuv ham (so\'zlab)');
  assert.deepEqual(nomlar('клей'), ['a::w', 'b::w']);
  assert.deepEqual(nomlar('sement'), ['c::w']);
  assert.deepEqual(nomlar('4780001'), ['a::w']);
});

test('ishlab chiqarish ro\'yxati qidiruvi ham so\'zlab', () => {
  assert.ok(qidiruvgaMos('akfix 705', [AKFIX, 'R-1']));
  assert.ok(qidiruvgaMos('kley r-1', [AKFIX, 'R-1']));
  assert.ok(!qidiruvgaMos('akfix 999', [AKFIX, null]));
  assert.ok(qidiruvgaMos('', [null]));
});

test('tovar ro\'yxatlari umumiy yordamchidan foydalanadi (butun gap bo\'yicha includes qolmagan)', () => {
  for (const yol of [
    'src/Pages/Savdo/SavdoSelect.tsx', 'src/Pages/Mahsulotlar/index.tsx', 'src/Pages/Ombor/omborYordamchilari.ts', 'src/Pages/Ombor/Kochirish.tsx',
    'src/Pages/Mahsulotlar/KategoriyaQoldigiModal.tsx', 'src/Pages/SozlamalarUchot/BirlikMahsulotlari.tsx', 'src/Pages/HisobotUchot/tovarHarakatiModeli.ts',
    'src/Pages/Ombor/TaminotchiQaytarish/index.tsx', 'src/Pages/XaridorUchot/Tanlov.tsx', 'src/Pages/HisobotUchot/KopTanlovli.tsx',
  ]) assert.match(manba(yol), /sozlarMos\(/, yol);
});
