import test from 'node:test';
import assert from 'node:assert/strict';
import { xatoKodiMatni, obyektQarzdanOshdi, OBYEKT_QARZDAN_OSHDI_KODI } from '../src/api/xatoKodlari.ts';
import { serverXatoMaydonlari } from '../src/lib/maydonXatolari.ts';
import { muvaffaqiyatKaliti } from '../src/lib/muvaffaqiyatToasti.ts';
import { avansBormi, ortiqchaQadamlari, ortiqchaXatosi, OBYEKTSIZ } from '../src/types/obyekt.ts';

const KODLAR = [
  'not_found', 'archived', 'in_use', 'customer_required', 'required', 'payment_only', 'sale_mismatch',
  'excess_needs_obyekt', 'excess_invalid', 'advance_needs_obyekt', 'has_advance', 'name_taken', 'payment_exceeds_debt',
];

test('every obyekt error code has uz and ru text; removed keep_excess_not_allowed is not mapped', () => {
  for (const kod of KODLAR) {
    const uz = xatoKodiMatni(`errors.obyekt.${kod}`, '/x', 'uz', { code: `errors.obyekt.${kod}` });
    const ru = xatoKodiMatni(`errors.obyekt.${kod}`, '/x', 'ru', { code: `errors.obyekt.${kod}` });
    assert.ok(uz && uz.length > 10, kod);
    assert.ok(ru && ru.length > 10, kod);
    assert.notEqual(uz, ru, kod);
  }
  assert.equal(xatoKodiMatni('errors.obyekt.keep_excess_not_allowed', '/x', 'uz', {}), null);
});

test('name_taken interpolates the obyekt name', () => {
  const tafsilot = { code: 'errors.obyekt.name_taken', name: 'Chilonzor' };
  assert.match(xatoKodiMatni(tafsilot.code, '/x', 'uz', tafsilot), /«Chilonzor»/);
  assert.match(xatoKodiMatni(tafsilot.code, '/x', 'ru', tafsilot), /«Chilonzor»/);
});

test('payment_exceeds_debt: max payable in payment currency, obyekt name, localised Obyektsiz, zero-debt variant', () => {
  const som = { code: OBYEKT_QARZDAN_OSHDI_KODI, debt: '30000000.00', currency: 'UZS', obyektId: 'o1', obyektName: 'Chilonzor' };
  const uz = xatoKodiMatni(som.code, '/finance/cash-operations/allocation-preview', 'uz', som);
  assert.match(uz, /Chilonzor/);
  assert.match(uz, /30.000.000 so'm/);
  assert.deepEqual(obyektQarzdanOshdi(som), { debt: 30000000, currency: 'UZS', obyektId: 'o1', obyektName: 'Chilonzor' });

  const dollar = { code: OBYEKT_QARZDAN_OSHDI_KODI, debt: '1250.50', currency: 'USD', obyektId: null, obyektName: 'Obyektsiz' };
  assert.match(xatoKodiMatni(dollar.code, '/x', 'ru', dollar), /Без объекта/);
  assert.match(xatoKodiMatni(dollar.code, '/x', 'ru', dollar), /\$1.250,5|\$1.250.5/);
  assert.deepEqual(obyektQarzdanOshdi(dollar), { debt: 1250.5, currency: 'USD', obyektId: null, obyektName: '' });

  const nol = { ...som, debt: '0.00' };
  assert.match(xatoKodiMatni(nol.code, '/x', 'uz', nol), /ochiq qarz yo'q/);
  assert.equal(obyektQarzdanOshdi({ code: 'errors.obyekt.required' }), null);
});

test('toliqKodlar routes obyekt errors to the obyekt field before generic customer rules', () => {
  const qoidalar = {
    customerId: { maydonlar: ['customerId'], kodlar: ['customer'], sozlar: ['mijoz', 'клиент'] },
    obyektId: { maydonlar: ['obyektId'], toliqKodlar: ['errors.obyekt.'] },
  };
  for (const kod of ['customer_required', 'required', 'not_found']) {
    const natija = serverXatoMaydonlari({ code: `errors.obyekt.${kod}`, message: 'Bu mijozning obyektlari bor' }, qoidalar);
    assert.deepEqual(Object.keys(natija), ['obyektId'], kod);
  }
  // Exact code match; other rules without toliqKodlar behave as before.
  const aniq = { excess: { maydonlar: ['excess'], toliqKodlar: ['errors.obyekt.excess_invalid'] } };
  assert.deepEqual(serverXatoMaydonlari({ code: 'errors.obyekt.excess_invalid', message: 'x' }, aniq), { excess: 'x' });
  assert.deepEqual(serverXatoMaydonlari({ code: 'errors.obyekt.excess_invalidity', message: 'x' }, aniq), {});
  assert.deepEqual(
    serverXatoMaydonlari({ code: 'errors.partners.customer_not_found', message: 'Mijoz topilmadi' }, qoidalar),
    { customerId: 'Mijoz topilmadi' },
  );
});

test('excess chain validation mirrors backend rules', () => {
  assert.equal(ortiqchaXatosi({ mode: 'KEEP' }, 'o1'), '');
  assert.equal(ortiqchaXatosi({ mode: 'KEEP' }, OBYEKTSIZ), 'keepNone');
  assert.equal(ortiqchaXatosi({ mode: 'KEEP' }, 'o1', new Set(['o1'])), 'keepArchived');
  assert.equal(ortiqchaXatosi({ mode: 'MOVE', obyektId: 'o2', then: { mode: 'KEEP' } }, 'o1'), '');
  assert.equal(ortiqchaXatosi({ mode: 'MOVE', obyektId: 'o1' }, 'o1'), 'repeat');
  assert.equal(ortiqchaXatosi({ mode: 'MOVE', obyektId: OBYEKTSIZ, then: { mode: 'KEEP' } }, 'o1'), 'keepNone');
  assert.equal(ortiqchaXatosi({ mode: 'MOVE', obyektId: 'o2', then: { mode: 'MOVE', obyektId: 'o2' } }, 'o1'), 'repeat');
  // NONE dan boshqa obyektga MOVE mumkin.
  assert.equal(ortiqchaXatosi({ mode: 'MOVE', obyektId: 'o2', then: { mode: 'KEEP' } }, OBYEKTSIZ), '');
  let zanjir = { mode: 'KEEP' };
  for (const id of ['a', 'b', 'c', 'd', 'e']) zanjir = { mode: 'MOVE', obyektId: id, then: zanjir };
  assert.equal(ortiqchaXatosi(zanjir, 'o1'), 'tooLong');
  assert.equal(ortiqchaQadamlari(zanjir).length, 6);
  assert.equal(avansBormi({ amount: '0.00', currency: 'UZS' }), false);
  assert.equal(avansBormi({ amount: '5000000.00', currency: 'UZS' }), true);
  assert.equal(avansBormi(null), false);
});

test('obyekt archive POST toasts "saved", not "created"', () => {
  assert.equal(muvaffaqiyatKaliti('post', '/partners/customers/c1/obyekts/o1/archive'), 'saved');
  assert.equal(muvaffaqiyatKaliti('post', '/partners/customers/c1/obyekts/o1/restore'), 'saved');
  assert.equal(muvaffaqiyatKaliti('post', '/partners/customers/c1/obyekts'), 'created');
});
