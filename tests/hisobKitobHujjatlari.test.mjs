import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as model from '../src/Pages/HisobotUchot/hisobKitobHujjatlari.ts';

test('actual backend docType and refId retain payment and opening-debt identities without changing money', () => {
  const rows = model.hisobKitobHujjatlariniMoslash({ documents: [
    { refId: 'cash-25', docType: 'CUSTOMER_PAYMENT', docNumber: 'KAS-000025', date: '2026-11-10', debit: 0, credit: 100, balance: 858.85 },
    { refId: 'qb-4', docType: 'OPENING_DEBT', docNumber: 'QB-000004', date: '2026-10-01', debit: 915.57, credit: 0, balance: 915.57 },
  ] }, 'USD');
  assert.equal(rows[0].turi, 'CUSTOMER_PAYMENT');
  assert.equal(rows[0].id, 'cash-25:0');
  assert.equal(rows[0].kredit, 100);
  assert.equal(rows[0].qoldiq, 858.85);
  assert.equal(rows[1].turi, 'OPENING_DEBT');
});

test('document balances and USD fractions come from the server without conversion or recalculation', () => {
  const rows = model.hisobKitobHujjatlariniMoslash({ currency: 'USD', items: [
    { id: 'qb2', type: 'OPENING_DEBT', docNumber: 'QB-000002', date: '2026-10-22', debit: '1979.25', credit: '0', runningBalance: '1979.25' },
    { id: 'pay', type: 'PAYMENT', docNumber: 'PAY-1', date: '2026-10-23', debit: '0', credit: '10.50', runningBalance: '1968.75' },
  ] }, 'USD');
  assert.equal(rows[0].hujjat, 'QB-000002');
  assert.equal(rows[0].debet, 1979.25);
  assert.equal(rows[0].kredit, 0);
  assert.equal(rows[1].qoldiq, 1968.75);
});

test('document lists accept direct arrays and documents containers and never fabricate missing sums as zero', () => {
  for (const wrap of [rows => rows, rows => ({ documents: rows })]) {
    const rows = model.hisobKitobHujjatlariniMoslash(wrap([{ documentId: 's', documentType: 'SALE', documentNumber: 'SA-1', createdAt: '2026-10-23', debit: 'bad', credit: null, balance: '0' }]), 'UZS');
    assert.equal(rows[0].hujjat, 'SA-1');
    assert.equal(rows[0].debet, null);
    assert.equal(rows[0].kredit, null);
    assert.equal(rows[0].qoldiq, 0);
  }
  assert.deepEqual(model.hisobKitobHujjatlariniMoslash({ items: [] }, 'USD'), []);
  assert.throws(() => model.hisobKitobHujjatlariniMoslash({}, 'USD'), /hujjat/i);
  assert.throws(() => model.hisobKitobHujjatlariniMoslash({ currency: 'UZS', items: [] }, 'USD'), /valyuta/i);
  assert.throws(() => model.hisobKitobHujjatlariniMoslash([{ currency: 'UZS' }], 'USD'), /valyuta/i);
});

test('hujjatlar oynasi: Xarid va Sotuv qatori refId bilan ochiladi, to\'lov/boshlang\'ich qarz va refIdsiz qator ochilmaydi', () => {
  const rows = model.hisobKitobHujjatlariniMoslash({ documents: [
    { refId: 'p-1', docType: 'PURCHASE', docNumber: 'KIR-000001', date: '2026-11-09', debit: 0, credit: 500, balance: 500 },
    { refId: 's-1', docType: 'SALE', docNumber: 'SOT-000007', date: '2026-11-10', debit: 120, credit: 0, balance: 380 },
    { refId: 'k-32', docType: 'SUPPLIER_PAYMENT', docNumber: 'KAS-000032', date: '2026-11-11', debit: 100, credit: 0, balance: 280 },
    { refId: 'q-1', docType: 'OPENING_DEBT', docNumber: 'YQB-000001', date: '2026-11-09', debit: 0, credit: 0, balance: 280 },
    { docType: 'PURCHASE', docNumber: 'KIR-000009', date: '2026-11-12', debit: 0, credit: 1, balance: 281 },
  ] }, 'UZS');
  assert.equal(rows[0].refId, 'p-1');
  assert.deepEqual(rows.map((row) => model.hujjatOchishTuri(row)), ['PURCHASE', 'SALE', null, null, null]);
  const modal = readFileSync(new URL('../src/Pages/HisobotUchot/HisobKitobHujjatlariModal.tsx', import.meta.url), 'utf8');
  assert.match(modal, /onQatorBosildi=\{hujjatniOchish\}/);
  assert.match(modal, /<HujjatKorish harakat=\{ochiqHujjat\} onYopish=\{\(\) => setOchiqHujjat\(null\)\} \/>/);
});
