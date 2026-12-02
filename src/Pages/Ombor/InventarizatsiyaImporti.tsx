import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { AlertTriangle, ChevronDown, Download, FileSpreadsheet, LoaderCircle, Upload, X } from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import { inventarizatsiyaApi } from "@/api/omborApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import {
  IMPORT_MAX_QATOR,
  ZERO_MISSING_KODI,
  ZERO_REFUSED_KODI,
  ZERO_UNRESOLVED_KODI,
  aniqlanmaganQatorlarSoni,
  dispositionFaylNomi,
  importFayliXatosi,
  importHisobotiniOqish,
  muammoliQatorlar,
  sonQiymati,
  type ImportHisoboti,
  type ImportHolati,
  type ImportQatori,
} from "@/lib/inventarizatsiyaImporti";
import { cn } from "@/lib/utils";
import { blobniSaqlash } from "@/lib/faylSaqlash";

function xatoTanasi(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.data : undefined;
}

function xatoKodi(error: unknown) {
  const tana = xatoTanasi(error) as { code?: unknown; error?: { code?: unknown } } | undefined;
  const kod = tana?.code ?? tana?.error?.code;
  return typeof kod === "string" ? kod : "";
}

const sonFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });
function son(matn: string | null) {
  const qiymat = sonQiymati(matn);
  return qiymat == null ? "—" : sonFormat.format(qiymat);
}

/** Shablon yuklab olish: bo'sh yoki joriy qoldiq bilan (omborda qoldig'i bor mahsulotlar). */
export function InventarizatsiyaShablonTugmasi({ warehouseId, hujjatRaqami, klass }: { warehouseId: string; hujjatRaqami?: string; klass?: string }) {
  const { t } = useTranslation("ombor_hujjat");
  const [ochiq, setOchiq] = useState(false);
  const [band, setBand] = useState<"bosh" | "qoldiq" | null>(null);
  const [xato, setXato] = useState("");
  const tugmaRef = useRef<HTMLButtonElement>(null);
  const menyuRef = useRef<HTMLDivElement>(null);
  const [joy, setJoy] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!ochiq) return;
    const tashqarida = (event: PointerEvent) => {
      const nishon = event.target as Node;
      if (!menyuRef.current?.contains(nishon) && !tugmaRef.current?.contains(nishon)) setOchiq(false);
    };
    const bandlar = () => Array.from(menyuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
    const tugma = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOchiq(false);
        tugmaRef.current?.focus();
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const royxat = bandlar();
      if (!royxat.length) return;
      event.preventDefault();
      const joriy = royxat.indexOf(document.activeElement as HTMLButtonElement);
      royxat[(joriy + (event.key === "ArrowDown" ? 1 : -1) + royxat.length) % royxat.length]?.focus();
    };
    // Menyu `fixed` joylashgan: oyna aylantirilsa yoki o'lchami o'zgarsa tugmadan ajralib qolmasin — yopiladi.
    const yopish = (event: Event) => {
      if (event.target instanceof Node && menyuRef.current?.contains(event.target)) return;
      setOchiq(false);
    };
    document.addEventListener("pointerdown", tashqarida, true);
    document.addEventListener("keydown", tugma, true);
    window.addEventListener("scroll", yopish, true);
    window.addEventListener("resize", yopish);
    // Klaviatura bilan ham tanlansin: ochilganda fokus birinchi bandga o'tadi.
    bandlar()[0]?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", tashqarida, true);
      document.removeEventListener("keydown", tugma, true);
      window.removeEventListener("scroll", yopish, true);
      window.removeEventListener("resize", yopish);
    };
  }, [ochiq]);

  function ochish() {
    const rect = tugmaRef.current?.getBoundingClientRect();
    if (rect) setJoy({ top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - 296)) });
    setXato("");
    setOchiq((oldingi) => !oldingi);
  }

  async function yuklash(withStock: boolean) {
    if (band) return;
    setBand(withStock ? "qoldiq" : "bosh");
    setXato("");
    try {
      const fayl = await inventarizatsiyaApi.importShabloni(warehouseId, withStock);
      const zaxira = `inventarizatsiya-${withStock ? "qoldiq" : "shablon"}${hujjatRaqami ? `-${hujjatRaqami}` : ""}.xlsx`;
      blobniSaqlash(fayl.blob, dispositionFaylNomi(fayl.contentDisposition) || zaxira);
      setOchiq(false);
    } catch (error) {
      setXato(getApiErrorMessage(error));
    } finally {
      setBand(null);
    }
  }

  return (
    <>
      <button
        ref={tugmaRef}
        type="button"
        data-shablon-tugmasi
        aria-haspopup="menu"
        aria-expanded={ochiq}
        onClick={ochish}
        className={klass ?? "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"}
      >
        {band ? <LoaderCircle size={17} className="animate-spin" /> : <Download size={17} />}
        {t("stockTakeImport.template.button")}
        <ChevronDown size={15} className={cn("transition", ochiq && "rotate-180")} />
      </button>
      {ochiq &&
        createPortal(
          <div ref={menyuRef} role="menu" style={{ top: joy.top, left: joy.left }} className="fixed z-100060 w-72 rounded-2xl border border-slate-200 bg-white p-2 text-left shadow-2xl">
            {([false, true] as const).map((withStock) => (
              <button
                key={String(withStock)}
                type="button"
                role="menuitem"
                data-shablon={withStock ? "qoldiq" : "bosh"}
                disabled={band !== null}
                onClick={() => void yuklash(withStock)}
                className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-blue-50 disabled:opacity-60"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  {band === (withStock ? "qoldiq" : "bosh") ? <LoaderCircle size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-800">{t(withStock ? "stockTakeImport.template.withStock" : "stockTakeImport.template.empty")}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500">{t(withStock ? "stockTakeImport.template.withStockHint" : "stockTakeImport.template.emptyHint")}</span>
                </span>
              </button>
            ))}
            {xato && <p role="alert" className="m-1 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{xato}</p>}
          </div>,
          document.body
        )}
    </>
  );
}

const HOLAT_RANGI: Record<ImportHolati, string> = {
  matched: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
  notFound: "bg-red-50 text-red-600 ring-red-200/70",
  ambiguous: "bg-amber-50 text-amber-700 ring-amber-200/70",
  error: "bg-red-50 text-red-600 ring-red-200/70",
};

type Filtr = "muammoli" | "matched" | "hammasi";
// Juda katta faylda (20 000 qatorgacha) brauzer qotmasin: jadvalda birinchi qatorlar, to'liq ro'yxat — Excel'da.
const KORSATISH_CHEGARASI = 500;

async function muammolilarniExcelgaSaqlash(qatorlar: ImportQatori[], sarlavhalar: string[], holatNomi: (holat: ImportHolati) => string, nom: string) {
  const ExcelJS = await import("exceljs");
  const kitob = new ExcelJS.default.Workbook();
  const varaq = kitob.addWorksheet("Qatorlar", { views: [{ state: "frozen", ySplit: 1 }] });
  varaq.addRow(sarlavhalar);
  varaq.addRows(qatorlar.map((item) => [item.row, holatNomi(item.status), item.name ?? "", item.message ?? "", item.code ?? ""]));
  [10, 16, 40, 70, 46].forEach((kenglik, index) => { varaq.getColumn(index + 1).width = kenglik; });
  varaq.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  varaq.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
  varaq.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, varaq.rowCount), column: sarlavhalar.length } };
  const bufer = await kitob.xlsx.writeBuffer();
  blobniSaqlash(new Blob([new Uint8Array(bufer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nom);
}

/**
 * Qoralama inventarizatsiyaga Excel'dan qoldiq yuklash: fayl tanlanadi → ?dryRun=true hisobot → "Importni tasdiqlash" (xuddi shu fayl,
 * dryRunsiz). Qoldiq hujjat tasdiqlangandagina o'zgaradi. `onYuklandi` — haqiqiy yuklashdan keyin hujjatni qayta o'qish uchun.
 */
export default function InventarizatsiyaImportOynasi({
  hujjatId,
  hujjatRaqami,
  warehouseId,
  onYopish,
  onYuklandi,
}: {
  hujjatId: string;
  hujjatRaqami: string;
  warehouseId: string;
  onYopish: () => void;
  onYuklandi: () => void | Promise<void>;
}) {
  const { t } = useTranslation("ombor_hujjat");
  const inputRef = useRef<HTMLInputElement>(null);
  const [fayl, setFayl] = useState<File | null>(null);
  const [zeroMissing, setZeroMissing] = useState(false);
  const [hisobot, setHisobot] = useState<ImportHisoboti | null>(null);
  const [bosqich, setBosqich] = useState<"tekshiruv" | "natija">("tekshiruv");
  const [amal, setAmal] = useState<"dryRun" | "import" | "excel" | null>(null);
  const [xato, setXato] = useState("");
  const [filtr, setFiltr] = useState<Filtr>("muammoli");
  const band = amal !== null;
  // Bir vaqtda faqat oxirgi tekshiruv javobi yoziladi (belgi tez almashtirilsa eski javob ustiga yozmasin).
  const sorovRaqami = useRef(0);

  const holatNomi = (holat: ImportHolati) => t(`stockTakeImport.status.${holat}`);

  async function tekshirish(tanlangan: File, nolga: boolean) {
    const raqam = ++sorovRaqami.current;
    setAmal("dryRun");
    setXato("");
    setHisobot(null);
    setBosqich("tekshiruv");
    try {
      const javob = importHisobotiniOqish(await inventarizatsiyaApi.importQilish(hujjatId, tanlangan, { dryRun: true, zeroMissing: nolga }));
      if (raqam !== sorovRaqami.current) return;
      if (!javob) throw new Error(t("stockTakeImport.errors.badResponse"));
      setHisobot(javob);
      setFiltr(muammoliQatorlar(javob).length ? "muammoli" : "matched");
    } catch (error) {
      if (raqam !== sorovRaqami.current) return;
      setXato(getApiErrorMessage(error));
    } finally {
      if (raqam === sorovRaqami.current) setAmal(null);
    }
  }

  function faylTanlandi(event: ChangeEvent<HTMLInputElement>) {
    const tanlangan = event.target.files?.[0];
    event.target.value = "";
    if (!tanlangan) return;
    const tekshiruv = importFayliXatosi(tanlangan);
    if (tekshiruv) {
      setFayl(null);
      setHisobot(null);
      setXato(t(`stockTakeImport.errors.${tekshiruv}`));
      return;
    }
    setFayl(tanlangan);
    void tekshirish(tanlangan, zeroMissing);
  }

  function nolgaAlmashtirish(qiymat: boolean) {
    setZeroMissing(qiymat);
    // Hisobot (zeroed, ogohlantirishlar) shu belgiga bog'liq — fayl tanlangan bo'lsa qayta tekshiriladi.
    if (fayl && bosqich === "tekshiruv") void tekshirish(fayl, qiymat);
  }

  async function tasdiqlash() {
    if (!fayl || band) return;
    setAmal("import");
    setXato("");
    try {
      const javob = importHisobotiniOqish(await inventarizatsiyaApi.importQilish(hujjatId, fayl, { dryRun: false, zeroMissing }));
      if (!javob) throw new Error(t("stockTakeImport.errors.badResponse"));
      setHisobot(javob);
      setBosqich("natija");
      setFiltr(muammoliQatorlar(javob).length ? "muammoli" : "matched");
      await onYuklandi();
    } catch (error) {
      // zeroMissing bilan aniqlanmagan qator bo'lsa backend hech narsa yozmaydi, tanada yangi hisobot keladi.
      if (xatoKodi(error) === ZERO_REFUSED_KODI) {
        const yangi = importHisobotiniOqish(xatoTanasi(error));
        if (yangi) setHisobot(yangi);
      }
      setXato(getApiErrorMessage(error));
    } finally {
      setAmal(null);
    }
  }

  async function muammolilarniYuklash() {
    if (!hisobot || band) return;
    setAmal("excel");
    try {
      await muammolilarniExcelgaSaqlash(
        muammoliQatorlar(hisobot),
        [t("stockTakeImport.table.row"), t("stockTakeImport.table.status"), t("stockTakeImport.table.product"), t("stockTakeImport.table.message"), t("stockTakeImport.table.code")],
        holatNomi,
        `inventarizatsiya-${hujjatRaqami || hujjatId}-muammoli-qatorlar.xlsx`
      );
    } catch (error) {
      setXato(getApiErrorMessage(error));
    } finally {
      setAmal(null);
    }
  }

  // Faqat fayl tanlash oynasini ochadi: tanlov bekor qilinsa joriy fayl va hisobot saqlanib qoladi (yangisi tanlanganda almashadi).
  function boshqaFayl() {
    inputRef.current?.click();
  }

  const muammolilar = useMemo(() => (hisobot ? muammoliQatorlar(hisobot) : []), [hisobot]);
  const korinadigan = useMemo(() => {
    if (!hisobot) return [];
    if (filtr === "muammoli") return muammolilar;
    if (filtr === "matched") return hisobot.rows.filter((item) => item.status === "matched");
    return hisobot.rows;
  }, [filtr, hisobot, muammolilar]);
  const aniqlanmagan = hisobot ? aniqlanmaganQatorlarSoni(hisobot) : 0;
  const yuklashTosiladi = Boolean(zeroMissing && hisobot && bosqich === "tekshiruv" && aniqlanmagan > 0);
  const natija = bosqich === "natija";

  const kartalar: Array<{ kalit: string; qiymat: number; rang: string }> = hisobot
    ? [
        { kalit: "total", qiymat: hisobot.total, rang: "bg-slate-50 text-slate-700" },
        { kalit: "matched", qiymat: hisobot.matched, rang: "bg-emerald-50 text-emerald-700" },
        { kalit: "notFound", qiymat: hisobot.notFound, rang: hisobot.notFound ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-500" },
        { kalit: "ambiguous", qiymat: hisobot.ambiguous, rang: hisobot.ambiguous ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-500" },
        { kalit: "errors", qiymat: hisobot.errors, rang: hisobot.errors ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-500" },
        { kalit: "surplus", qiymat: hisobot.summary.surplus, rang: "bg-sky-50 text-sky-700" },
        { kalit: "shortage", qiymat: hisobot.summary.shortage, rang: "bg-orange-50 text-orange-700" },
        { kalit: "unchanged", qiymat: hisobot.summary.unchanged, rang: "bg-slate-50 text-slate-600" },
        ...(hisobot.zeroed > 0 ? [{ kalit: "zeroed", qiymat: hisobot.zeroed, rang: "bg-red-50 text-red-600" }] : []),
      ]
    : [];

  return (
    <AppModal onClose={band ? undefined : onYopish}>
      <div role="dialog" aria-modal="true" aria-labelledby="stock-take-import-title" data-inventarizatsiya-import className="scrollbar-hidden max-h-[94dvh] w-full max-w-5xl overflow-y-auto rounded-[28px] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">{t("stockTakeImport.eyebrow", { number: hujjatRaqami })}</p>
            <h2 id="stock-take-import-title" className="mt-1 text-2xl font-black text-slate-900">{t("stockTakeImport.title")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">{t("stockTakeImport.subtitle")}</p>
          </div>
          <button type="button" aria-label={t("stockTakeImport.close")} disabled={band} onClick={onYopish} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 disabled:opacity-50">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          {!natija && (
            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-black text-slate-800">{t("stockTakeImport.step1")}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">{t("stockTakeImport.columnsHint")}</p>
                <div className="mt-3"><InventarizatsiyaShablonTugmasi warehouseId={warehouseId} hujjatRaqami={hujjatRaqami} /></div>
              </section>
              <section className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-black text-slate-800">{t("stockTakeImport.step2")}</h3>
                <label className={cn("mt-2 flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition", zeroMissing ? "border-red-200 bg-red-50/70" : "border-slate-200 hover:border-slate-300")}>
                  <input type="checkbox" data-zero-missing checked={zeroMissing} disabled={band} onChange={(event) => nolgaAlmashtirish(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-bold", zeroMissing ? "text-red-700" : "text-slate-800")}>{t("stockTakeImport.zeroMissing")}</span>
                    <span className={cn("mt-0.5 block text-xs leading-5", zeroMissing ? "text-red-600" : "text-slate-500")}>{t("stockTakeImport.zeroMissingHint")}</span>
                  </span>
                </label>
              </section>
            </div>
          )}

          {!natija && (
            <div>
              <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={band} onChange={faylTanlandi} className="sr-only" aria-label={t("stockTakeImport.chooseFile")} />
              <button type="button" data-fayl-tanlash disabled={band} onClick={() => inputRef.current?.click()} className="flex w-full items-center justify-center gap-3 rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 px-5 py-5 font-black text-blue-700 transition hover:bg-blue-50 disabled:opacity-60">
                {amal === "dryRun" ? <LoaderCircle size={21} className="animate-spin" /> : <Upload size={21} />}
                <span className="min-w-0 truncate">{amal === "dryRun" ? t("stockTakeImport.checking") : fayl ? fayl.name : t("stockTakeImport.chooseFile")}</span>
              </button>
              <p className="mt-2 text-center text-xs font-semibold text-slate-400">{t("stockTakeImport.limits", { rows: IMPORT_MAX_QATOR.toLocaleString("ru-RU") })}</p>
            </div>
          )}

          {xato && (
            <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <span>{xato}</span>
            </div>
          )}

          {hisobot && (
            <>
              <div className={cn("rounded-2xl border p-4", natija ? "border-emerald-100 bg-emerald-50/70" : "border-blue-100 bg-blue-50/60")}>
                <p className={cn("font-black", natija ? "text-emerald-700" : "text-blue-700")}>
                  {natija ? t("stockTakeImport.importDone", { count: hisobot.imported }) : t("stockTakeImport.dryRunDone")}
                </p>
                <p className={cn("mt-1 text-sm leading-6", natija ? "text-emerald-800" : "text-blue-800")}>
                  {natija ? t("stockTakeImport.importDoneHint") : t("stockTakeImport.dryRunHint")}
                </p>
              </div>

              {hisobot.warnings.length > 0 && (
                <div data-import-ogohlantirish className="space-y-2">
                  {hisobot.warnings.map((ogohlantirish) => (
                    <div key={ogohlantirish.code} className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                      <div>
                        <p className="font-bold">
                          {ogohlantirish.message ||
                            (ogohlantirish.code === ZERO_MISSING_KODI
                              ? t("stockTakeImport.warnings.zeroMissing", { count: ogohlantirish.count ?? hisobot.zeroed })
                              : ogohlantirish.code === ZERO_UNRESOLVED_KODI
                                ? t("stockTakeImport.warnings.zeroUnresolved", { count: ogohlantirish.count ?? 0 })
                                : ogohlantirish.code)}
                        </p>
                        {ogohlantirish.code === ZERO_UNRESOLVED_KODI && <p className="mt-1 text-xs leading-5">{t("stockTakeImport.warnings.zeroUnresolvedHint")}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div data-import-kartalar className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {kartalar.map((karta) => (
                  <div key={karta.kalit} data-karta={karta.kalit} className={cn("min-w-0 rounded-2xl p-3", karta.rang)}>
                    <p className="wrap-break-word text-[11px] font-black uppercase leading-4 tracking-[0.06em] opacity-75">{t(`stockTakeImport.stats.${karta.kalit}`)}</p>
                    <p className="mt-1 truncate text-xl font-black tabular-nums">{karta.qiymat.toLocaleString("ru-RU")}</p>
                  </div>
                ))}
              </div>

              {hisobot.rows.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <div role="tablist" aria-label={t("stockTakeImport.filterAria")} className="flex flex-wrap gap-1.5">
                      {(["muammoli", "matched", "hammasi"] as const).map((kalit) => {
                        const soni = kalit === "muammoli" ? muammolilar.length : kalit === "matched" ? hisobot.rows.length - muammolilar.length : hisobot.rows.length;
                        return (
                          <button key={kalit} type="button" role="tab" aria-selected={filtr === kalit} data-filtr={kalit} onClick={() => setFiltr(kalit)} className={cn("h-8 rounded-lg px-3 text-xs font-bold transition", filtr === kalit ? "bg-blue-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-blue-50")}>
                            {t(`stockTakeImport.filters.${kalit}`)} · {soni.toLocaleString("ru-RU")}
                          </button>
                        );
                      })}
                    </div>
                    {muammolilar.length > 0 && (
                      <button type="button" data-muammoli-excel disabled={band} onClick={() => void muammolilarniYuklash()} className="inline-flex h-8 items-center gap-2 rounded-lg bg-white px-3 text-xs font-bold text-slate-700 ring-1 ring-slate-200 transition hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60">
                        {amal === "excel" ? <LoaderCircle size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}
                        {t("stockTakeImport.downloadProblems")}
                      </button>
                    )}
                  </div>
                  <div className="max-h-105 overflow-auto">
                    <SmartTable tableId="Ombor/InventarizatsiyaImporti/table-1" replaceColumnControls><table className="min-w-full text-left text-sm">
                      <thead className="sticky top-0 z-1 bg-white text-xs font-black uppercase tracking-[0.06em] text-slate-500 shadow-[0_1px_0_#e2e8f0]">
                        <tr>
                          <th data-column-id="row" className="px-4 py-3">{t("stockTakeImport.table.row")}</th>
                          <th data-column-id="status" className="px-4 py-3">{t("stockTakeImport.table.status")}</th>
                          <th data-column-id="product" className="px-4 py-3">{t("stockTakeImport.table.product")}</th>
                          <th data-column-id="system" className="px-4 py-3 text-right">{t("stockTakeImport.table.system")}</th>
                          <th data-column-id="actual" className="px-4 py-3 text-right">{t("stockTakeImport.table.actual")}</th>
                          <th data-column-id="diff" className="px-4 py-3 text-right">{t("stockTakeImport.table.diff")}</th>
                          <th data-column-id="message" className="px-4 py-3">{t("stockTakeImport.table.message")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {korinadigan.slice(0, KORSATISH_CHEGARASI).map((item) => {
                          const farq = sonQiymati(item.diff);
                          return (
                            <tr key={item.row} data-import-qator={item.status}>
                              <td className="px-4 py-2.5 font-black tabular-nums text-slate-800">{item.row}</td>
                              <td className="px-4 py-2.5"><span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ring-1", HOLAT_RANGI[item.status])}>{holatNomi(item.status)}</span></td>
                              <td className="min-w-48 px-4 py-2.5 font-semibold text-slate-800">{item.name ?? "—"}{item.unit && <span className="ml-1 font-normal text-slate-400">({item.unit})</span>}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">{son(item.systemQty)}</td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums font-semibold text-slate-800">
                                {son(item.actualQty)}
                                {item.entered && <span className="block text-[11px] font-medium text-slate-400">{t("stockTakeImport.entered", { quantity: son(item.entered.quantity), unit: item.entered.unit })}</span>}
                              </td>
                              <td className={cn("px-4 py-2.5 text-right font-bold tabular-nums", farq == null ? "text-slate-400" : farq > 0 ? "text-emerald-600" : farq < 0 ? "text-red-600" : "text-slate-500")}>
                                {farq == null ? "—" : `${farq > 0 ? "+" : ""}${sonFormat.format(farq)}`}
                              </td>
                              <td className="min-w-64 px-4 py-2.5 text-slate-600">{item.message ?? "—"}</td>
                            </tr>
                          );
                        })}
                        {korinadigan.length === 0 && (
                          <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-400">{t("stockTakeImport.emptyFilter")}</td></tr>
                        )}
                      </tbody>
                    </table></SmartTable>
                  </div>
                  {korinadigan.length > KORSATISH_CHEGARASI && (
                    <p className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-500">{t(filtr === "muammoli" ? "stockTakeImport.moreRows" : "stockTakeImport.moreRowsPlain", { shown: KORSATISH_CHEGARASI, total: korinadigan.length.toLocaleString("ru-RU") })}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          {yuklashTosiladi && <p className="text-xs font-semibold text-red-600 sm:mr-auto">{t("stockTakeImport.zeroBlocked", { count: aniqlanmagan })}</p>}
          <button type="button" disabled={band} onClick={onYopish} className="h-11 rounded-2xl bg-slate-100 px-5 font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50">
            {t(natija ? "stockTakeImport.done" : "stockTakeImport.close")}
          </button>
          {hisobot && !natija && (
            <button type="button" disabled={band} onClick={boshqaFayl} className="h-11 rounded-2xl border border-slate-200 bg-white px-5 font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">
              {t("stockTakeImport.anotherFile")}
            </button>
          )}
          {hisobot && !natija && (
            <button
              type="button"
              data-import-tasdiqlash
              disabled={band || !fayl || hisobot.matched + hisobot.zeroed === 0 || yuklashTosiladi}
              onClick={() => void tasdiqlash()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 font-black text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              {amal === "import" && <LoaderCircle size={17} className="animate-spin" />}
              {t("stockTakeImport.confirm", { count: hisobot.matched + hisobot.zeroed })}
            </button>
          )}
        </div>
      </div>
    </AppModal>
  );
}
