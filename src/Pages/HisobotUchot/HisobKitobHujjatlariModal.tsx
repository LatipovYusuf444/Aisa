import { useEffect, useRef, useState } from "react";
import { Download, FileText, RefreshCw, X } from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import { counterpartyBalanceReportApi } from "@/api/reportsApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { kunMatni } from "@/lib/hujjatSanasi";
import KengaytiriladiganJadval, { type Ustun } from "./KengaytiriladiganJadval";
import YuklanmoqdaHolati from "./YuklanmoqdaHolati";
import { hisobotPulMatni, type HisobotValyutasi } from "./hisobotValyutasi";
import { hisobKitobHujjatlariniMoslash, hujjatOchishTuri, type HisobKitobHujjatQatori } from "./hisobKitobHujjatlari";
import HujjatKorish from "./HujjatKorish";
import type { TovarHarakati } from "./types";
import { boshlangichQoldiqTuri } from "@/lib/mijozAvansi";
import type { CounterpartyType } from "@/types/reports";

// Boshlang'ich qoldiq (OPENING_DEBT) ikki yo'nalishda: AVB- — mijoz avansi, YAB- — yetkazib beruvchining bizga qarzi.
const BOSHLANGICH_TURLARI = { qarz: "Boshlang'ich qarz", avans: "Boshlang'ich avans", bizgaQarz: "Boshlang'ich qarz (bizga)" } as const;
const hujjatTuriNomi = (row: HisobKitobHujjatQatori) =>
  row.turi === "OPENING_DEBT" ? BOSHLANGICH_TURLARI[boshlangichQoldiqTuri(row.hujjat)] : HUJJAT_TURLARI[row.turi] ?? "Hujjat";

const HUJJAT_TURLARI: Record<string, string> = {
  SALE: "Sotuv", OPENING_DEBT: "Boshlang'ich qarz", PURCHASE: "Xarid", PAYMENT: "To'lov",
  CUSTOMER_PAYMENT: "Mijoz to'lovi", SUPPLIER_PAYMENT: "Yetkazib beruvchiga to'lov",
  SALE_RETURN: "Sotuvni qaytarish", PURCHASE_RETURN: "Tovar qaytarish", SUPPLIER_RETURN: "Pul qaytishi", SUPPLIER_BONUS: "Zavod bonusi",
  ACCOUNT: "Hisob harakati", CHANGE: "Qaytim", RETURN: "Qaytarish", CUSTOMER_REFUND: "Mijozga qaytarish",
};

export default function HisobKitobHujjatlariModal({ counterpartyId, counterpartyType, nomi, currency, aktSverka = false, onClose }: {
  counterpartyId: string;
  counterpartyType: CounterpartyType;
  nomi: string;
  currency: HisobotValyutasi;
  aktSverka?: boolean;
  onClose: () => void;
}) {
  const [qatorlar, setQatorlar] = useState<HisobKitobHujjatQatori[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState("");
  const [yangilanish, setYangilanish] = useState(0);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [pdfYuklanmoqda, setPdfYuklanmoqda] = useState(false);
  const [pdfXato, setPdfXato] = useState("");
  const pdfSorov = useRef<AbortController | null>(null);
  // Bosilgan qator hujjati (Xarid — kirim hujjati mahsulotlari bilan, Sotuv — sotuv oynasi): Tovar harakati hisobotidagi HujjatKorish.
  const [ochiqHujjat, setOchiqHujjat] = useState<TovarHarakati | null>(null);

  function hujjatniOchish(row: HisobKitobHujjatQatori) {
    const type = hujjatOchishTuri(row);
    if (!type) return;
    setOchiqHujjat({
      id: row.id, refId: row.refId, type, sana: row.sana, hujjatRaqam: row.hujjat,
      hujjatTuri: type === "SALE" ? "realizatsiya" : "kirim",
      productId: "", xarakteristikaId: "", categoryId: "", warehouseId: "", filialId: "", miqdor: 0, customerId: "", supplierId: "",
    });
  }
  const aktMavjud = aktSverka && counterpartyType !== "SUPPLIER";
  const davrXatosi = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  useEffect(() => () => pdfSorov.current?.abort(), []);

  useEffect(() => {
    let active = true;
    setYuklanmoqda(true);
    setQatorlar([]);
    setXato("");
    if (davrXatosi) {
      setYuklanmoqda(false);
      return;
    }
    counterpartyBalanceReportApi.hujjatlar(counterpartyType, counterpartyId, { currency, dateFrom, dateTo })
      .then((raw) => { if (active) setQatorlar(hisobKitobHujjatlariniMoslash(raw, currency)); })
      .catch((error) => { if (active) setXato(getApiErrorMessage(error)); })
      .finally(() => { if (active) setYuklanmoqda(false); });
    return () => { active = false; };
  }, [counterpartyId, counterpartyType, currency, dateFrom, dateTo, davrXatosi, yangilanish]);

  async function aktniYuklash() {
    if (!aktSverka || counterpartyType === "SUPPLIER" || davrXatosi || pdfSorov.current) return;
    const controller = new AbortController();
    pdfSorov.current = controller;
    setPdfXato("");
    setPdfYuklanmoqda(true);
    try {
      await counterpartyBalanceReportApi.aktPdf(counterpartyType, counterpartyId, { dateFrom, dateTo }, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setPdfXato(getApiErrorMessage(error));
    } finally {
      pdfSorov.current = null;
      if (!controller.signal.aborted) setPdfYuklanmoqda(false);
    }
  }

  const pul = (summa: number | null) => summa === null ? "—" : hisobotPulMatni(summa, currency);
  const ustunlar: Ustun<HisobKitobHujjatQatori>[] = [
    { id: "hujjat", nom: "Hujjat", kenglik: 230, katak: (row) => <div>
      {hujjatOchishTuri(row)
        // Tugma bosilishi qatorga ko'tariladi (onQatorBosildi) — klaviatura bilan ham ochiladi.
        ? <button type="button" data-hujjat-ochish title="Hujjatni ochish" className="font-bold text-blue-600 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300">{row.hujjat}</button>
        : <p className="font-bold text-slate-900">{row.hujjat}</p>}
      <p className="mt-1 text-xs text-slate-500">{hujjatTuriNomi(row)}</p>
    </div> },
    { id: "sana", nom: "Sana", kenglik: 140, katak: (row) => kunMatni(row.sana) || "—" },
    { id: "debet", nom: "Debet", kenglik: 170, hizalash: "right", katak: (row) => pul(row.debet) },
    { id: "kredit", nom: "Kredit", kenglik: 170, hizalash: "right", katak: (row) => <span className="text-emerald-600">{pul(row.kredit)}</span> },
    { id: "qoldiq", nom: "Qoldiq", kenglik: 180, hizalash: "right", katak: (row) => <span className="font-bold">{pul(row.qoldiq)}</span> },
  ];

  return <AppModal onClose={onClose} actionRail={false}>
    <section role="dialog" aria-modal="true" aria-labelledby="balance-documents-title" className="max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
      <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600"><FileText size={21} /></span>
          <div className="min-w-0"><p className="text-xs font-semibold text-slate-500">O'zaro hisob-kitob · Hujjatlar</p><h2 id="balance-documents-title" className="mt-1 truncate text-xl font-bold text-slate-900">{nomi}</h2></div>
        </div>
        <button type="button" onClick={onClose} aria-label="Hujjatlar oynasini yopish" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"><X size={20} /></button>
      </header>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700">{currency === "USD" ? "Dollar · USD" : "So'm · UZS"}</span>{!yuklanmoqda && !davrXatosi && <span className="text-sm text-slate-500">{qatorlar.length} ta hujjat</span>}</div>
          {aktMavjud && <button type="button" onClick={() => void aktniYuklash()} disabled={pdfYuklanmoqda || davrXatosi} aria-busy={pdfYuklanmoqda} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-sm font-bold text-orange-700 hover:bg-orange-100 disabled:opacity-50">
            <Download size={16} aria-hidden />{pdfYuklanmoqda ? "PDF yuklanmoqda…" : "Akt sverka (PDF)"}
          </button>}
        </div>
        {aktMavjud && <fieldset disabled={pdfYuklanmoqda} className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Boshlanish sanasi
            <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => { setDateFrom(event.target.value); setPdfXato(""); }} className="min-h-10 min-w-0 rounded-xl border border-slate-200 px-3" />
          </label>
          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Tugash sanasi
            <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => { setDateTo(event.target.value); setPdfXato(""); }} className="min-h-10 min-w-0 rounded-xl border border-slate-200 px-3" />
          </label>
        </fieldset>}
        {davrXatosi && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">Boshlanish sanasi tugash sanasidan oldin yoki unga teng bo‘lishi kerak.</p>}
        {pdfXato && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{pdfXato}</p>}
        {xato && <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700"><p>{xato}</p><button type="button" disabled={yuklanmoqda} onClick={() => setYangilanish((value) => value + 1)} className="mt-2 inline-flex items-center gap-2 font-semibold"><RefreshCw size={14} />Qayta yuklash</button></div>}
        {!davrXatosi && (yuklanmoqda ? <YuklanmoqdaHolati /> : qatorlar.length ? <KengaytiriladiganJadval tableId="HisobotUchot/HisobKitobHujjatlariModal/kengaytiriladiganjadval-1" ustunlar={ustunlar} qatorlar={qatorlar}
          onQatorBosildi={hujjatniOchish} qatorKlass={(row) => (hujjatOchishTuri(row) ? "" : "!cursor-default")} /> : !xato && <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-12 text-center text-sm text-slate-500">Bu valyutada hujjatlar topilmadi.</div>)}
      </div>
    </section>
    {ochiqHujjat && <HujjatKorish harakat={ochiqHujjat} onYopish={() => setOchiqHujjat(null)} />}
  </AppModal>;
}
