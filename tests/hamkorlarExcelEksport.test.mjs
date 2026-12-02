// Mijozlar, mijoz kompaniyalari va yetkazib beruvchilar ro'yxatini Excel'ga eksport (GET /partners/.../export, .xlsx blob),
// ekrandagi filtr bilan (fayl ekrandagi ro'yxat bilan bir xil).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as fayl from '../src/lib/faylSaqlash.ts';
import * as eksport from '../src/lib/hamkorEksport.ts';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

test('fayl nomi: Content-Disposition (UTF-8 ustun), zaxira sana YYYY-MM-DD', () => {
  assert.equal(fayl.dispositionFaylNomi('attachment; filename="mijozlar-2026-12-02.xlsx"'), 'mijozlar-2026-12-02.xlsx');
  assert.equal(fayl.dispositionFaylNomi(`attachment; filename="x.xlsx"; filename*=UTF-8''yetkazib-beruvchilar-2026-12-02.xlsx`), 'yetkazib-beruvchilar-2026-12-02.xlsx');
  assert.equal(fayl.dispositionFaylNomi(''), '');
  assert.equal(fayl.bugunFaylSanasi(new Date(2026, 0, 5)), '2026-01-05');
});

test('mijoz eksporti parametrlari: faqat tanlangan filtrlar; Telegram filtri backend qiymatiga', () => {
  assert.deepEqual(eksport.mijozEksportParametrlari({}), {});
  assert.deepEqual(eksport.mijozEksportParametrlari({ qidiruv: '   ', faqatQarzdorlar: false, telegram: 'hammasi', qarzUstunlari: false }), {});
  assert.deepEqual(
    eksport.mijozEksportParametrlari({ qidiruv: ' Karimov Aziz ', faqatQarzdorlar: true, telegram: 'bloklagan', qarzUstunlari: true }),
    { search: 'Karimov Aziz', onlyDebtors: true, telegram: 'BLOCKED', withDebt: true },
  );
  assert.equal(eksport.mijozEksportParametrlari({ telegram: 'ulangan' }).telegram, 'LINKED');
  assert.equal(eksport.mijozEksportParametrlari({ telegram: 'ulanmagan' }).telegram, 'NOT_LINKED');
  assert.equal(eksport.mijozEksportParametrlari({ telegram: 'ochirgan' }).telegram, 'STOPPED');
  // withDebt faqat ustun qo'shadi, onlyDebtors dan mustaqil.
  assert.deepEqual(eksport.mijozEksportParametrlari({ qarzUstunlari: true }), { withDebt: true });
  assert.deepEqual(eksport.qidiruvParametri(' mchj 3051 '), { search: 'mchj 3051' });
  assert.deepEqual(eksport.qidiruvParametri(''), {});
  assert.deepEqual(eksport.qidiruvParametri(), {});
});

test('API: uchta eksport yo\'li, blob, toastsiz xato, 120 s; parametrlar lib/hamkorEksport dan', () => {
  const api = manba('src/api/partnersApi.ts');
  assert.match(api, /apiClient\.get<Blob>\(yol, \{ params, responseType: "blob", xatoniYashirish: true, timeout: 120_000 \}\)/);
  assert.match(api, /excelEksport\("\/partners\/customers\/export", mijozEksportParametrlari\(filtr\)\)/);
  assert.match(api, /excelEksport\("\/partners\/client-companies\/export", qidiruvParametri\(qidiruv\)\)/);
  assert.match(api, /excelEksport\("\/partners\/suppliers\/export", qidiruvParametri\(qidiruv\)\)/);
});

test('sahifalar: Excel tugmasi uchala ro\'yxatda ekrandagi filtr bilan', () => {
  const mijozlar = manba('src/Pages/XaridorUchot/Xaridorlar.tsx');
  // Qidiruv, "Faqat qarzdorlar" (faqat ekranda qo'llangan bo'lsa), Telegram filtri; qarz ustunlari avvalgidek.
  assert.match(mijozlar, /mijozlarApi\.eksport\(\{\s*qidiruv,\s*faqatQarzdorlar: faqatQarzdorlar && hisobHolati === "tayyor",\s*telegram: faolFiltr,\s*qarzUstunlari: faqatQarzdorlar \|\| qarzTartibi !== "NONE",\s*\}\)/);
  assert.match(manba('src/Pages/XaridorUchot/Kompaniyalar.tsx'), /<ExcelEksportTugmasi faylPrefiksi="kompaniyalar" qidiruvMaslahati yuklash=\{\(\) => mijozKompaniyalariApi\.eksport\(qidiruv\)\} \/>/);
  assert.match(manba('src/Pages/XaridorUchot/YetkazibBeruvchilar.tsx'), /<ExcelEksportTugmasi faylPrefiksi="yetkazib-beruvchilar" qidiruvMaslahati yuklash=\{\(\) => yetkazibBeruvchilarApi\.eksport\(qidiruv\)\} \/>/);
});

test('tugma: 20 000 chegarasi xabari + qidiruv maslahati, server fayl nomi ustun', () => {
  const tugma = manba('src/Pages/XaridorUchot/ExcelEksportTugmasi.tsx');
  assert.match(tugma, /"errors\.partners\.export_row_limit_exceeded"/);
  assert.match(tugma, /chegara && qidiruvMaslahati \? `\$\{xabar\} \$\{t\("excelEksport\.qidiruvBilanToraytiring"\)\}` : xabar/);
  assert.match(tugma, /dispositionFaylNomi\(fayl\.contentDisposition\) \|\| `\$\{faylPrefiksi\}-\$\{bugunFaylSanasi\(\)\}\.xlsx`/);
  const uz = JSON.parse(manba('src/i18n/locales/uz/xaridor_uchot.json')).excelEksport;
  const ru = JSON.parse(manba('src/i18n/locales/ru/xaridor_uchot.json')).excelEksport;
  assert.deepEqual(Object.keys(uz).sort(), Object.keys(ru).sort());
});
