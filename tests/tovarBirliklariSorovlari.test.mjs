// 04.12.2026: 3-dekabr 12:55 da bir do'kondan bir daqiqada GET /catalog/products/:id/units ga 212 ta bir vaqtdagi so'rov (har biri ~1,3 s).
// Sabab: useTovarBirliklari (Inventarizatsiya — ombordagi barcha qatorlar) har tovar uchun cheklovsiz so'rardi, 60 s dan keyin esa har
// skanerda hammasini qayta so'rardi. Endi: faqat yangi qo'shilgan tovar so'raladi; keshdagi yangi savdo katalogi bo'lsa undan olinadi
// (katalog yuklatilmaydi); qolganlari bir paytda ko'pi bilan 4 ta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const kopBirlik = require('../src/lib/kopBirlik.ts');
const kutish = () => new Promise((r) => setTimeout(r, 30));

function modul({ katalog = null, xatoli = new Set() } = {}) {
  const hisob = { qidiruv: 0, alohida: [], faol: 0, engKopFaol: 0 };
  const soat = { hozir: 1_000_000 };
  const mocks = {
    // Effektlar darhol bajariladi (hook ro'yxat o'zgarganda nimani so'rashini tekshirish uchun).
    react: { useEffect(fn) { fn(); }, useReducer: () => [0, () => {}], useRef: (v) => ({ current: v }) },
    '@/api/catalogApi': {
      modifikatsiyalarApi: {
        keshdagiKatalog: () => katalog,
        qidiruv: async () => { hisob.qidiruv += 1; return katalog ?? []; },
      },
      mahsulotBirliklariApi: {
        olish: async (productId) => {
          hisob.alohida.push(productId);
          hisob.faol += 1;
          hisob.engKopFaol = Math.max(hisob.engKopFaol, hisob.faol);
          await new Promise((r) => setTimeout(r, 2));
          hisob.faol -= 1;
          if (xatoli.has(productId)) { xatoli.delete(productId); throw new Error('502'); }
          return kopBirlik.birliklarniMoslash([{ unitId: `base-${productId}`, factor: '1', isBase: true }]);
        },
      },
    },
  };
  const manba = readFileSync(new URL('../src/hooks/useTovarBirliklari.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(manba, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = { exports: {}, require: (name) => mocks[name] ?? require(name), Promise, setTimeout, Date: { now: () => soat.hozir }, Map, Set, WeakMap, Object, Array, Number, Infinity };
  runInNewContext(js, context);
  return { m: context.exports, hisob, soat };
}

const katalogQatori = (productId, modificationId, units) => ({ id: modificationId, productId, birliklar: kopBirlik.birliklarniMoslash(units) });
const asos = { unitId: 'dona', name: 'Dona', factor: '1', isBase: true, modificationId: null };
const blok = (factor, modificationId = null) => ({ unitId: 'blok', name: 'Blok', factor, modificationId, effectiveRetailPrice: '120000', currency: 'UZS' });

test('212 tovarli inventarizatsiya, katalog keshda: /units ga bitta ham so\'rov yo\'q va katalog qayta yuklanmaydi', async () => {
  const katalog = Array.from({ length: 212 }, (_, i) => katalogQatori(`p${i}`, `m${i}`, [asos, blok('12')]));
  const { m, hisob } = modul({ katalog });
  m.useTovarBirliklari(katalog.map((q) => q.productId));
  await kutish();
  assert.equal(hisob.alohida.length, 0);
  assert.equal(hisob.qidiruv, 0, 'katalog yuklatilmaydi — faqat keshdagisi o\'qiladi');
  const natija = m.useTovarBirliklari(['p5']);
  assert.equal(JSON.stringify(natija.p5.map((b) => [b.unitId, b.koeff])), JSON.stringify([['dona', 1], ['blok', 12]]));
  assert.equal(natija.p5[1].samarali, undefined, 'variant narxidan hisoblangan narx olib tashlanadi (/units kabi)');
});

test('katalog keshda yo\'q: katalog yuklatilmaydi, /units bir paytda ko\'pi bilan 4 ta, takror tovar bir marta', async () => {
  const { m, hisob } = modul({ katalog: null });
  const idlar = Array.from({ length: 212 }, (_, i) => `p${i}`);
  m.useTovarBirliklari([...idlar, ...idlar]);
  await Promise.all(idlar.map((id) => m.tovarBirliklariniOlish(id)));
  assert.equal(hisob.qidiruv, 0);
  assert.equal(hisob.alohida.length, 212);
  assert.ok(hisob.engKopFaol <= 4, `bir paytda ${hisob.engKopFaol}`);
});

test('skaner: ro\'yxatga tovar qo\'shilganda faqat yangisi so\'raladi (avvalgilar qayta so\'ralmaydi)', async () => {
  const { m, hisob } = modul({ katalog: null });
  const idlar = Array.from({ length: 50 }, (_, i) => `p${i}`);
  m.useTovarBirliklari(idlar);
  await Promise.all(idlar.map((id) => m.tovarBirliklariniOlish(id)));
  assert.equal(hisob.alohida.length, 50);
  m.useTovarBirliklari([...idlar, 'yangi']);
  m.useTovarBirliklari([...idlar, 'yangi']);
  await kutish();
  assert.equal(hisob.alohida.length, 51);
  assert.equal(hisob.alohida.at(-1), 'yangi');
});

test('variantga xos birlikli tovar katalogdan olinmaydi (alohida so\'raladi); qolganlari katalogdan', async () => {
  const katalog = [
    katalogQatori('suv', 'm05', [asos, blok('12')]),
    katalogQatori('suv', 'm1', [asos, blok('8', 'm1')]),
    katalogQatori('non', 'n1', [asos, blok('10')]),
  ];
  const { m, hisob } = modul({ katalog });
  m.useTovarBirliklari(['suv', 'non']);
  await kutish();
  assert.deepEqual([...hisob.alohida], ['suv']);
  const xarita = m.katalogdanTovarBirliklari(katalog);
  assert.equal(xarita.has('suv'), false);
  assert.equal(xarita.get('non').length, 2);
});

test('saqlashdan oldingi majburiy yangilash: doim serverdan (katalogsiz), cheklangan', async () => {
  const katalog = Array.from({ length: 100 }, (_, i) => katalogQatori(`p${i}`, `m${i}`, [asos]));
  const { m, hisob } = modul({ katalog });
  await m.tovarBirliklariniYangilash(katalog.map((q) => q.productId));
  assert.equal(hisob.alohida.length, 100);
  assert.equal(hisob.qidiruv, 0);
  assert.ok(hisob.engKopFaol <= 4);
});

test('kirim oynasi o\'z keshi bilan alohida so\'ramaydi — umumiy yo\'ldan; katalogga yuklamasdan qarash funksiyasi bor', () => {
  const kirim = readFileSync(new URL('../src/Pages/Ombor/YangiKirimModal.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(kirim, /mahsulotBirliklariApi/);
  assert.match(kirim, /tovarBirliklariniOlish\(productId\)/);
  assert.match(readFileSync(new URL('../src/api/catalogApi.ts', import.meta.url), 'utf8'), /keshdagiKatalog: \(\): MahsulotModifikatsiyasi\[\] \| null =>/);
  assert.match(readFileSync(new URL('../src/api/catalogSearch.ts', import.meta.url), 'utf8'), /yangiNusxa\(q = ""\): T\[\] \| null/);
});

test('xato bergan tovar: darhol qayta so\'ralmaydi (render bo\'ronisiz), 60 s dan keyin hook qayta urinadi', async () => {
  const { m, hisob, soat } = modul({ katalog: null, xatoli: new Set(['p1']) });
  m.useTovarBirliklari(['p1']);
  await m.tovarBirliklariniOlish('p1');
  m.useTovarBirliklari(['p1']);
  m.useTovarBirliklari(['p1']);
  await kutish();
  assert.equal(hisob.alohida.length, 1, 'darhol qayta urinilmaydi');
  soat.hozir += 61_000;
  m.useTovarBirliklari(['p1']);
  await kutish();
  assert.equal(hisob.alohida.length, 2, '60 s dan keyin qayta urinadi');
  assert.ok(m.useTovarBirliklari(['p1']).p1, 'endi birliklar bor');
});

test('oyna qayta ochilganda 5 daqiqadan eski yozuv bir marta yangilanadi; yangisi yangilanmaydi', async () => {
  const { m, hisob, soat } = modul({ katalog: null });
  m.useTovarBirliklari(['p1', 'p2']);
  await Promise.all(['p1', 'p2'].map((id) => m.tovarBirliklariniOlish(id)));
  assert.equal(hisob.alohida.length, 2);
  soat.hozir += 2 * 60_000;
  m.useTovarBirliklari(['p1', 'p2']);
  await kutish();
  assert.equal(hisob.alohida.length, 2, '2 daqiqa — yangilanmaydi');
  soat.hozir += 4 * 60_000;
  m.useTovarBirliklari(['p1', 'p2']);
  await kutish();
  assert.equal(hisob.alohida.length, 4, '6 daqiqa — yangi oyna ochilganda yangilanadi');
});

test('ustuvor so\'rov (saqlashdan oldingi tekshiruv) fondagi navbat orqasida kutmaydi', async () => {
  const { m, hisob } = modul({ katalog: null });
  m.useTovarBirliklari(Array.from({ length: 60 }, (_, i) => `f${i}`));
  await m.tovarBirliklariniYangilash(['muhim']);
  const joyi = hisob.alohida.indexOf('muhim');
  assert.ok(joyi >= 0 && joyi < 10, `muhim so'rov ${joyi}-o'rinda`);
});
