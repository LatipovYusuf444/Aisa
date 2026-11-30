// 25.11: toza oq fon ko'zni charchatardi — butun ilovada kartalar, oynalar va sahifa foni sutli tusda (har bir mavzuga mos).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

test('sutli fon: bg-white/slate-50 o\'zgaruvchi orqali, asosiy mavzuda sutli tus, chop etishda oq', () => {
  const css = manba('src/index.css');
  const blok = css.slice(css.indexOf('"Sutli" fon'));
  assert.ok(blok.length > 100, 'sutli fon bloki bor');
  // 27.11: yashil va binafsha mavzular olib tashlangan (ikkinchi rejim — "Shisha", alohida blokda).
  assert.doesNotMatch(css, /data-theme="(green|purple)"/);
  for (const tema of [':root {']) {
    const i = blok.indexOf(tema);
    assert.ok(i >= 0, tema);
    assert.match(blok.slice(i, i + 200), /--yp-sut: #[0-9A-F]{6};/);
    assert.doesNotMatch(blok.slice(i, i + 200), /--yp-sut: #FFFFFF;/, `${tema} toza oq emas`);
  }
  assert.match(blok, /--color-white: var\(--yp-sut\);/);
  assert.match(blok, /--color-slate-50: var\(--yp-sut-ichki\);/);
  assert.match(blok, /--theme-surface: var\(--yp-sut\);/);
  assert.match(blok, /@media print \{[\s\S]*--yp-sut: #FFFFFF;/);
  // Hover holatlari buzilmasin: qo'lda yozilgan oq fonlar faqat utilities qatlamida (!important yo'q).
  const qatlam = blok.slice(blok.indexOf('@layer utilities'), blok.indexOf('/* Chop etishda'));
  assert.doesNotMatch(qatlam, /!important/);
  assert.match(manba('src/Components/common/smart-table/smart-table.css'), /--smart-surface: var\(--color-white, #fff\);/);
});

test('chegaralar va tugmalar sutli fonda ko\'rinadi: iliq/to\'q chegara, tugma kartadan yorqin, inline rang bosilmaydi', () => {
  const css = manba('src/index.css');
  const blok = css.slice(css.indexOf('"Sutli" fon'));
  assert.match(blok, /--color-slate-200: var\(--yp-chegara\);/);
  assert.match(blok, /--border: var\(--yp-chegara\);/);
  // gold/orange `@theme inline` — sinf qoidalari bilan.
  assert.match(blok, /html \[class~="border-orange-100"\],[\s\S]*?\{ border-color: var\(--yp-chegara-rang\); \}/);
  assert.match(blok, /html \[class~="ring-orange-100"\],[\s\S]*?--tw-ring-color: var\(--yp-chegara-rang\);/);
  assert.match(blok, /html button\[class~="bg-white"\],[\s\S]*?\{ background-color: var\(--yp-sut-tugma\); \}/);
  assert.match(manba('src/Components/common/smart-table/smart-table.css'), /--smart-cell-border: var\(--yp-chegara, #d5dde8\);/);
  // Yangi sotuv: "Kechiktirish" — qizil chegarali oq ikonka tugma (sutli fonda ham chegarasi ko'rinadi).
  assert.match(manba('src/Pages/BoshSahifa/index.tsx'), /grid size-9 shrink-0 place-items-center rounded border border-red-300 bg-white text-red-600/);
});

test('Bosh sahifa: maydonlar chegarali va sutli, jami bloki sutli + chegara, kartalar chegarali, tanlov paneli iliq', () => {
  const kod = manba('src/Pages/BoshSahifa/index.tsx');
  assert.doesNotMatch(kod, /bg-gold-50 px-3 (py-2 )?text-sm outline-none focus:bg-white/, 'eski chegarasiz oq-havorang maydon qolmasin');
  // Ixcham maydonlar (ism, telefon, umumiy chegirma) bitta chegarali klassdan foydalanadi.
  assert.match(kod, /const ixchamMaydon = "h-9 w-full min-w-0 rounded border border-slate-300 bg-white px-3/);
  assert.equal((kod.match(/className=\{ixchamMaydon\}/g) ?? []).length, 3);
  assert.match(kod, /<div className="mt-auto rounded border border-slate-200 bg-slate-50 p-2\.5">/);
  assert.match(kod, /pos-cart-title" className="[^"]*rounded-md border border-\(--yp-chegara\)/);
  assert.match(manba('src/Pages/BoshSahifa/SavatchaJadvali.tsx'), /ref=\{formaKartaRef\}[^>]*rounded-md border border-\(--yp-chegara\)/);
  assert.match(manba('src/index.css'), /html \[class~="bg-gold-100"\] \{ background-color: var\(--yp-chegara-och\); \}/);
});
