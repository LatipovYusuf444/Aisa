import apiClient from "./axios";
import { qolganSahifalar } from "../lib/parallelBajarish.ts";
import { getApiErrorMessage } from "./sozlamalarApi";
import { chegirmaParametrlari } from "./hisobotParametrlari";
import type { CashCurrency, CashDailyParams, CashDailyReport, CashFlowBalance, CashFlowCurrencySummary } from "@/types/cashReports";
import { asosiyValyuta } from "../lib/asosiyValyuta.ts";
import { toliqMahsulotlar, toliqModifikatsiyalar } from "./toliqKatalog.ts";
import { mijozlarRoyxati } from "./mijozlarRoyxati.ts";
import type {
  AuditFilter,
  AuditLog,
  AuditLogsJavobi,
  CounterpartyBalanceFilter,
  CounterpartyType,
  DiscountReportFilter,
  ExportTuri,
  HisobotJavobi,
  IncomeExpenseFilter,
  ProductProfitFilter,
  StockMovementFilter,
  Tanlov,
} from "@/types/reports";

type RoyxatJavobi<T> = T[] | { value?: T[]; items?: T[]; results?: T[]; data?: T[] };

function tozaParams(params: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value !== undefined && value !== null)
  );
}

function royxatniAjratish<T>(data: RoyxatJavobi<T>): T[] {
  if (Array.isArray(data)) return data;
  return data.value ?? data.items ?? data.results ?? data.data ?? [];
}

function reportData<T>(raw: T | { data?: T; success?: boolean }): T {
  if (raw && typeof raw === "object" && "success" in raw && "data" in raw) {
    return (raw as { data: T }).data;
  }
  return raw as T;
}

async function getReport<T = HisobotJavobi>(path: string, params: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const raw = (await apiClient.get<T | { data?: T; success?: boolean }>(path, {
    params: tozaParams(params),
    ...(signal ? { signal } : {}),
  })).data;
  return reportData(raw);
}

type PagedReport = {
  items?: unknown[];
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
  summary?: unknown;
};

async function getAllReport(path: string, params: Record<string, unknown>, pageSize = 500, signal?: AbortSignal) {
  const first = await getReport<PagedReport>(path, { ...params, page: 1, pageSize }, signal);
  const totalPages = Number(first.totalPages ?? 1);
  if (totalPages <= 1) return first;
  const pages = await qolganSahifalar(totalPages, (page) => getReport<PagedReport>(path, { ...params, page, pageSize }, signal));
  return {
    ...first,
    items: [first.items ?? [], ...pages.map((page) => page.items ?? [])].flat(),
  };
}

function faylniSaqlash(blob: Blob, disposition: string, fallback: string) {
  const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  const filename = match ? decodeURIComponent(match[1].replace(/"/g, "")) : fallback;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function exportReport(path: string, params: Record<string, unknown>, fallback: string) {
  const response = await apiClient.get<Blob>(path, {
    params: tozaParams(params),
    responseType: "blob",
  });
  faylniSaqlash(response.data, String(response.headers["content-disposition"] ?? ""), fallback);
}

// Hisobotlar sahifasi: GET /reports/stock-movement
export const stockMovementReportApi = {
  olish: (params: StockMovementFilter) => {
    const { modificationId, warehouseId, ...rest } = params;
    return getReport("/reports/stock-movement", {
      ...rest,
      modificationIds: rest.modificationIds ?? modificationId,
      warehouseIds: rest.warehouseIds ?? warehouseId,
    });
  },
  // `signal` — filtr o'zgarsa eski (hali tugamagan) yuklash bekor qilinadi, DB'ga keraksiz sahifa so'rovlari ketmaydi.
  barchasi: (params: StockMovementFilter, signal?: AbortSignal) => {
    const { modificationId, warehouseId, ...rest } = params;
    return getAllReport("/reports/stock-movement", {
      ...rest,
      modificationIds: rest.modificationIds ?? modificationId,
      warehouseIds: rest.warehouseIds ?? warehouseId,
    }, 500, signal);
  },
  export: (params: StockMovementFilter, exportTuri: ExportTuri = "excel") => {
    void exportTuri;
    const { modificationId, warehouseId, ...rest } = params;
    return exportReport(
      "/reports/stock-movement/export",
      {
        ...rest,
        modificationIds: rest.modificationIds ?? modificationId,
        warehouseIds: rest.warehouseIds ?? warehouseId,
      },
      "stock-movement.xlsx"
    );
  },
};

// Monitoring ombor grafiklari: GET /reports/warehouse-flow — omborlar kirim/chiqimi TANNARXDA (sotuv, qaytarish, ko'chirma,
// hisobdan chiqarish, inventarizatsiya va boshlang'ich qoldiq; bekor qilingan hujjat nolga tushadi).
// groupBy: WAREHOUSE | DAY | MONTH | YEAR (katta harf). Javob: { currency, items: [{ warehouseId, warehouseName, bucket,
// incomeAmount, expenseAmount }], totals }. `currency` (UZS | USD) — summalar shu valyutada hisoblanadi (chaqiruvchi
// korsatiladiganValyuta() yuboradi: bir valyutali rejimda rejim valyutasi, ikki valyutada hisobot valyutasi); frontend ularni o'girmaydi.
// Fon so'rovi: xato bo'lsa toast chiqmaydi, sahifa o'zi zaxira hisobga o'tadi.
export const warehouseFlowReportApi = {
  olish: async (params: {
    dateFrom: string;
    dateTo: string;
    groupBy: "WAREHOUSE" | "DAY" | "MONTH" | "YEAR";
    warehouseIds?: string;
    currency: "UZS" | "USD";
  }): Promise<unknown> => {
    const raw = (await apiClient.get<unknown>("/reports/warehouse-flow", {
      params: tozaParams({ ...params }),
      xatoniYashirish: true,
    })).data;
    return reportData(raw);
  },
};

// Hisobotlar sahifasi: GET /reports/counterparty-balance
export const counterpartyBalanceReportApi = {
  olish: (params: CounterpartyBalanceFilter) => {
    const { customerId, supplierId, ...rest } = params;
    return getReport("/reports/counterparty-balance", {
      ...rest,
      counterpartyType:
        rest.counterpartyType ?? (customerId ? "CUSTOMER" : supplierId ? "SUPPLIER" : undefined),
      search: rest.search,
    });
  },
  barchasi: (params: CounterpartyBalanceFilter) => {
    const { customerId, supplierId, ...rest } = params;
    return getAllReport("/reports/counterparty-balance", {
      ...rest,
      counterpartyType:
        rest.counterpartyType ?? (customerId ? "CUSTOMER" : supplierId ? "SUPPLIER" : undefined),
    });
  },
  hujjatlar: (
    type: CounterpartyType,
    id: string,
    params: Pick<CounterpartyBalanceFilter, "currency" | "dateFrom" | "dateTo"> = {}
  ) => getReport(`/reports/counterparty-balance/${type}/${id}/documents`, {
    ...params,
    currency: params.currency ?? asosiyValyuta(),
  }),
  aktPdf: async (
    type: Exclude<CounterpartyType, "SUPPLIER">,
    id: string,
    { dateFrom, dateTo }: Pick<CounterpartyBalanceFilter, "dateFrom" | "dateTo"> = {},
    signal?: AbortSignal
  ) => {
    const response = await apiClient.get<Blob>(
      `/reports/counterparty-balance/${type}/${encodeURIComponent(id)}/act`,
      { params: tozaParams({ dateFrom, dateTo }), adapter: "fetch", responseType: "blob", xatoniYashirish: true, signal }
    );
    if (signal?.aborted) return;
    if (!response.data.size || response.data.type.split(";")[0] !== "application/pdf") {
      throw new Error("Serverdan Akt sverka PDF fayli kelmadi.");
    }
    faylniSaqlash(response.data, String(response.headers["content-disposition"] ?? ""), "Akt_sverka.pdf");
  },
  export: (params: CounterpartyBalanceFilter, exportTuri: ExportTuri = "excel") => {
    return exportReport(
      "/reports/counterparty-balance",
      { ...params, export: exportTuri },
      `counterparty-balance.${exportTuri === "pdf" ? "pdf" : "xlsx"}`
    );
  },
};

// Hisobotlar sahifasi: GET /reports/product-profit
export const productProfitReportApi = {
  olish: (params: ProductProfitFilter) => {
    return getReport("/reports/product-profit", {
      groupBy: "PRODUCT",
      ...params,
    });
  },
  barchasi: (params: ProductProfitFilter) =>
    getAllReport("/reports/product-profit", { groupBy: "PRODUCT", ...params }),
  export: (params: ProductProfitFilter, exportTuri: ExportTuri = "excel") => {
    return exportReport(
      "/reports/product-profit",
      { groupBy: "PRODUCT", ...params, export: exportTuri },
      `product-profit.${exportTuri === "pdf" ? "pdf" : "xlsx"}`
    );
  },
};

// Hisobotlar sahifasi: GET /reports/discounts (groupBy=DAY|MONTH|CASHIER|CUSTOMER|PRODUCT)
export const discountReportApi = {
  olish: (params: DiscountReportFilter) =>
    getReport("/reports/discounts", chegirmaParametrlari(params)),
  barchasi: (params: DiscountReportFilter) =>
    getAllReport("/reports/discounts", chegirmaParametrlari(params)),
  export: (params: DiscountReportFilter, exportTuri: ExportTuri = "excel") => {
    return exportReport(
      "/reports/discounts",
      { ...chegirmaParametrlari(params), export: exportTuri },
      `discounts.${exportTuri === "pdf" ? "pdf" : "xlsx"}`
    );
  },
};

// Hisobotlar sahifasi: GET /reports/income-expense
export const incomeExpenseReportApi = {
  olish: (params: IncomeExpenseFilter) => {
    const { branchId, ...rest } = params;
    return getReport("/reports/income-expense", {
      ...rest,
      branchIds: rest.branchIds ?? branchId,
    });
  },
  export: (params: IncomeExpenseFilter, exportTuri: ExportTuri = "excel") => {
    const { branchId, ...rest } = params;
    return exportReport(
      "/reports/income-expense",
      { ...rest, branchIds: rest.branchIds ?? branchId, export: exportTuri },
      `income-expense.${exportTuri === "pdf" ? "pdf" : "xlsx"}`
    );
  },
};

export type CashFlowParams = {
  currency?: CashCurrency;
  page?: number;
  pageSize?: number;
  dateFrom?: string;
  dateTo?: string;
  branchIds?: string;
  paymentMethods?: string;
  responsibleIds?: string;
};

export type CashFlowReport = {
  summary: CashFlowBalance & {
    byCurrency?: Record<CashCurrency, CashFlowCurrencySummary>;
    byPaymentMethod?: Record<string, CashFlowBalance>;
  };
  totalPages?: number;
  byPaymentMethod: Array<{
    paymentMethod: string;
    openingBalance: number | string;
    income: number | string;
    expense: number | string;
    closingBalance: number | string;
  }>;
  items: Array<{
    id: string;
    currency?: CashCurrency;
    date: string;
    documentNumber?: string;
    refDocNumber?: string;
    name?: string;
    note?: string;
    paymentMethod?: string;
    paymentType?: string;
    income?: number | string;
    expense?: number | string;
    amount?: number | string;
    type?: "INCOME" | "EXPENSE";
    runningBalance?: number | string;
    branchId?: string | null;
  }>;
};

export const cashFlowReportApi = {
  olish: async (params: CashFlowParams) => {
    const first = await getReport<CashFlowReport>("/reports/cash-flow", { ...params, page: 1, pageSize: 500 });
    const pages = await qolganSahifalar(Number(first.totalPages ?? 1), (page) =>
      getReport<CashFlowReport>("/reports/cash-flow", { ...params, page, pageSize: 500 })
    );
    const raw = { ...first, items: [first.items ?? [], ...pages.map((page) => page.items ?? [])].flat() };
    if (!raw.summary?.byCurrency?.[params.currency ?? asosiyValyuta()] && Array.isArray(raw.byPaymentMethod)) return raw;
    const byPaymentMethod = Object.entries(raw.summary?.byCurrency?.[params.currency ?? asosiyValyuta()]?.byPaymentMethod ?? raw.summary?.byPaymentMethod ?? {}).map(
      ([paymentMethod, value]) => {
        const income = Number(value.income ?? 0);
        const expense = Number(value.expense ?? 0);
        return {
          paymentMethod,
          openingBalance: Number(value.openingBalance ?? 0),
          income,
          expense,
          closingBalance: Number(value.closingBalance ?? (Number(value.openingBalance ?? 0) + income - expense)),
        };
      }
    );
    return { ...raw, byPaymentMethod };
  },
  export: (params: CashFlowParams) =>
    exportReport("/reports/cash-flow/export", params, `cash-flow-${new Date().toISOString().slice(0, 10)}.xlsx`),
};

export const cashDailyReportApi = {
  olish: (params: CashDailyParams) => getReport<CashDailyReport>("/reports/cash-daily", params),
};

// Audit sahifasi: GET /audit/logs
export async function auditLogsOlish(params: AuditFilter) {
  const response = await apiClient.get<AuditLogsJavobi | RoyxatJavobi<AuditLog>>("/audit/logs", {
      params: tozaParams(params),
    });
  const data = response.data;

  if (Array.isArray(data)) {
    return {
      items: data,
      total: data.length,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? data.length,
      totalPages: 1,
    };
  }

  if ("items" in data || "results" in data || "data" in data || "value" in data) {
    const items = royxatniAjratish(data as RoyxatJavobi<AuditLog>);
    const meta = data as Record<string, unknown>;
    const pageSize = Number(meta.pageSize ?? meta.limit ?? params.pageSize ?? items.length);
    const total = Number(meta.total ?? meta.count ?? items.length);

    return {
      items,
      total,
      page: Number(meta.page ?? params.page ?? 1),
      pageSize,
      totalPages: Number(meta.totalPages ?? Math.max(1, Math.ceil(total / (pageSize || 1)))),
    };
  }

  return {
    items: [],
    total: 0,
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 20,
    totalPages: 1,
  };
}

// Hisobot filtrlari uchun faqat ayni sahifaga kerakli tanlovlarni yuklaymiz.
export type HisobotTanlovTuri = "all" | "stock" | "qoldiq" | "counterparty" | "profit" | "foydaxarajat" | "income" | "discount" | "audit";

export async function hisobotTanlovlariniOlish(turi: HisobotTanlovTuri = "all") {
  const kerak = {
    products: turi === "all" || turi === "stock" || turi === "qoldiq",
    modifications: turi === "all" || turi === "stock" || turi === "qoldiq",
    warehouses: turi === "all" || turi === "stock" || turi === "qoldiq",
    branches: turi === "all" || turi === "stock" || turi === "qoldiq" || turi === "foydaxarajat" || turi === "income" || turi === "discount",
    categories: turi === "all" || turi === "stock" || turi === "qoldiq" || turi === "profit",
    customers: turi === "all" || turi === "stock" || turi === "counterparty",
    suppliers: turi === "all" || turi === "stock" || turi === "counterparty",
  };
  const olish = (path: string, enabled: boolean) => enabled
    ? apiClient.get<RoyxatJavobi<Tanlov>>(path).then((response) => royxatniAjratish(response.data))
    : Promise.resolve([] as Tanlov[]);
  const [products, modifications, warehouses, branches, categories, customers, suppliers, companies] = await Promise.all([
    // To'liq katalog umumiy keshdan (Mahsulotlar/Ombor qoldig'i bilan bir xil), mijozlar — bir vaqtdagi so'rovlar birlashadi.
    kerak.products ? toliqMahsulotlar<Tanlov>() : Promise.resolve([] as Tanlov[]),
    kerak.modifications
      ? toliqModifikatsiyalar<Tanlov>()
          .catch((error: unknown) => { console.warn(getApiErrorMessage(error)); return [] as Tanlov[]; })
      : Promise.resolve([] as Tanlov[]),
    olish("/organization/warehouses", kerak.warehouses),
    olish("/organization/branches", kerak.branches),
    olish("/catalog/categories", kerak.categories),
    kerak.customers ? mijozlarRoyxati<Tanlov>() : Promise.resolve([] as Tanlov[]),
    olish("/partners/suppliers", kerak.suppliers),
    olish("/partners/client-companies", turi === "counterparty").catch(() => [] as Tanlov[]),
  ]);
  return { products, modifications, warehouses, branches, categories, customers, suppliers, companies };
}

export type StockBalanceParams={asOf?:string;warehouseIds?:string;branchIds?:string;categoryIds?:string;productIds?:string;modificationIds?:string;balanceStatus?:"ALL"|"POSITIVE"|"ZERO"|"NEGATIVE";priceType?:"COST"|"RETAIL"|"WHOLESALE";groupByWarehouse?:boolean;includeReserved?:boolean;search?:string;page?:number;pageSize?:number};
export type StockBalanceItem={warehouseId:string|null;warehouseName:string|null;branchId?:string|null;branchName?:string|null;productId:string;productName:string;categoryId?:string|null;categoryName?:string|null;modificationId:string;modificationName?:string|null;barcode?:string|null;unitName?:string|null;quantity:number|string;reservedQuantity:number|string;availableQuantity:number|string;costPrice?:number|string;retailPrice?:number|string;wholesalePrice?:number|string;totalAmount?:number|string;breakdown?:{unitId?:string;unitName?:string|null;count?:number|string;remainder?:number|string}|null;approx?:Array<{unitId?:string;unitName?:string|null;quantity?:number|string}>|null;infoWeightKg?:number|string|null;weightKg?:number|string|null};
export type StockBalanceResponse={items:StockBalanceItem[];total:number;page:number;pageSize:number;totalPages:number;summary:{quantity:number|string;reservedQuantity:number|string;availableQuantity:number|string;totalAmount:number|string}};
type StockReportSozlamasi = { xatoniYashirish?: boolean };
export async function stockBalanceReport(params: StockBalanceParams, sozlama: StockReportSozlamasi = {}) {
  return (await apiClient.get<StockBalanceResponse>("/reports/stock-balance", { params, ...sozlama })).data;
}
export async function stockBalanceExport(params:StockBalanceParams){const response=await apiClient.get<Blob>("/reports/stock-balance/export",{params,responseType:"blob"});faylniSaqlash(response.data,String(response.headers["content-disposition"]??""),`stock-balance-${new Date().toISOString().slice(0,10)}.xlsx`)}

// Monitoring sahifasi: barcha sahifalarni yig'ib, to'liq qoldiq ro'yxatini oladi.
export async function stockBalanceReportAll(params: StockBalanceParams, pageSize = 500, sozlama: StockReportSozlamasi = {}) {
  const first = await stockBalanceReport({ ...params, page: 1, pageSize }, sozlama);
  const totalPages = Number(first.totalPages ?? 1);
  if (totalPages <= 1) return first.items;
  const pages = await qolganSahifalar(totalPages, (page) => stockBalanceReport({ ...params, page, pageSize }, sozlama));
  return [first.items, ...pages.map((page) => page.items)].flat();
}
