// 02.12.2026 backend: tan narx 4 xonagacha (0.5625), sotuv/ulgurji 2 xona; mahsulot importi — nom bo'yicha moslashuv,
// bo'sh ulgurji narx sotuv narxini ko'chiradi, yangi ogohlantirish/xato kodlari (message tayyor, jadvalda ko'rsatiladi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const oqi = (yol) => readFileSync(new URL(yol, import.meta.url), 'utf8');
const mahsulotlar = oqi('../src/Pages/Mahsulotlar/index.tsx');

// Mahsulotlar/index.tsx dagi kichik yordamchi funksiyani ajratib, TANNARX_KASRI bilan ishga tushiradi.
function funksiya(nomi, kontekst) {
  const bosh = mahsulotlar.indexOf(`function ${nomi}(`);
  assert.ok(bosh >= 0, `${nomi} topilmadi`);
  let chuqurlik = 0;
  let oxir = mahsulotlar.indexOf('{', bosh);
  for (; oxir < mahsulotlar.length; oxir++) {
    if (mahsulotlar[oxir] === '{') chuqurlik++;
    if (mahsulotlar[oxir] === '}' && --chuqurlik === 0) break;
  }
  const js = ts.transpileModule(mahsulotlar.slice(bosh, oxir + 1), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  return new Function(...Object.keys(kontekst), `${js}; return ${nomi};`)(...Object.values(kontekst));
}

test('mahsulot formasi: tan narx 4 xonagacha kiritiladi, sotuv/ulgurji/ustama kesilmaydi', () => {
  const chekla = funksiya('tannarxKasriniCheklash', { TANNARX_KASRI: 4 });
  assert.equal(chekla('0.5625', 'costPrice'), '0.5625');
  assert.equal(chekla('0.56255', 'costPrice'), '0.5625');
  assert.equal(chekla('12', 'costPrice'), '12');
  assert.equal(chekla('0.', 'costPrice'), '0.');
  assert.equal(chekla('1.23456', 'retailPrice'), '1.23456', 'sotuv narxini backend o\'zi 2 xonaga yaxlitlaydi');
  assert.equal(chekla('12.345', 'markup'), '12.345');
  // Minglik nuqtalar evristikasi (1.000.000) avvalgidek: kesish sanitize'dan keyin, 3 xonali guruhga tegmaydi.
  assert.match(mahsulotlar, /tannarxKasriniCheklash\(sanitizeMoneyInput\(value\),field\)/);
});

test('mahsulot formalari: tan narx maydoni step 0.0001 (0.5625 brauzer tekshiruvidan o\'tadi), sotuv/ulgurji 0.01', () => {
  assert.match(mahsulotlar, /step="0\.0001" value=\{costPrice\}/);
  assert.match(mahsulotlar, /step="0\.0001" value=\{cost\}/);
  assert.match(mahsulotlar, /step="0\.01" value=\{retail\}/);
  assert.match(mahsulotlar, /step="0\.01" value=\{wholesale\}/);
});

test('mahsulot kartasi/jadvali/variantlar: dollardagi tan narx 4 xonagacha ko\'rinadi ($0.5625)', () => {
  const tannarxPul = funksiya('tannarxPul', {
    TANNARX_KASRI: 4,
    tannarxUsdFormati: undefined,
    valyutaKodi: (v) => v ?? 'UZS',
    money: (v, c) => `money:${v}:${c}`,
  });
  assert.equal(tannarxPul(0.5625, 'USD').replace(/,/g, '.'), '$0.5625');
  assert.equal(tannarxPul(2.375, 'USD').replace(/,/g, '.'), '$2.375');
  assert.equal(tannarxPul(1500, 'UZS'), 'money:1500:UZS', 'so\'mdagi tan narx avvalgidek');
  assert.equal((mahsulotlar.match(/tannarxPul\(modification\.price\.costPrice/g) ?? []).length, 2);
  assert.match(mahsulotlar, /costLabel"\)\} value=\{item\.price\?\.costPrice\} currency=\{narxValyutalari\(item\.price\)\.cost\} tannarx\/>/);
});

test('import yo\'riqnomasi: 4 xona, bo\'sh ulgurji, nom bo\'yicha moslashuv, Tizim ID, koeffitsient matni (uz va ru)', () => {
  for (const til of ['uz', 'ru']) {
    const notes = JSON.parse(oqi(`../src/i18n/locales/${til}/mahsulotlar.json`)).excelImport.columns.notes;
    assert.match(notes.prices, /0\.5625/, til);
    assert.match(notes.prices, /Ulgurji narx valyuta/, til);
    assert.match(notes.identity, /Export|экспорта/, til);
    assert.match(notes.identity, /Artikul/, til);
    assert.match(notes.extraUnits, /«v»/, til);
  }
});

test('import natijasi: yangi kodlar uchun backend message ko\'rsatiladi (kod bo\'yicha tarjima yo\'q)', () => {
  assert.match(mahsulotlar, /\{error\.message\}/);
  assert.match(oqi('../src/Pages/Mahsulotlar/MahsulotImportQoshimcha.tsx'), /\{qator\.message\}/);
});
