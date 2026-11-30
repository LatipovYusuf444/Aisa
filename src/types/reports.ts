export type ExportTuri = "excel" | "pdf";

export type SanaFilter = {
  dateFrom?: string;
  dateTo?: string;
};

export type StockMovementFilter = SanaFilter & {
  warehouseIds?: string;
  branchIds?: string;
  categoryIds?: string;
  productIds?: string;
  modificationIds?: string;
  customerIds?: string;
  supplierIds?: string;
  documentTypes?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  /** Eski UI bilan moslik; API qatlamida CSV maydoniga o'tkaziladi. */
  modificationId?: string;
  warehouseId?: string;
};

export type CounterpartyType = "CUSTOMER" | "CLIENT_COMPANY" | "SUPPLIER";

export type CounterpartyBalanceFilter = {
  currency?: "UZS" | "USD";
  counterpartyType?: CounterpartyType;
  debtStatus?: "ALL" | "DEBTOR" | "CREDITOR" | "ZERO";
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  customerIds?: string;
  clientCompanyIds?: string;
  supplierIds?: string;
  productIds?: string;
  customerId?: string;
  supplierId?: string;
};

export type ProductProfitFilter = SanaFilter & {
  currency?: "UZS" | "USD";
  // Sotuv qatori narx turi bo'yicha filtr; UNKNOWN — narx turi yozilmagan (eski) qatorlar.
  priceType?: "COST" | "RETAIL" | "WHOLESALE" | "UNKNOWN";
  groupBy?: "PRODUCT" | "CUSTOMER" | "MONTH" | "BRANCH" | "WAREHOUSE";
  // Tovar nomi bo'yicha qidiruv (backend: `%`, `_` harf sifatida) va tartib.
  search?: string;
  sort?: "PROFIT_UZS_DESC" | "REVENUE_UZS_DESC" | "MARGIN_DESC" | "NAME_ASC";
  branchIds?: string;
  warehouseIds?: string;
  customerIds?: string;
  companyIds?: string;
  productIds?: string;
  page?: number;
  pageSize?: number;
  categoryId?: string;
};

// Chegirmalar hisoboti: GET /reports/discounts.
export type DiscountReportGroupBy = "DAY" | "MONTH" | "CASHIER" | "CUSTOMER" | "PRODUCT";

export type DiscountReportFilter = SanaFilter & {
  groupBy?: DiscountReportGroupBy;
  branchId?: string;
  // Kassir filtri: backendda `cashierId`. UI `responsibleId` bilan ham chaqirishi mumkin — API qatlamida `cashierId`ga o'tkaziladi.
  cashierId?: string;
  responsibleId?: string;
  productId?: string;
  page?: number;
  pageSize?: number;
};

export type DiscountReportRow = {
  key?: string;
  label?: string;
  // Faqat qatorlardagi chegirma (SaleItem.discount).
  discountAmount?: number | string;
  // Sotuvning umumiy chek chegirmasi (Sale.receiptDiscount; mahsulot kesimida qator ulushi bo'yicha taqsimlangan). Qator jami = ikkalasi.
  receiptDiscount?: number | string;
  salesCount?: number | string;
  discountedSalesCount?: number | string;
  salesAmount?: number | string;
  discountPct?: number | string;
  // Yetkazib beruvchi (zavod) bonusi — faqat DAY/MONTH qatorlarida keladi (kassir, mijoz, mahsulot qatorlarida yo'q).
  bonusAmount?: number | string;
};

export type DiscountReportSummary = {
  // Qator + chek chegirmasi; alohida — totalLineDiscount va totalReceiptDiscount.
  totalDiscount?: number | string;
  totalLineDiscount?: number | string;
  totalReceiptDiscount?: number | string;
  discountedSalesCount?: number | string;
  totalSalesCount?: number | string;
  totalSalesAmount?: number | string;
  avgDiscountPct?: number | string;
  // Tasdiqlangan zavod bonuslari yig'indisi va uning chegirmadan farqi (bonus − chegirma).
  totalBonus?: number | string;
  bonusMinusDiscount?: number | string;
};

export type IncomeExpenseFilter = SanaFilter & {
  currency?: "UZS" | "USD";
  branchIds?: string;
  branchId?: string;
  // Berilsa, javobga davrlar bo'yicha `series` ham qo'shiladi (dateFrom va dateTo ikkalasi ham kerak; ko'pi bilan 400 davr).
  groupBy?: "DAY" | "WEEK" | "MONTH" | "QUARTER" | "YEAR";
};

export type AuditFilter = SanaFilter & {
  action?: string;
  resource?: string;
  page?: number;
  pageSize?: number;
};

export type HisobotJavobi = unknown;

export type AuditLog = {
  id?: string;
  action?: string;
  resource?: string;
  resourceId?: string;
  userId?: string;
  user?: {
    id?: string;
    username?: string;
    fullName?: string;
  };
  before?: unknown;
  after?: unknown;
  /** Backend o'zgarishni shu ustunda saqlaydi: POST — `{ after }`, servisdagi UPDATE — `{ maydon: { from, to } }`. */
  diff?: unknown;
  meta?: unknown;
  createdAt?: string;
  timestamp?: string;
  [key: string]: unknown;
};

export type AuditLogsJavobi = {
  items: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type Tanlov = {
  id: string;
  name?: string;
  fullName?: string;
  username?: string;
  barcode?: string;
  product?: {
    id?: string;
    name?: string;
  };
};
