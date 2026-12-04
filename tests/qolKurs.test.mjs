// Savdo uchun qo'lda kurs (backend 2026-12-04, 2a2d7aa5 / 599d1746) va ro'yxatda valyuta filtri (GET /sales?currency=UZS|USD).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  KURS_FARQI_CHEGARASI, kursFarqiFoizi, kursFarqiKattami, kursFarqiMatni, kursFarqiOgohlantirishlari, qolKursMaydoni, qolKursniOqish, qolKursniTekshirish,
} from '../src/lib/qolKurs.ts';

const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');

test("exchangeRate faqat ✏️ bilan o'zgartirilganda, faqat ADMIN/DIREKTOR va faqat dollarli savdoda yuboriladi", () => {
  const asos = { ruxsat: true, dollarBor: true, qolKurs: null, aslQolKurs: null };
  assert.equal(JSON.stringify(qolKursMaydoni(asos)), '{}', "✏️ bosilmagan — kunlik kurs 'qo'lda' qilib yuborilmaydi");
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: 12700 })), '{"exchangeRate":12700}');
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: 12700, ruxsat: false })), '{}', 'kassir/omborchi — hech qachon (403 rate_not_allowed)');
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: 12700, dollarBor: false })), '{}', "so'm savdosida yuborilmaydi (400 rate_needs_dollars)");
  // Qoralama tahriri: o'zgarmagan qo'lda kurs qayta yuborilmaydi; olib tashlansa yoki savdo so'mga o'tsa — null.
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: 12700, aslQolKurs: 12700 })), '{}');
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: 12900, aslQolKurs: 12700 })), '{"exchangeRate":12900}');
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: null, aslQolKurs: 12700 })), '{"exchangeRate":null}');
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: 12700, aslQolKurs: 12700, dollarBor: false })), '{"exchangeRate":null}');
  assert.equal(JSON.stringify(qolKursMaydoni({ ...asos, qolKurs: null, aslQolKurs: 12700, ruxsat: false })), '{}', "kassir qo'lda kursni olib tashlay olmaydi (403)");
});

test("javobdagi qo'lda kurs: faqat exchangeRateManual = true bo'lsa", () => {
  assert.equal(qolKursniOqish({ exchangeRate: '12850', exchangeRateManual: true }), 12850);
  assert.equal(qolKursniOqish({ exchangeRate: '12850', exchangeRateManual: false }), null);
  assert.equal(qolKursniOqish({ exchangeRate: null, exchangeRateManual: true }), null);
  assert.equal(qolKursniOqish(null), null);
});

test("kurs maydoni: backend chegaralari (1 000 – 1 000 000, 2 xona)", () => {
  assert.equal(JSON.stringify(qolKursniTekshirish('12 850')), '{"kurs":12850}');
  assert.equal(JSON.stringify(qolKursniTekshirish('12850,55')), '{"kurs":12850.55}');
  assert.equal(JSON.stringify(qolKursniTekshirish('')), '{"xato":"bosh"}');
  assert.equal(JSON.stringify(qolKursniTekshirish('999')), '{"xato":"kam"}');
  assert.equal(JSON.stringify(qolKursniTekshirish('1000001')), '{"xato":"kop"}');
  assert.equal(JSON.stringify(qolKursniTekshirish('12850.555')), '{"xato":"kasr"}');
});

test("5% qoidasi: ishorali farq, aniq 5% — ogohlantirish yo'q, kunlik kurs yo'q — yo'q", () => {
  assert.equal(KURS_FARQI_CHEGARASI, 5);
  assert.equal(kursFarqiFoizi(12700, 12000), 5.83);
  assert.equal(kursFarqiFoizi(11000, 12000), -8.33);
  assert.equal(kursFarqiKattami(kursFarqiFoizi(12600, 12000)), false, 'aniq 5%');
  assert.equal(kursFarqiKattami(kursFarqiFoizi(12700, 12000)), true);
  assert.equal(kursFarqiFoizi(12700, 0), null);
  assert.equal(kursFarqiKattami(null), false);
});

test("rate_deviation: POST/PATCH /sales va confirm javobidan, minus qatorlari aralashsa ham faqat rate_deviation", () => {
  const javob = { id: 's', exchangeRate: '12700', exchangeRateManual: true, rate: null, warnings: [{ code: 'rate_deviation', deviationPct: 5.83 }] };
  assert.equal(JSON.stringify(kursFarqiOgohlantirishlari(javob, '/sales', 'post')), '[5.83]');
  assert.equal(JSON.stringify(kursFarqiOgohlantirishlari({ data: javob }, '/sales/s', 'PATCH')), '[5.83]');
  const confirm = { data: { id: 's' }, warnings: [{ modificationId: 'm', productName: 'Sement', stockBefore: 1, stockAfter: -2 }, { code: 'NEGATIVE_STOCK' }, { code: 'rate_deviation', deviationPct: -8.33 }] };
  assert.equal(JSON.stringify(kursFarqiOgohlantirishlari(confirm, '/sales/s/confirm', 'post')), '[-8.33]');
  assert.equal(JSON.stringify(kursFarqiOgohlantirishlari(javob, '/sales/s/payments', 'post')), '[]', 'boshqa yo\'llar emas');
  assert.equal(JSON.stringify(kursFarqiOgohlantirishlari(javob, '/sales', 'get')), '[]');
  assert.equal(JSON.stringify(kursFarqiOgohlantirishlari({ warnings: [] }, '/sales', 'post')), '[]', "POST da warnings doim bor, bo'sh bo'lishi mumkin");
  assert.equal(kursFarqiMatni(5.83), 'Savdo kursi bugungidan 5,83% yuqori');
  assert.equal(kursFarqiMatni(-8.33), 'Savdo kursi bugungidan 8,33% past');
  assert.match(kursFarqiMatni(5.83, 'ru'), /выше сегодняшнего на 5,83%/);
});

test("UI ulanishi: ✏️ faqat ADMIN/DIREKTOR va dollarli savdoda, tanaga qolKursMaydoni, interceptor sariq toast, xato maydoni", () => {
  const tanlov = oqi('src/Pages/Savdo/SotuvValyutaTanlovi.tsx');
  assert.match(tanlov, /const qolKursMumkin = kirita && Boolean\(onQolKurs\) && valyuta === "USD";/);
  assert.match(tanlov, /\{qolKursMumkin && \(\s*<button type="button" data-qol-kurs-tugmasi/);
  assert.match(tanlov, /data-qol-kurs-belgisi/);
  assert.match(tanlov, /kursFarqiKattami\(farq\)/);
  // Qo'lda kurs oynasi ham tashqi savdo formasini submit qilmaydi.
  assert.match(tanlov, /function QolKursOynasi[\s\S]*?event\.preventDefault\(\);[\s\S]{0,200}event\.stopPropagation\(\);/);

  const modal = oqi('src/Pages/Savdo/YangiSotuvModal.tsx');
  assert.match(modal, /const qolKursRuxsati = foydalanuvchiAdminmi\(joriyProfil\);/);
  assert.match(modal, /const qolKursTanasi = qolKursMaydoni\(\{ ruxsat: qolKursRuxsati, dollarBor: sotuvVal === "USD", qolKurs, aslQolKurs \}\);/);
  assert.match(modal, /tahrir\.onYangilash\(tahrir\.sotuv\.id, \{ \.\.\.patch, \.\.\.qolKursTanasi, items:/);
  assert.match(modal, /currency: sotuvVal,\s*\.\.\.qolKursTanasi,\s*items: yuboriladiganQatorlar,/);
  assert.match(modal, /onQolKurs=\{qolKursRuxsati \? qolKursniOzgartirish : undefined\}/);
  // Dollarli savdoda formadagi o'girishlar qo'lda kursda (backend tasdiqlashda aynan shu kursni oladi).
  assert.match(modal, /const kurs = qolKursFaol \?\? kunlikKurs;/);
  assert.match(modal, /const aniqKurs = qolKursFaol \?\? kunlikAniqKurs;/);
  assert.match(modal, /currency: \{ maydonlar: \["currency", "exchangeRate"\], kodlar: \[[^\]]*"rate_needs_dollars", "rate_not_allowed"\]/);
  assert.match(modal, /qolKurs: qolKurs == null \? "" : String\(qolKurs\)/, "faqat kurs o'zgarsa ham saqlanmagan o'zgarish");

  const axios = oqi('src/api/axios.ts');
  assert.match(axios, /kursFarqiOgohlantirishlari\(response\.data, response\.config\.url \?\? "", response\.config\.method\)/);
  assert.match(axios, /toast\.warning\(matn/);
  const xatolar = oqi('src/api/xatoKodlari.ts');
  assert.match(xatolar, /"errors\.sales\.rate_not_allowed"/);
  assert.match(xatolar, /"errors\.sales\.rate_needs_dollars"/);
  assert.match(oqi('src/Pages/Savdo/SotuvTafsilotlariModal.tsx'), /sotuv\.exchangeRateManual && <span data-qol-kurs-belgisi/);

  for (const til of ['uz', 'ru']) {
    const v = JSON.parse(oqi(`src/i18n/locales/${til}/savdo_yangi.json`)).valyutaTanlovi;
    for (const k of ['qolda', 'qolKursTugma', 'qolKursOlibTashlash', 'qolIzoh', 'qolIzohKunliksiz', 'farq', 'yuqori', 'past']) assert.ok(v[k], `${til}.${k}`);
    for (const k of ['sarlavha', 'tavsif', 'maydon', 'kunlik', 'qollash', 'bekor', 'olibTashlash', 'bosh', 'kam', 'kop', 'kasr']) assert.ok(v.qolOyna[k], `${til}.qolOyna.${k}`);
    assert.ok(JSON.parse(oqi(`src/i18n/locales/${til}/savdo_tafsilot.json`)).kelishuvCard.qolda);
  }
});

test("ro'yxatda valyuta filtri: GET /sales?currency=, faqat ikki valyutali rejimda, brauzer zaxirasida ham", () => {
  const api = oqi('src/api/savdoApi.ts');
  assert.match(api, /if \(filtr\.currency === "UZS" \|\| filtr\.currency === "USD"\) params\.currency = filtr\.currency;/);
  const sahifa = oqi('src/Pages/Savdo/index.tsx');
  assert.match(sahifa, /const valyutaFiltriKorinsin = useValyutaStore\(\(holat\) => holat\.rejimYoniq\);/);
  assert.match(sahifa, /const serverFiltrKaliti = \[sanaDan, sanaGacha, statusFilteri, valyutaFilteri,/);
  assert.match(sahifa, /currency: valyutaFilteri === "barchasi" \? undefined : valyutaFilteri,/);
  assert.match(sahifa, /const valyutaMos = valyutaFilteri === "barchasi" \|\| sotuvValyutasi\(sotuv\) === valyutaFilteri;/);
  for (const til of ['uz', 'ru']) {
    const f = JSON.parse(oqi(`src/i18n/locales/${til}/savdo_bosh.json`)).savdoSahifasi.currencyFilter;
    assert.ok(f.barchasi && f.uzs && f.usd, til);
  }
});
