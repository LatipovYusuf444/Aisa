import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { calls, responses } from './helpers/balanceReportClient.mjs';

const apiUrl = new URL('../src/api/reportsApi.ts', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    // reportsApi'ning umumiy katalog/mijoz yuklagichlari (toliqKatalog.ts, mijozlarRoyxati.ts) ham shu soxta mijozdan foydalanadi.
    if (specifier === './axios' && /\/src\/api\/(toliqKatalog|mijozlarRoyxati)\.ts$/.test(context.parentURL ?? '')) {
      return { url: new URL('./helpers/balanceReportClient.mjs', import.meta.url).href, shortCircuit: true };
    }
    if (context.parentURL === apiUrl) {
      if (specifier === './axios') return { url: new URL('./helpers/balanceReportClient.mjs', import.meta.url).href, shortCircuit: true };
      if (specifier === './sozlamalarApi') return { url: 'data:text/javascript,export const getApiErrorMessage = String;', shortCircuit: true };
      if (specifier === './hisobotParametrlari') return { url: new URL('../src/api/hisobotParametrlari.ts', import.meta.url).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { counterpartyBalanceReportApi: api, hisobotTanlovlariniOlish } = await import(apiUrl);
const { hisobotPulMatni } = await import('../src/Pages/HisobotUchot/hisobotValyutasi.ts');

test('USD debt stays in dollars and all report pages request the same currency', async () => {
  calls.length = 0;
  responses.push(
    { items: [{ counterpartyName: 'Umar', closingBalance: '3858.50' }], totalPages: 2 },
    { items: [{ counterpartyName: 'Other', closingBalance: '10.25' }] },
  );
  const result = await api.barchasi({ counterpartyType: 'CUSTOMER', currency: 'USD' });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => call.config.params.currency), ['USD', 'USD']);
  assert.equal(result.items.length, 2);
  assert.equal(hisobotPulMatni(Number(result.items[0].closingBalance), 'USD').replace(/\s/g, '').replace(',', '.'), '$3858.5');
});

test('document chronology uses the selected currency and preserves date filters', async () => {
  calls.length = 0;
  await api.hujjatlar('CUSTOMER', 'umar', { currency: 'USD', dateFrom: '2026-10-01' });
  assert.deepEqual(calls, [{
    url: '/reports/counterparty-balance/CUSTOMER/umar/documents',
    config: { params: { currency: 'USD', dateFrom: '2026-10-01' } },
  }]);
});

test('document chronology defaults to UZS when currency mode is unused', async () => {
  calls.length = 0;
  await api.hujjatlar('SUPPLIER', 'supplier');
  assert.equal(calls[0].config.params.currency, 'UZS');
});

test('reconciliation acts use the document period and download PDFs for customers and companies without currency', async () => {
  calls.length = 0;
  const downloads = [];
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ click() { downloads.push(this.download); }, remove() {} }),
    body: { appendChild() {} },
  };
  try {
    const period = { dateFrom: '2026-11-01', dateTo: '2026-11-30' };
    const { signal } = new AbortController();
    await api.hujjatlar('CUSTOMER', 'umar', { ...period, currency: 'USD' });
    responses.push(new Response('%PDF-1.7', { headers: {
      'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="Akt_sverka_2026-11-30.pdf"',
    } }));
    await api.aktPdf('CUSTOMER', 'umar', { ...period, currency: 'USD' }, signal);
    responses.push(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    await api.aktPdf('CLIENT_COMPANY', 'company-a', { dateFrom: '', dateTo: '' });

    assert.deepEqual(calls.map(({ url, config }) => [url, config.params]), [
      ['/reports/counterparty-balance/CUSTOMER/umar/documents', { ...period, currency: 'USD' }],
      ['/reports/counterparty-balance/CUSTOMER/umar/act', period],
      ['/reports/counterparty-balance/CLIENT_COMPANY/company-a/act', {}],
    ]);
    assert.equal(calls[1].config.adapter, 'fetch');
    assert.equal(calls[1].config.responseType, 'blob');
    assert.equal(calls[1].config.signal, signal);
    assert.deepEqual(downloads, ['Akt_sverka_2026-11-30.pdf', 'Akt_sverka.pdf']);

    responses.push(new Blob(['{}'], { type: 'application/json' }));
    await assert.rejects(api.aktPdf('CLIENT_COMPANY', 'company-a'), /PDF/);
    assert.equal(downloads.length, 2);
  } finally {
    globalThis.document = originalDocument;
  }
});

test('company options load for the counterparty report', async () => {
  calls.length = 0;
  const companies = [{ id: 'company-a', name: 'Company A' }];
  responses.push([], [], { data: companies });
  const result = await hisobotTanlovlariniOlish('counterparty');
  assert.deepEqual(result.companies, companies);
  assert.ok(calls.some(call => call.url === '/partners/client-companies'));
});

test('company balance pages and documents use company IDs and the selected currency', async () => {
  calls.length = 0;
  const filter = { counterpartyType: 'CLIENT_COMPANY', clientCompanyIds: 'company-a,company-b', search: 'Company', currency: 'USD' };
  responses.push({ items: [], totalPages: 2 }, { items: [] });
  await api.barchasi(filter);
  await api.hujjatlar('CLIENT_COMPANY', 'company-a', { currency: 'USD' });
  assert.deepEqual(calls, [
    { url: '/reports/counterparty-balance', config: { params: { ...filter, page: 1, pageSize: 500 } } },
    { url: '/reports/counterparty-balance', config: { params: { ...filter, page: 2, pageSize: 500 } } },
    { url: '/reports/counterparty-balance/CLIENT_COMPANY/company-a/documents', config: { params: { currency: 'USD' } } },
  ]);
});

test('Excel export sends USD with the selected customer filter', async () => {
  calls.length = 0;
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ click() {}, remove() {} }),
    body: { appendChild() {} },
  };
  responses.push(new Blob(['xlsx']));
  try {
    await api.export({ counterpartyType: 'CUSTOMER', customerIds: 'umar', currency: 'USD' }, 'excel');
    assert.deepEqual(calls, [{
      url: '/reports/counterparty-balance',
      config: { params: { counterpartyType: 'CUSTOMER', customerIds: 'umar', currency: 'USD', export: 'excel' }, responseType: 'blob' },
    }]);
    responses.push(new Blob(['xlsx']));
    const filter = { counterpartyType: 'CLIENT_COMPANY', clientCompanyIds: 'company-a,company-b', currency: 'USD' };
    await api.export(filter, 'excel');
    assert.deepEqual(calls[1], {
      url: '/reports/counterparty-balance',
      config: { params: { ...filter, export: 'excel' }, responseType: 'blob' },
    });
  } finally {
    globalThis.document = originalDocument;
  }
});
