# 30-noyabr 2026: bajarilgan ishlar hisoboti (Codex + Claude)

Bu hisobot 30-noyabr kuni YePost (Aisa) frontendida qilingan barcha ishlarni ketma-ketlikda yoritadi:

- **1-qism.** Codex nimalarni qilgani (11 ta so'rov, 09:11–11:00).
- **2-qism.** Codex limiti tugagach, Claude ishni qayerdan davom ettirgani va nimalarni qilgani.
- **3-qism.** Hozirgi holat: test natijalari, ma'lum muammolar, nimalar sinalmagan.
- **4-qism.** Commit qilish bo'yicha tavsiya.

> Manba: Codex sessiya jurnali (`~/.codex/sessions/2026/11/30/rollout-2026-11-30T09-11-18-….jsonl`), `git status`/`git diff` va Claude sessiyasi.
> Vaqtlar Toshkent vaqtida (UTC+5).
> **Holat:** hamma ish `main` ga push qilingan. 1-vazifa (domen) `026d7bd` da, qolganlari 30-noyabr kechki commitlarda (4-qismga qarang).

---

## 1-qism. Codex bajargan vazifalar (ketma-ketlikda)

### 1. Vercel'ga `aisa.com.uz` domenini ulash — 09:11
**So'rov:** Vercel loyihasiga `aisa.com.uz` va `www.aisa.com.uz` ni qo'shish, iloji bo'lsa hammasini buzmasdan o'zi qilish.

**Codex nima qildi:**
- Vercel CLI'ga device-kod orqali kirdi va ikkala domenni `ye-post` loyihasining production muhitiga qo'shdi. `www` → `aisa.com.uz` ga yo'naltiriladi.
- Backend ikkala yangi domendan kelgan so'rovlarga (CORS) ruxsat berishini tekshirdi.
- Frontendda yangi domenlardan API to'g'ridan-to'g'ri chaqiriladigan qilindi (`src/api/apiConfig.ts`, `.env.example`).
- Bu o'zgarish **push qilingan**: commit `026d7bd` "Support Aisa custom domains in frontend API routing". Production'da eski ikkala manzilda login ochilishi tekshirilgan.

**Ahost'da kiritilishi kerak bo'lgan DNS yozuvlari (@Tursunkhoja uchun):**

| Host | Turi | Qiymat |
|---|---|---|
| `@` | A | `216.198.79.1` |
| `@` | A | `64.29.17.1` |
| `www` | CNAME | `a499179322f076a2.vercel-dns-017.com.` |

⚠️ Hozir `MX` va `mail.aisa.com.uz` asosiy domenga bog'langan. Agar `@aisa.com.uz` pochtasi ishlatilsa, `@` A yozuvini almashtirishdan oldin Ahost bilan pochta server manzilini kelishib olish kerak.

**Qolgan ish:** DNS yangilangach Vercel'da ↻ bosiladi va HTTPS avtomatik chiqadi. Shundan keyin backenddagi tizim havolalarini (masalan, parolni tiklash) yangi domenga o'tkazish kerak.

### 2. "Nimaga Invalid turibdi?" — 09:25
Fayl o'zgartirilmadi. Codex Ahost'ning uchala DNS serverini tekshirdi. `aisa.com.uz` hali eski `185.196.212.52` manzilga ishora qilyapti, ya'ni DNS Vercel'ga yo'naltirilmagan. "Invalid Configuration" shu sababli chiqyapti; yuqoridagi yozuvlar kiritilsa yo'qoladi.

### 3. O'zaro hisob-kitob: "Kompaniyalar" bo'limi — 09:27
**So'rov:** Hisobotlar → O'zaro hisob-kitob sahifasiga uchinchi tugma qo'shish ("Xaridorlar | Kompaniyalar | Yetkazib beruvchilar"). Backend: `GET /reports/counterparty-balance?counterpartyType=CLIENT_COMPANY&clientCompanyIds=…`.

**Qilingan ish:** kompaniya tanlash, nom bo'yicha qidiruv, So'm/Dollar, jami qator, hujjatlar oynasi va Excel eksporti ulandi.

**Fayllar:**
- `src/types/reports.ts`, `src/api/reportsApi.ts`
- `src/Pages/HisobotUchot/OzaroHisobKitob.tsx`, `HisobKitobHujjatlariModal.tsx`
- `openapi.json`
- `tests/counterpartyBalance.test.mjs`, `tests/cashPages.test.mjs`

**Codex hisobotiga ko'ra:** build va 35 ta test o'tgan. Haqiqiy server ma'lumotlari bilan sinalmagan.

### 4. Savdo agenti (CRM chat): mijoz rasmlari va mahsulot rasmi — 09:33
**So'rov:** CRM chatida (Telegram Business va bot) xabarning `attachments` rasmlarini ko'rsatish. Rasm Bearer token bilan `GET /crm/attachments/:id/download` (blob) orqali olinadi.

**Qilingan ish:**
- Mijoz yuborgan rasmlar va agent yuborgan mahsulot rasmlari xabar ichida, izohi bilan ko'rinadi.
- Bu suhbatlarda ham, mijoz kartasidagi chat tarixida ham ishlaydi.
- Rasm kechroq tayyor bo'lsa, `chat.message` hodisasi kelganda tarix qayta yuklanadi.
- Ilova kelmasa xabarda `[rasm]` matni ko'rinadi.

**Fayllar:**
- Yangi: `src/Components/common/CrmXabarIlovalari.tsx`
- O'zgargan: `src/types/crm.ts`, `src/api/crmApi.ts`, `src/Pages/SavdoAgenti/Suhbatlar.tsx`, `src/Pages/XaridorUchot/FaoliyatPaneli.tsx`
- Tarjimalar: `savdo_agenti.json` (uz/ru)
- Test (yangi): `tests/crmChatImages.test.mjs`

**Codex hisobotiga ko'ra:** build, lint va 74 ta test o'tgan. Jonli Telegram suhbatida sinalmagan.

### 5. Savdo oynasi: mijoz qarzi va oxirgi kirim narxi — 09:44
**So'rov:**
- Mijoz tanlash ro'yxatida qarzni ko'rsatish: `GET /partners/customers?withDebt=true`.
- Mahsulot qatorida oxirgi kirim narxini ko'rsatish (faqat ADMIN va DIREKTOR uchun): `GET /catalog/modifications/last-purchase?ids=…`, bitta so'rovda.

**Qilingan ish:**
- Mijoz ro'yxatida qarz UZS va USD bo'yicha alohida qatorlarda chiqadi.
- Oxirgi kirim narxi xarid valyutasida ko'rinadi, quti kabi qo'shimcha birlik narxi ham chiqadi.
- Kassir va omborchi uchun bu so'rov umuman yuborilmaydi.

**Fayllar:**
- `src/types/savdo.ts`, `src/api/savdoApi.ts`, `src/Pages/Savdo/YangiSotuvModal.tsx`
- Tarjimalar: `savdo_yangi.json` (uz/ru)
- Testlar: `tests/tezlikOptimizatsiyasi.test.mjs`, `tests/savdoMijozQoshish.test.mjs`

**Codex hisobotiga ko'ra:** build, lint va 97 ta test o'tgan.

### 6. Savdo agentlari (SFA), 1-qism — 09:54
Bu kunning eng katta vazifasi (taxminan 55 fayl).

**So'rov va qilingan ish:**
- Xodimlar ekranida yangi **`FIELD_AGENT`** ("Savdo agenti") roli qo'shildi.
- Bu rolga faqat SFA ekranlari ochiladi; ombor, kassa va boshqa ofis so'rovlari ishga tushmaydi.
- Admin va direktor uchun:
  - **Sozlamalar → Savdo agentlari** sahifasi (modulni yoqish);
  - savdo nuqtalari ro'yxati (yaratish, biriktirish, tasdiqlash);
  - rasm yuklash va ko'rish;
  - haftalik marshrut tuzuvchi (bekatlarni tartiblash, tarixiy reja).
- Tasdiqlanmagan savdo nuqtasi uchun belgi (`OutletPendingBadge`) qo'shildi. U mijoz ro'yxatlarida, Bosh sahifadagi mijoz tanlashda va `SavdoSelect` da chiqadi.

**Asosiy yangi fayllar:**
- `src/types/sfa.ts`, `src/api/sfaApi.ts`
- `src/Pages/Sfa/` papkasi: `SfaSettingsContext`, `SfaUi`, `sfaRules`, `SfaSettingsPage`, `SfaPhoto`, `SfaAgentLayout`, `SfaOfficeGate`, `SfaOutletEditor`, `SfaAssignment`, `SfaOutlets`, `SfaRoutes`
- `src/Components/common/OutletPendingBadge.tsx`
- `tests/sfa.test.mjs`

**O'zgargan umumiy fayllar (ehtiyot bo'lish kerak):**
- Kirish va sessiya: `src/routes/AppRouter.tsx`, `src/routes/ProtectedRoute.tsx`, `src/lib/roles.ts`, `src/api/axios.ts`, `src/lib/sessiyaIzolyatsiyasi.ts`, `src/store/authProfileStore.ts`
- Navigatsiya: `src/Components/layout/YonPanel.tsx`, `src/Components/layout/AsosiyPanel.tsx`
- Xodimlar: `src/Pages/XodimUchot/*`
- Xaridorlar: `src/Pages/XaridorUchot/*`
- Savdo: `src/Pages/Savdo/YangiSotuvModal.tsx`, `Savatcha.tsx`, `SavdoSelect.tsx`, `MijozniTahrirlashOynasi.tsx`
- Hisobotlar: `src/Pages/HisobotUchot/HisobotRealData.tsx`, `KopTanlovli.tsx`, `types.ts`
- Boshqalar: `src/Pages/KassaUchot/KassaAmaliyotModal.tsx`, `src/Pages/SozlamalarUchot/*`, `src/Pages/BoshSahifa/index.tsx`
- Tarjimalar: `nav`, `common`, `sozlamalar_uchot`

**Codex aytgan cheklov:** kassir va omborchiga "Tasdiqlanmagan" belgisini ko'rsatish uchun backendda bu rollarga ham modul yoqilganini bildiradigan maydon kerak. Hozir bu holatni faqat admin va direktor o'qiy oladi.

**Codex hisobotiga ko'ra:** build, lint va 98 ta test o'tgan.

### 7. SFA, 2-qism: tashrif ("Keldim"), bugungi marshrut, kun jadvali, xarita — 10:17
**Qilingan ish:**
- Agent bugungi marshrutni ko'radi va rejadan tashqari tashrif qo'sha oladi.
- **"Keldim"** bosilganda tartib: GPS → kamera → rasm yuklash → check-in. Masofa haqidagi ogohlantirish tashrifni to'xtatmaydi. Qayta yuborilganda o'sha kalit ishlatiladi (dublikat yaratilmaydi).
- Tashrifni "Buyurtmasiz yakunlash" yoki "Yopiq edi" bilan yopish mumkin. Natija mijozning CRM tarixida ko'rinadi.
- Admin va direktor uchun kun jadvali, tashrif rasmlari va xarita (Leaflet, OpenStreetMap) qo'shildi; sana va agent bo'yicha filtrlanadi.

**Fayllar:**
- Yangi: `src/Pages/Sfa/sfaCapture.ts`, `SfaCamera.tsx`, `useSfaCheckIn.ts`, `SfaVisitDetails.tsx`, `SfaToday.tsx`, `SfaDay.tsx`, `SfaMap.tsx`
- Android: `AndroidManifest.xml` (kamera va joylashuv ruxsatlari), `capacitor.build.gradle`, `capacitor.settings.gradle`
- `package.json` va `package-lock.json` ga yangi paketlar qo'shilgan: `@capacitor/camera 8.2.7`, `@capacitor/geolocation 8.2.6`, `leaflet 1.9.4`, `@types/leaflet`

**Codex hisobotiga ko'ra:** veb build, Android debug build, lint va 97 ta test o'tgan. Haqiqiy telefonda kamera va GPS sinalmagan.

### 8. SFA, 3-qism: agent buyurtmasi, taxtada "Agent" belgisi — 10:34
**Qilingan ish:**
- Agent ochiq tashrifdan **Buyurtma** oynasini ochadi: mahsulot qidiradi, rasmi, narxi va qoldig'ini ko'radi, miqdor va to'lov turini tanlab yuboradi. Qayta yuborishda o'sha kalit ishlatiladi.
- Buyurtmasi bor tashrifni "Buyurtma bilan yakunlash" mumkin.
- Savdo taxtasi (Kanban) va Buyurtmalar ro'yxatida **Agent** belgisi, agent ismi va to'lov turi ko'rinadi. Taxtada manba va agent bo'yicha filtrlar bor.
- Tasdiqlanmagan nuqta belgisi kassirga ham ko'rinadi.

**Fayllar:**
- Yangi: `src/Pages/Sfa/SfaOrderEditor.tsx`, `sfaOrderAttempt.ts`, `useSfaAgents.ts`, `src/Pages/Savdo/FieldOrderBadge.tsx`
- O'zgargan: `src/lib/sotuvTaxtasi.ts`, `src/Pages/Savdo/SotuvKanban.tsx`, `src/Pages/Savdo/Buyurtmalar.tsx`
- Tarjimalar: `savdo_bosh.json`, `common.json`
- Testlar: `tests/sfa.test.mjs`, `tests/sotuvTaxtasi.test.mjs`

**Codex hisobotiga ko'ra:** build, lint va 22 ta tegishli test o'tgan. Codex umumiy test to'plamida 2 ta test (`negativeStock` va `smartTableCoverage`) yiqilib qolganini ham o'zi qayd etgan (3-qismga qarang).

### 9. O'zaro hisob-kitob: "Akt sverka (PDF)" tugmasi — 10:50
**Qilingan ish:**
- Xaridorlar va Kompaniyalar hujjatlar oynasiga **"Akt sverka (PDF)"** tugmasi qo'shildi. Yetkazib beruvchilarda bu tugma yo'q.
- Bosilganda `GET /reports/counterparty-balance/{CUSTOMER|CLIENT_COMPANY}/{id}/act?dateFrom&dateTo` oynadagi davr bilan chaqiriladi. Token bilan `fetch` + `blob` ishlatiladi va fayl server bergan nom bilan yuklanadi.

**Fayllar:**
- `src/api/reportsApi.ts`
- `src/Pages/HisobotUchot/HisobKitobHujjatlariModal.tsx`, `OzaroHisobKitob.tsx`
- `tests/helpers/balanceReportClient.mjs`, `tests/counterpartyBalance.test.mjs`

**Codex hisobotiga ko'ra:** build, lint va 36 ta test o'tgan.

### 10. "Bosh sahifa → Yangi sotuv" vazifasini tushuntirish — 10:54
Kod yozilmadi. Codex vazifani shunday tushuntirdi:
1. Nomni "Yangi sotuv" ga o'zgartirish.
2. Doimiy mijozga shu oynadan to'lov qabul qilish va ombordan chiqarish.
3. "Hippodagidek" tanlash: avval tanlash, keyin **Qo'shish** bosilgandagina ro'yxatga tushadi.

### 11. "Xuddi shunday qilib ber" — 10:55 (⚠️ limit tugadi)
**Codex ulgurgan ishlar:**
- `bosh_sahifa:pageTitle`, `nav:menu.boshSahifa`, `nav:home` → "Yangi sotuv" / "Новая продажа".
- `SavatchaJadvali.tsx`: mahsulot tanlash va "Qo'shish" tugmasi alohida bo'ldi, savatchadagi bo'sh "namuna" qator olib tashlandi.
- `HeaderMahsulotQidiruvi.tsx`: qatorni bosish yoki Enter endi faqat belgilaydi, pastda "Qo'shish" tugmasi bor.
- `BoshSahifa/index.tsx`: doimiy mijoz uchun ikki tugma — "To'lov qabul qilish" va "Ombordan chiqarish" (avval bitta "Keyingi" bor edi). F2 ham doimiy mijozda to'lov oqimini ochadi.
- `SotuvTafsilotlariModal.tsx`: yangi `posAmallari` rejimi. Oyna sarlavhasida ikkala tugma bor; qoralamada to'lov oynasi avtomatik ochiladi.
- Tarjimalar: `bosh_sahifa`, `nav`, `topbar` (uz/ru).
- Yangi test: `tests/posMahsulotTanlash.test.mjs`.

**Tugallanmay qolgan:** yangi test yiqilayotgan edi. Codex uni tuzatayotgan paytda xabar limiti tugadi (14:11 da tiklanishi kerak edi). Hech qanday tekshiruv yakunlanmagan.

---

## 2-qism. Claude bajargan ishlar (Codex to'xtagan joydan)

### 2.1. Holatni aniqlash
- `git status`/`git diff` orqali Codex o'zgartirgan fayllar ko'rib chiqildi.
- Yangi proplar (`boshlangichAmal`, `posAmallari`), tarjima kalitlari va ikonka importlari mavjudligi tekshirildi. Hammasi joyida edi, ya'ni kod deyarli to'liq yozilgan.

### 2.2. Yiqilgan testni tuzatish
- **Sabab:** xato kodda emas, testning o'zida edi. Test mahsuloti narxni `modification.retailPrice` ga yozgan, kod esa narxni `modification.price.retailPrice` dan o'qiydi. Natijada narx 0 bo'lib, mahsulot qo'shilmay qolgan.
- **Tuzatish:** `tests/posMahsulotTanlash.test.mjs` dagi namuna ma'lumot to'g'rilandi va test o'tdi.

### 2.3. Umumiy tekshiruv
- TypeScript (`tsc`): xatosiz.
- ESLint (o'zgargan fayllar): xatosiz.
- `vite build`: muvaffaqiyatli.
- Butun test to'plami: **1364 tadan 1362 tasi o'tdi**. Yiqilgan 2 tasi bu vazifaga tegishli emas (3-qismga qarang).

### 2.4. Mustaqil ko'rib chiqish (code review)
Bir nechta agent kodni 4 xil nuqtai nazardan ko'rib chiqdi:
- talabga moslik;
- klaviatura, skaner va sensorli ekran;
- doimiy mijoz oqimi;
- UI holati va tarjimalar.

Har bir topilma alohida agent tomonidan rad etishga urinib tekshirildi (jami 19 agent). **9 ta kamchilik tasdiqlandi**, 5 tasi rad etildi.

### 2.5. Tasdiqlangan kamchiliklarni tuzatish

| # | Muammo | Tuzatish | Fayl |
|---|---|---|---|
| 1 | Savat **ikki ombordan** bo'lsa, faqat birinchi ombor sotuviga to'lov yoki chiqarish qilinardi. Ikkinchisi qoralama bo'lib qolib ketardi. F2 avval hamma omborni tasdiqlardi, Codex o'zgarishidan keyin esa yo'q edi. | Qolgan qoralamalar navbatga qo'yiladi (`doimiySotuvNavbati`). Joriy oyna yopilgach, keyingisi **o'sha amal bilan** avtomatik ochiladi (`key={tanlanganSotuv.id}`). Xabar matni ham shunga moslandi. | `BoshSahifa/index.tsx`, `bosh_sahifa.json` |
| 2 | Yuklash xatosida eski "Bosh sahifa ma'lumotlari olinmadi" matni chiqardi. | "Yangi sotuv sahifasi ma'lumotlari olinmadi" / «Новая продажа» | `bosh_sahifa.json` (uz/ru) |
| 3 | "Mahsulot qo'shish" oynasida mahsulot tanlab Enter bosilgach, ikkinchi Enter ro'yxatni qayta ochardi, qo'shmasdi. | Tanlangach fokus **"Qo'shish"** tugmasiga o'tadi, ikkinchi Enter qo'shadi. | `SavatchaJadvali.tsx` |
| 4 | "Qo'shish" bosilgach fokus yo'qolardi: keyingi mahsulot uchun qaytadan Tab bosib kelish kerak edi. | Qo'shilgach mahsulot ro'yxati o'zi qayta ochiladi (`ochishSorovi`). | `SavatchaJadvali.tsx` |
| 5 | Tanlangan mahsulotning qoldig'i tugab ro'yxatdan chiqsa ham, "Qo'shish" faol qolardi. | Tanlov faqat ro'yxatda ko'rinib turgan mahsulot uchun amal qiladi; ro'yxat yangilansa tanlov tozalanadi. | `SavatchaJadvali.tsx` |
| 6 | Header qidiruvida nom yozib qator tanlangach skanerlansa, kod eski matn oxiriga qo'shilib ketardi ("skotch4780…") va mahsulot topilmasdi. | Qator tanlanganda maydondagi matn belgilanadi: skan yoki yangi so'z uning **o'rniga** yoziladi. | `HeaderMahsulotQidiruvi.tsx` |
| 7 | Natija yangilanayotganda qatorlar `disabled` bo'lardi: bosish e'tiborsiz qolar va fokus qidiruv maydonidan chiqib ketardi. | `aria-disabled` qo'yildi va bosish shu paytda e'tiborsiz qoldiriladi; fokus maydonda qoladi, qator "kutish" ko'rinishida chiqadi. | `HeaderMahsulotQidiruvi.tsx` |
| 8 | Kechikib kelgan kod tekshiruvi javobi so'rov o'zgargach eski qatorni tanlab qo'yishi mumkin edi. | Tanlov hisoblagichi (`tanlovRaqami`) qo'shildi: eskirgan javob e'tiborga olinmaydi. | `HeaderMahsulotQidiruvi.tsx` |
| 9 | (3-band bilan bir xil, boshqa nuqtai nazardan topilgan) | 3- va 4-bandlar bilan birga yopildi. | — |

Tuzatishlardan keyin: tsc va eslint xatosiz, tegishli 5 ta test faylidagi 30 ta test o'tdi.

### 2.6. Brauzerda tekshirish (soxta backend, headless Chrome)
Namuna ma'lumotlar: 2 ombor, 4 mahsulot, 1 mijoz, valyuta rejimi UZS_ONLY.

| Band | Natija | Dalil |
|---|---|---|
| 1. Nom "Yangi sotuv" | ✅ | Sarlavha, yon menyu va mobil pastki panelda ("Yangi sotuv, Savdo, Ombor, Kassa, Menyu") yangi nom. "Bosh sahifa" 0 marta uchraydi. |
| 2. "Mahsulot qo'shish" oynasi, ikki qadam | ✅ | Tanlash va Enter: savat bo'sh, fokus "Qo'shish" da. Ikkinchi Enter: 1 dona qo'shildi va ro'yxat qayta ochildi. Sichqoncha bilan ham shunday. Shtrix-kod darrov qo'shadi. |
| 3. Header qidiruvi | ✅ | Qatorni bosish faqat belgilaydi, pastda nomi va faol "Qo'shish" chiqadi. Skan eski matn o'rniga yoziladi. Aniq shtrix-kod va Enter darrov qo'shadi. |
| 4. Doimiy mijoz, 2 ombor | ✅ | Har tugma 2 ta `POST /sales` yuboradi. S-001 da tanlangan amal o'zi ochiladi, sarlavhada ikkala tugma bor. Oyna yopilgach S-002 o'sha amal bilan ochiladi. |

- Konsolda xato yo'q.
- Vaqtinchalik fayllar o'chirildi, 5199/9333 portlar va vaqtinchalik Chrome profili tozalandi.
- Skrinshotlar faqat vaqtinchalik (scratchpad) papkada qoldi.

**Topilgan kichik UX muammo (tuzatilmagan):** sotuv yaratilgach "Muvaffaqiyatli yaratildi" xabari bir necha soniya oyna sarlavhasidagi "To'lov qabul qilish" / "Ombordan chiqarish" tugmalarini yopib turadi. Shu paytda tugmani bosish ishlamaydi.

### 2.7. Xotira
Claude xotirasiga ish holati yozildi: `project_yangi-sotuv-ikki-bosqich.md`.

---

## 3-qism. Hozirgi holat

### Test natijasi: 1364 tadan 1364 tasi o'tdi
Avval Codex'ning SFA ishidan kelib chiqqan 2 ta test yiqilgan edi. Push oldidan ikkalasi tuzatildi:

| Test | Sabab | Tuzatish |
|---|---|---|
| `smartTableCoverage` | Yangi `src/Pages/Sfa/SfaDay.tsx` da `SmartTable` ga o'ralmagan oddiy `<table>` bor edi. | Jadval `SmartTable` ga o'raldi (`tableId="Sfa/SfaDay/table-1"`, ustunlarga `data-column-id`); testdagi sonlar 62 jadval / 104 `tableId` ga yangilandi. |
| `negativeStock` | `src/api/axios.ts` endi `@/lib/sessiyaIzolyatsiyasi` ni import qiladi, test buni mock qilmagan edi. | Testga shu modul uchun mock qo'shildi. |

Push oldidan qo'shimcha tekshiruvlar: `tsc` xatosiz, `eslint src tests` xatosiz. Butun loyiha bo'yicha `eslint .` ham ishga tushirildi: undagi 2 ta xato faqat git'ga kirmaydigan `android/app/build/` papkasidagi avtomatik yig'ilgan faylda.

### Sinalmagan narsalar
- Hech bir vazifa **haqiqiy backend** bilan sinalmagan (Codex ham, Claude ham faqat test va soxta backend bilan tekshirgan).
- Yangi sotuv: to'lovni haqiqatan saqlash, ombordan chiqarishni tasdiqlash, DUAL/USD valyuta rejimlari, planshet, doimiy mijoz uchun F2.
- SFA: haqiqiy telefonda kamera va GPS, jonli hisob.
- CRM rasmlari: jonli Telegram suhbati.
- Domen: DNS hali Vercel'ga yo'naltirilmagan.

### Backend yoki boshqa tomondan kutilayotganlar
1. Ahost'da DNS yozuvlarini kiritish (Tursunkhoja), pochtani oldindan kelishib olish.
2. DNS ishlagach, backenddagi tizim havolalarini `aisa.com.uz` ga o'tkazish.
3. SFA: kassir va omborchiga "modul yoqilgan" maydonini berish ("Tasdiqlanmagan" belgisi uchun).

---

## 4-qism. `main` ga push qilingan commitlar

Bir nechta fayl (`BoshSahifa/index.tsx`, `YangiSotuvModal.tsx`, `nav.json`, `types/savdo.ts`) bir nechta vazifa tomonidan o'zgartirilgan edi. Shuning uchun ular bo'laklab (hunk bo'yicha) ajratildi: har commitga faqat o'sha vazifaning o'zgarishi kirdi.

| # | Commit | Mazmuni |
|---|---|---|
| 1 | `0ad1531` | O'zaro hisob-kitob: "Kompaniyalar" bo'limi va "Akt sverka (PDF)" (3- va 9-vazifalar) |
| 2 | `7d37d84` | CRM chat: mijoz rasmlari va agent yuborgan mahsulot rasmlari (4-vazifa) |
| 3 | `5d3cfc2` | Savdo oynasi: mijoz qarzi va oxirgi kirim narxi (5-vazifa) |
| 4 | `8cd2cd3` | Savdo agentlari (SFA) 1–3-qismlar, Android paketlari, 2 ta test tuzatishi (6–8-vazifalar) |
| 5 | `970b448` | "Yangi sotuv": nom, ikki bosqichli tanlash, doimiy mijozda To'lov/Chiqarish (11-vazifa va Claude tuzatishlari) |
| 6 | (shu hisobot bilan) | 28-noyabrdan qolgan `tests/sozlabQidirish.test.mjs` va ushbu hisobot |
