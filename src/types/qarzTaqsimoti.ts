// Mijoz to'lovi eng eski qarzdan yopiladi (FIFO): kassa to'lovini tasdiqlash javobidagi `allocation`,
// POST /finance/cash-operations/allocation-preview natijasi va GET /partners/customers/:id/debts ro'yxati.
import type { ObyektAvansigaTushgan, ObyektOrtiqchasi, ObyektQarzi, ObyektQisqa, ObyektTanlovi } from "./obyekt";

/** Bir savdoga tushgan qism: `amount` to'lov valyutasida, `settledAmount` savdo valyutasida; `rate` faqat valyutalar farq qilsa keladi. */
export type QarzTaqsimotQatori = {
  saleId: string;
  docNumber?: string | null;
  isOpeningDebt?: boolean | null;
  currency?: string | null;
  amount: string | number;
  settledAmount?: string | number | null;
  rate?: string | number | null;
  debtRemaining?: string | number | null;
  /** Yopilgan qarzning obyekti (obyektsiz bo'lsa null): MOVE zanjirida ro'yxat obyektlar bo'yicha guruhlanadi. */
  obyektId?: string | null;
  // GET /finance/cash-operations/:id `allocations[]` da savdo ichki obyekt bilan keladi.
  sale?: { docNumber?: string | null; currency?: string | null; isOpeningDebt?: boolean | null; date?: string | null } | null;
};

export type QarzTaqsimoti = {
  allocated: QarzTaqsimotQatori[];
  /** Mijoz hisobiga tushgan qism, `accountCurrency` valyutasida. */
  toAccount?: string | number | null;
  accountCurrency?: string | null;
  /** To'liq yopilgan savdolar id'lari; tafsilotdan yig'ilganda null (qoldig'i 0 ga tushgan qatorlar olinadi). */
  closedSales?: string[] | null;
  /** Obyekt avansiga tushgan pul (avans valyutasida). Obyekt to'lovida `toAccount` doim 0. */
  toObyekt?: ObyektAvansigaTushgan[] | null;
  /** Oldindan ko'rishda to'lov obyekti (uuid berilgan bo'lsa). */
  obyekt?: ObyektQisqa | null;
};

/** Oldindan ko'rish so'rovi: hech narsa saqlanmaydi. `saleId` — shu savdo birinchi yopiladi, qolgani eng eskisidan. */
export type TaqsimotOldindanKorishSorovi = {
  customerId: string;
  amount: number;
  currency?: "UZS" | "USD";
  rate?: number;
  saleId?: string;
  /** Obyekt id yoki "NONE" (obyektsiz qarzlar); berilmasa — avvalgidek butun navbat. */
  obyektId?: ObyektTanlovi;
  /** Obyekt qarzidan oshgan pul: KEEP (avans) yoki MOVE (boshqa obyektga). Faqat `obyektId` bilan. */
  excess?: ObyektOrtiqchasi;
};

export type MijozQarzQatori = {
  saleId: string;
  docNumber?: string | null;
  isOpeningDebt?: boolean | null;
  date?: string | null;
  currency?: string | null;
  totalAmount?: string | number | null;
  paidAmount?: string | number | null;
  debtAmount: string | number;
  status?: "UNPAID" | "PARTIALLY_PAID" | string | null;
  obyektId?: string | null;
  obyektName?: string | null;
};

/** GET /partners/customers/:id/debts — `items` to'lov tartibida (eng eskisi birinchi). */
export type MijozQarzlari = {
  accountBalance?: string | number | null;
  accountCurrency?: string | null;
  debtTotals?: Record<string, string | number | null> | null;
  items: MijozQarzQatori[];
  /** Butun mijoz bo'yicha obyektlar (obyektId null — "Obyektsiz"); obyekti yo'q mijozda []. `accountBalance` — faqat mijoz hisobi. */
  byObyekt?: ObyektQarzi[];
  /** Obyektlar avanslari yig'indisi valyutalar bo'yicha. */
  obyektAdvanceTotals?: Partial<Record<"UZS" | "USD", string | number>> | null;
};
