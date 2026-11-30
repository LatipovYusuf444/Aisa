import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { sahifagaRuxsatBormi, savdoVakilimi } from '../src/lib/roles.ts';
import { tokenRoliniSaqlash, tokenSavdoVakiliniki } from '../src/lib/sessiyaIzolyatsiyasi.ts';
import { sfaCoordinates, sfaMoveStop, sfaReasons, sfaSettingsChanges, sfaVisitResultLabel } from '../src/Pages/Sfa/sfaRules.ts';

const agent = { role: 'FIELD_AGENT' };
const settings = { enabled: false, warehouseId: 'w', orderManagerId: 'u', priceType: 'WHOLESALE', checkInRadiusM: 200, photoRequired: true, noOrderReasons: ['Boshqa'] };

test('field agents are isolated from office, AI sales, admin and SFA configuration routes', () => {
  assert.equal(savdoVakilimi(agent), true);
  for (const path of ['/sfa', '/sfa/bugun', '/sfa/nuqtalar', '/sfa/hisob']) assert.equal(sahifagaRuxsatBormi(agent, path), true, path);
  for (const path of ['/', '/admin', '/mijozlar', '/sozlamalar', '/savdo-agenti', '/sfa/sozlamalar', '/sfa/marshrutlar', '/sfa/xarita', '/sfa/kun-jadvali']) {
    assert.equal(sahifagaRuxsatBormi(agent, path), false, path);
  }
  for (const role of ['ADMIN', 'DIRECTOR']) {
    for (const path of ['/sfa/marshrutlar', '/sfa/xarita', '/sfa/kun-jadvali']) assert.equal(sahifagaRuxsatBormi({ role }, path), true);
    assert.equal(sahifagaRuxsatBormi({ role }, '/sfa/bugun'), false);
  }
  for (const role of ['CASHIER', 'STOREKEEPER']) assert.equal(sahifagaRuxsatBormi({ role }, '/sfa/nuqtalar'), false);
});

test('the profile role used to stop agent refresh is scoped to the matching token', () => {
  const agentJwt = `header.${Buffer.from(JSON.stringify(agent)).toString('base64url')}.signature`;
  assert.equal(tokenSavdoVakiliniki(agentJwt), true);
  tokenRoliniSaqlash('opaque-agent-token', 'FIELD_AGENT');
  assert.equal(tokenSavdoVakiliniki('opaque-agent-token'), true);
  assert.equal(tokenSavdoVakiliniki('different-token'), false);
});

test('settings PATCH omits unchanged fields and retains explicit nulls', () => {
  assert.deepEqual(sfaSettingsChanges(settings, { ...settings, noOrderReasons: [...settings.noOrderReasons] }), {});
  assert.deepEqual(sfaSettingsChanges(settings, { ...settings, enabled: true, warehouseId: null }), { enabled: true, warehouseId: null });
  assert.deepEqual(sfaReasons(' Tovar bor \r\n Pul yo‘q\n'), ['Tovar bor', 'Pul yo‘q']);
  assert.equal(sfaReasons('Tovar bor\n Tovar bor '), null);
  assert.equal(sfaReasons('x'.repeat(61)), null);
  assert.equal(sfaReasons(Array.from({ length: 21 }, (_, index) => String(index)).join('\n')), null);
});

test('coordinates accept valid pairs including zero and explicit removal only', () => {
  assert.deepEqual(sfaCoordinates('0', '0'), { lat: 0, lng: 0 });
  assert.deepEqual(sfaCoordinates('41,311081', '69.240562'), { lat: 41.311081, lng: 69.240562 });
  assert.deepEqual(sfaCoordinates('', ''), { lat: null, lng: null });
  assert.equal(sfaCoordinates('41', ''), null);
  assert.equal(sfaCoordinates('-91', '69'), null);
  assert.equal(sfaCoordinates('41', '181'), null);
});

test('moving a route stop preserves order without duplicates or mutation', () => {
  const original = ['first', 'second', 'third'];
  assert.deepEqual(sfaMoveStop(original, 'first', 2), ['second', 'third', 'first']);
  assert.deepEqual(sfaMoveStop(original, 'third', 0), ['third', 'first', 'second']);
  assert.deepEqual(original, ['first', 'second', 'third']);
  assert.equal(sfaMoveStop(original, 'missing', 1), original);
});

test('outlet photos preserve aspect ratio and are encoded as JPEG at 80% before upload', async () => {
  const events = [];
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage: (_image, ...coordinates) => events.push(coordinates) }),
    toBlob(callback, type, quality) { events.push([type, quality]); callback(new Blob(['encoded'], { type })); },
  };
  const source = readFileSync(new URL('../src/lib/rasmYordamchilari.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = {
    exports: {}, File, document: { createElement: () => canvas },
    URL: { createObjectURL: () => 'blob:original', revokeObjectURL: url => events.push(url) },
    Image: class {
      naturalWidth = 1200;
      naturalHeight = 2400;
      set src(_value) { this.onload(); }
    },
  };
  runInNewContext(code, context);
  const prepare = context.exports.savdoNuqtasiRasminiTayyorlash;
  const output = await prepare(new File(['source'], 'outlet.png', { type: 'image/png' }));
  assert.equal(canvas.width, 800);
  assert.equal(canvas.height, 1600);
  assert.equal(output.name, 'outlet.jpg');
  assert.equal(output.type, 'image/jpeg');
  assert.deepEqual(events, [[0, 0, 800, 1600], ['image/jpeg', 0.8], 'blob:original']);
  await assert.rejects(prepare(new File([], 'empty.png', { type: 'image/png' })), /JPEG/);
});

test('SFA API preserves cursor, null assignment, photo multipart/blob and route replacement payloads', async () => {
  const require = createRequire(import.meta.url);
  const calls = [];
  const response = (method, url, args) => {
    calls.push({ method, url, args });
    return Promise.resolve({ data: { data: { id: 'saved' } } });
  };
  const apiClient = Object.fromEntries(['get', 'post', 'patch', 'put'].map(method => [method, (url, ...args) => response(method, url, args)]));
  const source = readFileSync(new URL('../src/api/sfaApi.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = {
    exports: {}, FormData, TextEncoder, crypto,
    require(name) {
      if (name === './axios') return { default: apiClient };
      if (name === './idempotentSorov') return { idempotentPost: (url, ...args) => response('idempotentPost', url, args) };
      if (name === './response') return { apiData: json => json.data, apiList: json => json.data };
      if (name === 'axios') return { default: { isAxiosError: error => error.isAxiosError === true } };
      return require(name);
    },
  };
  runInNewContext(code, context);
  const api = context.exports.sfaApi;
  await api.outlets({ cursor: 'before', status: 'PENDING', agentId: 'a', limit: 50 });
  await api.createOutlet({ name: 'Bahor', phone: '+998901234567', photoId: 'photo' });
  await api.assign(['one'], null);
  await api.approve('one');
  await api.uploadPhoto(new File(['picture'], 'photo.jpg', { type: 'image/jpeg' }));
  await api.photo('photo');
  await api.routes('a', '2026-11-30');
  await api.saveRoute('a', 1, []);
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
    ['get', '/sfa/outlets'], ['idempotentPost', '/sfa/outlets'], ['post', '/sfa/outlets/assign'], ['post', '/sfa/outlets/one/approve'],
    ['post', '/sfa/photos'], ['get', '/sfa/photos/photo'], ['get', '/sfa/routes'], ['put', '/sfa/routes/a/1'],
  ]);
  assert.equal(calls[0].args[0].params.cursor, 'before');
  assert.equal(calls[1].args[0].photoId, 'photo');
  assert.equal(calls[2].args[0].agentId, null);
  assert.equal(calls[3].args[0], undefined);
  assert.equal(calls[4].args[0].get('file').name, 'photo.jpg');
  assert.equal(calls[5].args[0].responseType, 'blob');
  assert.equal(calls[6].args[0].params.date, '2026-11-30');
  assert.deepEqual(calls[7].args[0].customerIds, []);

  calls.length = 0;
  const checkIn = { outletId: 'one', lat: 41.31, lng: 69.24, accuracyM: 12, clientRef: 'stable-ref', capturedAt: '2026-11-30T05:11:58.000Z', photoId: 'photo' };
  await api.today();
  await api.checkIn(checkIn);
  await api.checkIn(checkIn);
  await api.checkOut('v1', { result: 'NO_ORDER', noOrderReason: 'Tovar bor' });
  await api.checkOut('v1', { noOrderReason: 'Tovar bor', result: 'NO_ORDER' });
  await api.checkOut('v1', { result: 'CLOSED' });
  await api.officeVisits({ agentId: 'a', date: '2026-11-30', cursor: 'next', limit: 50 });
  await api.agentVisits('2026-11-30');
  await api.visit('v1');
  await api.day('2026-11-30');
  await api.map('2026-11-30', 'a');
  assert.deepEqual(calls.map(({ url }) => url), [
    '/sfa/agent/today', '/sfa/visits/checkin', '/sfa/visits/checkin', '/sfa/visits/v1/checkout', '/sfa/visits/v1/checkout', '/sfa/visits/v1/checkout',
    '/sfa/visits', '/sfa/visits', '/sfa/visits/v1', '/sfa/day', '/sfa/map',
  ]);
  assert.equal(calls[1].args[0], checkIn);
  assert.equal(calls[1].args[1].headers['Idempotency-Key'], checkIn.clientRef);
  assert.equal(calls[2].args[1].headers['Idempotency-Key'], checkIn.clientRef);
  assert.equal(calls[3].args[1].headers['Idempotency-Key'], calls[4].args[1].headers['Idempotency-Key']);
  assert.notEqual(calls[3].args[1].headers['Idempotency-Key'], calls[5].args[1].headers['Idempotency-Key']);
  assert.deepEqual(calls[5].args[0], { result: 'CLOSED' });
  assert.equal(calls[6].args[0].params.cursor, 'next');
  assert.equal(calls[10].args[0].params.agentId, 'a');

  calls.length = 0;
  const order = {
    visitId: 'v1', lines: [{ modificationId: 'm1', quantity: 1.525 }], paymentIntent: 'CREDIT',
    note: 'Ertaga', capturedAt: checkIn.capturedAt, clientRef: 'order-ref',
  };
  await api.products({ search: 'skotch', cursor: 'opaque/cursor+value', limit: 50 });
  await api.createOrder(order);
  await api.createOrder({ ...order });
  await api.createOrder({ ...order, clientRef: 'new-order-ref' });
  await api.checkOut('v1', { result: 'ORDER' });
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
    ['get', '/sfa/products'], ['post', '/sfa/orders'], ['post', '/sfa/orders'],
    ['post', '/sfa/orders'], ['post', '/sfa/visits/v1/checkout'],
  ]);
  assert.deepEqual(calls[0].args[0].params, { search: 'skotch', cursor: 'opaque/cursor+value', limit: 50 });
  assert.deepEqual(calls[1].args[0], order);
  assert.equal(calls[1].args[1].headers['Idempotency-Key'], 'order-ref');
  assert.equal(calls[2].args[1].headers['Idempotency-Key'], 'order-ref');
  assert.equal(calls[3].args[1].headers['Idempotency-Key'], 'new-order-ref');
  assert.deepEqual(calls[4].args[0], { result: 'ORDER' });
  assert.deepEqual({ ...context.exports.sfaOrderError({ isAxiosError: true, response: {
    status: 400, data: { code: 'errors.sfa.out_of_stock', details: { modificationId: 'm1' } },
  } }) }, { status: 400, code: 'errors.sfa.out_of_stock', modificationId: 'm1' });
});

test('an unfinished SFA order retains the exact submission for its agent and visit', () => {
  const storage = new Map();
  const source = readFileSync(new URL('../src/Pages/Sfa/sfaOrderAttempt.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = {
    exports: {},
    sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
  };
  runInNewContext(code, context);
  const { pendingSfaOrder, storeSfaOrderAttempt } = context.exports;
  const key = 'aisa:sfa:order:workspace:agent:visit';
  const payload = { visitId: 'visit', clientRef: 'same-ref', capturedAt: '2026-11-30T05:11:58.000Z', lines: [{ modificationId: 'm1', quantity: 1.5 }] };
  storeSfaOrderAttempt(key, payload);
  assert.equal(JSON.stringify(pendingSfaOrder(key)), JSON.stringify(payload));
  assert.equal(pendingSfaOrder('aisa:sfa:order:workspace:other-agent:visit'), undefined);
  storeSfaOrderAttempt(key);
  assert.equal(pendingSfaOrder(key), undefined);
});

test('GPS requests a single high-accuracy position and an uploaded check-in can be retried after reload', async () => {
  const storage = new Map();
  const requests = [];
  const source = readFileSync(new URL('../src/Pages/Sfa/sfaCapture.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = {
    exports: {}, crypto,
    sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    require(name) {
      if (name === '@capacitor/core') return { Capacitor: { isNativePlatform: () => false } };
      if (name === '@capacitor/camera') return {};
      if (name === '@capacitor/geolocation') return { Geolocation: { getCurrentPosition: async (options) => {
        requests.push({ ...options });
        return { coords: { latitude: 41.31, longitude: 69.24, accuracy: 12.4 } };
      } } };
      throw new Error(`Unexpected import ${name}`);
    },
  };
  runInNewContext(code, context);
  const { sfaGetPosition, readSfaCheckIn, saveSfaCheckIn } = context.exports;
  const original = await sfaGetPosition('outlet');
  assert.deepEqual(requests, [{ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }]);
  assert.equal(original.accuracyM, 12);
  const prepared = { ...original, photoId: 'saved-photo' };
  saveSfaCheckIn('owner-a', prepared);
  assert.deepEqual({ ...readSfaCheckIn('owner-a') }, prepared);
  assert.equal(readSfaCheckIn('owner-b'), null);
  saveSfaCheckIn('owner-a', null);
  assert.equal(readSfaCheckIn('owner-a'), null);
  assert.equal(sfaVisitResultLabel('CLOSED'), 'Yopiq edi');
});
