// TZ 2462 (04.12.2026) "Yangi savdoda valyuta tanlash" — backend: valyutalar UZS/USD, kurs GET /settings/exchange-rates/effective,
// kiritish PUT /settings/exchange-rates/:date (ADMIN/DIREKTOR), savdoga qo'lda kurs yo'q (tasdiqlashda kunlik kurs, Sale.rate).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
const modal = oqi('src/Pages/Savdo/YangiSotuvModal.tsx');
const tanlov = oqi('src/Pages/Savdo/SotuvValyutaTanlovi.tsx');

test('segment [UZS so\'m] [USD $] mijoz maydoni ostida; bir valyutali rejimda yashirin; eski ro\'yxat olib tashlangan', () => {
  assert.match(tanlov, /role="radiogroup"/);
  assert.match(tanlov, /\(\["UZS", "USD"\] as const\)/);
  assert.match(modal, /\{!yagona && \(\s*<XatoliMaydon xato=\{fx\.xato\("currency"\)\}>\s*<SotuvValyutaTanlovi/);
  assert.ok(modal.indexOf('<SotuvValyutaTanlovi') < modal.indexOf('<ObyektTanlovi'), 'mijoz kartasida, obyektdan oldin');
  assert.doesNotMatch(modal, /options=\{valyutalar\}/, 'eski valyuta ro\'yxati qolmagan');
});

test('kurs: boshqa valyutada "1 $ = … so\'m"; kurs yo\'q yoki eski — ogohlantirish va ADMIN/DIREKTOR uchun "Kurs kiritish" (PUT)', () => {
  assert.match(tanlov, /valyutaTanlovi\.kurs/);
  assert.match(tanlov, /kursSanasi !== bugun/);
  assert.match(tanlov, /foydalanuvchiAdminmi\(profil\)/);
  assert.match(tanlov, /valyutaApi\.kursniBelgilash\(sana, kurs\)/);
  assert.match(tanlov, /await kursniYuklash\(\)/);
  assert.match(tanlov, /kurs < ENG_KAM_KURS/, 'kamida 1000');
});

test('valyuta almashtirish: savatda tovar bo\'lsa tasdiq; narx katalogdan, qo\'lda kiritilgan ustama/chegirma kurs bo\'yicha; rejim majburlasa tasdiqsiz; natija haqiqiy', () => {
  assert.match(modal, /async function valyutaniOzgartirish[\s\S]*?mahsulotlar\.some\(\(qator\) => qator\.modificationId\)[\s\S]*?tasdiqSorash\(t\("valyutaTanlovi\.almashtirishSavol"/);
  assert.match(modal, /return valyutaniQollash\(yangiVal\);/, 'tahrirda kurs yo\'q bo\'lsa false — "o\'tkazildi" xabari chiqmaydi');
  assert.doesNotMatch(modal, /eskiKatalog/, 'kurs o\'zgarganda narxni buzadigan "qo\'lda narx" taxmini yo\'q');
  assert.match(modal, /price: narx \? String\(narx\) : "",\s*discount: qator\.discountTuri === "sum"/);
  assert.match(modal, /Rejim majburlagan o'tish: tasdiq so'ralmaydi\.[\s\S]*?valyutaniQollash\(yagona\)/);
});

test('kurs oynasi: submit tashqi savdo formasiga chiqmaydi, Esc faqat oynani yopadi; saqlangach savat narxlari yangi kurs bilan', () => {
  assert.match(tanlov, /event\.preventDefault\(\);[\s\S]{0,260}event\.stopPropagation\(\);/);
  assert.match(tanlov, /if \(event\.key === "Escape"\) \{ event\.stopPropagation\(\); onYopish\(\); \}/);
  assert.match(tanlov, /onSaqlandi\?\.\(kurs\);/);
  // Kunlik kurs saqlansa savat narxlari yangilanadi — qo'lda kurs bo'lmasa (qo'lda kurs bo'lsa narxlar o'sha kursda qoladi).
  assert.match(modal, /onKursSaqlandi=\{\(yangi\) => \{ if \(!qolKursFaol\) narxlarniKursBilanYangilash\(yangi\); \}\}/);
  assert.match(modal, /function narxlarniKursBilanYangilash\(yangiKurs: number\)[\s\S]*?qoldiqNarxiValyutada\(qoldiq, sotuvVal, yangiKurs/);
});

test('mijoz valyutasi: kartadagi valyuta, ikki valyutali rejimda null — dollar (backend qoidasi); yangi mijozda ham', () => {
  assert.match(modal, /const mijozVal: "UZS" \| "USD" = currency === "UZS" \? "UZS" : "USD";/);
  assert.match(modal, /mijozValyutasigaOtish\(mijoz\?\.currency\);/);
  assert.match(modal, /mijozValyutasigaOtish\(\(saved as \{ currency\?: string \| null \}\)\.currency\);/);
  assert.match(oqi('src/types/savdo.ts'), /currency\?: string \| null;\r?\n\};\r?\nexport type XodimTanlovi/);
});

test('qisqa rejim: valyuta yashirin maydonlar ro\'yxatida emas; sahifa yangilansa tanlangan valyuta eslab qolinadi', () => {
  assert.doesNotMatch(modal, /\["currency", t\("note\.currencyLabel"\)\]/);
  assert.match(modal, /useState\(asl\?\.currency \?\? yagona \?\? eslanganValyuta\(\) \?\? asosiyValyuta\(\)\)/);
  assert.match(modal, /onChange=\{\(v\) => void valyutaniOzgartirish\(v\)\.then\(\(otdi\) => \{ if \(otdi && !tahrir\) valyutaniEslash\(v\); \}\)\}/);
  assert.doesNotMatch(modal, /valyutaniEslash\(yangiVal\)/, "avtomatik o'tish eslab qolinmaydi");
  assert.match(modal, /sessionStorage\.getItem\(VALYUTA_KALITI\)/);
});

test('nakladnoyda dollar savdo kursi', () => {
  assert.match(oqi('src/Pages/Savdo/SotuvTafsilotlariModal.tsx'), /\$\{sotuvValyutasi\(sotuv\) === "USD" && korinadiganSotuvKursi\(sotuv\) > 0 \? `<tr><td colspan="6"/);
});

test('jami ostida asosiy valyutadagi ekvivalent; savdo kartasida tasdiqlangan kurs', () => {
  assert.match(modal, /const jamiEkvivalenti = !yagona && sotuvVal !== asosiyVal && aniqKurs > 0 && jami > 0/);
  assert.match(modal, /izoh=\{jamiEkvivalenti\}/);
  assert.match(oqi('src/Pages/Savdo/SotuvTafsilotlariModal.tsx'), /sotuvValyutasi\(sotuv\) === "USD" && korinadiganSotuvKursi\(sotuv\) > 0 && \(/);
  for (const til of ['uz', 'ru']) {
    const yangi = JSON.parse(oqi(`src/i18n/locales/${til}/savdo_yangi.json`)).valyutaTanlovi;
    for (const k of ['uzs', 'usd', 'kurs', 'kursYoq', 'kursYoqKassir', 'eskiKurs', 'kursKiritish', 'ekvivalent', 'almashtirishSavol', 'almashtirishHa', 'mijozValyutasi']) assert.ok(yangi[k], `${til}.${k}`);
    for (const k of ['sarlavha', 'maydon', 'saqlash', 'bekor', 'bosh', 'kam', 'saqlandi']) assert.ok(yangi.oyna[k], `${til}.oyna.${k}`);
    assert.ok(JSON.parse(oqi(`src/i18n/locales/${til}/savdo_tafsilot.json`)).kelishuvCard.kurs);
  }
});
