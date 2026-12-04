import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as kassaNomlari from '../src/lib/kassaNomlari.ts';

// Qarzdorliklar ro'yxati: GET /sales?openingDebt=true boshlang'ich qarzlari faqat customerId bilan keladi.
// Sahifa ularni do'kon ro'yxatidan boyitishi va ro'yxatda yo'q mijozni id bo'yicha so'rashi kerak — aks holda "Doimiy mijoz" chiqadi.
const require = createRequire(import.meta.url);
function compile(path, dependencies, globals = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = { ...globals, exports: {}, require: name => {
    if (name in dependencies) return dependencies[name];
    if (name === 'react/jsx-runtime') return require(name);
    throw new Error(`Unmocked dependency: ${name}`);
  } };
  runInNewContext(code, context);
  return context.exports;
}

// Minimal hooks runtime: renders the component repeatedly, runs effects whose deps changed and lets pending promises settle.
function hooksRuntime() {
  const states = [];
  const effects = [];
  let cursor = 0;
  let effectCursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
    },
    useMemo: factory => factory(),
    useCallback: fn => fn,
    useEffect(fn, deps) {
      const index = effectCursor++;
      const previous = effects[index];
      const changed = !previous || !deps || deps.length !== previous.deps.length || deps.some((dep, i) => !Object.is(dep, previous.deps[i]));
      effects[index] = { deps, run: changed ? fn : null, cleanup: previous?.cleanup };
    },
  };
  async function render(component, props) {
    let tree;
    for (let round = 0; round < 8; round++) {
      cursor = 0; effectCursor = 0;
      tree = component(props);
      for (const effect of effects) {
        if (!effect.run) continue;
        effect.cleanup?.();
        const cleanup = effect.run();
        effect.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
        effect.run = null;
      }
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    return tree;
  }
  return { react, render };
}

const texts = value => Array.isArray(value) ? value.flatMap(texts) : value && typeof value === 'object' ? texts(value.props?.children) : value == null || typeof value === 'boolean' ? [] : [String(value)];

const yordamchilar = compile('../src/Pages/Savdo/savdoYordamchilari.ts', {
  '@/lib/valyuta': { pulMatni: value => String(value), oziValyutadaMatn: value => String(value), useValyutaStore: { getState: () => ({}) }, valyutaKodi: value => value, yagonaValyuta: () => null },
  '@/lib/kassaNomlari': kassaNomlari,
});

function sahifaniYaratish({ openingDebts, mijozlar, obyektJamlar = [] }) {
  const calls = [];
  const store = {
    mijozlar,
    mijozKompaniyalari: [],
    sotuvlarniBoyitish: items => items.map(item => item.customer || !item.customerId ? item : { ...item, customer: store.mijozlar.find(mijoz => mijoz.id === item.customerId) }),
    mijozlarniOldindanYuklash: async () => {},
    // Mijoz uchun alohida so'rov endi yo'q: chaqirilsa test buni ko'radi.
    mijozlarniTuldirish: async ids => { calls.push([...ids]); },
  };
  const { react, render } = hooksRuntime();
  const component = compile('../src/Pages/Qarzdorlik/index.tsx', {
    react,
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    'lucide-react': new Proxy({}, { get: (_, name) => String(name) }),
    '@/Pages/Savdo/JadvalYuklanmoqda': { __esModule: true, default: 'JadvalYuklanmoqda' },
    '@/Pages/Savdo/savdoYordamchilari': yordamchilar,
    '@/Components/common/TablePagination': { __esModule: true, default: 'TablePagination' },
    '@/Components/common/smart-table/SmartTable': { __esModule: true, default: 'SmartTable' },
    '@/api/savdoApi': { sotuvlarRoyxatiniOlish: async () => openingDebts },
    '@/api/mijozQarzlariApi': { obyektQarzJamlariniOlish: async () => obyektJamlar },
    '@/api/sozlamalarApi': { getApiErrorMessage: error => error.message },
    '@/store/savdoStore': { useSavdoStore: selector => selector(store) },
  }, { AbortController, window: { addEventListener() {}, removeEventListener() {} } }).default;
  return { calls, store, render: () => render(component, { sotuvlar: [], onSotuvniOchish() {}, onYangilash() {} }) };
}

const qarz = { id: 'debt-1', number: '37984209', isOpeningDebt: true, status: 'CONFIRMED', customerId: 'c-454', currency: 'USD', totalAmount: '915.57', paidAmount: '0', debtAmount: '915.57', date: '2026-10-01' };

// 04.12: GET /sales har sotuvda `customer` ({ id, firstName, lastName }) beradi — o'chirilgan mijozda ham. Mijoz uchun alohida so'rov yo'q.
test('opening debt carries the backend customer: the real name is shown without any per-customer request (deleted customer too)', async () => {
  const sahifa = sahifaniYaratish({ openingDebts: [{ ...qarz, customer: { id: 'c-454', firstName: '4-54', lastName: '' } }], mijozlar: [] });
  const matnlar = texts(await sahifa.render());
  assert.deepEqual(sahifa.calls, []);
  assert.ok(matnlar.includes('4-54'), matnlar.join(' | '));
  assert.equal(matnlar.includes(yordamchilar.BIRIKTIRILGAN_MIJOZ_NOMI), false);
  const sahifaKodi = readFileSync(new URL('../src/Pages/Qarzdorlik/index.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(sahifaKodi, /mijozlarniTuldirish/);
  assert.doesNotMatch(readFileSync(new URL('../src/Pages/Savdo/index.tsx', import.meta.url), 'utf8'), /mijozlarniTuldirish/);
  assert.doesNotMatch(readFileSync(new URL('../src/store/savdoStore.ts', import.meta.url), 'utf8'), /mijozlarApi\.olish/);
});

test('opening debt customer already in the store list is used directly without an extra request', async () => {
  const sahifa = sahifaniYaratish({ openingDebts: [qarz], mijozlar: [{ id: 'c-454', fullName: 'Karimov Anvar', phone: '+998 91 000 00 00' }] });
  const matnlar = texts(await sahifa.render());
  assert.deepEqual(sahifa.calls, []);
  assert.ok(matnlar.includes('Karimov Anvar'));
  assert.ok(matnlar.includes('+998 91 000 00 00'));
});

// Obyekt (qurilish joyi) — 30.11: GET /sales har savdoda `obyekt: {id,name}` qaytaradi. Obyektli savdo qatorida nom chipi chiqadi va qidiruvda
// topiladi; obyektsiz savdo qatori avvalgidek (chip yo'q).
const tugunlar = value => Array.isArray(value) ? value.flatMap(tugunlar) : !value || typeof value !== 'object' ? [] : [value, ...tugunlar(value.props?.children)];

test('obyekt name chip is shown only on sales that carry an obyekt and the search finds the row by obyekt name', async () => {
  const obyektli = { ...qarz, id: 'debt-obyekt', number: '111', obyektId: 'o-1', obyekt: { id: 'o-1', name: 'Chilonzor 9' } };
  const oddiy = { ...qarz, id: 'debt-plain', number: '222' };
  const sahifa = sahifaniYaratish({ openingDebts: [obyektli, oddiy], mijozlar: [{ id: 'c-454', fullName: 'Karimov Anvar', phone: '+998 91 000 00 00' }] });
  let tree = await sahifa.render();
  const chiplar = tugunlar(tree).filter(node => node.props?.['data-testid'] === 'qarz-obyekti');
  assert.equal(chiplar.length, 1, 'faqat obyektli savdoda chip');
  assert.ok(texts(chiplar[0]).includes('Chilonzor 9'));
  assert.equal(tugunlar(tree).filter(node => node.type === 'tr' && node.key).length, 2);

  tugunlar(tree).find(node => node.type === 'input').props.onChange({ target: { value: 'chilonzor' } });
  tree = await sahifa.render();
  const qatorlar = tugunlar(tree).filter(node => node.type === 'tr' && node.key);
  assert.deepEqual(qatorlar.map(node => node.key), ['debt-obyekt']);
});

test('the obyekt summary keeps currencies and the unassigned debt bucket separate', async () => {
  const obyektli = { ...qarz, obyektId: 'o-1', obyekt: { id: 'o-1', name: 'Chilonzor' } };
  const row = { customerId: 'c-454', fullName: 'Karimov Anvar', phone: '', obyektId: 'o-1', obyektName: 'Chilonzor', salesCount: 1 };
  const sahifa = sahifaniYaratish({ openingDebts: [obyektli], mijozlar: [],
    obyektJamlar: [
      { ...row, currency: 'UZS', totalDebt: '125000' },
      { ...row, currency: 'USD', totalDebt: '52.25' },
      { ...row, obyektId: null, obyektName: null, currency: 'USD', totalDebt: '25' },
    ],
  });
  const tree = await sahifa.render();
  tugunlar(tree).find(node => node.type === 'button' && texts(node).includes('groupByObyekt')).props.onClick();
  const jamlar = tugunlar(await sahifa.render()).filter(node => node.type === 'li');
  assert.deepEqual(jamlar.map(item => item.key), ['c-454:o-1:UZS', 'c-454:o-1:USD', 'c-454:NONE:USD']);
  assert.ok(texts(jamlar[2]).includes('common:obyekt.none'));
});
