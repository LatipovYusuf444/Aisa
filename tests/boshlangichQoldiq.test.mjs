// Inventarizatsiya: "Boshlang'ich qoldiq" belgisi (isOpening) — forma, ro'yxat, hujjat oynasi, xatolar va tovar harakati hisoboti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as lib from '../src/lib/boshlangichQoldiq.ts';
import { harakatMatni, xatoKodiMatni } from '../src/api/xatoKodlari.ts';
import { HARAKAT_TURLARI, harakatHavolasi, harakatlarniMoslash, harakatMiqdori } from '../src/Pages/HisobotUchot/tovarHarakatiModeli.ts';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

test('isOpening: POST faqat true bo\'lsa, PATCH faqat o\'zgarsa; null hech qachon', () => {
  assert.equal(lib.boshlangichQoldiqmi({ isOpening: true }), true);
  assert.equal(lib.boshlangichQoldiqmi({}), false);
  assert.equal(lib.boshlangichQoldiqmi(null), false);
  assert.deepEqual(lib.isOpeningMaydoni(true), { isOpening: true });
  assert.deepEqual(lib.isOpeningMaydoni(false), {});
  assert.deepEqual(lib.isOpeningMaydoni(true, { isOpening: true }), {});
  assert.deepEqual(lib.isOpeningMaydoni(false, { isOpening: true }), { isOpening: false });
  assert.deepEqual(lib.isOpeningMaydoni(true, { isOpening: false }), { isOpening: true });
  assert.deepEqual(lib.isOpeningMaydoni(false, {}), {});
});

test('xatolar: kamomad (mahsulotlar va soni bilan), qulf; movements type opening', () => {
  const tana = { code: lib.OPENING_KAMOMAD_KODI, products: 'silk moy 500ml', count: 1, message: '…' };
  const uz = xatoKodiMatni(lib.OPENING_KAMOMAD_KODI, '/inventory/stock-takes/x/confirm', 'uz', tana);
  assert.match(uz, /kamomad bo'lmaydi: 1 ta mahsulotda .*\(silk moy 500ml\)\. Qatorlarni tuzating yoki «Boshlang'ich qoldiq» belgisini olib tashlang\./);
  assert.match(xatoKodiMatni(lib.OPENING_KAMOMAD_KODI, '', 'ru', tana), /недостачи: у 1 товара .*снимите признак/);
  assert.match(xatoKodiMatni(lib.OPENING_KAMOMAD_KODI, '', 'ru', { ...tana, count: 5 }), /у 5 товаров/);
  assert.match(xatoKodiMatni(lib.OPENING_KAMOMAD_KODI, '', 'ru', { ...tana, count: 11 }), /у 11 товаров/);
  assert.match(xatoKodiMatni(lib.OPENING_QULF_KODI, '', 'uz', {}), /o'zgartirib bo'lmaydi/);
  assert.equal(harakatMatni({ type: 'opening' }, 'uz'), "boshlang'ich qoldiq");
  assert.equal(harakatMatni({ type: 'OPENING' }, 'ru'), 'начальный остаток');
  assert.match(harakatMatni({ type: 'opening', date: '2026-12-01', quantity: 5 }, 'uz'), /^boshlang'ich qoldiq .*\(5\)$/);
  // Noma'lum tur — oddiy matn.
  assert.equal(harakatMatni({ type: 'mystery_kind' }, 'uz'), 'mystery_kind');
});

test('tovar harakati: OPENING — "Boshlang\'ich qoldiq", kirim (ortiqcha emas), inventarizatsiyaga ochiladi', () => {
  assert.equal(HARAKAT_TURLARI.OPENING, "Boshlang'ich qoldiq");
  const [qator] = harakatlarniMoslash({ items: [{ type: 'OPENING', quantity: '8', refId: 'st-1', docNumber: 'INV-000020', date: '2026-12-01T10:00:00Z' }] });
  assert.equal(qator.hujjatTuri, 'kirim');
  assert.equal(harakatMiqdori(qator), 8);
  assert.deepEqual(harakatHavolasi(qator), { href: '/ombor/inventarizatsiya?hujjat=st-1', nom: 'Inventarizatsiyada ochish' });
  assert.match(manba('src/Pages/HisobotUchot/HujjatKorish.tsx'), /case "STOCK_TAKE": case "OPENING": return <InventoryHujjatModal \{\.\.\.props\} tur="inventarizatsiya" \/>/);
});

test('forma: checkbox (yangi va qoralama), uchala so\'rovda isOpeningMaydoni, revise da yo\'q, ro\'yxatda belgi', () => {
  const sahifa = manba('src/Pages/Ombor/Inventarizatsiya.tsx');
  assert.equal((sahifa.match(/\.\.\.isOpeningMaydoni\(boshlangich\),/g) ?? []).length, 2);
  assert.match(sahifa, /\.\.\.isOpeningMaydoni\(boshlangich, qoralamaHujjati\),/);
  // Qatorsiz qoralama ham saqlanadi (belgi o'zgarsa PATCH da yuboriladi).
  assert.match(sahifa, /if \(action === "save" && qoralamaHujjati\) \{\s*void boshQoralamaniSaqlash\(qoralamaHujjati\);/);
  assert.match(sahifa, /\.\.\.isOpeningMaydoni\(boshlangich, qoralama\),\s*items: \[\],/);
  // Qoralama tasdig'i rad etilsa hujjat oynasi ochilmaydi (xato bannerda qoladi).
  assert.match(sahifa, /const tasdiqlandi = reviewAction !== "confirm" \|\| \(await store\.inventarizatsiyaTasdiqlash\(qoralamaId\)\);/);
  assert.match(sahifa, /if \(tasdiqlandi\) setTanlanganId\(qoralamaId\);/);
  assert.match(sahifa, /setBoshlangich\(boshlangichQoldiqmi\(hujjat\)\);/);
  assert.match(sahifa, /data-boshlangich-qoldiq/);
  assert.match(sahifa, /boshlangichQoldiqmi\(item\)\s*\? <span[^>]*>\{turi\}<BoshlangichQoldiqBelgisi \/><\/span>/);
  // Revise tanasi isOpening ni yubormaydi.
  assert.ok(!manba('src/lib/inventarizatsiyaTahriri.ts').includes('isOpening'));
  const korinish = manba('src/Pages/Ombor/InventarizatsiyaKorinish.tsx');
  assert.match(korinish, /!tasdiqlangan && !bekor && xulosa\.kamomad > 0 && <p data-boshlangich-kamomad/);
});

test('tarjimalar: opening kalitlari uz va ru da', () => {
  const uz = JSON.parse(manba('src/i18n/locales/uz/ombor_hujjat.json')).opening;
  const ru = JSON.parse(manba('src/i18n/locales/ru/ombor_hujjat.json')).opening;
  assert.deepEqual(Object.keys(uz).sort(), Object.keys(ru).sort());
  assert.ok(uz.shortageWarning.includes('{{count}}') && ru.shortageWarning.includes('{{count}}'));
});

test('inventarizatsiya oynasi: Kommentariya / Tarix / Fayllar bir marta (InventarizatsiyaKorinish ichida)', () => {
  const modal = manba('src/Pages/Ombor/InventoryHujjatModal.tsx');
  assert.equal((modal.match(/<InventoryDocumentActivity documentType="STOCK_TAKE"/g) ?? []).length, 0);
  assert.equal((manba('src/Pages/Ombor/InventarizatsiyaKorinish.tsx').match(/<InventoryDocumentActivity /g) ?? []).length, 1);
});
