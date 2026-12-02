// Tarif modullari (Kassa / Ombor / ERP / CRM): GET /auth/me → workspace.modules bo'yicha menyu va sahifalar,
// 403 errors.tenant.module_disabled → "Tarifingizga kirmaydi", platforma xodimi uchun GET/PUT /platform/workspaces/:id/modules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as lib from '../src/lib/modullar.ts';

const manba = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8').split(String.fromCharCode(13)).join('');

test('modules yo\'q (platforma xodimi, eski javob) — cheklov yo\'q', () => {
  assert.equal(lib.yoqilganModullar(null), null);
  assert.equal(lib.yoqilganModullar({ workspace: null }), null);
  assert.equal(lib.yoqilganModullar({ workspace: { id: 'w' } }), null);
  assert.equal(lib.modulYoqilganmi({ workspace: null }, 'WMS'), true);
  assert.equal(lib.modulYoqilganmi({ workspace: { modules: ['POS'] } }, null), true);
});

test('workspace.modules: faqat ro\'yxatdagilar yoqiq, bo\'sh ro\'yxat — hammasi o\'chiq', () => {
  const profil = { workspace: { modules: ['POS', 'CRM'] } };
  assert.deepEqual([...lib.yoqilganModullar(profil)], ['POS', 'CRM']);
  assert.equal(lib.modulYoqilganmi(profil, 'POS'), true);
  assert.equal(lib.modulYoqilganmi(profil, 'WMS'), false);
  assert.equal(lib.modulYoqilganmi(profil, 'ERP'), false);
  assert.equal(lib.modulYoqilganmi({ workspace: { modules: [] } }, 'POS'), false);
  // Noma'lum qiymatlar e'tiborsiz qoldiriladi.
  assert.deepEqual([...lib.yoqilganModullar({ workspace: { modules: ['pos', 'XYZ', 7] } })], ['POS']);
});

test('ekran → modul: backend ro\'yxati bo\'yicha, umumiy sahifalar null', () => {
  const kutilgan = {
    '/': 'POS', '/savdo': 'POS', '/savdo?tab=buyurtmalar': 'POS', '/savdo?tab=qaytarish': 'POS', '/ombor/amalga-oshirilganlar': 'POS',
    '/ombor/kirimlar': 'WMS', '/ombor/kochirishlar': 'WMS', '/ombor/chiqimlar': 'WMS', '/ombor/inventarizatsiya': 'WMS',
    '/ombor/yetkazib-beruvchiga-qaytarish': 'WMS',
    '/ishlab-chiqarish': 'ERP', '/ishlab-chiqarish/retseptlar': 'ERP',
    '/savdo-agenti/lidlar': 'CRM', '/sfa/nuqtalar': 'CRM', '/sfa': 'CRM', '/sfa/sozlamalar/': 'CRM',
    // Umumiy: qoldiq, omborlar, mijozlar (karta, Bugungi ishlar), kassa, hisobotlar, mahsulotlar, sozlamalar; agent "Hisob" sahifasi.
    '/ombor/qoldiq': null, '/ombor/omborlar': null, '/mijozlar': null, '/mijozlar/bugungi-ishlar': null, '/kassa': null,
    '/hisobotlar/foyda': null, '/mahsulotlar': null, '/sozlamalar': null, '/monitoring': null, '/sfa/hisob': null, '/savdolar': null,
  };
  for (const [yol, modul] of Object.entries(kutilgan)) assert.equal(lib.yolModuli(yol), modul, yol);
});

test('403 errors.tenant.module_disabled → modul; boshqa 403 lar emas', () => {
  const tana = { success: false, statusCode: 403, code: 'errors.tenant.module_disabled', module: 'WMS', message: 'Bu modul tarifingizga kirmaydi' };
  assert.deepEqual(lib.modulOchiqXatosi(403, tana), { modul: 'WMS' });
  assert.deepEqual(lib.modulOchiqXatosi(403, { error: { code: 'errors.tenant.module_disabled', module: 'crm' } }), { modul: 'CRM' });
  assert.deepEqual(lib.modulOchiqXatosi(403, { code: 'errors.tenant.module_disabled' }), { modul: null });
  assert.equal(lib.modulOchiqXatosi(400, tana), null);
  assert.equal(lib.modulOchiqXatosi(403, { code: 'errors.sfa.disabled' }), null);
  assert.equal(lib.modulOchiqXatosi(403, { code: 'errors.auth.forbidden' }), null);
  assert.equal(lib.modulOchiqXatosi(403, undefined), null);
});

test('platforma: faqat o\'zgargan modullar yuboriladi, sana o\'zgarmasa validUntil yo\'q', () => {
  const asl = [
    { module: 'POS', enabled: true, validUntil: null },
    { module: 'WMS', enabled: true, validUntil: '2027-03-31' },
    { module: 'ERP', enabled: true, validUntil: null },
    { module: 'CRM', enabled: false, validUntil: null },
  ];
  assert.deepEqual(lib.ozgarganModullar(asl, asl), []);
  const joriy = [
    asl[0],
    { module: 'WMS', enabled: false, validUntil: '2027-03-31' },
    { module: 'ERP', enabled: true, validUntil: '2026-12-31' },
    { module: 'CRM', enabled: true, validUntil: null },
  ];
  assert.deepEqual(lib.ozgarganModullar(asl, joriy), [
    { module: 'WMS', enabled: false },
    { module: 'ERP', enabled: true, validUntil: '2026-12-31' },
    { module: 'CRM', enabled: true },
  ]);
  // Sana o'chirilsa null yuboriladi.
  assert.deepEqual(lib.ozgarganModullar(asl, [{ module: 'WMS', enabled: true, validUntil: null }]), [{ module: 'WMS', enabled: true, validUntil: null }]);
});

test('ulanishlar: interceptor, profil store, menyu, sahifa darvozasi, SFA, admin', () => {
  const axios = manba('src/api/axios.ts');
  assert.match(axios, /modulOchiqXatosi\(error\.response\?\.status, error\.response\?\.data\)/);
  assert.match(axios, /new CustomEvent\(MODUL_OCHIQ_HODISASI/);
  assert.match(axios, /!ochiqModul && !rolCheklanganRoyxat403Mi\(error\)/);

  const store = manba('src/store/authProfileStore.ts');
  assert.match(store, /window\.addEventListener\(MODUL_OCHIQ_HODISASI/);
  assert.match(store, /QAYTA_OQISH_ORALIGI = 30_000/);

  const menyu = manba('src/Components/layout/YonPanel.tsx');
  assert.match(menyu, /modulYoqilganmi\(profil, yolModuli\(menu\.path\)\)/);
  assert.match(menyu, /modulYoqilganmi\(profil, yolModuli\(bola\.path\)\)/);
  assert.match(menyu, /profil\?\.workspace\?\.sfaEnabled === true/);

  const layout = manba('src/Components/layout/AsosiyPanel.tsx');
  assert.match(layout, /<ModulDarvozasi>\s*<Outlet \/>\s*<\/ModulDarvozasi>/);
  assert.match(layout, /if \(erpYoqilgan\) void loadIshlabChiqarish\(\)/);

  const darvoza = manba('src/Components/common/ModulDarvozasi.tsx');
  assert.match(darvoza, /if \(pathname === "\/"\) return <Navigate to=\{ochiqBolim\(profil\)\} replace \/>/);

  assert.match(manba('src/Pages/Sfa/SfaSettingsContext.tsx'), /foydalanuvchiAdminmi\(profile\) && crm/);
  assert.match(manba('src/Pages/Sfa/SfaAgentLayout.tsx'), /<ModulYoqilmagan modul="CRM" qaytishYoli="\/sfa\/hisob" \/>/);

  const api = manba('src/api/platformApi.ts');
  assert.match(api, /apiClient\.get<unknown>\(`\/platform\/workspaces\/\$\{id\}\/modules`\)/);
  assert.match(api, /apiClient\.put<unknown>\(`\/platform\/workspaces\/\$\{id\}\/modules`, \{ modules \}\)/);
  assert.match(manba('src/Pages/Admin/Kompaniyalar.tsx'), /<KompaniyaModullari kompaniya=\{modullarOynasi\}/);
});

test('tarjimalar: uz va ru da bir xil kalitlar', () => {
  for (const fayl of ['nav', 'admin']) {
    const uz = JSON.parse(manba(`src/i18n/locales/uz/${fayl}.json`));
    const ru = JSON.parse(manba(`src/i18n/locales/ru/${fayl}.json`));
    const kalitlar = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? kalitlar(v, `${p}${k}.`) : [`${p}${k}`]));
    const tanla = (o) => (fayl === 'nav' ? { modules: o.modules, moduleDisabled: o.moduleDisabled } : o.kompaniyalar.modullar);
    assert.deepEqual(kalitlar(tanla(uz)).sort(), kalitlar(tanla(ru)).sort(), fayl);
  }
});
