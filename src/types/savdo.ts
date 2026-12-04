import type { NegativeStockWarning } from "@/lib/negativeStock";
import type { OutletStatus, SfaPaymentIntent } from "./sfa";
export type SotuvHolati = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type SotuvTuri = "QUICK" | "CLIENT";
// Savdo narx turi (Sozlamalar → Sotuv: qaysilari yoqilgan bo'lsa shular ishlatiladi; o'chirilgan tur yuborilsa backend rad etadi).
export type SotuvNarxTuri = "COST" | "RETAIL" | "WHOLESALE";
// BALANCE — mijoz hisobidan to'lov (faqat mijozli savdoda; kassa yashigiga tushmaydi).
export type TolovTuri = "CASH" | "CARD" | "BANK" | "DEBT" | "BALANCE";
export type YetkazishHolati = "PENDING" | "DISPATCHED" | "DELIVERED" | "CANCELLED";
export type SotuvManbasi = "MANUAL" | "TELEGRAM_AGENT" | "FIELD_AGENT";

export type YetkazishMalumoti = {
  id: string;
  source?: SotuvManbasi | null;
  agentId?: string | null;
  paymentIntent?: SfaPaymentIntent | null;
  saleId?: string;
  recipientName?: string | null;
  recipientPhone?: string | null;
  address?: string | null;
  courierName?: string | null;
  cost?: number | string | null;
  scheduledAt?: string | null;
  note?: string | null;
  status: YetkazishHolati;
  createdAt?: string;
  updatedAt?: string;
};

export type YetkazishPayload = {
  recipientName?: string;
  recipientPhone?: string;
  address?: string;
  courierName?: string;
  cost?: number;
  scheduledAt?: string;
  note?: string;
};
export type SaleAuditLog = { id: string; action: "CREATE"|"UPDATE"|"DELETE"; actor?: NomliMalumot|null; user?: NomliMalumot|null; diff?: Record<string,unknown>|null; createdAt:string };
// Backend qaytarish sabablari (CreateReturnDto.reason).
export type QaytarishSababi = "CUSTOMER_CHANGED_MIND" | "NOT_SUITABLE" | "DEFECT" | "WRONG" | "OTHER";

export type QaytarishToloviniQaytarishUsuli = "CASH" | "CARD" | "BALANCE" | "NONE";
export type DraftStatus = "draft" | "waiting" | "editing" | "paid" | "cancelled";

export type NomliMalumot = {
  id: string;
  name?: string;
  fullName?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  address?: string;
  // Xodim roli (GET /accounts/users).
  role?: string | null;
  companyId?: string | null;
  company?: NomliMalumot | null;
  partner?: { id: string } | null;
  // Mijoz hisobi (oldindan to'langan pul) va uning valyutasi (valyuta rejimida USD).
  balance?: number | string | null;
  balanceCurrency?: string | null;
};

export type SotuvMahsuloti = {
  wentNegative?: boolean;
  costEstimated?: boolean;
  id?: string;
  saleItemId?: string;
  modificationId: string;
  quantity: number | string;
  price: number | string;
  discount?: number | string;
  total?: number | string;
  // Qator valyutasi (UZS/USD): price, discount va total shu valyutada. Berilmasa — sotuv valyutasi.
  currency?: string | null;
  // Qator narx turi (chakana/ulgurji/tannarx); eski qatorlarda bo'lmasligi mumkin.
  priceType?: SotuvNarxTuri | null;
  // Katalogdagi narx (qo'lda yozilgan narx bilan solishtirish uchun) va chegirma foizi (hisobot uchun; summa `discount`da).
  catalogPrice?: number | string | null;
  discountPercent?: number | string | null;
  // Qo'shimcha birlikda sotilgan qator (pochka): `quantity`/`price` asosiy birlikda, kiritilgan son va narx esa shu yerda.
  unitId?: string | null;
  unitName?: string | null;
  baseUnitName?: string | null;
  unitQuantity?: number | string | null;
  unitPrice?: number | string | null;
  factorSnapshot?: number | string | null;
  modification?: {
    id: string;
    name?: string;
    product?: NomliMalumot;
  };
};

export type DraftSaleItem = {
  productId?: string;
  productName: string;
  barcode?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
  stockAvailable: number;
};

export type SotuvTolovi = {
  id?: string;
  paymentType: TolovTuri;
  amount: number | string;
  // To'lov valyutasi: amount shu valyutada. Berilmasa — sotuv valyutasi. Qaytim doim so'mda beriladi.
  currency?: string | null;
  // Shu to'lovning sotuv valyutasidagi qiymati va hisoblangan kurs (backend saqlaydi, javobda keladi).
  settledAmount?: number | string | null;
  rate?: number | string | null;
  createdAt?: string;
  paidAt?: string;
  date?: string;
  // To'lovga kassir yozgan izoh (qachon, kimdan, nima uchun); bo'lmasa yo'q.
  note?: string | null;
  // Shu to'lovdan mijozga berilgan qaytim (so'mda; sotuvni tasdiqlashda berilgani oxirgi naqd qatorda turadi) va mijoz hisobiga o'tgan pul.
  changeAmount?: number | string | null;
  keptAmount?: number | string | null;
  // Mijoz hisobidagi pul qarzni o'zi yopgan to'lov (`paymentType: "BALANCE"`, `fromAccount: true`) va kassadagi "Mijoz hisobini
  // to'ldirish" yopgan bo'lsa — o'sha kassa hujjatining id'si.
  fromAccount?: boolean | null;
  // `fromAccount` bilan birga true — pul mijoz hisobidan emas, savdo obyektining avansidan olingan.
  fromObyektAdvance?: boolean | null;
  cashOperationId?: string | null;
};

// Tasdiqlangan sotuvga to'lov qo'shish (POST /sales/:id/payments). Qarzdan ortiq NAQD to'lovda ortgan pul qaytim bo'ladi (so'mda, so'm kassasidan
// REFUND), `keepExcess: true` bo'lsa esa mijoz hisobiga o'tadi (mijozsiz sotuvda 400). `roundChange` — dollar qatnashsa qaytimni mingtagacha
// yaxlitlash (standart true).
export type TolovQoshishMalumoti = Pick<SotuvTolovi, "paymentType" | "amount" | "currency" | "rate" | "date" | "note"> & {
  roundChange?: boolean;
  keepExcess?: boolean;
  // "Summa juda kichik. Valyuta to'g'rimi?" (400 suspicious_currency) tasdiqlangach xuddi shu so'rov `force: true` bilan qayta yuboriladi.
  force?: boolean;
};

export type Sotuv = {
  warnings?: NegativeStockWarning[];
  id: string;
  // Tugash sanasi (YYYY-MM-DD) yoki null. Eski sotuvlarda izohdagi "Tugash sanasi: …" qatoridan ko'chirilgan.
  dueDate?: string | null;
  // Tovarsiz boshlang'ich qarz: qarzdorlikda qatnashadi, savdo aylanmasi va foydaga kirmaydi.
  isOpeningDebt?: boolean;
  // Sotuv valyutasi: jami, qarz va foyda shu valyutada (UZS/USD). Berilmasa — so'm.
  currency?: string | null;
  // Savdo kursi (1 $ necha so'm): backend tasdiqlashda kunlik kursdan yozadi, keyin o'zgarmaydi; qoralamada null.
  rate?: number | string | null;
  // Qo'lda kurs (ADMIN/DIREKTOR, 04.12): matn ("12850") yoki null; exchangeRateManual = true bo'lsa tasdiqlashda kunlik kurs o'rniga shu.
  exchangeRate?: string | number | null;
  exchangeRateManual?: boolean;
  number?: string;
  documentNumber?: string;
  docNumber?: string;
  warehouseId?: string;
  customerId?: string;
  clientCompanyId?: string;
  // Mijoz obyekti (qurilish joyi): qarz shu obyekt bo'yicha yuritiladi. Obyektli savdoda `keepExcess` ortiqcha pulni obyekt avansiga qo'yadi.
  obyektId?: string | null;
  obyekt?: import("./obyekt").ObyektQisqa | null;
  responsibleId?: string;
  // Sotuvni yaratgan xodim: backend odatda shuni qaytaradi, ismi /accounts/users ro'yxatidan olinadi.
  cashierId?: string | null;
  saleType?: SotuvTuri;
  status?: SotuvHolati | string;
  note?: string;
  total?: number | string;
  totalAmount?: number | string;
  // Sotuv summasi valyutalar bo'yicha (aralash sotuvda): { UZS: "15000", USD: "2" }.
  totalsByCurrency?: Record<string, number | string> | null;
  // Qator chegirmalari + chek chegirmasi (sotuv valyutasida).
  discountAmount?: number | string;
  // Butun chekdan olingan qat'iy chegirma (`receiptDiscountCurrency`da, bo'lmasa sotuv valyutasida).
  receiptDiscount?: number | string | null;
  receiptDiscountCurrency?: string | null;
  paidAmount?: number | string;
  debtAmount?: number | string;
  // `keepExcess` bilan ortiqcha pulning mijoz hisobiga yozilgan qismi (sotuv valyutasida).
  excessToBalance?: number | string | null;
  // Ortiqcha pulning mijozning eski qarzini yopishga ketgan qismi (sotuv valyutasida).
  excessToDebt?: number | string | null;
  createdAt?: string;
  date?: string;
  updatedAt?: string;
  confirmedAt?: string;
  cancelledAt?: string;
  // POST /sales/:id/cancel { reason } da yozilgan sabab (yuborilmasa yoki sotuv tiklansa null).
  cancelReason?: string | null;
  warehouse?: NomliMalumot;
  customer?: NomliMalumot;
  clientCompany?: NomliMalumot;
  // Donalik savdo: kassir yozgan mijoz ismi/telefoni (oddiy matn; mijoz bazasiga yozilmaydi, qarz yuritilmaydi). Yo'q bo'lsa null.
  walkInCustomerName?: string | null;
  walkInCustomerPhone?: string | null;
  responsible?: NomliMalumot;
  items?: SotuvMahsuloti[];
  payments?: SotuvTolovi[];
};

export type DraftSale = {
  id: string;
  draftNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  items: DraftSaleItem[];
  totalAmount: number;
  discountAmount: number;
  finalAmount: number;
  // Jami summalar valyutasi (sotuv valyutasi; berilmasa — so'm).
  currency?: string | null;
  status: DraftStatus;
  note?: string;
  responsibleUserId?: string;
  responsibleUserName: string;
  createdAt?: string;
  updatedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
};

export type SotuvYaratishMalumoti = {
  // Hujjat sanasi (kun, YYYY-MM-DD, Toshkent): berilmasa yoki bugun bo'lsa — hozirgi vaqt; o'tgan kun — o'sha kunning 23:59:59.
  date?: string;
  warehouseId: string;
  customerId?: string;
  clientCompanyId?: string;
  // Mijoz obyekti: faqat `customerId` bilan (kompaniya/mijozsiz savdoda 400 customer_required). Mijozning faol obyekti bo'lsa
  // tasdiqlashda majburiy (400 errors.obyekt.required). Yaratishda null yuborilmaydi (kalit tushirib qoldiriladi); PATCH da null — olib tashlash.
  obyektId?: string | null;
  responsibleId?: string;
  saleType?: SotuvTuri;
  // Sotuv (hisob-kitob) valyutasi: jami va qarz shu valyutada. Berilmasa backend valyuta rejimida mijozli savdoni USD, mijozsizni UZS deb oladi.
  currency?: string;
  // Qo'lda kurs (1 $ necha so'm, 1 000 – 1 000 000, 2 xona): faqat ADMIN/DIREKTOR va faqat ✏️ bilan o'zgartirilganda yuboriladi
  // (lib/qolKurs.qolKursMaydoni). PATCH da null — qo'lda kursni olib tashlash.
  exchangeRate?: number | null;
  // Dollar qatnashsa qaytim mingtagacha yaxlitlanadi (standart true); false — aniq qaytim (tanga).
  roundChange?: boolean;
  // Ortiqcha pul (eski qarzlar yopilgach) qaytim emas, mijoz hisobiga yoziladi. Faqat mijozli savdoda (standart false).
  keepExcess?: boolean;
  // Mijozli savdoda ortiqcha pul avval mijozning eski qarzlarini yopadi (backend standart true); false — qaytim bo'lib qaytadi.
  applyExcessToDebt?: boolean;
  note?: string;
  // Tugash sanasi (YYYY-MM-DD). PATCH da null — sanani o'chiradi. Hozircha faqat qoralamada o'zgartiriladi.
  dueDate?: string | null;
  // Donalik savdo uchun mijoz ismi (≤200 belgi) va telefoni (≤50 belgi). Qarzga sotish uchun baribir customerId kerak.
  walkInCustomerName?: string;
  walkInCustomerPhone?: string;
  items: Array<{
    modificationId: string;
    quantity: number;
    price: number;
    discount?: number;
    // Qator o'z valyutasida (masalan, dollarda saqlangan mahsulot narxi). Berilmasa — sotuv valyutasi.
    currency?: string;
    // Qator qaysi narx turida sotilgani (hisobotlarda narx turi bo'yicha ko'rinadi). Sozlamada o'chirilgan tur yuborilmaydi.
    priceType?: SotuvNarxTuri;
    // Chegirma foizda kiritilgan bo'lsa — foiz (hisobot uchun); chegirma summasi `discount`da.
    discountPercent?: number;
    // Qo'shimcha birlik (pochka): `quantity` va `price` shu birlikda. Berilmasa — asosiy birlik.
    unitId?: string;
  }>;
  payments?: SotuvTolovi[];
};

export type QaytarishMahsuloti = {
  id?: string;
  saleItemId: string;
  modificationId: string;
  // Qator valyutasi (price shu valyutada); berilmasa — hujjat valyutasi.
  currency?: string | null;
  quantity: number;
  price: number;
  modification?: SotuvMahsuloti["modification"];
};

export type Qaytarish = {
  id: string;
  docNumber?: string;
  documentNumber?: string;
  number?: string;
  saleId: string;
  warehouseId: string;
  reason?: QaytarishSababi | string;
  // Sabab izohi (backendda `note` dan alohida maydon).
  reasonComment?: string | null;
  responsibleId?: string;
  note?: string;
  status?: SotuvHolati | string;
  total?: number | string;
  totalAmount?: number | string;
  restock?: boolean;
  refundMethod?: QaytarishToloviniQaytarishUsuli | string;
  // Backend `confirm` da hisoblaydi (satr ko'rinishida kelishi mumkin): mijozga qaytariladigan pul va sotuvdagi qarzdan ayirilgan summa.
  refundAmount?: number | string | null;
  debtReduction?: number | string | null;
  // Tasdiqlashda yoziladigan qaytgan tovar qiymati (chegirma ulushi ayirilgan); qoralama va eski hujjatlarda null.
  goodsValue?: number | string | null;
  // Tasdiqlash vaqtidagi sotuv qarzi snapshot'i (qaytarishdan oldin / keyin). Eski hujjatlarda null bo'lishi mumkin —
  // null "ma'lumot yo'q" degani, 0 emas.
  debtBefore?: number | string | null;
  debtAfter?: number | string | null;
  returnedQuantity?: number | string | null;
  // Hujjat summalari valyutasi (berilmasa — bog'langan sotuv valyutasi, u ham bo'lmasa so'm).
  currency?: string | null;
  customer?: NomliMalumot | null;
  createdAt?: string;
  updatedAt?: string;
  confirmedAt?: string;
  sale?: Sotuv;
  warehouse?: NomliMalumot;
  responsible?: NomliMalumot;
  items?: QaytarishMahsuloti[];
};

export type QaytarishYaratishMalumoti = {
  saleId: string;
  warehouseId: string;
  reason?: QaytarishSababi;
  // Sabab izohi (OTHER uchun majburiy); umumiy izoh `note` da qoladi.
  reasonComment?: string;
  responsibleId?: string;
  restock?: boolean;
  refundMethod?: QaytarishToloviniQaytarishUsuli;
  note?: string;
  items: Array<{
    saleItemId: string;
    modificationId: string;
    quantity: number;
    price: number;
  }>;
};

// GET /sales/{saleId}/returnable-items — sotuv qatori bo'yicha qaytarilishi mumkin bo'lgan miqdor (backend hisoblaydi).
export type QaytariladiganQator = {
  saleItemId: string;
  modificationId?: string;
  soldQuantity?: number | string | null;
  returnedQuantity?: number | string | null;
  remainingQuantity?: number | string | null;
  price?: number | string | null;
  // Qaytarishda bir dona uchun hisoblanadigan qiymat (backend beradi); pochkada sotilgan qatorda — 1 pochka qiymati.
  unitValue?: number | string | null;
  // Birlikda (pochka) sotilgan qator: sotilgan va qolgan miqdor shu birlikda; qaytarishda `quantity` ham shu birlikda.
  unitId?: string | null;
  unitName?: string | null;
  unitQuantity?: number | string | null;
  unitRemainingQuantity?: number | string | null;
  // Qator valyutasi: price va unitValue shu valyutada (aralash sotuvda dollar qatori). Berilmasa — sotuv valyutasi.
  currency?: string | null;
  modification?: SotuvMahsuloti["modification"];
};

// POST /returns/preview — hech narsa saqlanmaydi; backend qarz/pul taqsimotini hisoblab qaytaradi.
export type QaytarishOldindanSorovi = {
  saleId: string;
  refundMethod?: QaytarishToloviniQaytarishUsuli;
  items: Array<{ saleItemId: string; quantity: number }>;
};

export type QaytarishOldindanJavobi = {
  goodsValue?: number | string | null;
  debtBefore?: number | string | null;
  debtReduction?: number | string | null;
  refundAmount?: number | string | null;
  debtAfter?: number | string | null;
  returnedQuantity?: number | string | null;
  currency?: string;
};

// GET /returns/{id}/timeline — hujjat voqealari (kim va qachon).
export type QaytarishVoqeasi = {
  id?: string;
  type: string;
  at?: string | null;
  actor?: { id?: string; fullName?: string | null; name?: string | null } | null;
  // Voqeaga xos ma'lumotlar: DEBT_UPDATED { debtBefore, debtReduction, debtAfter }, REFUND_COMPLETED { amount, method }.
  metadata?: Record<string, unknown> | null;
};

export type OmborTanlovi = NomliMalumot;
export type MijozTanlovi = NomliMalumot & import("./sfa").CustomerOutlet & {
  debt?: { currency: "UZS" | "USD"; amount: string }[];
  /** Mijoz kartasidagi valyuta (dollarda ishlaydigan mijoz — "USD"); null/yo'q — belgilanmagan. */
  currency?: string | null;
};
export type XodimTanlovi = NomliMalumot & { username?: string };

export type OxirgiKirimNarxi = {
  modificationId: string;
  price: string;
  currency: "UZS" | "USD";
  unit?: { id: string; name: string; factor: string; price: string };
  date: string;
  supplier: { id: string; name: string };
  purchaseId: string;
  docNumber: string;
};

// Valyuta rejimida dollarda saqlangan mahsulot narxi: sotuvga so'mdagi narx (retailPriceUzs) yuboriladi.
// Har bir narxning valyutasi alohida: `currency` — chakana narx valyutasi, `ulgurjiCurrency` — ulgurji narx valyutasi.
// Obyekt chakana yoki ulgurji narxlardan kamida bittasi dollarda bo'lsagina yaratiladi.
export type QoldiqValyutasi = {
  /** Chakana narx valyutasi. */
  currency: "UZS" | "USD";
  /** Katalogdagi asl (dollardagi) chakana narx; chakana narx dollarda bo'lmasa 0. */
  asl: number;
  /** Bugungi kurs; kurs kiritilmagan bo'lsa null. */
  kurs: number | null;
  /** So'mdagi chakana narx (chakana narx dollarda bo'lsa kurs bilan hisoblangan); kurs kiritilmagan bo'lsa null (sotuvga qo'shib bo'lmaydi). */
  uzs: number | null;
  /** Ulgurji narx valyutasi; berilmasa — chakana narx valyutasi bilan bir xil. */
  ulgurjiCurrency?: "UZS" | "USD";
  /** Katalogdagi asl (dollardagi) ulgurji narx; ulgurji narx dollarda bo'lmasa yoki yo'q bo'lsa 0. */
  ulgurjiAsl?: number;
  /** So'mdagi ulgurji narx (dollarda bo'lsa kurs bilan hisoblangan); yo'q bo'lsa null. */
  ulgurjiUzs?: number | null;
};

export type QoldiqTanlovi = {
  /** False: hisobotdagi narx valyutasi hali katalogdan tekshirilmagan, uni sotuvga bermaslik kerak. */
  narxAniq?: boolean;
  /** Tovarning birliklari (asosiy birlik birinchi); qoldiq `quantity` har doim asosiy birlikda. */
  birliklar?: import("../lib/kopBirlik.ts").TovarBirligi[];
  /** Qidiruv shtrix-kodi qo'shimcha birlikka (pochka) tegishli bo'lsa — qaysi birlikda sotiladi (javobdagi `unitId`). */
  qidiruvBirligi?: string | null;
  id?: string;
  warehouseId?: string;
  productId?: string;
  modificationId: string;
  quantity?: number | string;
  balance?: number | string;
  sellingPrice?: number | string;
  price?: number | string;
  valyuta?: QoldiqValyutasi;
  modification?: {
    id: string;
    name?: string;
    barcode?: string;
    article?: string | null;
    product?: NomliMalumot;
    price?: {
      costPrice?: number | string;
      retailPrice?: number | string;
      wholesalePrice?: number | string;
      sellingPrice?: number | string;
      // Tannarx valyutasi (UZS/USD); berilmasa — so'm.
      costCurrency?: string | null;
    };
  };
  warehouse?: OmborTanlovi;
};

// ---- Savdo Kanban (GET /sales/board) ----
export type TaxtaUstunKaliti = "draft" | "shipped" | "partial" | "closed" | "cancelled";
export type TaxtaJami = { currency: string; total: string; paid: string; debt: string };
export type TaxtaKartochkasi = {
  id: string;
  source?: SotuvManbasi | null;
  agent?: { id: string; name: string } | null;
  paymentIntent?: SfaPaymentIntent | null;
  docNumber?: string | null;
  date?: string | null;
  status?: SotuvHolati | string;
  saleType?: SotuvTuri | string;
  currency?: string | null;
  // Summalar satr ko'rinishida keladi. priceIncomplete=true bo'lsa (kurs yo'q) totalAmount null.
  totalAmount?: string | null;
  paidAmount?: string | null;
  debtAmount?: string | null;
  priceIncomplete?: boolean;
  itemsCount?: number | null;
  customer?: { id: string; name?: string | null; outletStatus?: OutletStatus | null } | null;
  clientCompany?: { id: string; name?: string | null } | null;
  walkInCustomerName?: string | null;
  responsible?: { id: string; name?: string | null } | null;
  dueDate?: string | null;
  overdue?: boolean;
  debtDays?: number | null;
  draftDays?: number | null;
  hasReturns?: boolean;
};
export type TaxtaUstuni = {
  key: TaxtaUstunKaliti | string;
  count: number;
  totals: TaxtaJami[];
  items: TaxtaKartochkasi[];
  nextCursor?: string | null;
};
export type TaxtaFiltri = {
  source?: SotuvManbasi;
  agentId?: string;
  search?: string;
  responsibleId?: string;
  warehouseId?: string;
  currency?: string;
  saleType?: SotuvTuri | string;
  overdue?: boolean;
  dateFrom?: string;
  dateTo?: string;
};
