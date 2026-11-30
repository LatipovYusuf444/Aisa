import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import { oynaniYangilash } from '../src/lib/savdoAgenti.ts';

const dom = new JSDOM('<main></main>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { act, createElement: h } = await import('react');
const { createRoot } = await import('react-dom/client');
const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/Components/common/CrmXabarIlovalari.tsx', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup() {
  const requests = [];
  const revoked = [];
  const context = {
    exports: {}, AbortController,
    URL: {
      createObjectURL: blob => `blob:crm/${blob.type}`,
      revokeObjectURL: url => revoked.push(url),
    },
    require(name) {
      if (name === 'react-i18next') return { useTranslation: () => ({ t: key => key }) };
      if (name === '@/api/crmApi') return { crmApi: { faylYuklabOlish: (id, signal) => new Promise((resolve, reject) => {
        requests.push({ id, signal, resolve, reject });
      }) } };
      if (name === '@/lib/toast') return { xatolikXabari() {} };
      return require(name);
    },
  };
  runInNewContext(code, context);
  const container = document.querySelector('main');
  const root = createRoot(container);
  return {
    requests, revoked, container,
    render: props => act(async () => root.render(h(context.exports.default, props))),
    unmount: () => act(async () => root.unmount()),
  };
}

test('a refetched message gains an authenticated image without changing the message ID', async () => {
  const view = setup();
  const pending = { id: 'm1', text: '[rasm]', attachments: [] };
  try {
    await view.render({ attachments: pending.attachments });
    assert.equal(view.container.children.length, 0);
    assert.equal(view.requests.length, 0);

    const photo = { id: 'image', fileName: 'photo.webp', mimeType: 'image/webp', uploadedById: null };
    const [updated] = oynaniYangilash([pending], [{ ...pending, attachments: [photo] }], true);
    assert.equal(updated.id, pending.id);
    await view.render({ attachments: updated.attachments });
    assert.equal(view.container.querySelector('img'), null);
    assert.equal(view.requests[0].id, 'image');
    await act(async () => view.requests[0].resolve(new Blob(['image'], { type: photo.mimeType })));
    const image = view.container.querySelector('img');
    assert.equal(image.getAttribute('src'), 'blob:crm/image/webp');
    assert.equal(image.alt, 'photo.webp');

    await view.render({ attachments: [{ ...photo }] });
    assert.equal(view.requests.length, 1, 'same attachment is reused across refetches');
    await view.render({ attachments: [] });
    assert.deepEqual(view.revoked, ['blob:crm/image/webp']);
    assert.equal(view.requests[0].signal.aborted, true);
  } finally {
    await view.unmount();
  }
});

test('a missing image falls back to a file button and pending downloads are cancelled', async () => {
  const view = setup();
  const missing = { id: 'missing', mimeType: 'image/jpeg', fileName: 'missing.jpg' };
  const pending = { id: 'pending', mimeType: 'image/png', fileName: 'pending.png' };
  const document = { id: 'pdf', mimeType: 'application/pdf', fileName: 'file.pdf' };
  try {
    await view.render({ attachments: [missing, pending, document] });
    assert.deepEqual(view.requests.map(({ id }) => id), ['missing', 'pending']);
    await act(async () => view.requests[0].reject(new Error('404')));
    assert.deepEqual([...view.container.querySelectorAll('button')].map(button => button.textContent), ['missing.jpg', 'file.pdf']);
    await view.render({ attachments: [document], faqatRasmlar: true });
    assert.equal(view.requests[1].signal.aborted, true);
    await act(async () => view.requests[1].resolve(new Blob(['late'], { type: 'image/png' })));
    assert.equal(view.container.children.length, 0);
    assert.deepEqual(view.revoked, []);
  } finally {
    await view.unmount();
  }
});
