// Mijoz hisobi (wallet), valyuta, hujjat sanasi va davrni yopish bilan bog'liq backend xato kodlari uchun tushunarli matnlar.
// UI'siz va tashqi importlarsiz yozilgan — alohida sinash mumkin. Boshqa kodlar uchun `null` qaytadi:
// ular avvalgidek backend `message` / `errors` orqali ko'rsatiladi.
import { kunMatni } from "../lib/hujjatSanasi.ts";

type Til = "uz" | "ru";

type KodMatni = { uz: string; ru: string };

const MATNLAR: Record<string, KodMatni> = {
  // Inventarizatsiya: qatorsiz qoralamani tasdiqlash va Excel'dan yuklash (lib/inventarizatsiyaImporti).
  // "Boshlang'ich qoldiq" belgisi hujjat bir marta tasdiqlangach o'zgarmaydi (bekor qilinib qoralamaga qaytarilgan bo'lsa ham).
  "errors.inventory.stock_take_opening_locked": {
    uz: "«Boshlang'ich qoldiq» belgisini o'zgartirib bo'lmaydi: hujjat avval tasdiqlangan. Belgini avvalgi holatiga qaytaring.",
    ru: "Признак «Начальный остаток» изменить нельзя: документ уже проводился. Верните прежнее значение.",
  },
  "errors.inventory.no_lines": {
    uz: "Inventarizatsiyada birorta qator yo'q. Mahsulot qo'shing yoki qoldiqni Excel'dan yuklang.",
    ru: "В инвентаризации нет ни одной строки. Добавьте товары или загрузите остатки из Excel.",
  },
  "errors.inventory.stock_take_import_draft_only": {
    uz: "Excel'dan faqat qoralama inventarizatsiyaga yuklanadi — hujjat tasdiqlangan yoki bekor qilingan.",
    ru: "Загружать из Excel можно только в черновик инвентаризации — документ проведён или отменён.",
  },
  "errors.inventory.stock_take_import_zero_refused": {
    uz: "«0 ga tushirish» bilan yuklanmadi: mahsuloti aniqlanmagan qatorlar bor. Qatorlarni tuzating yoki belgini o'chirib yuklang. Hujjatga hech narsa yozilmadi.",
    ru: "Импорт с обнулением отклонён: есть строки без определённого товара. Исправьте строки или снимите флажок. В документ ничего не записано.",
  },
  // Tarif modullari (lib/modullar): modul o'chiq yoki muddati o'tgan.
  "errors.tenant.module_disabled": { uz: "Bu modul tarifingizga kirmaydi.", ru: "Этот модуль не входит в ваш тариф." },
  "errors.sfa.disabled": { uz: "Savdo agentlari moduli o‘chiq.", ru: "Модуль торговых представителей выключен." },
  "errors.sfa.outlet_not_found": { uz: "Savdo nuqtasi topilmadi.", ru: "Торговая точка не найдена." },
  "errors.sfa.photo_not_found": { uz: "Savdo nuqtasi rasmi topilmadi.", ru: "Фото торговой точки не найдено." },
  "errors.sfa.outlet_phone_exists": { uz: "Bu telefon raqami bilan mijoz bor. Mavjud kartani biriktirish uchun ofisga murojaat qiling.", ru: "Клиент с этим номером уже есть. Обратитесь в офис, чтобы закрепить существующую карточку." },
  "errors.sfa.photo_invalid": { uz: "Rasmni biriktirib bo‘lmadi. JPEG, PNG yoki WebP rasmni qayta tanlang.", ru: "Не удалось прикрепить фото. Выберите изображение JPEG, PNG или WebP." },
  "errors.sfa.agent_invalid": { uz: "Savdo agenti topilmadi yoki faol emas.", ru: "Торговый представитель не найден или неактивен." },
  "errors.sfa.location_invalid": { uz: "Kenglik va uzunlikni birga va to‘g‘ri oraliqda kiriting.", ru: "Укажите и широту, и долготу в допустимом диапазоне." },
  "errors.sfa.stop_invalid": { uz: "Bekat agentga tegishli emas yoki bu kunda takrorlangan.", ru: "Точка не закреплена за этим представителем или повторяется в выбранном дне." },
  "errors.sfa.warehouse_invalid": { uz: "Do‘konning faol omborini tanlang.", ru: "Выберите активный склад магазина." },
  "errors.sfa.order_manager_invalid": { uz: "Buyurtmalar uchun faol ofis xodimini tanlang.", ru: "Выберите активного сотрудника офиса для заказов." },
  "errors.sfa.agent_no_telegram": { uz: "Savdo agentiga xodimlar Telegram botini ulab bo‘lmaydi.", ru: "Торговому представителю недоступен Telegram-бот для сотрудников." },
  "errors.sfa.photo_required": { uz: "Tashrif uchun rasm majburiy.", ru: "Для визита нужна фотография." },
  "errors.sfa.visit_open": { uz: "Tugatilmagan tashrif bor. Avval uni yakunlang.", ru: "Есть открытый визит. Сначала завершите его." },
  "errors.sfa.visit_closed": { uz: "Bu tashrif allaqachon yakunlangan.", ru: "Этот визит уже завершён." },
  "errors.sfa.visit_not_found": { uz: "Tashrif topilmadi.", ru: "Визит не найден." },
  "errors.sfa.reason_invalid": { uz: "Amaldagi ro‘yxatdan sababni tanlang.", ru: "Выберите причину из действующего списка." },
  "errors.sfa.order_required": { uz: "Bu natija uchun buyurtma kerak.", ru: "Для этого результата нужен заказ." },
  "errors.sfa.result_invalid": { uz: "Bu tashrifni tanlangan natija bilan yakunlab bo‘lmaydi.", ru: "Визит нельзя завершить с выбранным результатом." },
  "errors.sfa.not_configured": { uz: "Ofis savdo agentlari uchun ombor va buyurtmalar mas’ulini tanlashi kerak.", ru: "В настройках торговых представителей нужно выбрать склад и ответственного за заказы." },
  "errors.sfa.out_of_stock": { uz: "Mahsulot qoldig‘i yetarli emas. Savatdagi miqdorni tekshiring.", ru: "Недостаточно товара. Проверьте количество в корзине." },
  "errors.sfa.outlet_unavailable": { uz: "Savdo nuqtasi o‘chirilgan yoki boshqa agentga biriktirilgan.", ru: "Торговая точка удалена или закреплена за другим представителем." },
  // CRM chat / Savdo agenti (Telegram bot va Telegram Business).
  "errors.crm.chat_thread_not_found": {
    uz: "Suhbat topilmadi — ro'yxatni yangilang.",
    ru: "Чат не найден — обновите список.",
  },
  "errors.crm.telegram_bot_not_configured": {
    uz: "Telegram bot o'chiq yoki sozlanmagan. Sozlamalar → Telegram bo'limida botni yoqing.",
    ru: "Telegram-бот выключен или не настроен. Включите бота в разделе Настройки → Telegram.",
  },
  "errors.crm.telegram_business_cannot_reply": {
    uz: "Telegram'da botga javob berish ruxsatini yoqing: Telegram → Sozlamalar → Telegram Business → Chatbots → bot → javob berish ruxsati (yoki ulanish o'chirilgan).",
    ru: "Включите в Telegram боту право отвечать: Telegram → Настройки → Telegram Business → Чат-боты → бот → право отвечать (или подключение выключено).",
  },
  "errors.crm.telegram_send_failed": {
    uz: "Telegram xabarni qabul qilmadi: Telegram akkaunt chatida mijoz oxirgi marta yozganidan keyin faqat 24 soat ichida javob berish mumkin. Xabar saqlanmadi.",
    ru: "Telegram не принял сообщение: в чате Telegram-аккаунта отвечать можно только в течение 24 часов после последнего сообщения клиента. Сообщение не сохранено.",
  },
  // CRM 1-bosqich: faoliyat natijasi, keyingi qadam, vazifalar.
  "errors.crm.contact_next_task_required": {
    uz: "\"Keyinroq\" va \"O'ylab ko'radi\" natijasida keyingi qadam (vazifa va muddat) majburiy.",
    ru: "Для результата «Позже» и «Подумает» следующий шаг (задача и срок) обязателен.",
  },
  "errors.crm.contact_reject_reason_required": {
    uz: "Rad etish sababini tanlang.",
    ru: "Выберите причину отказа.",
  },
  "errors.crm.contact_reject_reason_not_allowed": {
    uz: "Rad etish sababi faqat \"Rad etdi\" natijasida tanlanadi.",
    ru: "Причина отказа указывается только для результата «Отказ».",
  },
  "errors.crm.contact_sale_not_order": {
    uz: "Sotuvni faqat \"Zakaz olindi\" natijali faoliyatga bog'lash mumkin.",
    ru: "Продажу можно привязать только к контакту с результатом «Заказ получен».",
  },
  "errors.crm.contact_sale_already_linked": {
    uz: "Bu faoliyatga sotuv allaqachon bog'langan.",
    ru: "К этому контакту продажа уже привязана.",
  },
  "errors.crm.sale_partner_mismatch": {
    uz: "Tanlangan sotuv boshqa mijozniki — faqat shu mijozning sotuvini bog'lash mumkin.",
    ru: "Выбранная продажа принадлежит другому клиенту — можно привязать только продажу этого клиента.",
  },
  "errors.crm.contact_not_yours": {
    uz: "Boshqa xodim yozgan faoliyatga sotuvni faqat admin yoki direktor bog'lay oladi.",
    ru: "Привязать продажу к контакту другого сотрудника может только админ или директор.",
  },
  "errors.crm.activity_not_pending": {
    uz: "Vazifa allaqachon bajarilgan yoki bekor qilingan — ro'yxatni yangilang.",
    ru: "Задача уже выполнена или отменена — обновите список.",
  },
  "errors.crm.activity_cancel_reason_required": {
    uz: "Vazifani bekor qilish sababini yozing.",
    ru: "Укажите причину отмены задачи.",
  },
  "errors.crm.activity_next_task_needs_contact": {
    uz: "Keyingi vazifa uchun avval faoliyat natijasini tanlang.",
    ru: "Для следующей задачи сначала выберите результат контакта.",
  },
  // Ishlab chiqarish moduli va seriyali tovarlar (rulon).
  "errors.production.disabled": {
    uz: "Ishlab chiqarish moduli yoqilmagan. Direktor uni Sozlamalar → Ishlab chiqarish bo'limida yoqadi.",
    ru: "Модуль производства не включён. Директор включает его в разделе Настройки → Производство.",
  },
  // Idempotency-Key (savdo, to'lov, kassa, qarz to'lash va ishlab chiqarish): backend endi umumiy kodlarni qaytaradi; eskilari ham qoladi.
  "errors.common.idempotency_mismatch": {
    uz: "Bu amal boshqa ma'lumot bilan allaqachon yuborilgan. Sahifani yangilab, qayta urinib ko'ring.",
    ru: "Это действие уже отправлено с другими данными. Обновите страницу и повторите.",
  },
  "errors.common.request_in_progress": {
    uz: "Oldingi so'rov hali tugamagan. Bir oz kutib, qayta bosing.",
    ru: "Предыдущий запрос ещё выполняется. Подождите и нажмите снова.",
  },
  "errors.production.idempotency_mismatch": {
    uz: "Bu amal boshqa ma'lumot bilan allaqachon yuborilgan. Sahifani yangilab, qayta urinib ko'ring.",
    ru: "Это действие уже отправлено с другими данными. Обновите страницу и повторите.",
  },
  "errors.production.request_in_progress": {
    uz: "Oldingi so'rov hali tugamagan. Bir oz kutib, qayta bosing.",
    ru: "Предыдущий запрос ещё выполняется. Подождите и нажмите снова.",
  },
  "errors.production.serial_needs_on_issue": {
    uz: "Rulon (seriyali tovar) faqat \"berilganda sarf\" belgilangan retseptga xomashyo bo'la oladi.",
    ru: "Рулон (серийный товар) может быть сырьём только в рецепте с отметкой «расход при выдаче».",
  },
  "errors.production.costing_card_date_taken": {
    uz: "Shu kunga faol kalkulyatsiya kartasi bor. Boshqa sanani tanlang.",
    ru: "На эту дату уже есть активная калькуляция. Выберите другую дату.",
  },
  "errors.production.completion_reason_required": {
    uz: "Reja bajarilmagan: yakunlash sababini yozing.",
    ru: "План не выполнен: укажите причину завершения.",
  },
  "errors.production.costing_card_missing": {
    uz: "Bu mahsulotga shu kun uchun faol kalkulyatsiya kartasi yo'q. Qabul akti kutishda qoldi: kalkulyatsiya faollashtirilgach qayta qabul qiling.",
    ru: "Для этого товара нет активной калькуляции на этот день. Акт приёмки остался в ожидании: примите снова после активации калькуляции.",
  },
  // 17.11 jarayoni: brak sababi, qabul akti, yopish hujjati, xomashyo berish bosqichi. Server `message` (3 tilda) ustun, bu — zaxira matn.
  // Boshlang'ich avans (18.11).
  "errors.partners.customer_opening_credit_not_found": {
    uz: "Avans topilmadi. Ro'yxatni yangilang.",
    ru: "Аванс не найден. Обновите список.",
  },
  // Yetkazib beruvchiga qaytarish (/inventory/supplier-returns).
  "errors.inventory.supplier_return_not_found": {
    uz: "Qaytarish hujjati topilmadi. Ro'yxatni yangilang.",
    ru: "Документ возврата не найден. Обновите список.",
  },
  "errors.inventory.supplier_return_price_required": {
    uz: "Kirim tanlanmagan qatorda narxni kiriting.",
    ru: "Укажите цену в строке без выбранного прихода.",
  },
  "errors.inventory.supplier_return_purchase_mismatch": {
    uz: "Tanlangan kirim mos emas: u tasdiqlanmagan, boshqa yetkazib beruvchiniki yoki unda bu tovar yo'q. Kirimni qayta tanlang.",
    ru: "Выбранный приход не подходит: он не подтверждён, принадлежит другому поставщику или в нём нет этого товара. Выберите приход заново.",
  },
  "errors.inventory.supplier_return_currency_mismatch": {
    uz: "Hujjat valyutasi tanlangan kirim valyutasiga mos emas: valyutani kirimnikiga tenglang.",
    ru: "Валюта документа не совпадает с валютой выбранного прихода: укажите валюту прихода.",
  },
  "errors.production.scrap_reason_required": {
    uz: "Brak kiritilgan: sababini tanlang.",
    ru: "Указан брак: выберите причину.",
  },
  "errors.production.scrap_reason_not_found": {
    uz: "Brak sababi topilmadi. Ro'yxatni yangilab, boshqa sababni tanlang.",
    ru: "Причина брака не найдена. Обновите список и выберите другую.",
  },
  "errors.production.scrap_target_missing": {
    uz: "Brak qayerga kirishi belgilanmagan: Sozlamalarda «Brak ombori» va retseptda «Brak mahsuloti» kerak.",
    ru: "Не задано, куда поступает брак: нужны «Склад брака» в настройках и «Товар брака» в рецепте.",
  },
  "errors.production.acceptance_not_found": {
    uz: "Qabul akti topilmadi. Ro'yxatni yangilang.",
    ru: "Акт приёмки не найден. Обновите список.",
  },
  "errors.production.acceptance_pending": {
    uz: "Qabul kutayotgan akt bor: avval uni qabul qiling yoki qaytaring.",
    ru: "Есть акт, ожидающий приёмки: сначала примите или верните его.",
  },
  "errors.production.accept_quantity_required": {
    uz: "Miqdorni kiriting: yaroqli va brak ikkalasi 0 bo'lmaydi.",
    ru: "Введите количество: годные и брак не могут быть оба 0.",
  },
  "errors.production.close_return_exceeds": {
    uz: "Qaytadigan va sexda qoladigan miqdor ortgan xomashyodan ko'p.",
    ru: "Возврат и остаток в цехе больше, чем осталось сырья.",
  },
  "errors.production.issue_stage_off": {
    uz: "Xomashyo berish bosqichi sozlamada o'chirilgan: xomashyo qabulda xomashyo omboridan sarflanadi.",
    ru: "Этап выдачи сырья отключён в настройках: сырьё списывается со склада сырья при приёмке.",
  },
  "errors.production.order_closed": {
    uz: "Buyurtma yopilgan: uning hujjatlari endi o'zgarmaydi.",
    ru: "Заказ закрыт: его документы больше не меняются.",
  },
  "errors.production.report_output_sold": {
    uz: "Bu hisobot mahsuloti allaqachon sotilgan, bekor qilib bo'lmaydi. Tuzatish kiriting.",
    ru: "Продукция этого отчёта уже продана, отменить нельзя. Внесите корректировку.",
  },
  "errors.inventory.serial_required": {
    uz: "Seriya kerak. Rulon kirimda seriya bilan kiritiladi; sotuv, ko'chirish, hisobdan chiqarish va inventarizatsiyada seriyali tovarni hozircha tanlab bo'lmaydi.",
    ru: "Нужна серия. Рулон приходуется с серией; в продаже, перемещении, списании и инвентаризации серийный товар пока выбрать нельзя.",
  },
  "errors.inventory.serial_tracking_in_use": {
    uz: "Bu tovar qoldiqda, retseptda yoki ishlab chiqarish hujjatida ishlatilgan: seriya hisobini o'zgartirib bo'lmaydi.",
    ru: "Товар есть в остатке, рецепте или производственном документе: учёт по сериям менять нельзя.",
  },
  "errors.inventory.draft_only_confirmable": {
    uz: "Bu hujjat allaqachon tasdiqlangan.",
    ru: "Этот документ уже подтверждён.",
  },
  "errors.inventory.document_changed": {
    uz: "Hujjat o'zgargan. Sahifani yangilang va qayta ochib tahrirlang.",
    ru: "Документ изменён. Обновите страницу и откройте его заново для редактирования.",
  },
  "errors.inventory.confirmed_only_revisable": {
    uz: "Faqat tasdiqlangan inventarizatsiyani tahrirlash mumkin. Hujjatni qayta oching.",
    ru: "Редактировать можно только подтверждённую инвентаризацию. Откройте документ заново.",
  },
  // Hisobdan to'lovda pul yetmaydi.
  "errors.wallet.insufficient_balance": {
    uz: "Mijoz hisobida pul yetarli emas.",
    ru: "На счёте клиента недостаточно средств.",
  },
  // Karta, bank yoki hisobdan qarzdan ko'p to'lanyapti (naqd to'lovda ortiqcha qabul qilinadi: qaytim yoki mijoz hisobiga).
  "errors.sales.overpayment_not_allowed": {
    uz: "Karta, bank yoki hisobdan qarz summasidan ko'p to'lab bo'lmaydi. Ortiqcha pulni faqat naqd to'lovda qabul qilish mumkin (qaytim yoki mijoz hisobiga). Summani kamaytiring.",
    ru: "Картой, банковским переводом или со счёта нельзя заплатить больше суммы долга. Излишек принимается только при оплате наличными (сдача или зачисление на счёт клиента). Уменьшите сумму.",
  },
  // Eski kod (backend 11.11.2026 dan beri qaytmaydi, o'rniga errors.currency.not_allowed): eski javoblar uchun qoldirilgan.
  "errors.currency.mode_off": {
    uz: "Dollar bilan ishlash uchun valyuta rejimi yoqilgan bo'lishi kerak (Sozlamalar → Valyuta).",
    ru: "Для работы с долларом должен быть включён валютный режим (Настройки → Валюта).",
  },
  // $ uchun kurs yo'q: backend hujjat (sotuv) sanasidagi kursni, topilmasa undan oldingi oxirgisini oladi.
  "errors.currency.rate_missing": {
    uz: "Dollar kursi kiritilmagan: hujjat sanasida ham, undan oldingi kunlarda ham. Sozlamalar → Valyuta bo'limida kursni kiriting.",
    ru: "Курс доллара не задан: ни на дату документа, ни на более ранние дни. Укажите курс в разделе Настройки → Валюта.",
  },
  // Ko'p birlikli tovarlar (pochka, qop, korobka).
  "errors.catalog.unit_not_allowed": {
    uz: "Bu birlik shu tovarda (yoki shu variantda) yo'q yoki bu hujjatda ishlatib bo'lmaydi (masalan, pochka kirimda yoki korobka sotuvda).",
    ru: "Эта единица не задана у товара (или у этого варианта) или не допускается в этом документе (например, пачка в приходе или коробка в продаже).",
  },
  // Variantga xos birlik qatori (03.12.2026): modificationId shu mahsulotniki emas, yo'q yoki o'chirilgan.
  "errors.catalog.unit_modification_not_found": {
    uz: "Birlik qatoridagi variant topilmadi: u boshqa mahsulotniki yoki o'chirilgan. Shu qatorda boshqa variantni yoki «Barcha variantlar uchun»ni tanlang yoki qatorni olib tashlang.",
    ru: "Вариант в строке единицы не найден: он относится к другому товару или удалён. Выберите в этой строке другой вариант или «Для всех вариантов», либо удалите строку.",
  },
  "errors.catalog.quantity_not_whole": {
    uz: "Bu birlikda faqat butun miqdor kiritiladi (masalan, 1,5 korobka bo'lmaydi).",
    ru: "В этой единице можно указывать только целое количество (например, 1,5 коробки нельзя).",
  },
  "errors.catalog.base_unit_factor": {
    uz: "Asosiy birlikning koeffitsienti 1 bo'lishi kerak.",
    ru: "Коэффициент базовой единицы должен быть равен 1.",
  },
  "errors.catalog.base_unit_in_use": {
    uz: "Qoldig'i yoki hujjatlari bor tovarning asosiy birligini o'zgartirib bo'lmaydi.",
    ru: "Нельзя менять базовую единицу у товара, по которому есть остатки или документы.",
  },
  "errors.catalog.unit_not_found": {
    uz: "Tanlangan birlik topilmadi.",
    ru: "Выбранная единица не найдена.",
  },
  "errors.catalog.unit_duplicate": {
    uz: "Bir birlik bitta variant uchun (yoki barcha variantlar uchun) ikki marta kiritilgan.",
    ru: "Одна единица указана дважды для одного варианта (или для всех вариантов).",
  },
  "errors.catalog.barcode_already_exists": {
    uz: "Bu shtrix-kod boshqa tovar yoki birlikda allaqachon bor.",
    ru: "Этот штрихкод уже используется другим товаром или единицей.",
  },
  // Vazifalar (/tasks): xodimlar o'rtasidagi topshiriqlar.
  "errors.tasks.task_not_found": {
    uz: "Vazifa topilmadi yoki uni ko'rishga huquqingiz yo'q.",
    ru: "Задача не найдена или у вас нет прав на её просмотр.",
  },
  "errors.tasks.task_forbidden": {
    uz: "Bu amal sizga mumkin emas: vazifani faqat mas'ul boshlaydi va bajaradi, beruvchi esa qabul qiladi, qaytaradi yoki bekor qiladi.",
    ru: "Это действие вам недоступно: начинает и выполняет задачу ответственный, а принимает, возвращает или отменяет — постановщик.",
  },
  "errors.tasks.task_transition_not_allowed": {
    uz: "Vazifa holatini bunday o'zgartirib bo'lmaydi — ehtimol uni kimdir allaqachon o'zgartirgan. Vazifa yangilandi, qayta ko'ring.",
    ru: "Так изменить статус нельзя — возможно, его уже кто-то изменил. Задача обновлена, посмотрите ещё раз.",
  },
  "errors.tasks.task_comment_required": {
    uz: "Izoh yozing: qaytarish va bekor qilishda sababi majburiy.",
    ru: "Напишите комментарий: при возврате и отмене причина обязательна.",
  },
  "errors.tasks.task_closed": {
    uz: "Bajarilgan yoki bekor qilingan vazifani tahrirlab bo'lmaydi. Kerak bo'lsa yangi vazifa bering.",
    ru: "Выполненную или отменённую задачу нельзя редактировать. При необходимости поставьте новую.",
  },
  "errors.tasks.task_acceptance_locked": {
    uz: "\"Bajarilgach qabul qilaman\" belgisini faqat Yangi yoki Bajarilmoqda holatida o'zgartirish mumkin.",
    ru: "Отметку «Приму после выполнения» можно менять только в статусах «Новая» или «В работе».",
  },
  "errors.tasks.task_responsible_not_found": {
    uz: "Mas'ul xodim topilmadi: u faol emas yoki bu rolga vazifa berib bo'lmaydi. Boshqa xodimni tanlang.",
    ru: "Ответственный не найден: он неактивен или этой роли нельзя ставить задачи. Выберите другого сотрудника.",
  },
  "errors.tasks.task_participant_not_found": {
    uz: "Ishtirokchilardan biri topilmadi: u faol emas yoki bu rolga vazifa berib bo'lmaydi. Ro'yxatdan olib tashlang.",
    ru: "Один из участников не найден: он неактивен или этой роли нельзя ставить задачи. Уберите его из списка.",
  },
  "errors.tasks.task_participants_invalid": {
    uz: "Ishtirokchilar ro'yxatida xodim ikki marta yoki mas'ulning o'zi bor. Ro'yxatni tuzating.",
    ru: "В списке участников сотрудник указан дважды или указан сам ответственный. Исправьте список.",
  },
  "errors.tasks.task_delete_not_allowed": {
    uz: "Boshlangan vazifani faqat administrator yoki direktor o'chira oladi. Uni bekor qilishingiz mumkin.",
    ru: "Начатую задачу может удалить только администратор или директор. Вы можете её отменить.",
  },
  // To'lov sanasi sotuv kunidan oldin (yangi to'lovda yoki qoralama sanasi oldinga surilganda alohida kunli to'lov oldinda qolsa).
  "errors.sales.payment_before_sale": {
    uz: "To'lov sanasi sotuv sanasidan oldin bo'lishi mumkin emas. To'lov sanasini yoki sotuv sanasini o'zgartiring.",
    ru: "Дата оплаты не может быть раньше даты продажи. Измените дату оплаты или дату продажи.",
  },
  // Sotuvni bekor qilish: uning qarzi keyingi sotuvdagi ortiqcha pul bilan yopilgan (avval o'sha sotuv bekor qilinadi).
  "errors.sales.paid_by_later_sale": {
    uz: "Bu sotuvning qarzi keyingi sotuvdagi ortiqcha pul bilan yopilgan, shuning uchun uni bekor qilib bo'lmaydi. Avval o'sha keyingi sotuvni bekor qiling.",
    ru: "Долг по этой продаже погашен излишком оплаты по более поздней продаже, поэтому её нельзя отменить. Сначала отмените ту, более позднюю продажу.",
  },
  // Yetkazib beruvchiga boshlang'ich qarz: bekor qilish / qayta tiklash.
  "errors.inventory.confirmed_only_cancelable": {
    uz: "Faqat tasdiqlangan hujjatni bekor qilish mumkin. Ro'yxatni yangilang.",
    ru: "Отменить можно только подтверждённый документ. Обновите список.",
  },
  "errors.inventory.cancelled_only_restorable": {
    uz: "Faqat bekor qilingan hujjatni qayta tiklash mumkin. Ro'yxatni yangilang.",
    ru: "Восстановить можно только отменённый документ. Обновите список.",
  },
  "errors.partners.supplier_opening_debt_not_found": {
    uz: "Boshlang'ich qarz topilmadi: u o'chirilgan yoki boshqa yetkazib beruvchiga tegishli. Ro'yxatni yangilang.",
    ru: "Начальный долг не найден: он удалён или относится к другому поставщику. Обновите список.",
  },
  // Telegram bot (nakladnoy va xabarnomalar).
  "errors.integrations.invalid_bot_token": {
    uz: "Telegram bot tokeni noto'g'ri yoki bot yoqilmagan. Sozlamalar → Integratsiya bo'limida tokenni tekshiring.",
    ru: "Токен Telegram-бота неверный или бот не включён. Проверьте токен в разделе Настройки → Интеграции.",
  },
  "errors.integrations.sale_has_no_customer": {
    uz: "Sotuvda mijoz yo'q: mijozsiz (chakana) sotuvga Telegram xabari yuborilmaydi.",
    ru: "В продаже нет клиента: по розничным продажам без клиента сообщения в Telegram не отправляются.",
  },
  // Mijoz obyektlari (qurilish joylari) va obyekt avansi (backend 30.11). name_taken va payment_exceeds_debt — DINAMIK_MATNLAR da.
  "errors.obyekt.not_found": { uz: "Obyekt topilmadi yoki bu mijozniki emas.", ru: "Объект не найден или принадлежит другому клиенту." },
  "errors.obyekt.archived": {
    uz: "Obyekt arxivda: unga yangi sotuv yozib yoki avans qoldirib bo'lmaydi.",
    ru: "Объект в архиве: на него нельзя записать новую продажу или оставить аванс.",
  },
  "errors.obyekt.in_use": {
    uz: "Obyektda sotuv, to'lov yoki avans bor: uni o'chirib bo'lmaydi, arxivga oling.",
    ru: "По объекту есть продажи, платежи или аванс: удалить нельзя, отправьте в архив.",
  },
  "errors.obyekt.customer_required": {
    uz: "Obyekt faqat mijozli sotuvga yoziladi (kompaniya sotuvida obyekt bo'lmaydi).",
    ru: "Объект указывается только в продаже с клиентом (у продажи компании объекта нет).",
  },
  "errors.obyekt.required": {
    uz: "Bu mijozning obyektlari bor: sotuvni tasdiqlashdan oldin obyektni tanlang.",
    ru: "У клиента есть объекты: выберите объект перед подтверждением продажи.",
  },
  "errors.obyekt.payment_only": { uz: "Obyekt faqat mijoz to'lovida ko'rsatiladi.", ru: "Объект указывается только в платеже клиента." },
  "errors.obyekt.sale_mismatch": { uz: "Tanlangan sotuv boshqa obyektniki.", ru: "Выбранная продажа относится к другому объекту." },
  "errors.obyekt.excess_needs_obyekt": { uz: "Ortiqcha pul uchun avval obyektni tanlang.", ru: "Для остатка сначала выберите объект." },
  "errors.obyekt.excess_invalid": {
    uz: "Ortiqcha pulni o'tkazish noto'g'ri: obyekt takrorlanmoqda, to'lov obyektiga qaytmoqda yoki zanjir juda uzun (ko'pi bilan 4 ta).",
    ru: "Неверный перенос остатка: объект повторяется, возвращается к объекту платежа или цепочка слишком длинная (не более 4).",
  },
  "errors.obyekt.advance_needs_obyekt": {
    uz: "Obyektsiz qarz uchun avans saqlab bo'lmaydi: ortiqcha pulni boshqa obyektga o'tkazing.",
    ru: "Для долга без объекта аванс хранить нельзя: переведите остаток на другой объект.",
  },
  "errors.obyekt.has_advance": {
    uz: "Obyektda avans bor: uni arxivga olib yoki o'chirib bo'lmaydi.",
    ru: "На объекте есть аванс: его нельзя архивировать или удалить.",
  },
};

// Nakladnoy PDF va xabar yuborish faqat tasdiqlangan sotuv uchun; bu kodlar boshqa so'rovlarda (masalan, to'lov)
// avvalgidek backend matni bilan ko'rsatiladi, shuning uchun faqat nakladnoy/notify manzillarida almashtiriladi.
const NAKLADNOY_MATNLARI: Record<string, KodMatni> = {
  // Qo'lda savdo kursi (04.12): faqat ADMIN/DIREKTOR; savdoda dollar bo'lmasa kurs kerak emas.
  "errors.sales.rate_not_allowed": {
    uz: "Savdo kursini faqat administrator yoki direktor o'zgartira oladi.",
    ru: "Курс продажи может менять только администратор или директор.",
  },
  "errors.sales.rate_needs_dollars": {
    uz: "Savdoda dollar yo'q — qo'lda kurs kerak emas. Kursni olib tashlang yoki savdo valyutasini dollarga o'tkazing.",
    ru: "В продаже нет долларов — курс вручную не нужен. Уберите курс или переключите валюту продажи на доллар.",
  },
  "errors.sales.only_confirmed_sale_payable": {
    uz: "Nakladnoy va Telegram xabari faqat tasdiqlangan sotuv uchun mavjud. Avval sotuvni tasdiqlang.",
    ru: "Накладная и сообщение в Telegram доступны только для подтверждённой продажи. Сначала подтвердите продажу.",
  },
  "errors.sales.sale_not_found": {
    uz: "Sotuv topilmadi.",
    ru: "Продажа не найдена.",
  },
};

// Sotuvni bekor qilishda hisobdan yechilgan pul qaytadi; hisobga yozilgan pul esa ishlatilgan bo'lsa bekor qilib bo'lmaydi.
// Mijoz avansini bekor qilish: avans hisobga tushgan pul kassada (hisobdan to'lov bilan) sarflangan.
const AVANS_BEKOR_SARFLANGAN: KodMatni = {
  uz: "Avansni bekor qilib bo'lmaydi: mijoz hisobidagi bu pul kassada allaqachon sarflangan.",
  ru: "Аванс нельзя отменить: эти деньги со счёта клиента уже потрачены в кассе.",
};

// Kirimni bekor qilish: kirim tovari yetkazib beruvchiga qaytarishda (yoki keyingi hujjatda) turibdi — avval o'sha hujjat bekor qilinadi.
const KIRIM_BEKOR_SARFLANGAN: KodMatni = {
  uz: "Kirimni bekor qilib bo'lmaydi: uning tovari keyingi hujjatda ishlatilgan (masalan, yetkazib beruvchiga qaytarilgan yoki sotilgan). Avval o'sha hujjatni (yetkazib beruvchiga qaytarishni) bekor qiling.",
  ru: "Приход нельзя отменить: его товар уже использован в другом документе (например, возвращён поставщику или продан). Сначала отмените тот документ (возврат поставщику).",
};

const MIJOZ_HALI_YOZMAGAN: KodMatni = {
  uz: "Bu mijoz hali bot yoki do'kon Telegram akkauntiga yozmagan — Telegram'da birinchi xabarni mijoz yozishi kerak.",
  ru: "Клиент ещё не писал боту или в Telegram-аккаунт магазина — первым в Telegram должен написать клиент.",
};

const BEKOR_QILISH_MATNI: KodMatni = {
  uz: "Sotuvni bekor qilib bo'lmaydi: sotuvda hisobga yozilgan pul mijoz tomonidan allaqachon ishlatib bo'lingan.",
  ru: "Продажу нельзя отменить: деньги, записанные на счёт клиента по этой продаже, уже использованы.",
};

// ── Hujjat sanasi va davrni yopish ──────────────────────────────────────────────────────────────────

/** Tasdiqlashda "Davom etasizmi?" deb so'raladigan ogohlantirish (409): `confirmWarnings: true` bilan qayta yuboriladi. */
export const OGOHLANTIRISH_KODI = "errors.inventory.before_stock_take";
/** O'tgan sanadagi inventarizatsiya: tovar shu sanadan keyin harakat qilgan — "Davom etasizmi?" (confirmWarnings bilan o'tadi). */
export const KEYINGI_HARAKAT_KODI = "errors.inventory.movements_after_stock_take";
/** Shu tovar keyinroq sanada qayta sanalgan — xato (confirmWarnings o'tkazmaydi): tasdiqlash, tahrir va bekor qilishda. */
export const KEYINGI_INVENTARIZATSIYA_KODI = "errors.inventory.later_stock_take";

/** Mijoz to'lovi obyekt qarzidan oshdi va ortiqcha pul tanlovi (excess) yo'q yoki zanjir yetmadi: kassirga KEEP/MOVE taklif qilinadi. */
export const OBYEKT_QARZDAN_OSHDI_KODI = "errors.obyekt.payment_exceeds_debt";
/** Mijozning faol obyekti bor, sotuvda obyekt tanlanmagan (tasdiqlashda). */
export const OBYEKT_TANLANMAGAN_KODI = "errors.obyekt.required";
/** Barcha obyekt xatolari shu prefiks bilan boshlanadi (forma maydoni qoidalari uchun). */
export const OBYEKT_XATO_PREFIKSI = "errors.obyekt.";

type Obyekt = Record<string, unknown>;

function obyekt(qiymat: unknown): Obyekt | null {
  return qiymat && typeof qiymat === "object" && !Array.isArray(qiymat) ? (qiymat as Obyekt) : null;
}

const TAFSILOT_KONTEYNERLARI = ["details", "data", "meta", "params", "args", "context", "message"];

/** Xato javobidagi qo'shimcha maydon (`closedUntil`, `shortage`, `transfers`...): javob ildizida yoki `details`/`data`/`meta` kabi ichki obyektda. */
export function xatoMaydoni(tafsilot: unknown, kalit: string): unknown {
  const asosiy = obyekt(tafsilot);
  if (!asosiy) return undefined;
  const nomzodlar = [asosiy, ...TAFSILOT_KONTEYNERLARI.map((nom) => obyekt(asosiy[nom]))];
  for (const nomzod of nomzodlar) {
    const qiymat = nomzod?.[kalit];
    if (qiymat !== undefined && qiymat !== null && qiymat !== "") return qiymat;
  }
  return undefined;
}

/** Xato javobidan kod: `code` maydoni, bo'lmasa "errors." bilan boshlangan `message`. */
/** Ishlab chiqarish xatolarida `message` foydalanuvchi tilida keladi: shu ko'rsatiladi, kod esa faqat tarmoqlash uchun. */
export function serverMatniUstunmi(kod: unknown, xabar: unknown): boolean {
  return typeof kod === "string" && kod.startsWith("errors.production.") && typeof xabar === "string" && xabar.trim() !== "" && !xabar.startsWith("errors.");
}

export function xatoKodi(tafsilot: unknown): string | undefined {
  const asosiy = obyekt(tafsilot);
  if (!asosiy) return undefined;
  if (typeof asosiy.code === "string" && asosiy.code) return asosiy.code;
  return typeof asosiy.message === "string" && asosiy.message.startsWith("errors.") ? asosiy.message : undefined;
}

function matnTil(matn: KodMatni, til: Til) {
  return matn[til];
}

function soniMatni(qiymat: unknown): string {
  const son = Number(qiymat);
  if (qiymat === undefined || qiymat === null || qiymat === "" || !Number.isFinite(son)) return "";
  return son.toLocaleString("uz-UZ", { maximumFractionDigits: 3 });
}

/**
 * 400 errors.obyekt.payment_exceeds_debt parametrlari (javob ildizida): `debt` — zanjir ko'pi bilan qabul qiladigan summa (to'lov
 * valyutasida), `obyektName` — oxirgi yetib borgan obyekt (obyektId null bo'lsa backend o'zbekcha "Obyektsiz" yuboradi). Boshqa xatoda null.
 */
export function obyektQarzdanOshdi(tafsilot: unknown): { debt: number; currency: "UZS" | "USD"; obyektId: string | null; obyektName: string } | null {
  if (xatoKodi(tafsilot) !== OBYEKT_QARZDAN_OSHDI_KODI) return null;
  const debt = Number(xatoMaydoni(tafsilot, "debt") ?? 0);
  const valyuta = String(xatoMaydoni(tafsilot, "currency") ?? "").toUpperCase();
  const obyektId = xatoMaydoni(tafsilot, "obyektId");
  return {
    debt: Number.isFinite(debt) ? debt : 0,
    currency: valyuta === "USD" ? "USD" : "UZS",
    obyektId: typeof obyektId === "string" ? obyektId : null,
    obyektName: typeof obyektId === "string" ? String(xatoMaydoni(tafsilot, "obyektName") ?? "") : "",
  };
}

function obyektPulMatni(til: Til, summa: unknown, valyuta: unknown): string {
  const son = soniMatni(summa);
  if (!son) return "";
  return String(valyuta ?? "").toUpperCase() === "USD" ? `$${son}` : `${son} ${til === "ru" ? "сум" : "so'm"}`;
}

function royxatMatni(qiymat: unknown, chegara = 5): string {
  const elementlar = (Array.isArray(qiymat) ? qiymat : [])
    .map((element) => (typeof element === "string" || typeof element === "number" ? String(element) : ""))
    .filter(Boolean);
  if (elementlar.length === 0) return "";
  const korinadigan = elementlar.slice(0, chegara).join(", ");
  return elementlar.length > chegara ? `${korinadigan} (+${elementlar.length - chegara})` : korinadigan;
}

// Backend `movements[].type` — ombor yozuvi manbai (purchase, sale, return, supplier_return, write_off, transfer, stock_take, production_*,
// opening — boshlang'ich qoldiq hujjati yoki mahsulot yaratilgandagi boshlang'ich qoldiq). Noma'lum tur oddiy matn bo'lib qoladi.
const HARAKAT_TURLARI: Array<[RegExp, KodMatni]> = [
  [/OPENING/i, { uz: "boshlang'ich qoldiq", ru: "начальный остаток" }],
  [/SUPPLIER_RETURN/i, { uz: "yetkazib beruvchiga qaytarish", ru: "возврат поставщику" }],
  [/RETURN/i, { uz: "qaytarish", ru: "возврат" }],
  [/PRODUCTION/i, { uz: "ishlab chiqarish", ru: "производство" }],
  [/SALE/i, { uz: "sotuv", ru: "продажа" }],
  [/PURCHASE|RECEIPT/i, { uz: "kirim", ru: "приход" }],
  [/WRITE/i, { uz: "chiqim", ru: "списание" }],
  [/TRANSFER/i, { uz: "ko'chirma", ru: "перемещение" }],
  [/STOCK/i, { uz: "inventarizatsiya", ru: "инвентаризация" }],
];

/** Bitta harakat: "kirim 23.11.2026 (44)" — xato matni va tahrir oynasidagi ro'yxat uchun. */
export function harakatMatni(harakat: unknown, til: Til): string {
  const element = obyekt(harakat);
  if (!element) return "";
  const turi = typeof element.type === "string" ? element.type : "";
  const nomi = HARAKAT_TURLARI.find(([regex]) => regex.test(turi))?.[1][til] ?? turi.toLowerCase();
  const sana = kunMatni(typeof element.date === "string" ? element.date : undefined);
  const miqdor = soniMatni(element.quantity);
  return [nomi, sana, miqdor && `(${miqdor})`].filter(Boolean).join(" ");
}

type DinamikMatn = (til: Til, tafsilot: unknown) => string;

// Javobdagi maydonlarga qarab yig'iladigan matnlar (maydon kelmasa ham jumla tushunarli bo'lib qoladi).
const DINAMIK_MATNLAR: Record<string, DinamikMatn> = {
  "errors.obyekt.name_taken": (til, tafsilot) => {
    const nom = String(xatoMaydoni(tafsilot, "name") ?? "").trim();
    return til === "ru"
      ? `У клиента уже есть объект${nom ? ` «${nom}»` : " с таким названием"} (если он в архиве, восстановите его).`
      : `Bu mijozda${nom ? ` «${nom}» nomli` : " shu nomli"} obyekt bor (arxivda bo'lsa, uni qayta tiklang).`;
  },
  "errors.obyekt.payment_exceeds_debt": (til, tafsilot) => {
    const oshdi = obyektQarzdanOshdi(tafsilot);
    const nom = oshdi?.obyektId ? oshdi.obyektName : til === "ru" ? "Без объекта" : "Obyektsiz";
    const pul = obyektPulMatni(til, xatoMaydoni(tafsilot, "debt"), xatoMaydoni(tafsilot, "currency"));
    if (oshdi && oshdi.debt <= 0) {
      return til === "ru"
        ? `У объекта${nom ? ` «${nom}»` : ""} нет открытого долга: оставьте деньги авансом на этом объекте или переведите на другой объект.`
        : `Obyektda${nom ? ` («${nom}»)` : ""} ochiq qarz yo'q: pulni shu obyektda avans qilib qoldiring yoki boshqa obyektga o'tkazing.`;
    }
    return til === "ru"
      ? `Платёж больше долга объекта${nom ? ` «${nom}»` : ""}${pul ? `: можно внести не более ${pul}` : ""}. Остаток оставьте авансом на этом объекте или переведите на другой объект.`
      : `To'lov obyekt qarzidan oshib ketdi${nom ? ` («${nom}»)` : ""}${pul ? `: ko'pi bilan ${pul} to'lash mumkin` : ""}. Ortiqchasini shu obyektda avans qilib qoldiring yoki boshqa obyektga o'tkazing.`;
  },
  "errors.document.date_in_future": (til) =>
    matnTil(
      {
        uz: "Sana bugundan keyin bo'lishi mumkin emas. Bugungi yoki o'tgan sanani tanlang.",
        ru: "Дата не может быть позже сегодняшней. Выберите сегодняшнюю или прошедшую дату.",
      },
      til
    ),
  // Bir valyutali rejimda boshqa valyutadagi yozuv (savdo, to'lov, narx, kirim, kassa, boshlang'ich qarz...): javobda `mode` va `allowed`.
  "errors.currency.not_allowed": (til, tafsilot) => {
    const rejim = String(xatoMaydoni(tafsilot, "mode") ?? "").toUpperCase();
    const ruxsat = xatoMaydoni(tafsilot, "allowed");
    const ruxsatlar = (Array.isArray(ruxsat) ? ruxsat : [ruxsat]).map((qiymat) => String(qiymat ?? "").toUpperCase());
    const valyuta = rejim === "USD_ONLY" || (rejim !== "UZS_ONLY" && ruxsatlar.includes("USD") && !ruxsatlar.includes("UZS"))
      ? "USD"
      : rejim === "UZS_ONLY" || (ruxsatlar.includes("UZS") && !ruxsatlar.includes("USD"))
        ? "UZS"
        : null;
    if (til === "ru") {
      if (valyuta === "USD") return "Магазин работает только в долларах (Настройки → Валюта: «Только доллар»). Запись в сумах не принимается — укажите сумму в долларах.";
      if (valyuta === "UZS") return "Магазин работает только в сумах (Настройки → Валюта: «Только сум»). Запись в долларах не принимается — укажите сумму в сумах.";
      return "Эта валюта не разрешена в текущем валютном режиме магазина (Настройки → Валюта).";
    }
    if (valyuta === "USD") return "Do'kon faqat dollarda ishlaydi (Sozlamalar → Valyuta: «Faqat dollar»). So'mdagi yozuv qabul qilinmaydi — summani dollarda kiriting.";
    if (valyuta === "UZS") return "Do'kon faqat so'mda ishlaydi (Sozlamalar → Valyuta: «Faqat so'm»). Dollardagi yozuv qabul qilinmaydi — summani so'mda kiriting.";
    return "Bu valyuta do'konning joriy valyuta rejimida ruxsat etilmagan (Sozlamalar → Valyuta).";
  },
  "errors.document.period_closed": (til, tafsilot) => {
    const kun = kunMatni(String(xatoMaydoni(tafsilot, "closedUntil") ?? ""));
    return til === "ru"
      ? `Период закрыт${kun ? ` до ${kun} включительно` : ""}: документы за эти даты нельзя создавать, менять, проводить или отменять. Выберите более позднюю дату или попросите директора открыть период.`
      : `Davr yopilgan${kun ? `: ${kun} (shu kun ham) va undan oldingi sanalar` : ""}. Bu sanadagi hujjatni yaratib, o'zgartirib, tasdiqlab yoki bekor qilib bo'lmaydi. Keyingi sanani tanlang yoki direktordan davrni ochishni so'rang.`;
  },
  "errors.document.transfers_in_transit": (til, tafsilot) => {
    const royxat = royxatMatni(xatoMaydoni(tafsilot, "transfers"));
    return til === "ru"
      ? `В этом периоде есть перемещения в пути${royxat ? `: ${royxat}` : ""}. Сначала примите их, затем закройте период.`
      : `Shu davrda yo'lda turgan ko'chirmalar bor${royxat ? `: ${royxat}` : ""}. Avval ularni qabul qiling, keyin davrni yoping.`;
  },
  "errors.inventory.negative_stock_after": (til, tafsilot) => {
    const kun = kunMatni(String(xatoMaydoni(tafsilot, "date") ?? ""));
    const yetishmaydi = soniMatni(xatoMaydoni(tafsilot, "shortage"));
    return til === "ru"
      ? `Из-за этого документа остаток на складе уйдёт в минус${kun ? ` ${kun}` : " в одном из следующих дней"}${yetishmaydi ? ` (не хватает: ${yetishmaydi})` : ""}. Измените дату или количество.`
      : `Bu hujjat tufayli ombor qoldig'i${kun ? ` ${kun} kuni` : " keyingi kunda"} minusga tushadi${yetishmaydi ? ` (yetishmaydi: ${yetishmaydi})` : ""}. Sanani yoki miqdorni o'zgartiring.`;
  },
  // Smenani yopishda: "{name} {percent}%" — izoh yozdirib qayta yuboriladi.
  "errors.production.comment_required": (til, tafsilot) => {
    const nom = String(xatoMaydoni(tafsilot, "name") ?? "");
    const foiz = String(xatoMaydoni(tafsilot, "percent") ?? "");
    const qism = [nom, foiz ? `${foiz}%` : ""].filter(Boolean).join(" ");
    return til === "ru"
      ? `Отклонение от нормы${qism ? `: ${qism}` : ""}. Напишите комментарий и закройте смену снова.`
      : `Normadan chetlanish${qism ? `: ${qism}` : ""}. Izoh yozing va smenani qayta yoping.`;
  },
  "errors.finance.negative_cash_after": (til, tafsilot) => {
    const kun = kunMatni(String(xatoMaydoni(tafsilot, "date") ?? ""));
    const yetishmaydi = soniMatni(xatoMaydoni(tafsilot, "shortage"));
    return til === "ru"
      ? `Из-за этого расхода касса в сумах уйдёт в минус${kun ? ` ${kun}` : " в одном из следующих дней"}${yetishmaydi ? ` (не хватает: ${yetishmaydi} сум)` : ""}. Измените дату или сумму.`
      : `Bu chiqim tufayli so'm kassasi${kun ? ` ${kun} kuni` : " keyingi kunda"} minusga tushadi${yetishmaydi ? ` (yetishmaydi: ${yetishmaydi} so'm)` : ""}. Sanani yoki summani o'zgartiring.`;
  },
  // Endi xato emas, savol: "Ha" bo'lsa so'rov confirmWarnings: true bilan qayta yuboriladi (api/hujjatOgohlantirishi).
  [KEYINGI_HARAKAT_KODI]: (til, tafsilot) => {
    const harakatlar = xatoMaydoni(tafsilot, "movements");
    const royxat = royxatMatni(
      (Array.isArray(harakatlar) ? harakatlar : []).map((harakat) => harakatMatni(harakat, til)),
      5
    );
    return til === "ru"
      ? `После даты инвентаризации по этим товарам были движения${royxat ? `: ${royxat}` : ""}. Продолжить?`
      : `Inventarizatsiya sanasidan keyin shu tovarlar bo'yicha harakatlar bo'lgan${royxat ? `: ${royxat}` : ""}. Davom etasizmi?`;
  },
  // Boshlang'ich qoldiq hujjatida kamomad bo'lmaydi: tasdiq (va revise) rad etiladi, hech narsa yozilmaydi.
  "errors.inventory.opening_stock_take_shortage": (til, tafsilot) => {
    const mahsulotlar = String(xatoMaydoni(tafsilot, "products") ?? "").trim();
    const soni = Number(xatoMaydoni(tafsilot, "count"));
    const qavs = mahsulotlar ? ` (${mahsulotlar})` : "";
    if (til === "ru") {
      // Родительный падеж после «у»: 1, 21, 31… товара; остальные — товаров.
      const tovar = soni % 10 === 1 && soni % 100 !== 11 ? "товара" : "товаров";
      return `В начальном остатке не может быть недостачи: ${Number.isFinite(soni) && soni > 0 ? `у ${soni} ${tovar}` : "у части товаров"} посчитано меньше системного остатка${qavs}. Исправьте строки или снимите признак «Начальный остаток».`;
    }
    return `Boshlang'ich qoldiqda kamomad bo'lmaydi: ${Number.isFinite(soni) && soni > 0 ? `${soni} ta mahsulotda` : "ba'zi mahsulotlarda"} sanalgan miqdor tizim qoldig'idan kam${qavs}. Qatorlarni tuzating yoki «Boshlang'ich qoldiq» belgisini olib tashlang.`;
  },
  [KEYINGI_INVENTARIZATSIYA_KODI]: (til, tafsilot) => {
    const raqam = String(xatoMaydoni(tafsilot, "stockTakeNumber") ?? "").trim();
    const kun = kunMatni(String(xatoMaydoni(tafsilot, "stockTakeDate") ?? ""));
    if (til === "ru") {
      return `Этот товар пересчитан${kun ? ` ${kun}` : " позже"}${raqam ? ` в инвентаризации ${raqam}` : " в другой инвентаризации"}. Проведите пересчёт датой после неё.`;
    }
    return `Bu tovar${kun ? ` ${kun} sanasida` : " keyinroq"}${raqam ? ` ${raqam} inventarizatsiyada` : " boshqa inventarizatsiyada"} qayta sanalgan. Shu sanadan keyingi sana bilan sanang.`;
  },
  [OGOHLANTIRISH_KODI]: (til, tafsilot) => {
    const raqam = String(xatoMaydoni(tafsilot, "stockTakeNumber") ?? "");
    const kun = kunMatni(String(xatoMaydoni(tafsilot, "stockTakeDate") ?? ""));
    const qavs = [raqam, kun].filter(Boolean).join(", ");
    return til === "ru"
      ? `Дата документа раньше подтверждённой инвентаризации${qavs ? ` (${qavs})` : ""}. Это может повлиять на остатки.`
      : `Hujjat sanasi tasdiqlangan inventarizatsiyadan${qavs ? ` (${qavs})` : ""} oldingi sanada. Bu qoldiqlarga ta'sir qilishi mumkin.`;
  },
};

/**
 * Xato kodi tushunarli matnga; kod noma'lum bo'lsa `null`. `url` — so'rov manzili (sotuvni bekor qilish alohida matn oladi).
 * `tafsilot` — xato javobining tanasi: sana/yetishmovchilik kabi maydonlar matnga qo'shiladi.
 */
export function xatoKodiMatni(kod: unknown, url: string | undefined, til: string, tafsilot?: unknown): string | null {
  if (typeof kod !== "string") return null;
  const tilKodi: Til = til === "ru" ? "ru" : "uz";
  if (kod === "errors.wallet.insufficient_balance" && /\/sales\/[^/?]+\/cancel/.test(url ?? "")) {
    return BEKOR_QILISH_MATNI[tilKodi];
  }
  if (kod === "errors.wallet.insufficient_balance" && /\/partners\/customers\/[^/?]+\/opening-credits\/[^/?]+\/cancel/.test(url ?? "")) {
    return AVANS_BEKOR_SARFLANGAN[tilKodi];
  }
  if (kod === "errors.inventory.stock_already_consumed" && /\/inventory\/purchases\/[^/?]+\/cancel/.test(url ?? "")) {
    return KIRIM_BEKOR_SARFLANGAN[tilKodi];
  }
  // Mijoz kartasidan yozish (partner route): suhbat yo'q — mijoz hali bot yoki do'kon akkauntiga yozmagan, bot birinchi yoza olmaydi.
  if (kod === "errors.crm.chat_thread_not_found" && /\/crm\/partners\/[^/?]+\/chat\/messages/.test(url ?? "")) {
    return MIJOZ_HALI_YOZMAGAN[tilKodi];
  }
  if (NAKLADNOY_MATNLARI[kod] && /\/sales\/[^/?]+\/(?:notify|nakladnoy\.pdf)/.test(url ?? "")) {
    return NAKLADNOY_MATNLARI[kod][tilKodi];
  }
  const dinamik = DINAMIK_MATNLAR[kod];
  if (dinamik) return dinamik(tilKodi, tafsilot);
  return MATNLAR[kod]?.[tilKodi] ?? MATNLAR[prefiksiBoshqaKod(kod)]?.[tilKodi] ?? null;
}

// Backend bu kodlarni turli prefiks bilan yozishi mumkin ("currency_mode_off", "errors.sales.currency_rate_missing"): oxirgi qismi bo'yicha topiladi.
const OXIRGI_QISM_KODLARI: Record<string, string> = {
  mode_off: "errors.currency.mode_off",
  currency_mode_off: "errors.currency.mode_off",
  rate_missing: "errors.currency.rate_missing",
  currency_not_allowed: "errors.currency.not_allowed",
  currency_rate_missing: "errors.currency.rate_missing",
  paid_by_later_sale: "errors.sales.paid_by_later_sale",
};

function prefiksiBoshqaKod(kod: string): string {
  return OXIRGI_QISM_KODLARI[kod.slice(kod.lastIndexOf(".") + 1)] ?? kod;
}

/** Xato kodining asosiy ko'rinishi: prefiksi boshqacha yozilgan valyuta va bekor qilish kodlari ("currency_rate_missing") ham tanlanadi. */
export function asosiyXatoKodi(kod: string | null | undefined): string | null {
  return typeof kod === "string" ? prefiksiBoshqaKod(kod) : null;
}
