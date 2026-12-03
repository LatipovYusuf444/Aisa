// 03.12.2026 backend: variantga xos qo'shimcha birlik — 0,5 l uchun 1 blok = 12 (umumiy qator), 1 l uchun 1 blok = 8 (modificationId).
// PUT /catalog/products/:id/units ro'yxatni to'liq almashtiradi; variant uchun o'z qatori, bo'lmasa umumiy; boshqa variant qatori olinmaydi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { birliklarniMoslash, birliklarTanasi, birliklarXatosi, variantBirliklari } from '../src/lib/kopBirlik.ts';
import { birlikQatorlariImzosi, birlikQatorlariniOlish, birlikRoyxatiniYigish, bosBirlikQatori } from '../src/Pages/Mahsulotlar/birlikQatorlariMantiq.ts';

const dona = { id: 'u-dona', code: 'dona', name: 'Dona', shortName: 'dona', isFractional: false };
const blok = { id: 'u-blok', code: 'blok', name: 'Blok', shortName: 'blok', isFractional: false };
const birliklar = [dona, blok];
const L05 = 'm-05';
const L1 = 'm-1';

// GET /catalog/products/:id/units javobi: asosiy, umumiy blok (12), 1 l bloki (8, o'z shtrix-kodi).
const javob = [
  { unitId: 'u-dona', name: 'Dona', shortName: 'dona', factor: '1', isBase: true, modificationId: null },
  { unitId: 'u-blok', name: 'Blok', shortName: 'blok', factor: '8', isBase: false, modificationId: L1, barcode: 'BLOK-1L' },
  { unitId: 'u-blok', name: 'Blok', shortName: 'blok', factor: '12', isBase: false, modificationId: null },
];

test('GET: modificationId o\'qiladi (umumiy qatorda yo\'q), tartib koeffitsient bo\'yicha', () => {
  const royxat = birliklarniMoslash(javob);
  assert.deepEqual(royxat.map((b) => [b.unitId, b.koeff, b.modificationId ?? null]), [['u-dona', 1, null], ['u-blok', 8, L1], ['u-blok', 12, null]]);
});

test('variantBirliklari: 1 l — o\'z qatori (8), 0,5 l — umumiy (12), boshqa variant qatori hech qachon olinmaydi', () => {
  const royxat = birliklarniMoslash(javob);
  assert.deepEqual(variantBirliklari(royxat, L1).map((b) => [b.unitId, b.koeff]), [['u-dona', 1], ['u-blok', 8]]);
  assert.deepEqual(variantBirliklari(royxat, L05).map((b) => [b.unitId, b.koeff]), [['u-dona', 1], ['u-blok', 12]]);
  assert.deepEqual(variantBirliklari(royxat, undefined).map((b) => [b.unitId, b.koeff]), [['u-dona', 1], ['u-blok', 12]]);
  // Faqat 1 l uchun blok (umumiy yo'q): 0,5 l da blok umuman yo'q (backend unit_not_allowed bilan rad etadi).
  const faqat1l = birliklarniMoslash(javob.filter((b) => b.modificationId !== null || b.isBase));
  assert.deepEqual(variantBirliklari(faqat1l, L05).map((b) => b.unitId), ['u-dona']);
  // Variant qatori yo'q: o'sha ro'yxatning o'zi (havola o'zgarmaydi), undefined — undefined.
  const oddiy = birliklarniMoslash(javob.filter((b) => b.modificationId === null));
  assert.equal(variantBirliklari(oddiy, L1), oddiy);
  assert.equal(variantBirliklari(undefined, L1), undefined);
});

test('forma: qatorlar variantni saqlaydi, PUT umumiy va variant qatorlarini birga yuboradi (umumiyda modificationId yo\'q)', () => {
  const qatorlar = birlikQatorlariniOlish(birliklarniMoslash(javob));
  assert.deepEqual(qatorlar.map((q) => [q.unitId, q.koeff, q.variant]), [['u-blok', '8', L1], ['u-blok', '12', '']]);
  const yigilgan = birlikRoyxatiniYigish(qatorlar, birliklar, { unitId: 'u-dona', nomi: 'dona' });
  assert.ok('royxat' in yigilgan);
  assert.deepEqual(birliklarTanasi(yigilgan.royxat), {
    units: [
      { unitId: 'u-blok', factor: 8, canReceive: true, canSell: true, retailPrice: null, wholesalePrice: null, barcode: 'BLOK-1L', modificationId: L1 },
      { unitId: 'u-blok', factor: 12, canReceive: true, canSell: true, retailPrice: null, wholesalePrice: null, barcode: null },
    ],
  });
});

test('takror: bir xil (variant, birlik) — xato; bir birlik umumiy + har variantga bittadan — mumkin; asosiy birlik — xato', () => {
  const asosiy = { unitId: 'u-dona', nomi: 'dona' };
  const qator = (unitId, koeff, variant = '') => ({ ...bosBirlikQatori(), unitId, koeff, variant });
  assert.ok('royxat' in birlikRoyxatiniYigish([qator('u-blok', '12'), qator('u-blok', '8', L1), qator('u-blok', '10', L05)], birliklar, asosiy));
  assert.deepEqual(birlikRoyxatiniYigish([qator('u-blok', '12'), qator('u-blok', '10')], birliklar, asosiy), { xato: 'unitDuplicate' });
  assert.deepEqual(birlikRoyxatiniYigish([qator('u-blok', '8', L1), qator('u-blok', '9', L1)], birliklar, asosiy), { xato: 'unitDuplicate' });
  assert.deepEqual(birlikRoyxatiniYigish([qator('u-dona', '1', L1)], birliklar, asosiy), { xato: 'unitDuplicate' });
  assert.equal(birliklarXatosi([{ unitId: 'u-dona', koeff: 1, asosiy: true }, { unitId: 'u-blok', koeff: 12, asosiy: false }]), null);
});

test('imzo: variant o\'zgarsa forma "o\'zgargan" (PUT ketadi)', () => {
  const [a] = birlikQatorlariniOlish(birliklarniMoslash(javob));
  assert.notEqual(birlikQatorlariImzosi([a]), birlikQatorlariImzosi([{ ...a, variant: '' }]));
  assert.equal(bosBirlikQatori().variant, '');
});

test('UI va hujjatlar: variant tanlovi, oynalarga variantlar, hujjat oynalari variantBirliklari orqali', () => {
  const ui = readFileSync(new URL('../src/Pages/Mahsulotlar/BirlikQatorlari.tsx', import.meta.url), 'utf8');
  assert.match(ui, /units\.allVariants/);
  assert.match(ui, /variantlar\.length > 1/);
  assert.match(readFileSync(new URL('../src/Pages/Mahsulotlar/BirliklarModal.tsx', import.meta.url), 'utf8'), /variantlar=\{variantlar\}/);
  assert.match(readFileSync(new URL('../src/Pages/Mahsulotlar/index.tsx', import.meta.url), 'utf8'), /variantlar=\{birlikVariantlari\}/);
  for (const fayl of ['Ombor/ChiqimTafsilotModal.tsx', 'Ombor/Inventarizatsiya.tsx', 'Ombor/InventarizatsiyaKorinish.tsx', 'Ombor/InventoryHujjatModal.tsx',
    'Ombor/KochirishKorishModal.tsx', 'Ombor/KochirishYaratishModal.tsx', 'Ombor/TaminotchiQaytarish/QaytarishOynasi.tsx',
    'Ombor/TaminotchiQaytarish/QaytarishTafsilot.tsx', 'Ombor/YangiChiqimModal.tsx', 'Ombor/YangiKirimModal.tsx']) {
    const kod = readFileSync(new URL(`../src/Pages/${fayl}`, import.meta.url), 'utf8');
    assert.match(kod, /variantBirliklari\(/, fayl);
    assert.doesNotMatch(kod, /=\s*tovarBirliklari\[[^\]]+\];/, `${fayl}: birliklar variantsiz olinmasin`);
  }
  for (const til of ['uz', 'ru']) {
    const units = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${til}/mahsulotlar.json`, import.meta.url), 'utf8')).units;
    for (const kalit of ['variant', 'allVariants', 'unknownVariant', 'variantHint']) assert.ok(units[kalit], `${til}.units.${kalit}`);
  }
});
