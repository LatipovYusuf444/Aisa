import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import * as posMahsulotlari from '../src/Components/layout/posMahsulotlari.ts';
import * as savatchaHisobi from '../src/Pages/BoshSahifa/savatchaHisobi.ts';

test('selecting a POS product leaves the cart untouched until Add is pressed', async () => {
  const dom = new JSDOM('<main></main>');
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { act, createElement: h } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const require = createRequire(import.meta.url);
  const source = readFileSync(new URL('../src/Pages/BoshSahifa/SavatchaJadvali.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const item = { modificationId: 'm1', quantity: 10, modification: { name: 'Skotch', price: { retailPrice: 8000 } } };
  const added = [];
  const store = { cart: [], narxTuri: 'chakana', addToCart: (row, quantity) => added.push({ ...row, quantity }) };
  const context = {
    exports: {},
    require(name) {
      if (name === 'react-i18next') return { useTranslation: () => ({ t: key => key }) };
      if (name === '@/store/inventorySettingsStore') return { useInventorySettingsStore: select => select({ canSellNegative: false }) };
      if (name === '@/store/posStore') return { usePosStore: select => select(store) };
      if (name === '@/api/catalogApi') return { kategoriyalarApi: { royxat: async () => [] } };
      if (name === '@/lib/utils') return { cn: (...classes) => classes.join(' ') };
      if (name === '@/Components/layout/posMahsulotlari') return posMahsulotlari;
      if (name === './savatchaHisobi') return savatchaHisobi;
      if (name === '@/Components/layout/usePosMahsulotlar') return {
        usePosMahsulotlar: () => ({ mahsulotlar: [item], yuklanmoqda: false }),
        usePosNarxRejimi: () => ({ rejim: 'UZS_ONLY', kurs: 0 }),
        savatniRejimgaMoslash() {},
      };
      if (name === '@/Pages/Savdo/SavdoSelect') return { default: ({ value, onChange, options }) =>
        h('select', { value, onChange: event => onChange(event.target.value) },
          h('option', { value: '' }, ''),
          ...options.map(option => h('option', { key: option.value, value: option.value }, option.searchLabel))
        ) };
      if (name.startsWith('@/') || name.startsWith('./')) return {};
      return require(name);
    },
  };
  runInNewContext(code, context);
  const container = document.querySelector('main');
  const root = createRoot(container);
  try {
    await act(async () => root.render(h(context.exports.default, {
      omborlar: [{ id: 'w1', name: 'Ombor' }], warehouseId: 'w1', onWarehouseChange() {}, formatSumma: String,
    })));
    const add = [...container.querySelectorAll('button')].find(button => button.textContent === 'jadval.addProduct');
    const select = container.querySelector('select');
    assert.equal(add.disabled, true);
    await act(async () => {
      select.value = 'm1';
      select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    });
    assert.equal(added.length, 0);
    assert.equal(add.disabled, false);
    await act(async () => add.click());
    assert.equal(added.length, 1);
    assert.equal(added[0].modificationId, 'm1');
    assert.equal(added[0].warehouseId, 'w1');
    assert.equal(added[0].quantity, 1);
    assert.equal(select.value, '');
    assert.equal(add.disabled, true);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
