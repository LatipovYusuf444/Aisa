// Vazifalar (backend /tasks 1-qism, 03.12.2026): holat jadvali va ruxsatlar backend bilan bir xil, kanban tashlash, tez muddat,
// tablar, yaratish/tahrir tanasi; menyu, marshrut va rol ulanishi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  amalNatijasi, bosForma, filtrgaMos, ishtirokchilar, kanbanAmali, kanbanUstuni, kechikish, muddatKunlari, muddatMaydoni,
  muddatniYuborish, ochirishMumkin, oyKunlari, ruxsatEtilganAmallar, sanaVaqtMatni, tabgaMos, tabSorovi, tahrirlashMumkin,
  tahrirTanasi, tarixHolatlari, tezMuddat, vazifadanForma, vazifaOdamlari, ijrochiJavobi, yaratishTanasi,
} from '../src/lib/vazifalar.ts';

const BERUVCHI = 'u-boss';
const MASUL = 'u-ali';
const BOSHQA = 'u-vali';
const vazifa = (q = {}) => ({
  id: 't1', title: 'Qoldiqni sanash', creatorId: BERUVCHI, responsibleId: MASUL, status: 'NEW', priority: 'NORMAL',
  deadlineAt: null, startedAt: null, requiresAcceptance: false, createdAt: '2026-12-01T05:00:00Z', participants: [], ...q,
});
const kim = (id, rahbar = false) => ({ id, rahbar });

test('ruxsatlar backend canTransition bilan bir xil: mas\'ul boshlaydi/bajaradi/kechiktiradi, beruvchi qabul/qaytarish/bekor', () => {
  assert.deepEqual(ruxsatEtilganAmallar(vazifa(), kim(MASUL)), ['start', 'finish', 'defer']);
  assert.deepEqual(ruxsatEtilganAmallar(vazifa(), kim(BERUVCHI)), ['cancel']);
  assert.deepEqual(ruxsatEtilganAmallar(vazifa({ status: 'REVIEW' }), kim(BERUVCHI)), ['accept', 'return', 'cancel']);
  assert.deepEqual(ruxsatEtilganAmallar(vazifa({ status: 'REVIEW' }), kim(MASUL)), ['defer']);
  assert.deepEqual(ruxsatEtilganAmallar(vazifa({ status: 'DEFERRED' }), kim(MASUL)), ['resume']);
  assert.deepEqual(ruxsatEtilganAmallar(vazifa({ status: 'IN_PROGRESS' }), kim(BOSHQA)), [], 'kuzatuvchi/begona — amal yo\'q');
  assert.deepEqual(ruxsatEtilganAmallar(vazifa({ status: 'IN_PROGRESS' }), kim(BOSHQA, true)), ['finish', 'defer', 'cancel'], 'rahbar hammasini');
  for (const holat of ['DONE', 'CANCELLED']) assert.deepEqual(ruxsatEtilganAmallar(vazifa({ status: holat }), kim(BOSHQA, true)), []);
  // O'ziga bergan vazifa: ikkala huquq ham.
  assert.deepEqual(ruxsatEtilganAmallar(vazifa({ creatorId: MASUL }), kim(MASUL)), ['start', 'finish', 'defer', 'cancel']);
});

test('natija: qabul talab qilinsa "Bajarildi" → Tekshiruvda; boshlanmagan vazifani davom ettirish → Yangi', () => {
  assert.equal(amalNatijasi(vazifa({ requiresAcceptance: true }), 'finish'), 'REVIEW');
  assert.equal(amalNatijasi(vazifa(), 'finish'), 'DONE');
  assert.equal(amalNatijasi(vazifa({ startedAt: null }), 'resume'), 'NEW');
  assert.equal(amalNatijasi(vazifa({ startedAt: '2026-12-02T05:00:00Z' }), 'resume'), 'IN_PROGRESS');
});

test('tahrir va o\'chirish: beruvchi/rahbar; o\'chirish beruvchiga faqat Yangi holatda', () => {
  assert.equal(tahrirlashMumkin(vazifa(), kim(MASUL)), false);
  assert.equal(tahrirlashMumkin(vazifa(), kim(BERUVCHI)), true);
  assert.equal(tahrirlashMumkin(vazifa({ status: 'DONE' }), kim(BOSHQA, true)), false);
  assert.equal(ochirishMumkin(vazifa({ status: 'IN_PROGRESS' }), kim(BERUVCHI)), false);
  assert.equal(ochirishMumkin(vazifa({ status: 'IN_PROGRESS' }), kim(BOSHQA, true)), true);
});

test('kanban: ustunga tashlash faqat ruxsat etilgan amal; Yangi ustuniga qaytarib bo\'lmaydi', () => {
  assert.equal(kanbanUstuni('DEFERRED'), 'NEW');
  assert.equal(kanbanUstuni('CANCELLED'), null);
  assert.equal(kanbanAmali(vazifa(), 'IN_PROGRESS', kim(MASUL)), 'start');
  assert.equal(kanbanAmali(vazifa({ status: 'IN_PROGRESS' }), 'DONE', kim(MASUL)), 'finish');
  assert.equal(kanbanAmali(vazifa({ status: 'IN_PROGRESS', requiresAcceptance: true }), 'REVIEW', kim(MASUL)), 'finish');
  assert.equal(kanbanAmali(vazifa({ status: 'IN_PROGRESS', requiresAcceptance: true }), 'DONE', kim(MASUL)), null, 'qabul kerak — Bajarildi emas');
  assert.equal(kanbanAmali(vazifa({ status: 'REVIEW' }), 'DONE', kim(BERUVCHI)), 'accept');
  assert.equal(kanbanAmali(vazifa({ status: 'REVIEW' }), 'IN_PROGRESS', kim(BERUVCHI)), 'return');
  assert.equal(kanbanAmali(vazifa({ status: 'IN_PROGRESS' }), 'NEW', kim(MASUL)), null);
  assert.equal(kanbanAmali(vazifa(), 'IN_PROGRESS', kim(BOSHQA)), null, 'begona — yo\'q');
});

test('tez muddat: Bugun 18:00 (o\'tib ketgan bo\'lsa bugun kun oxiri), Ertaga va Hafta oxiri (yakshanba) — faqat sana', () => {
  const ertalab = new Date(2026, 11, 3, 9, 0); // payshanba
  assert.equal(new Date(tezMuddat('bugun', ertalab)).getHours(), 18);
  assert.equal(tezMuddat('bugun', new Date(2026, 11, 3, 19, 0)), '2026-12-03');
  assert.equal(tezMuddat('ertaga', ertalab), '2026-12-04');
  assert.equal(tezMuddat('haftaOxiri', ertalab), '2026-12-06');
  assert.equal(tezMuddat('haftaOxiri', new Date(2026, 11, 6, 9, 0)), '2026-12-13', 'yakshanba kuni — keyingi yakshanba');
  assert.equal(muddatniYuborish('2026-12-04'), '2026-12-04');
  assert.equal(muddatniYuborish(''), undefined);
  assert.match(muddatniYuborish('2026-12-04T18:00'), /^2026-12-04T\d{2}:00:00\.000Z$/);
  assert.equal(muddatMaydoni(new Date(2026, 11, 4, 18, 30).toISOString()), '2026-12-04T18:30');
  assert.equal(sanaVaqtMatni(new Date(2026, 11, 3, 20, 0).toISOString()), '03.12.2026 20:00');
});

test('kechikish: faqat ochiq vazifa; "2 soat kechikdi"', () => {
  const hozir = new Date('2026-12-03T12:00:00Z');
  assert.deepEqual(kechikish(vazifa({ deadlineAt: '2026-12-03T10:00:00Z' }), hozir), { birlik: 'soat', son: 2 });
  assert.deepEqual(kechikish(vazifa({ deadlineAt: '2026-12-01T12:00:00Z' }), hozir), { birlik: 'kun', son: 2 });
  assert.equal(kechikish(vazifa({ deadlineAt: '2026-12-01T12:00:00Z', status: 'DONE' }), hozir), null);
  assert.equal(kechikish(vazifa({ deadlineAt: '2026-12-04T12:00:00Z' }), hozir), null);
});

test('tablar: backend so\'rovi va mijoz tomoni sarasi (Kuzatuvchiman, Bugun)', () => {
  assert.deepEqual(tabSorovi('menga', MASUL), { responsibleId: MASUL });
  assert.deepEqual(tabSorovi('menBergan', MASUL), { creatorId: MASUL });
  assert.deepEqual(tabSorovi('kechikkan', MASUL), { responsibleId: MASUL, overdue: true });
  assert.deepEqual(tabSorovi('qabul', MASUL), { creatorId: MASUL, status: 'REVIEW' });
  assert.deepEqual(tabSorovi('hammasi', MASUL), {});
  const kuzat = vazifa({ participants: [{ userId: BOSHQA, role: 'OBSERVER' }] });
  assert.equal(tabgaMos(kuzat, 'kuzatuvchi', BOSHQA), true);
  assert.equal(tabgaMos(vazifa({ participants: [{ userId: BOSHQA, role: 'CO_EXECUTOR' }] }), 'kuzatuvchi', BOSHQA), false);
  const hozir = new Date(2026, 11, 3, 9, 0);
  assert.equal(tabgaMos(vazifa({ deadlineAt: new Date(2026, 11, 3, 18, 0).toISOString() }), 'bugun', MASUL, hozir), true);
  assert.equal(tabgaMos(vazifa({ deadlineAt: new Date(2026, 11, 4, 18, 0).toISOString() }), 'bugun', MASUL, hozir), false);
  assert.equal(filtrgaMos(vazifa({ priority: 'HIGH' }), { ustuvorlik: 'LOW' }), false);
  assert.equal(filtrgaMos(vazifa({ deadlineAt: null }), { dan: '2026-12-01' }), false);
});

test('yaratish tanasi: majburiy nomi + mas\'ul; ishtirokchilardan mas\'ul va takror olib tashlanadi; qabul o\'ziga bermagan bo\'lsa', () => {
  const forma = { ...bosForma(BERUVCHI), title: '  Sanash ', responsibleId: MASUL, deadline: '2026-12-04', requiresAcceptance: true, hamkorlar: [MASUL, BOSHQA], kuzatuvchilar: [BOSHQA, 'u-x'], partnerId: 'p1' };
  assert.deepEqual(yaratishTanasi(forma), {
    title: 'Sanash', responsibleId: MASUL, priority: 'NORMAL', deadlineAt: '2026-12-04', requiresAcceptance: true,
    participants: [{ userId: BOSHQA, role: 'CO_EXECUTOR' }, { userId: 'u-x', role: 'OBSERVER' }], partnerId: 'p1',
  });
  assert.deepEqual(yaratishTanasi({ ...bosForma(MASUL), title: 'X' }), { title: 'X', responsibleId: MASUL, priority: 'NORMAL' });
  assert.deepEqual(ishtirokchilar({ responsibleId: MASUL, hamkorlar: [], kuzatuvchilar: [MASUL] }), []);
});

test('tahrir tanasi: faqat o\'zgargan maydonlar, muddat/mijoz tozalansa null, ishtirokchilar to\'plam sifatida', () => {
  const asl = vazifa({ deadlineAt: new Date(2026, 11, 4, 18, 0).toISOString(), partnerId: 'p1', participants: [{ userId: BOSHQA, role: 'OBSERVER' }] });
  const forma = vazifadanForma(asl);
  assert.deepEqual(tahrirTanasi(asl, forma), {});
  assert.deepEqual(tahrirTanasi(asl, { ...forma, deadline: '', partnerId: '' }), { deadlineAt: null, partnerId: null });
  assert.deepEqual(tahrirTanasi(asl, { ...forma, kuzatuvchilar: [], hamkorlar: [BOSHQA] }), { participants: [{ userId: BOSHQA, role: 'CO_EXECUTOR' }] });
  assert.deepEqual(tahrirTanasi(asl, { ...forma, priority: 'HIGH', title: 'Yangi nom' }), { title: 'Yangi nom', priority: 'HIGH' });
});

test('kalendar: 42 katak dushanbadan; muddat kuni bo\'yicha guruh; tarix holatlari', () => {
  const kunlar = oyKunlari(2026, 11);
  assert.equal(kunlar.length, 42);
  assert.equal(kunlar[0].sana, '2026-11-30', 'dekabr 2026 seshanbadan boshlanadi — oldingi dushanba');
  assert.equal(kunlar.filter((k) => k.joriyOy).length, 31);
  const guruh = muddatKunlari([vazifa({ deadlineAt: new Date(2026, 11, 4, 18).toISOString() }), vazifa({ id: 't2' })]);
  assert.equal(guruh.get('2026-12-04')?.length, 1);
  assert.deepEqual(tarixHolatlari({ id: 'h', action: 'status', oldValue: { status: 'REVIEW' }, newValue: { status: 'IN_PROGRESS', transition: 'return' }, createdAt: '' }), { eski: 'REVIEW', yangi: 'IN_PROGRESS', amal: 'return' });
});

test('ulanish: marshrut, menyu (hisoblagich bilan), kassir/omborchi ruxsati, i18n, Telegram ulash profilda', () => {
  const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
  const router = oqi('src/routes/AppRouter.tsx');
  assert.match(router, /path="\/vazifalar" element=\{<Vazifalar \/>\}/);
  assert.match(router, /path="\/vazifalar\/:id" element=\{<VazifaKartasi \/>\}/);
  const menyu = oqi('src/Components/layout/YonPanel.tsx');
  assert.match(menyu, /key: "vazifalar", path: "\/vazifalar"/);
  assert.match(menyu, /menu\.key === "vazifalar" \? vazifaSoni/);
  assert.match(oqi('src/lib/roles.ts'), /KASSIR_YOLLARI = \[[^\]]*"\/vazifalar"/);
  assert.match(oqi('src/api/vazifalarApi.ts'), /"\/tasks\/counters"/);
  assert.match(oqi('src/hooks/useVazifaHisoblagichlari.ts'), /setInterval\(korinsa, 60000\)/);
  assert.match(oqi('src/Pages/SozlamalarUchot/ProfilBolimi.tsx'), /<TelegramUlash \/>/);
  const tg = oqi('src/Pages/SozlamalarUchot/TelegramUlash.tsx');
  assert.match(tg, /\}, 3000\);/);
  assert.match(oqi('src/api/authProfileApi.ts'), /"\/auth\/me\/telegram-link"/);
  const uz = JSON.parse(oqi('src/i18n/locales/uz/vazifalar.json'));
  const ru = JSON.parse(oqi('src/i18n/locales/ru/vazifalar.json'));
  const kalitlar = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? kalitlar(v, `${p}${k}.`) : [`${p}${k}`])).sort();
  assert.deepEqual(kalitlar(uz), kalitlar(ru), 'uz va ru kalitlari bir xil');
  assert.equal(uz.yangi, 'Vazifa berish');
  assert.match(oqi('src/i18n/index.ts'), /vazifalar: vazifalarUz/);
});

test('shartnoma: eskirgan holat (task_transition_not_allowed) — qayta yuklash; errors.tasks.* uz/ru matnlari', () => {
  const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
  const hook = oqi('src/Pages/Vazifalar/useVazifaAmali.tsx');
  assert.match(hook, /includes\("task_transition_not_allowed"\)\) \{\s*setSorov\(null\);\s*onEskirdi\?\.\(\);/);
  assert.ok(oqi('src/Pages/Vazifalar/VazifaKartasi.tsx').includes('useVazifaAmali(() => { vazifalarOzgardi(); void yuklash(); }, () => { void yuklash(); });'));
  assert.match(oqi('src/Pages/Vazifalar/index.tsx'), /useVazifaAmali\(ozgardi, \(\) => \{ void yuklash\(\);/);
  const kodlar = oqi('src/api/xatoKodlari.ts');
  for (const kod of ['task_not_found', 'task_forbidden', 'task_transition_not_allowed', 'task_comment_required', 'task_closed', 'task_acceptance_locked', 'task_responsible_not_found', 'task_participant_not_found', 'task_participants_invalid', 'task_delete_not_allowed']) {
    const joy = kodlar.indexOf(`"errors.tasks.${kod}": {`);
    assert.ok(joy > 0, kod);
    assert.match(kodlar.slice(joy, joy + 600), /uz: "[^"]+",\s*ru: "[^"]+"/, kod);
  }
});

test('audit tuzatishlari: kechiktirilgan vazifani kanbanda davom ettirish; qabul belgisi yaratuvchiga nisbatan va qulf; Mas\'ul filtri; 20 ishtirokchi; savdo havolasi', () => {
  const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
  assert.equal(kanbanAmali(vazifa({ status: 'DEFERRED', startedAt: null }), 'IN_PROGRESS', kim(MASUL)), 'resume');
  assert.equal(kanbanAmali(vazifa({ status: 'DEFERRED', startedAt: null }), 'NEW', kim(MASUL)), null, "o'z ustuniga — hech narsa");
  assert.equal(kanbanAmali(vazifa({ status: 'DEFERRED' }), 'DONE', kim(MASUL)), null);
  assert.equal(kanbanAmali(vazifa({ status: 'DEFERRED' }), 'IN_PROGRESS', kim(BERUVCHI)), null, 'beruvchi davom ettira olmaydi');
  const panel = oqi('src/Pages/Vazifalar/VazifaPanel.tsx');
  assert.match(panel, /const yaratuvchi = vazifa\?\.creatorId \?\? xodimlar\.men\.id;/);
  assert.match(panel, /const qabulQulflangan = Boolean\(vazifa && vazifa\.status !== "NEW" && vazifa\.status !== "IN_PROGRESS"\);/);
  assert.match(panel, /disabled=\{ozigaBerilgan \|\| qabulQulflangan\}/);
  assert.match(panel, /forma\.hamkorlar\.length \+ forma\.kuzatuvchilar\.length >= 20/);
  const sahifa = oqi('src/Pages/Vazifalar/index.tsx');
  assert.match(sahifa, /const masulFiltriKorinadi = men\.rahbar && !\["menga", "kechikkan", "bugun"\]\.includes\(tab\);/);
  assert.match(sahifa, /\/\/ Holati o'zgargan vazifa joriy tabdan chiqib ketishi mumkin[^\n]*\n\s*void yuklash\(\);/);
  assert.match(oqi('src/Pages/Vazifalar/VazifaKartasi.tsx'), /to=\{`\/savdo\?sotuv=\$\{encodeURIComponent\(vazifa\.saleId\)\}`\}/);
});

test("mas'ul tanlovi: GET /tasks/assignees hamma vazifa rollariga (kassir/omborchi ham); ismlar vazifa javobidan", () => {
  // Backend d0771007: creator / responsible / participants[].user = { id, fullName }; topilmaganda fullName = id — olinmaydi.
  const v = vazifa({
    creator: { id: BERUVCHI, fullName: 'Boss' },
    responsible: { id: MASUL, fullName: 'Ali Valiyev' },
    participants: [{ userId: BOSHQA, role: 'OBSERVER', user: { id: BOSHQA, fullName: BOSHQA } }, { userId: 'u-x', role: 'CO_EXECUTOR', user: { id: 'u-x', fullName: '  ' } }],
  });
  assert.equal(JSON.stringify(vazifaOdamlari(v)), JSON.stringify([[BERUVCHI, 'Boss'], [MASUL, 'Ali Valiyev']]));
  assert.equal(JSON.stringify(vazifaOdamlari(vazifa())), '[]', 'eski javob (ismsiz) ham buzilmaydi');
  assert.equal(JSON.stringify(ijrochiJavobi({ id: 'u1', fullName: 'Kassir Olim', role: 'CASHIER' })), JSON.stringify({ id: 'u1', nom: 'Kassir Olim', role: 'CASHIER' }));
  assert.equal(ijrochiJavobi({ fullName: 'IDsiz' }), null);
  assert.equal(ijrochiJavobi({ id: 'u2', fullName: '' }).nom, 'u2');

  const oqi = (yol) => readFileSync(new URL(`../${yol}`, import.meta.url), 'utf8');
  const api = oqi('src/api/vazifalarApi.ts');
  assert.match(api, /apiClient\.get\("\/tasks\/assignees"/);
  const hook = oqi('src/Pages/Vazifalar/useVazifaXodimlari.ts');
  assert.doesNotMatch(hook, /xodimlarRoyxatiniOlish|if \(!rahbar\) return/, "ro'yxat faqat rahbarga emas — hamma vazifa roliga");
  assert.match(hook, /vazifalarApi\.ijrochilar\(\)/);
  const panel = oqi('src/Pages/Vazifalar/VazifaPanel.tsx');
  assert.doesNotMatch(panel, /faqatOzim/);
  assert.match(panel, /const boshqaXodimBor = xodimlar\.tanlov\.length > 1 \|\| forma\.hamkorlar\.length \+ forma\.kuzatuvchilar\.length > 0;/);
  // 500 dan ko'p xodim: ro'yxat chegaraga yetsa qidiruv serverda (q ≤ 100 belgi), topilgan xodim ismi saqlanadi.
  assert.match(api, /\(q \?\? ""\)\.trim\(\)\.slice\(0, 100\)/);
  assert.match(api, /export const IJROCHI_CHEGARASI = 500;/);
  assert.match(hook, /qidirish: royxat\.length >= IJROCHI_CHEGARASI \? ijrochilarniQidirish : undefined/);
  assert.match(panel, /qidirish=\{xodimlar\.qidirish\}/);
});
