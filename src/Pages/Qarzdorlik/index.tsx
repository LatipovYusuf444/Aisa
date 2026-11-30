import SmartTable from "@/Components/common/smart-table/SmartTable";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, CircleDollarSign, RefreshCw, Search, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import JadvalYuklanmoqda from "@/Pages/Savdo/JadvalYuklanmoqda";
import type { Sotuv } from "@/types/savdo";
import { mijozNomi, pulniFormatlash, sananiFormatlash, sotuvHolati, sotuvQarzdorlikSummasi, sotuvRaqami, sotuvSummasi, sotuvTolanganSummasi, sotuvValyutasi } from "@/Pages/Savdo/savdoYordamchilari";
import TablePagination from "@/Components/common/TablePagination";
import { sotuvlarRoyxatiniOlish } from "@/api/savdoApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { obyektQarzJamlariniOlish, type ObyektQarzJami } from "@/api/mijozQarzlariApi";
import { useSavdoStore } from "@/store/savdoStore";

type Props = {
  sotuvlar: Sotuv[];
  onSotuvniOchish: (sotuv: Sotuv) => Promise<void> | void;
  onYangilash: () => Promise<void> | void;
  yuklanmoqda?: boolean;
};
type Tur = "BARCHASI" | "MIJOZ" | "KOMPANIYA";

const kompaniyami = (sotuv: Sotuv) => Boolean(sotuv.clientCompanyId || sotuv.clientCompany);

export default function Qarzdorliklar({ sotuvlar, onSotuvniOchish, onYangilash, yuklanmoqda = false }: Props) {
  const { t } = useTranslation("qarzdorlik");
  const telefon = useCallback((sotuv: Sotuv) => sotuv.customer?.phone || sotuv.clientCompany?.phone || sotuv.walkInCustomerPhone || t("noPhone"), [t]);
  const [qidiruv, setQidiruv] = useState("");
  const [tur, setTur] = useState<Tur>("BARCHASI");
  const [yangilanmoqda, setYangilanmoqda] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [openingDebts, setOpeningDebts] = useState<Sotuv[]>([]);
  const [openingLoaded, setOpeningLoaded] = useState(false);
  const [openingLoading, setOpeningLoading] = useState(true);
  const [openingError, setOpeningError] = useState("");
  const [revision, setRevision] = useState(0);
  const [guruhlangan, setGuruhlangan] = useState(false);
  const [obyektJamlar, setObyektJamlar] = useState<ObyektQarzJami[]>([]);
  const [jamlarHolati, setJamlarHolati] = useState({ yuklanmoqda: false, xato: "" });
  useEffect(() => {
    if (!guruhlangan) return;
    const controller = new AbortController();
    setJamlarHolati({ yuklanmoqda: true, xato: "" });
    void obyektQarzJamlariniOlish(controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      setObyektJamlar(items);
      setJamlarHolati({ yuklanmoqda: false, xato: "" });
    }).catch((error) => {
      if (!controller.signal.aborted) setJamlarHolati({ yuklanmoqda: false, xato: getApiErrorMessage(error) });
    });
    return () => controller.abort();
  }, [guruhlangan, revision]);
  // GET /sales?openingDebt=true qatorlarida faqat customerId bor (customer obyekti kelmaydi): Savdo sahifasidagidek
  // do'kon ro'yxatlaridan boyitiladi, ro'yxatda yo'q mijozlar id bo'yicha olinadi — aks holda nom "Doimiy mijoz" bo'lib qoladi.
  const sotuvlarniBoyitish = useSavdoStore((state) => state.sotuvlarniBoyitish);
  const mijozlarniTuldirish = useSavdoStore((state) => state.mijozlarniTuldirish);
  const mijozlarniOldindanYuklash = useSavdoStore((state) => state.mijozlarniOldindanYuklash);
  const mijozlar = useSavdoStore((state) => state.mijozlar);
  const mijozKompaniyalari = useSavdoStore((state) => state.mijozKompaniyalari);
  const [mijozlarTayyor, setMijozlarTayyor] = useState(false);
  useEffect(() => { void mijozlarniOldindanYuklash().finally(() => setMijozlarTayyor(true)); }, [mijozlarniOldindanYuklash]);
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener("savdo:yangilandi", refresh);
    return () => window.removeEventListener("savdo:yangilandi", refresh);
  }, []);
  useEffect(() => {
    let active = true;
    setOpeningLoading(true);
    setOpeningError("");
    void sotuvlarRoyxatiniOlish({ openingDebt: true })
      .then((items) => { if (active) { setOpeningDebts(items.filter((item) => item.isOpeningDebt)); setOpeningLoaded(true); } })
      .catch((cause) => { if (active) setOpeningError(getApiErrorMessage(cause)); })
      .finally(() => { if (active) setOpeningLoading(false); });
    return () => { active = false; };
  }, [revision]);
  const boyitilganQarzlar = useMemo(
    () => sotuvlarniBoyitish(openingDebts),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sotuvlarniBoyitish do'kon holatidagi mijozlar/kompaniyalar ro'yxatini o'qiydi
    [openingDebts, mijozlar, mijozKompaniyalari, sotuvlarniBoyitish]
  );
  useEffect(() => {
    if (!mijozlarTayyor) return;
    const idlar = boyitilganQarzlar.flatMap((sotuv) => (sotuv.customerId && !sotuv.customer ? [sotuv.customerId] : []));
    if (idlar.length > 0) void mijozlarniTuldirish(idlar);
  }, [mijozlarTayyor, boyitilganQarzlar, mijozlarniTuldirish]);
  const hujjatlar = useMemo(() => Array.from(new Map([
    ...(openingLoaded ? sotuvlar.filter((item) => !item.isOpeningDebt) : sotuvlar),
    ...boyitilganQarzlar,
  ].map((item) => [item.id, item])).values()), [sotuvlar, boyitilganQarzlar, openingLoaded]);
  const qarzlar = useMemo(() => hujjatlar
    .filter((sotuv) => sotuvHolati(sotuv) === "CONFIRMED" && sotuvQarzdorlikSummasi(sotuv) > 0)
    .sort((a, b) => sotuvQarzdorlikSummasi(b) - sotuvQarzdorlikSummasi(a)), [hujjatlar]);
  const rows = useMemo(() => {
    const q = qidiruv.trim().toLowerCase();
    return qarzlar.filter((sotuv) => {
      const turMos = tur === "BARCHASI" || (tur === "KOMPANIYA" ? kompaniyami(sotuv) : !kompaniyami(sotuv));
      return turMos && (!q || [mijozNomi(sotuv), telefon(sotuv), sotuvRaqami(sotuv), sotuv.obyekt?.name ?? ""].join(" ").toLowerCase().includes(q));
    });
  }, [qarzlar, qidiruv, tur, telefon]);
  const visibleRows = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page, pageSize]);
  const obyektliQarzBor = qarzlar.some((sotuv) => sotuv.obyektId || sotuv.obyekt?.id);
  const jamlar = guruhlangan ? obyektJamlar.filter((row) =>
    [row.fullName, row.phone, row.obyektName ?? t("common:obyekt.none")].join(" ").toLowerCase().includes(qidiruv.trim().toLowerCase()),
  ) : [];
  useEffect(() => { setPage(1); }, [rows, pageSize]);
  async function yangilash() {
    setRevision((value) => value + 1);
    setYangilanmoqda(true);
    try { await onYangilash(); } finally { setYangilanmoqda(false); }
  }
  const turNomi: Record<Tur, string> = {
    BARCHASI: t("types.all"),
    MIJOZ: t("types.customer"),
    KOMPANIYA: t("types.company"),
  };

  return <section className="overflow-hidden rounded-[32px] border border-orange-100 bg-white shadow-[0_24px_70px_rgba(37,99,235,.08)]">
    <div className="bg-gradient-to-br from-[#F8FAFC] via-white to-orange-50/60 px-6 py-7 sm:px-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[.2em] text-orange-500"><CircleDollarSign size={17}/> {t("eyebrow")}</p>
          <h1 className="savdo-section-title mt-2">{t("title")}</h1>
          <p className="mt-2 text-sm font-semibold text-slate-500">{t("subtitle")}</p>
        </div>
        <button onClick={() => void yangilash()} disabled={yangilanmoqda} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-black text-white shadow-lg shadow-orange-200 hover:bg-orange-600 disabled:opacity-60">
          <RefreshCw size={17} className={yangilanmoqda ? "animate-spin" : ""}/> {t("refresh")}
        </button>
      </div>
    </div>
    <div className="flex flex-col gap-3 border-y border-orange-100 px-6 py-5 lg:flex-row lg:justify-between sm:px-8">
      <label className="flex h-11 w-full items-center gap-3 rounded-2xl border border-orange-100 bg-[#F8FAFC] px-4 focus-within:border-orange-300 lg:max-w-lg">
        <Search size={18} className="text-orange-400"/><input value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} placeholder={t(guruhlangan ? "obyektSearchPlaceholder" : "searchPlaceholder")} className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"/>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {(obyektliQarzBor || guruhlangan) && <button type="button" aria-pressed={guruhlangan} onClick={() => setGuruhlangan((value) => !value)} className={`h-10 rounded-xl px-4 text-xs font-black ring-1 ring-orange-200 ${guruhlangan ? "bg-orange-100 text-orange-800" : "bg-white text-slate-600"}`}>{t("groupByObyekt")}</button>}
        {!guruhlangan && <div className="grid grid-cols-3 rounded-2xl bg-slate-100 p-1">
        {(["BARCHASI", "MIJOZ", "KOMPANIYA"] as Tur[]).map((item) => <button key={item} onClick={() => setTur(item)} className={`rounded-xl px-3 py-2 text-xs font-black sm:px-5 ${tur === item ? "bg-white text-orange-600 shadow-sm" : "text-slate-500"}`}>{turNomi[item]}</button>)}
        </div>}
      </div>
    </div>
    {guruhlangan ? (
      <div className="px-6 py-5 sm:px-8">
        {jamlarHolati.yuklanmoqda ? <JadvalYuklanmoqda ikonka={<Building2 size={24} />} />
          : jamlarHolati.xato ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{jamlarHolati.xato}</p>
          : jamlar.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">{t("empty.title")}</p>
          : <ul className="divide-y divide-orange-100">
            {jamlar.map((row) => (
              <li key={`${row.customerId}:${row.obyektId ?? "NONE"}:${row.currency}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-black text-slate-900">{row.fullName} · {row.obyektName ?? t("common:obyekt.none")}</p>
                  <p className="text-xs font-semibold text-slate-500">{[row.phone, t("footer.count", { count: row.salesCount })].filter(Boolean).join(" · ")}</p>
                </div>
                <p className="font-black tabular-nums text-red-600">{pulniFormatlash(row.totalDebt, row.currency)}</p>
              </li>
            ))}
          </ul>}
      </div>
    ) : <>
    {openingError && <p role="alert" className="mx-6 my-3 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{openingError}</p>}
    <div className="overflow-x-auto"><SmartTable tableId="Qarzdorlik/index/table-1" replaceColumnControls><table className="w-full min-w-[950px] text-left text-sm">
      <thead className="bg-[#F8FAFC] text-xs font-black uppercase text-slate-400"><tr><th data-column-id="h1" className="px-8 py-4">{t("table.customer")}</th><th data-column-id="h2" className="px-5 py-4">{t("table.sale")}</th><th data-column-id="h3" className="px-5 py-4">{t("table.total")}</th><th data-column-id="h4" className="px-5 py-4">{t("table.paid")}</th><th data-column-id="h5" className="px-5 py-4">{t("table.debt")}</th><th data-column-id="h6" className="px-5 py-4">{t("table.date")}</th></tr></thead>
      <tbody className="divide-y divide-orange-100/70">{visibleRows.map((sotuv) => <tr key={sotuv.id} onClick={() => void onSotuvniOchish(sotuv)} className="cursor-pointer hover:bg-orange-50/50">
        <td className="px-8 py-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-50 text-orange-500 ring-1 ring-orange-100">{kompaniyami(sotuv) ? <Building2 size={18}/> : <UserRound size={18}/>}</span><div><p className="font-black text-slate-900">{mijozNomi(sotuv)}</p><p className="mt-0.5 text-xs font-semibold text-slate-400">{telefon(sotuv)}</p>{sotuv.obyekt?.name && <p data-testid="qarz-obyekti" className="mt-1 w-fit max-w-[220px] truncate rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700" title={sotuv.obyekt.name}>{t("common:obyekt.label")}: {sotuv.obyekt.name}</p>}</div></div></td>
        <td className="px-5 py-5 font-semibold text-slate-900">{sotuvRaqami(sotuv)}{sotuv.isOpeningDebt && <span className="mt-1 block w-fit rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">{t("xaridor_uchot:openingDebt.title")}</span>}</td><td className="px-5 py-5 font-bold text-slate-700">{pulniFormatlash(sotuvSummasi(sotuv), sotuvValyutasi(sotuv))}</td><td className="px-5 py-5 font-bold text-emerald-600">{pulniFormatlash(sotuvTolanganSummasi(sotuv), sotuvValyutasi(sotuv))}</td><td className="px-5 py-5"><span className="rounded-xl bg-red-50 px-3 py-2 font-black text-red-600 ring-1 ring-red-100">{pulniFormatlash(sotuvQarzdorlikSummasi(sotuv), sotuvValyutasi(sotuv))}</span></td><td className="px-5 py-5 font-semibold text-slate-500">{sananiFormatlash(sotuv.date ?? sotuv.confirmedAt ?? sotuv.createdAt)}</td>
      </tr>)}</tbody>
    </table></SmartTable></div>
    <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    {(yuklanmoqda || openingLoading) && rows.length === 0 && <JadvalYuklanmoqda ikonka={<CircleDollarSign size={24} />} />}
    {!yuklanmoqda && !openingLoading && rows.length === 0 && <div className="px-6 py-20 text-center"><CircleDollarSign className="mx-auto text-orange-200" size={42}/><h2 className="mt-3 text-lg font-black text-slate-800">{t("empty.title")}</h2><p className="mt-1 text-sm font-semibold text-slate-400">{t("empty.subtitle")}</p></div>}
    <div className="flex justify-between border-t border-orange-100 bg-[#F8FAFC] px-8 py-4 text-xs font-bold text-slate-500"><span>{t("footer.count", { count: rows.length })}</span><span>{t("footer.hint")}</span></div>
    </>}
  </section>;
}
