import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as dates from '../src/lib/hujjatSanasi.ts';
import * as cash from '../src/lib/cashReports.ts';
import * as tolovRanglari from '../src/lib/tolovTuriRanglari.ts';
import * as numbering from '../src/lib/kassaNomlari.ts';
import * as taqsimot from '../src/lib/qarzTaqsimoti.ts';
import * as raqamMatni from '../src/lib/hujjatRaqamiMatni.ts';
import * as customerBalances from '../src/lib/mijozHisobQoldigi.ts';
import * as hisobotValyutasi from '../src/Pages/HisobotUchot/hisobotValyutasi.ts';
import * as kassaTahriri from '../src/lib/kassaTahriri.ts';
import * as asosiyValyutaModuli from '../src/lib/asosiyValyuta.ts';

const require = createRequire(import.meta.url);
// Haqiqiy uz tarjimalar bilan t(): kalit bo'yicha matn va {{o'zgaruvchi}} almashtirish.
const hisobotlarUz = JSON.parse(readFileSync(new URL('../src/i18n/locales/uz/hisobotlar.json', import.meta.url), 'utf8'));
const tUz = (key, args = {}) => String(key.split('.').reduce((x, k) => x?.[k], hisobotlarUz) ?? key).replace(/\{\{(\w+)\}\}/g, (_, name) => args[name]);
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : !value || typeof value !== 'object' ? [] : [value, ...nodes(value.props?.children)];
const text = value => Array.isArray(value) ? value.map(text).join('') : value && typeof value === 'object' ? text(value.props?.children) : String(value ?? '');
const same = (left, right) => left && right && left.length === right.length && left.every((item, i) => Object.is(item, right[i]));

function page(path, dependencies, props = {}, globals = {}, exportName = 'default') {
  const compiled = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let cursor = 0;
  const slots = [], pending = [];
  const react = {
    useId: () => 'cash-cards-test',
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { return react.useState(() => ({ current: initial }))[0]; },
    useMemo(fn, deps) { const i = cursor++; if (!slots[i] || !same(slots[i].deps, deps)) slots[i] = { deps, value: fn() }; return slots[i].value; },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
    useEffect(fn, deps) { const i = cursor++; if (!slots[i] || !same(slots[i].deps, deps)) { slots[i]?.cleanup?.(); slots[i] = { deps }; pending.push(() => { slots[i].cleanup = fn(); }); } },
  };
  const context = { ...globals, exports: {}, window: { setInterval: () => 1, clearInterval() {}, addEventListener() {}, removeEventListener() {} }, require(name) {
    if (name === 'react') return react;
    if (name === 'react/jsx-runtime') return require(name);
    if (name === '@/lib/hujjatSanasi') return { ...dates, bugungiToshkentKuni: () => dates.bugungiToshkentKuni(new Date('2026-10-23T20:30:00Z')) };
    if (name === '@/lib/cashReports') return cash;
    if (name === '@/lib/tolovTuriRanglari') return tolovRanglari;
    if (name === '@/api/sozlamalarApi') return { getApiErrorMessage: String };
    if (name in dependencies) return dependencies[name];
    // Valyuta rejimi (11.11.2026): sahifalar rejim valyutasini so'raydi; standart — ikki valyuta (DUAL), ya'ni avvalgi xatti-harakat.
    if (name === '@/lib/valyuta') return { useYagonaValyuta: () => null, yagonaValyuta: () => null, useValyutaStore: selector => selector({ rejim: 'DUAL', rejimYoniq: true, kursBor: true, kurs: 12100 }), valyutaKodi: value => value ?? 'UZS' };
    if (name === './hisobotValyutasi') return hisobotValyutasi;
    // Kassa amaliyoti oynasidagi amallar (11.11.2026): router, davr yopilishi, rol va amallar mantig'i.
    if (name === '@/store/davrStore') return { useDavrStore: selector => selector({ holat: null, yuklash: async () => {} }) };
    if (name === '@/lib/kassaTahriri') return kassaTahriri;
    if (name === '@/lib/asosiyValyuta') return asosiyValyutaModuli;
    if (name === '@/lib/roles') return { rolniNormallashtirish: value => String(value ?? '').toUpperCase() };
    if (name === 'react-router-dom') return { useSearchParams: () => [new URLSearchParams(), () => {}], useNavigate: () => () => {}, Link: 'Link' };
    return new Proxy({ __esModule: true, default: name.split('/').at(-1) }, { get(target, key) { return target[key] ?? String(key); } });
  } };
  runInNewContext(compiled, context);
  const render = () => { cursor = 0; return context.exports[exportName](props); };
  return { render, async settle() { render(); pending.splice(0).forEach(fn => fn()); await new Promise(resolve => setImmediate(resolve)); return render(); } };
}
const zero = (opening = 0) => ({ opening, income: 0, expense: 0, closing: opening, byPaymentType: { CASH: { income: 0, expense: 0 }, CARD: { income: 0, expense: 0 }, BANK: { income: 0, expense: 0 } } });
const daily = params => ({ ...params, timezone: 'Asia/Tashkent', days: [{ date: params.from, operationsCount: 0, UZS: zero(1000), USD: zero(100.25) }], totals: { operationsCount: 0, UZS: zero(1000), USD: zero(100.25) } });

test('customer balances load both report currencies, and partial failures show unavailable rather than debt-free', async () => {
  const calls = [];
  let failUsd = false;
  const screen = page('../src/hooks/useMijozHisoblari.ts', {
    '@/lib/mijozHisobQoldigi': customerBalances,
    '@/api/reportsApi': { counterpartyBalanceReportApi: { barchasi: async params => {
      calls.push(params);
      if (failUsd && params.currency === 'USD') throw new Error('unavailable');
      return { items: [{ counterpartyId: 'c', closingBalance: params.currency === 'USD' ? '858.85' : '0' }] };
    } } },
  }, true, {}, 'useMijozHisoblari');
  let result = await screen.settle();
  assert.equal(result.holat, 'tayyor');
  assert.equal(result.hisoblar.c.USD, 858.85);
  assert.deepEqual(calls.map(call => call.currency), ['UZS', 'USD']);
  assert.ok(calls.every(call => call.counterpartyType === 'CUSTOMER' && call.debtStatus === 'ALL'));
  failUsd = true;
  result.yangilash();
  result = await screen.settle();
  assert.equal(result.holat, 'xato');
  assert.equal(Object.keys(result.hisoblar).length, 0);
});

test('counterparty report keeps company filters, totals, documents and Excel on the company tab', async () => {
  const balanceCalls = [];
  const exportCalls = [];
  const companies = [{ id: 'company-a', nomi: 'ISKOWORLD' }, { id: 'company-b', nomi: 'Other' }];
  const screen = page('../src/Pages/HisobotUchot/OzaroHisobKitob.tsx', {
    '@/lib/valyuta': { useKursniTayyorlash() {}, useValyuta: () => ({ rejimYoniq: true }), useYagonaValyuta: () => null },
    './HisobotRealData': { useHisobotRealData: () => ({ mijozlar: [], yetkazibBeruvchilar: [], kompaniyalar: companies }) },
    '@/api/reportsApi': { counterpartyBalanceReportApi: {
      barchasi: async params => {
        balanceCalls.push(params);
        return { items: params.counterpartyType === 'CLIENT_COMPANY' ? [
          { counterpartyId: 'company-a', counterpartyName: 'ISKOWORLD', debit: '200', credit: '50', closingBalance: '150' },
        ] : [] };
      },
      export: async (params, format) => { exportCalls.push({ params, format }); },
    } },
  });
  let tree = await screen.settle();
  const radios = () => nodes(tree).filter(node => node.props.role === 'radio');
  assert.deepEqual(radios().map(node => node.props['data-tur']), ['CUSTOMER', 'CLIENT_COMPANY', 'SUPPLIER']);
  radios()[1].props.onClick();
  tree = await screen.settle();
  const selector = nodes(tree).find(node => node.type === 'KopTanlovli');
  assert.equal(selector.props.label, 'Kompaniya');
  assert.equal(selector.props.options, companies);
  selector.props.onChange(['company-a', 'company-b']);
  nodes(tree).find(node => node.type === 'input').props.onChange({ target: { value: 'ISKOWORLD' } });
  nodes(tree).find(node => node.type === 'button' && text(node) === 'Dollar').props.onClick();
  tree = await screen.settle();
  const filter = { counterpartyType: 'CLIENT_COMPANY', clientCompanyIds: 'company-a,company-b', currency: 'USD', search: 'ISKOWORLD' };
  assert.deepEqual({ ...balanceCalls.at(-1) }, { ...filter, debtStatus: 'ALL' });
  const table = nodes(tree).find(node => node.type === 'KengaytiriladiganJadval');
  const [company] = table.props.qatorlar;
  assert.equal(company.debt, 150);
  assert.equal(table.props.ustunlar[3].jami(), hisobotValyutasi.hisobotPulMatni(150, 'USD'));
  table.props.ustunlar[0].katak(company).props.onClick();
  tree = screen.render();
  const modal = nodes(tree).find(node => node.type === 'HisobKitobHujjatlariModal');
  assert.equal(modal.props.counterpartyType, 'CLIENT_COMPANY');
  assert.equal(modal.props.counterpartyId, 'company-a');
  assert.equal(modal.props.currency, 'USD');
  nodes(tree).find(node => node.type === 'button' && text(node) === 'Excel yuklash').props.onClick();
  assert.deepEqual({ ...exportCalls[0].params }, filter);
  assert.equal(exportCalls[0].format, 'excel');
  radios()[2].props.onClick();
  tree = await screen.settle();
  assert.equal(nodes(tree).some(node => node.type === 'HisobKitobHujjatlariModal'), false);
  assert.equal(balanceCalls.at(-1).counterpartyType, 'SUPPLIER');
  assert.equal(balanceCalls.at(-1).clientCompanyIds, undefined);
});

test('customer cards open the report, filter/sort debt per currency and keep payment links tied to the customer', async () => {
  const customers = ['a', 'b', 'c'].map(id => ({ id, ism: id, familiya: '', telefonlar: [], ijtimoiy: {}, kompaniyaId: '', yaratganMasul: 'System' }));
  const screen = page('../src/Pages/XaridorUchot/Xaridorlar.tsx', {
    '@/hooks/useMijozHisoblari': { useMijozHisoblari: () => ({ hisoblar: { a: { UZS: -100000, USD: 858.85 }, b: { UZS: 12000, USD: 100 }, c: { UZS: 0, USD: 0 } }, holat: 'tayyor', yangilash() {} }) },
    '@/lib/mijozHisobQoldigi': customerBalances,
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '@/api/integrationsApi': { integratsiyalarApi: { telegramOlish: async () => null } },
    '@/lib/telegramXabarnoma': { MIJOZ_TELEGRAM_FILTRLARI: [], botSozlanganmi: () => false, telegramUstuniKorinadimi: () => false, mijozTelegramSonlari: () => ({}), mijozTelegramFiltridanOtadimi: () => true },
    './yordamchilar': { xaridorNomi: x => x.ism, asosiyTelefon: () => '', kompaniyaNomi: () => '', sanaFormat: () => '' },
    // Belgilanganlarni o'chirish (20.11): bu sinovda oddiy foydalanuvchi — belgilash ko'rinmaydi.
    '@/store/authProfileStore': { useAuthProfileStore: selector => selector({ profil: { role: 'KASSIR' } }) },
    '@/lib/roles': { foydalanuvchiAdminmi: () => false, rolniNormallashtirish: value => String(value ?? '').toUpperCase() },
    '@/hooks/useKopOchirish': { useKopOchirish: () => ({ tanlangan: new Set(), band: false, kesildi: false, ozgartirish() {}, tozalash() {}, ochirish: async () => {}, holat: () => false }) },
  }, { xaridorlar: customers, kompaniyalar: [], savdolar: [] });
  let tree = await screen.settle();
  const cards = () => nodes(tree).filter(node => node.type === 'article');
  assert.equal(cards().length, 3);
  const summary = nodes(cards()[0]).find(node => node.type === 'MijozHisobSummalari');
  assert.equal(summary.props.hisob.USD, 858.85);
  summary.props.onValyuta('USD');
  tree = screen.render();
  const report = nodes(tree).find(node => node.type === 'HisobKitobHujjatlariModal');
  assert.equal(report.props.counterpartyId, 'a');
  assert.equal(report.props.currency, 'USD');
  const payment = nodes(cards()[0]).find(node => node.type === 'Link');
  assert.equal(payment.props.to, '/kassa?customerId=a');
  nodes(tree).find(node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } });
  tree = screen.render();
  assert.equal(cards().length, 2, 'USD debtor stays visible even with UZS advance');
  nodes(tree).find(node => node.type === 'select').props.onChange({ target: { value: 'UZS' } });
  tree = screen.render();
  assert.deepEqual(cards().map(node => node.key), ['b', 'a']);
  nodes(tree).find(node => node.type === 'select').props.onChange({ target: { value: 'USD' } });
  tree = screen.render();
  assert.deepEqual(cards().map(node => node.key), ['a', 'b']);
});

test('customer payment link opens a new payment with the selected customer and clears the selection on close', () => {
  let params = new URLSearchParams('customerId=customer-454');
  const screen = page('../src/Pages/KassaUchot/index.tsx', {
    'react-router-dom': { useSearchParams: () => [params, () => { params = new URLSearchParams(); }] },
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '@/hooks/useHujjatniOchirishMumkinmi': { useHujjatniBekorQilishMumkinmi: () => true },
    '@/store/authProfileStore': { useAuthProfileStore: selector => selector({ profil: { role: 'DIREKTOR' } }) },
    '@/lib/roles': { rolniNormallashtirish: value => value },
    '@/lib/kassaNomlari': numbering,
    '@/hooks/useKassaSotuvlari': { useKassaSotuvKeshi: () => ({ olingan: () => undefined }) },
    './yordamchilar': { kassaSummasi: cash.cashAmount },
  });
  let tree = screen.render();
  const modal = nodes(tree).find(node => node.type === 'KassaAmaliyotModal');
  assert.equal(modal.props.boshlangich, null);
  assert.equal(modal.props.boshlangichTuri, 'xaridor_tolovi');
  assert.equal(modal.props.boshlangichXaridorId, 'customer-454');
  modal.props.onYopish();
  tree = screen.render();
  assert.equal(nodes(tree).some(node => node.type === 'KassaAmaliyotModal'), false);
  assert.equal(params.has('customerId'), false);
});

test('daily page uses Tashkent today, keeps historical range independent, and applies branch/payment filters to both requests', async () => {
  const calls = [];
  const screen = page('../src/Pages/HisobotUchot/KunlikKassa.tsx', {
    'react-i18next': { useTranslation: () => ({ t: tUz }) },
    '@/api/reportsApi': { cashDailyReportApi: { olish: async params => { calls.push(params); return daily(params); } } },
    '@/api/omborApi': { filiallarApi: { royxat: async () => [{ id: 'b1', name: 'Branch' }] } },
  });
  let tree = await screen.settle();
  assert.ok(calls.some(call => call.from === '2026-10-24' && call.to === '2026-10-24'));
  assert.match(text(tree), /Kassada:.*1.*000 so'm.*\$100[.,]25/);
  nodes(tree).find(node => node.type === 'MuddatTanlov').props.onChange('2026-01-01', '2026-01-03');
  tree = await screen.settle();
  assert.equal(calls.at(-1).from, '2026-01-01');
  assert.equal(calls.filter(call => call.from === call.to && call.paymentType !== 'CASH').length, 1, 'historical range does not change today query');
  // Kassadagi naqd pul (18.11): to'lov turi tanlanmaganda bugungi kun uchun alohida CASH so'rovi.
  assert.ok(calls.some(call => call.from === '2026-10-24' && call.to === '2026-10-24' && call.paymentType === 'CASH'));
  nodes(tree).filter(node => node.type === 'select')[0].props.onChange({ target: { value: 'BANK' } });
  tree = await screen.settle();
  nodes(tree).filter(node => node.type === 'select')[1].props.onChange({ target: { value: 'b1' } });
  tree = await screen.settle();
  assert.ok(calls.slice(-2).every(call => call.branchId === 'b1' && call.paymentType === 'BANK'));
  assert.equal(calls.at(-1).from, '2026-10-24');
  const row = nodes(tree).find(node => node.type === 'tbody').props.children[0];
  assert.match(text(row), /01.01.2026/);
  assert.ok(text(row).includes('$0'), 'zero-activity day remains a visible row');
  nodes(tree).find(node => node.type === 'MuddatTanlov').props.onChange('2026-01-01', '2027-02-05');
  const previousCalls = calls.length;
  tree = await screen.settle();
  assert.equal(calls.length, previousCalls, 'over-400-day range cannot reach backend');
  assert.match(text(tree), /400 kun/);
});

test('cash-flow page keeps dual-currency cards and exports without the selected USD table currency', async () => {
  const calls = [], exports = [];
  const balance = { openingBalance: 1000, income: 500, expense: 100, closingBalance: 1400 };
  const usd = { openingBalance: 100, income: 1.25, expense: 0.5, closingBalance: 100.75 };
  const screen = page('../src/Pages/HisobotUchot/KirimChiqimHisoboti.tsx', {
    './HisobotRealData': { useHisobotRealData: () => ({ filiallar: [] }) },
    './yordamchilar': { son: String },
    '@/api/reportsApi': { cashFlowReportApi: {
      olish: async params => { calls.push(params); return { items: [], byPaymentMethod: [{ paymentMethod: 'CASH', ...(params.currency === 'USD' ? usd : balance) }], summary: { ...balance, byCurrency: { UZS: { ...balance, byPaymentMethod: { CASH: balance } }, USD: { ...usd, byPaymentMethod: { CASH: usd } } } } }; },
      export: async params => exports.push(params),
    } },
  });
  let tree = await screen.settle();
  const card = name => nodes(tree).find(node => node.type === 'button' && node.props['aria-label']?.startsWith(`${name}:`));
  assert.ok(card('Bank'), 'cash summary cards can be flipped');
  for (const name of ['Bank', 'Karta', 'Naqd', 'Jami']) {
    assert.equal(card(name).props['aria-pressed'], false, `${name} starts in UZS`);
    assert.match(text(nodes(card(name)).find(node => node.props?.['aria-hidden'] === false)), /UZS/);
    assert.ok(card(name).props['aria-describedby'], 'screen readers can read the active financial values');
    assert.equal(nodes(card(name)).find(node => node.props?.id === card(name).props['aria-describedby']).props['aria-hidden'], false);
  }
  assert.match(text(nodes(card('Naqd')).find(node => node.props?.['aria-hidden'] === false)), /1.*400 so'm/);
  const requestsBeforeFlip = calls.length;
  card('Naqd').props.onClick();
  tree = screen.render();
  assert.equal(card('Naqd').props['aria-pressed'], true);
  assert.match(text(nodes(card('Naqd')).find(node => node.props?.['aria-hidden'] === false)), /\$100[.,]75/);
  assert.equal(card('Bank').props['aria-pressed'], false, 'other cards stay in UZS');
  assert.equal(nodes(tree).find(node => node.type === 'select').props.value, 'UZS', 'flipping does not change table currency');
  assert.equal(calls.length, requestsBeforeFlip, 'flipping uses the server summary already loaded');
  card('Naqd').props.onClick();
  tree = screen.render();
  assert.equal(card('Naqd').props['aria-pressed'], false, 'second click restores UZS');
  assert.match(text(tree), /\$100[.,]75/);
  assert.match(text(tree), /1.*400 so'm/);
  nodes(tree).find(node => node.type === 'select').props.onChange({ target: { value: 'USD' } });
  tree = await screen.settle();
  assert.equal(calls.at(-1).currency, 'USD');
  assert.match(calls.at(-1).dateFrom, /^\d{4}-\d{2}-\d{2}$/);
  nodes(tree).find(node => node.type === 'button' && text(node).includes('Excel')).props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(exports.length, 1);
  assert.equal('currency' in exports[0], false);
});

test('kassa uses server totals, preserves ledger currencies, excludes duplicate/orphan operations and retains draft metadata', async () => {
  const calls = [];
  const rows = [
    { id: 'sale-payment', source: 'SALE', type: 'INCOME', paymentType: 'CASH', amount: 10, currency: 'UZS', date: '2026-10-20', refId: 'sale', refDocNumber: 'SOT-001' },
    { id: 'ledger-operation', source: 'CASH_OPERATION', type: 'INCOME', paymentType: 'CASH', amount: 100.25, currency: 'USD', date: '2026-10-21', refId: 'operation' },
  ];
  const operations = [
    { id: 'operation', docNumber: 'OP-001', type: 'CUSTOMER_PAYMENT', direction: 'INCOME', status: 'CONFIRMED', paymentMethod: 'CASH', amount: 999999, currency: 'UZS', date: '2026-10-21', customerId: 'customer' },
    { id: 'draft', docNumber: 'OP-002', type: 'OTHER_INCOME', direction: 'INCOME', status: 'DRAFT', paymentMethod: 'CASH', amount: 888888, currency: 'UZS', date: '2026-10-22' },
    { id: 'orphan', docNumber: 'OP-003', type: 'OTHER_INCOME', direction: 'INCOME', status: 'CONFIRMED', paymentMethod: 'CASH', amount: 777777, currency: 'UZS', date: '2026-10-23' },
  ];
  const screen = page('../src/Pages/KassaUchot/index.tsx', {
    'react-i18next': { useTranslation: () => ({ t: (key, args) => args?.value ? `Jami: ${args.value}` : key }) },
    '@/hooks/useHujjatniOchirishMumkinmi': { useHujjatniBekorQilishMumkinmi: () => true },
    '@/store/authProfileStore': { useAuthProfileStore: selector => selector({ profil: { role: 'DIREKTOR' } }) },
    '@/lib/roles': { rolniNormallashtirish: value => value },
    '@/lib/kassaNomlari': numbering,
    '@/lib/hujjatRaqamiMatni': raqamMatni,
    '@/lib/qarzTaqsimoti': taqsimot,
    '@/hooks/useKassaSotuvlari': { useKassaSotuvKeshi: () => ({ olingan: () => undefined }) },
    './yordamchilar': { kassaSummasi: cash.cashAmount, sanaFormat: dates.kunMatni },
    '@/api/accountsApi': { foydalanuvchilarApi: { royxat: async () => [] } },
    '@/api/omborApi': { filiallarApi: { royxat: async () => [] } },
    '@/api/cashOperationsApi': { cashOperationsApi: { barchasi: async () => ({ items: operations }) } },
    '@/api/tolovApi': { barchaFinanceTransactionsHisoboti: async params => { calls.push(params); return { items: rows.filter(row => (!params.currency || params.currency === 'ALL' || row.currency === params.currency) && (!params.search || (row.refDocNumber ?? row.id).includes(params.search))), summary: { UZS: { income: 14350000 }, USD: { income: 100.25 } } }; } },
  });
  let tree = await screen.settle();
  const table = () => nodes(tree).find(node => node.type === 'KengaytiriladiganJadval');
  const loaded = table().props.qatorlar;
  assert.deepEqual(Array.from(loaded, row => row.id), ['draft', 'operation', 'sale-payment'], 'newest first without changing historical K numbers');
  assert.equal(loaded.length, 3, 'only ledger rows plus manageable draft are shown');
  assert.equal(loaded.find(row => row.id === 'operation').valyuta, 'USD');
  assert.equal(loaded.find(row => row.id === 'operation').summa, 100.25);
  assert.equal(loaded.find(row => row.id === 'operation').xaridorId, 'customer');
  assert.equal(loaded.find(row => row.id === 'draft').holat, 'qoralama');
  assert.match(text(tree), /14.*350.*000 so'm.*\$100[.,]25/);
  const dollarNumber = loaded.find(row => row.id === 'operation').raqam;
  nodes(tree).find(node => node.type === 'select').props.onChange({ target: { value: 'USD' } });
  tree = await screen.settle();
  assert.equal(table().props.qatorlar.length, 1);
  assert.equal(table().props.qatorlar[0].raqam, dollarNumber, 'currency filter does not renumber');
  assert.match(text(tree), /14.*350.*000 so'm/, 'currency filter must not discard UZS server total');
  assert.ok(calls.some(call => call.currency === 'USD' && call.paymentType === 'CASH' && call.type === 'INCOME'));
  nodes(tree).find(node => node.type === 'input').props.onChange({ target: { value: dollarNumber } });
  tree = await screen.settle();
  assert.equal(table()?.props.qatorlar[0]?.id, 'operation', 'displayed K-number remains searchable');
  assert.equal(calls.at(-1).search, undefined, 'UI-generated K-number must not be sent as a backend document search');
});

test('customer payment confirm shows the allocation; a failed confirm rebinds the modal to the saved draft instead of creating a second one', async () => {
  const calls = [];
  const shown = [];
  let confirmFails = true;
  const screen = page('../src/Pages/KassaUchot/index.tsx', {
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '@/hooks/useHujjatniOchirishMumkinmi': { useHujjatniBekorQilishMumkinmi: () => true },
    '@/store/authProfileStore': { useAuthProfileStore: selector => selector({ profil: { role: 'DIREKTOR' } }) },
    '@/lib/roles': { rolniNormallashtirish: value => value },
    '@/lib/kassaNomlari': numbering,
    '@/lib/hujjatRaqamiMatni': raqamMatni,
    '@/lib/qarzTaqsimoti': taqsimot,
    '@/hooks/useKassaSotuvlari': { useKassaSotuvKeshi: () => ({ olingan: () => undefined }) },
    './yordamchilar': { kassaSummasi: cash.cashAmount, sanaFormat: dates.kunMatni },
    './taqsimotXabari': { taqsimotXabariniKorsatish: value => shown.push(value) },
    '@/api/valyutaShubhasi': { shubhaliValyutaBilanBajarish: action => action() },
    '@/api/accountsApi': { foydalanuvchilarApi: { royxat: async () => [] } },
    '@/api/omborApi': { filiallarApi: { royxat: async () => [] } },
    '@/api/tolovApi': { barchaFinanceTransactionsHisoboti: async () => ({ items: [], summary: {} }) },
    '@/api/cashOperationsApi': { cashOperationsApi: {
      barchasi: async () => ({ items: [] }),
      yaratish: async payload => { calls.push(['create', payload.saleId]); return { id: 'op1', docNumber: 'KAS-1', status: 'DRAFT' }; },
      yangilash: async id => { calls.push(['update', id]); return { id, docNumber: 'KAS-1', status: 'DRAFT' }; },
      tasdiqlash: async id => {
        calls.push(['confirm', id]);
        if (confirmFails) throw new Error('declined');
        return { id, status: 'CONFIRMED', allocation: { allocated: [] } };
      },
    } },
  });
  let tree = await screen.settle();
  nodes(tree).find(node => node.type === 'button' && text(node).includes('createButton')).props.onClick();
  tree = screen.render();
  const modal = () => nodes(tree).find(node => node.type === 'KassaAmaliyotModal');
  const amaliyot = { id: 'tmp', kanal: 'naqd', yonalish: 'tushum', turi: 'xaridor_tolovi', holat: 'tasdiqlangan', xaridorId: 'c1', saleId: 'sale-1', raqam: 'FP1', nomi: 'x', kontragent: '', summa: 100, sana: '2026-10-24', masul: '', izoh: '' };
  await modal().props.onSaqlash(amaliyot);
  tree = await screen.settle();
  assert.deepEqual(calls, [['create', 'sale-1'], ['confirm', 'op1']]);
  assert.equal(shown.length, 0, 'nothing is reported as closed when the confirm failed');
  assert.equal(modal().props.boshlangich.backendRefId, 'op1');
  assert.equal(modal().props.boshlangich.holat, 'qoralama');
  confirmFails = false;
  await modal().props.onSaqlash({ ...amaliyot, backendSource: modal().props.boshlangich.backendSource, backendRefId: modal().props.boshlangich.backendRefId });
  tree = await screen.settle();
  assert.deepEqual(calls.slice(2), [['update', 'op1'], ['confirm', 'op1']], 'the same draft is confirmed, no second document');
  assert.equal(shown.length, 1);
  assert.equal(shown[0].status, 'CONFIRMED');
  assert.equal(modal(), undefined, 'modal closes after a successful confirm');
});

test('cash-flow details preserve server order for identical document dates and running balances', async () => {
  const screen = page('../src/Pages/HisobotUchot/KirimChiqimHisoboti.tsx', {
    './HisobotRealData': { useHisobotRealData: () => ({ filiallar: [] }) }, './yordamchilar': { son: String },
    '@/api/reportsApi': { cashFlowReportApi: { olish: async () => ({ summary: {}, byPaymentMethod: [], items: [
      { id: 'z', name: 'First', date: '2026-10-23T18:59:59Z', income: 100, currency: 'UZS', paymentType: 'CASH', runningBalance: 100 },
      { id: 'a', name: 'Second', date: '2026-10-23T18:59:59Z', income: 50, currency: 'UZS', paymentType: 'CASH', runningBalance: 150 },
    ] }) } },
  });
  let tree = await screen.settle();
  nodes(tree).find(node => node.type?.name === 'MatritsaJadval').props.satrlar[1].onClick();
  tree = screen.render();
  const details = nodes(tree).find(node => node.type?.name === 'MatritsaJadval' && node.props.birinchiSarlavha === 'Hujjatlar');
  assert.deepEqual(Array.from(details.props.satrlar, row => row.kataklar.at(-1).qoldiq), [100, 150]);
});

test('Tashkent date presets use Tashkent day in a UTC browser around midnight', () => {
  class UTCDate extends Date {
    constructor(...args) { super(args.length > 1 ? Date.UTC(...args) : args.length ? args[0] : '2026-10-23T20:00:00Z'); }
    getFullYear() { return this.getUTCFullYear(); }
    getMonth() { return this.getUTCMonth(); }
    getDate() { return this.getUTCDate(); }
    setDate(value) { return this.setUTCDate(value); }
  }
  const changes = [];
  const screen = page('../src/Components/ui/DateRangePicker.tsx', {
    'react-i18next': { useTranslation: () => ({ t: key => key, i18n: { resolvedLanguage: 'uz' } }) },
    'date-fns': { format: date => date.toISOString().slice(0, 10) },
    '@/lib/utils': { cn: (...values) => values.join(' ') },
  }, { from: '', to: '', timeZone: 'Asia/Tashkent', onChange: (...args) => changes.push(args) }, { Date: UTCDate });
  let tree = screen.render();
  nodes(tree).find(node => node.type === 'button' && text(node) === 'dateRange.today').props.onClick();
  tree = screen.render();
  nodes(tree).find(node => node.type === 'Button' && text(node) === 'dateRange.apply').props.onClick();
  assert.deepEqual(changes, [['2026-10-24', '2026-10-24']]);
});

// K3 + K8: kassa amaliyoti oynasi — ikki marta bosish bitta yozuv; kurs yo'q kuni $ tanlovi qoladi, saqlash bloklanadi.
function kassaModal({ kursBor, onSaqlash }) {
  const fxHolat = { oxirgi: null };
  const fx = { xato: key => fxHolat.oxirgi?.[key], ornat: value => { fxHolat.oxirgi = value; }, tozala() {}, serverdan() {} };
  const screen = page('../src/Pages/KassaUchot/KassaAmaliyotModal.tsx', {
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '@/hooks/useMaydonXatolari': { useMaydonXatolari: () => fx },
    // #11 (saqlanmagan o'zgarish ogohlantirishi) birlashgach kerak bo'ladi; undan oldin ishlatilmaydi.
    '@/hooks/useOzgarishBormi': { useOzgarishBormi: () => false },
    '@/lib/maydonXatolari': { xatoBelgisi: () => 0, belgidanKeyingiXato: () => undefined },
    '@/lib/kursChegarasi': { ENG_KAM_KURS: 1000, kursJudaKichik: value => value > 0 && value < 1000 },
    '@/lib/valyuta': { useValyutaStore: selector => selector({ rejim: 'DUAL', rejimYoniq: true, kursBor, kurs: kursBor ? 12100 : 0 }), useYagonaValyuta: () => null, yagonaValyuta: () => null, standartValyuta: () => 'UZS', ruxsatEtilganValyuta: value => value ?? 'UZS', valyutaKodi: value => value ?? 'UZS' },
    '@/store/authProfileStore': { useAuthProfileStore: selector => selector({ profil: { id: 'u1', username: 'kassir' }, profilniYuklash: async () => {} }) },
    '@/api/partnersApi': { mijozlarApi: { royxat: async () => [] }, yetkazibBeruvchilarApi: { royxat: async () => [{ id: 'sup1', name: 'Taminotchi' }] } },
    '@/api/accountsApi': { foydalanuvchilarApi: { royxat: async () => [] } },
    './yordamchilar': {
      hozir: () => '2026-11-06T10:00', izohMajburiy: () => false, kassaSummasi: String, keyingiRaqam: () => 'FP1', maydonKlass: '',
      partiyaTuri: turi => (turi === 'taminot_tolovi' ? 'yetkazib' : null), turYonalishi: { taminot_tolovi: 'chiqim', boshqa_kirim: 'tushum' },
      valyutaTanlanadiganTur: turi => turi === 'taminot_tolovi', yangiId: () => 'ks-1',
    },
  }, { boshlangich: null, boshlangichKanal: 'naqd', boshlangichTuri: 'taminot_tolovi', onYopish() {}, onSaqlash });
  return { screen, fxHolat };
}
const tugma = (tree, matn) => nodes(tree).find(node => node.type === 'button' && text(node) === matn);
const yetkazibTanlash = tree => nodes(tree).find(node => node.type === 'Tanlov' && node.props.qiymat === '').props.onChange('sup1');

test('K3: kassa oynasida ikki marta bosish bitta saqlash, so‘rov tugaguncha tugmalar o‘chiq', async () => {
  const saqlanganlar = [];
  let tugat;
  const { screen } = kassaModal({ kursBor: true, onSaqlash: amaliyot => { saqlanganlar.push(amaliyot); return new Promise(resolve => { tugat = resolve; }); } });
  let tree = await screen.settle();
  yetkazibTanlash(tree);
  tree = screen.render();
  nodes(tree).find(node => node.type === 'SummaMaydoni').props.onChange('5000');
  tree = screen.render();
  tugma(tree, 'common:actions.save').props.onClick();
  tugma(tree, 'modal.saveAndConfirm').props.onClick();
  tree = screen.render();
  assert.equal(saqlanganlar.length, 1, 'ikkinchi bosish yangi yozuv yubormaydi');
  assert.equal(tugma(tree, 'common:actions.save').props.disabled, true);
  assert.equal(tugma(tree, 'modal.saveAndConfirm').props.disabled, true);
  tugat();
  await new Promise(resolve => setImmediate(resolve));
  tree = screen.render();
  assert.equal(tugma(tree, 'common:actions.save').props.disabled, false, 'tugagach yana bosish mumkin');
});

test('K8: bugungi kurs yo‘q kuni $ tanlovi ko‘rinadi, dollar summani saqlash "Bugungi kursni kiriting" bilan bloklanadi', async () => {
  const saqlanganlar = [];
  const { screen, fxHolat } = kassaModal({ kursBor: false, onSaqlash: amaliyot => { saqlanganlar.push(amaliyot); } });
  let tree = await screen.settle();
  yetkazibTanlash(tree);
  tree = screen.render();
  const dollar = tugma(tree, 'modal.currencyUsd');
  assert.ok(dollar, '$ tanlovi kurs bo‘lmasa ham yo‘qolmaydi');
  dollar.props.onClick();
  tree = screen.render();
  nodes(tree).find(node => node.type === 'SummaMaydoni').props.onChange('100');
  tree = screen.render();
  tugma(tree, 'common:actions.save').props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(saqlanganlar.length, 0, '$100 so‘m bo‘lib saqlanmaydi');
  assert.equal(fxHolat.oxirgi.amount, 'modal.errors.dailyRateMissing');
  // So'mda esa kurssiz ham saqlanadi.
  tree = screen.render();
  tugma(tree, 'modal.currencyUzs').props.onClick();
  tree = screen.render();
  nodes(tree).find(node => node.type === 'SummaMaydoni').props.onChange('100000');
  tree = screen.render();
  tugma(tree, 'common:actions.save').props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(saqlanganlar.length, 1);
  assert.equal(saqlanganlar[0].valyuta, 'UZS');
});
