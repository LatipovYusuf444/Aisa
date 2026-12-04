// 04.12: GET /finance/transactions har qatorda `sale` ({ id, docNumber, isOpeningDebt, productNames ≤3, productCount }) beradi — Kassa
// "Nomi" katagi uchun har qator GET /sales/:id endi so'ralmaydi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { kassaSotuviniOqish, mahsulotlarQisqacha } from '../src/lib/kassaNomlari.ts';

const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
const sale = { id: 's1', docNumber: 'S-000123', isOpeningDebt: false, productNames: ['Sement M400', 'Armatura (12MM)', 'Armatura (14MM)'], productCount: 5 };

test("sale → raqam, birinchi 3 nom va hamma qatorlar soni; +N = productCount − ko'rsatilgan", () => {
  const sotuv = kassaSotuviniOqish(sale);
  assert.equal(JSON.stringify(sotuv), JSON.stringify({ raqam: 'S-000123', mahsulotlar: ['Sement M400', 'Armatura (12MM)', 'Armatura (14MM)'], mahsulotSoni: 5, isOpeningDebt: false }));
  assert.equal(JSON.stringify(mahsulotlarQisqacha(sotuv.mahsulotlar, 3, sotuv.mahsulotSoni)), JSON.stringify({ korinadi: ['Sement M400', 'Armatura (12MM)', 'Armatura (14MM)'], yana: 2 }));
  assert.equal(mahsulotlarQisqacha(['A', 'B'], 3, 2).yana, 0);
  // Eski chaqiruv (jami berilmagan) o'zgarmagan.
  assert.equal(mahsulotlarQisqacha(['A', 'B', 'C', 'D', 'E']).yana, 2);
});

test("boshlang'ich qarz: qator yo'q; sale null (sotuvsiz qator yoki o'chirilgan sotuv) — ma'lumot yo'q", () => {
  assert.equal(JSON.stringify(kassaSotuviniOqish({ id: 'q', docNumber: 'QB-000004', isOpeningDebt: true, productNames: [], productCount: 0 })), JSON.stringify({ raqam: 'QB-000004', mahsulotlar: [], mahsulotSoni: 0, isOpeningDebt: true }));
  assert.equal(kassaSotuviniOqish(null), undefined);
  assert.equal(kassaSotuviniOqish(undefined), undefined);
});

test("Nomi katagi: sotuv raqami va '+2' qatorning o'zidan", () => {
  const manba = oqi('src/Pages/KassaUchot/nomQismlari.ts');
  const js = ts.transpileModule(manba, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, require: (nom) => (nom === '@/lib/kassaNomlari' ? { mahsulotlarQisqacha } : {}) };
  runInNewContext(js, context);
  const t = (kalit, p = {}) => `${kalit}${p.raqam ? `:${p.raqam}` : ''}${p.count ? `:${p.count}` : ''}`;
  const amaliyot = { id: 'tx', backendSource: 'SALE', turi: 'sotuv', hujjatRaqami: 'S-000123', nomi: 'S-000123' };
  const natija = context.exports.nomQismlari(amaliyot, kassaSotuviniOqish(sale), t);
  assert.equal(natija.sarlavha, 'names.sale:S-000123');
  assert.equal(natija.tafsilot, 'Sement M400, Armatura (12MM), Armatura (14MM) names.moreProducts:2');
});

test("kodda har qator uchun sotuv so'rovi qolmagan: kesh va hook olib tashlangan, xaritalash sale dan", () => {
  assert.equal(existsSync(new URL('../src/lib/kassaSotuvKeshi.ts', import.meta.url)), false);
  assert.equal(existsSync(new URL('../src/hooks/useKassaSotuvlari.ts', import.meta.url)), false);
  const katak = oqi('src/Pages/KassaUchot/NomiKatagi.tsx');
  assert.doesNotMatch(katak, /sotuvTafsilotiniFondaOlish|useKassaSotuv|useEffect/);
  assert.match(katak, /nomQismlari\(amaliyot, amaliyot\.sotuv, t\)/);
  const sahifa = oqi('src/Pages/KassaUchot/index.tsx');
  assert.doesNotMatch(sahifa, /useKassaSotuvKeshi|sotuvTafsilotiniFondaOlish/);
  assert.match(sahifa, /sotuv: kassaSotuviniOqish\(item\.sale\),/);
  assert.match(sahifa, /sana: item\.date, sotuv: kassaSotuviniOqish\(item\.sale\) \};/, "sotuvga bog'langan kassa amaliyoti qatori ham");
  assert.match(sahifa, /const sotuv = amaliyot\.saleId \? sotuvlarXaritasi\.get\(amaliyot\.saleId\) : undefined;/, 'qoralama amaliyot — ledgerdagi shu sotuv qatoridan');
});

test("savdolar ro'yxati: backend customer ro'yxatdagi mijoz bilan birlashadi (telefon qoladi), mijozsiz savdoda null", () => {
  const store = oqi('src/store/savdoStore.ts');
  assert.match(store, /const customer = sotuv\.customer && royxatdagi \? \{ \.\.\.royxatdagi, \.\.\.sotuv\.customer \} : sotuv\.customer \?\? royxatdagi;/);
  assert.doesNotMatch(store, /mijozlarniTuldirish|mijozSorovlari/);
});
