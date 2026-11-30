import SmartTable from "@/Components/common/smart-table/SmartTable";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ReceiptText, RotateCcw, UserRound } from "lucide-react";
import TablePagination from "@/Components/common/TablePagination";
import HujjatOchirish from "@/Components/common/HujjatOchirish";
import TolovTuriBelgisi from "@/Components/common/TolovTuriBelgisi";
import { tolovlarniTurBoyichaYigish } from "@/lib/tolovTuriRanglari";
import { KiritilganBelgisi } from "@/Components/common/HujjatSanasi";
import { sotuvJadvalNomi, sotuvSarlavhaMijozi } from "@/lib/sotuvNomi";
import { sotuvMasulMalumoti } from "@/lib/sotuvMasulMalumoti";
import { sotuvObyektNomi } from "@/lib/sotuvObyekti";
import { useSavdoStore } from "@/store/savdoStore";
import { useAuthProfileStore } from "@/store/authProfileStore";
import type { Qaytarish, Sotuv, TolovTuri } from "@/types/savdo";
import {
  mijozNomi,
  sotuvdaMijozBiriktirilganmi,
  pulniFormatlash,
  sotuvValyutasi,
  qaytarishSummasi,
  sotuvChegirmaSummasi,
  sotuvHolati,
  sotuvMahsulotiId,
  sotuvMahsulotiMiqdori,
  sotuvQarzdorlikSummasi,
  sotuvRaqami,
  sotuvSummasi,
  sotuvTolanganSummasi,
  tolovFoizi,
} from "./savdoYordamchilari";

type SotuvlarJadvaliProps = {
  tableId: string;
  sotuvlar: Sotuv[];
  onSotuvniOchish: (sotuv: Sotuv) => void;
  qaytarishlar?: Qaytarish[];
  onQaytarish?: (sotuv: Sotuv) => void;
  onOchirish?: (sotuvId: string) => Promise<boolean>;
  onTiklash?: (sotuvId: string) => Promise<boolean>;
  tarixKorinish?: boolean;
  boshMatn?: string;
  // Berilsa, sotuvlar serverdan sahifalab keladi: jadval ularni qayta bo'lmaydi, sahifalash serverniki bo'ladi.
  serverSahifalash?: {
    page: number;
    pageSize: number;
    total: number;
    yuklanmoqda?: boolean;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
  };
};

function qaytarishTasdiqlangan(qaytarish: Qaytarish) {
  return String(qaytarish.status ?? "").toUpperCase() === "CONFIRMED";
}

type TarixHolat = "SOLD" | "PARTIALLY_RETURNED" | "FULLY_RETURNED";

function qaytarishStatistikasi(sotuv: Sotuv, qaytarishlar: Qaytarish[]) {
  const sotuvQaytarishlari = qaytarishlar.filter(
    (qaytarish) => qaytarish.saleId === sotuv.id && qaytarishTasdiqlangan(qaytarish)
  );
  const qaytarilganSumma = sotuvQaytarishlari.reduce(
    (summa, qaytarish) => summa + qaytarishSummasi(qaytarish),
    0
  );
  const items = sotuv.items ?? [];
  const jamiSotilgan = items.reduce(
    (summa, item) => summa + Math.max(sotuvMahsulotiMiqdori(item), 0),
    0
  );
  const jamiQaytarilgan = items.reduce((summa, item) => {
    const saleItemId = sotuvMahsulotiId(item);
    return (
      summa +
      sotuvQaytarishlari.reduce((qaytSumma, qaytarish) => {
        const itemSumma =
          qaytarish.items
            ?.filter((qaytItem) => qaytItem.saleItemId === saleItemId)
            .reduce((jami, qaytItem) => jami + Number(qaytItem.quantity ?? 0), 0) ?? 0;
        return qaytSumma + itemSumma;
      }, 0)
    );
  }, 0);

  const holat: TarixHolat =
    jamiSotilgan > 0 && jamiQaytarilgan >= jamiSotilgan
      ? "FULLY_RETURNED"
      : jamiQaytarilgan > 0 || qaytarilganSumma > 0
        ? "PARTIALLY_RETURNED"
        : "SOLD";

  return { holat, qaytarilganSumma };
}

const tarixHolatMatni = {
  SOLD: "sotuvlarJadvali.holatlar.SOLD",
  PARTIALLY_RETURNED: "sotuvlarJadvali.holatlar.PARTIALLY_RETURNED",
  FULLY_RETURNED: "sotuvlarJadvali.holatlar.FULLY_RETURNED",
} as const;

const tolovTuriKaliti: Record<TolovTuri, string> = {
  CASH: "sotuvlarJadvali.tolovTuri.CASH",
  CARD: "sotuvlarJadvali.tolovTuri.CARD",
  BANK: "sotuvlarJadvali.tolovTuri.BANK",
  DEBT: "sotuvlarJadvali.tolovTuri.DEBT",
  BALANCE: "sotuvlarJadvali.tolovTuri.BALANCE",
};

const tarixHolatClass = {
  SOLD: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  PARTIALLY_RETURNED: "bg-amber-50 text-amber-700 ring-amber-100",
  FULLY_RETURNED: "bg-red-50 text-red-600 ring-red-100",
} as const;

const sotuvHolatiStili = {
  DRAFT: "bg-amber-50 text-amber-700 ring-amber-100",
  CONFIRMED: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  CANCELLED: "bg-red-50 text-red-600 ring-red-100",
} as const;

function boshHarflar(nom: string) {
  return nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((qism) => qism[0]?.toUpperCase())
    .join("");
}

// Ism boshlanishidagi dumaloq belgi (mijoz yoki mas'ul shaxs uchun).
function Avatar({ nom, bosh }: { nom: string; bosh?: boolean }) {
  const harflar = bosh ? "" : boshHarflar(nom);
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[11px] font-black text-[#2563EB] ring-1 ring-orange-100">
      {harflar || <UserRound size={15} />}
    </span>
  );
}

function sanaVaVaqt(value?: string) {
  if (!value) return { sana: "-", vaqt: "" };

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { sana: value, vaqt: "" };

  return {
    sana: new Intl.DateTimeFormat("uz-UZ", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date),
    vaqt: new Intl.DateTimeFormat("uz-UZ", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date),
  };
}

export default function SotuvlarJadvali({
  tableId,
  sotuvlar,
  onSotuvniOchish,
  qaytarishlar = [],
  onQaytarish,
  onOchirish,
  onTiklash,
  tarixKorinish = false,
  boshMatn,
  serverSahifalash,
}: SotuvlarJadvaliProps) {
  const { t } = useTranslation("savdo_kichik");
  const xodimlar = useSavdoStore(state => state.xodimlar);
  const profil = useAuthProfileStore(state => state.profil);
  const effectiveBoshMatn = boshMatn ?? t("sotuvlarJadvali.boshMatn");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [sotuvlar, pageSize]);

  const visibleRows = useMemo(
    () => (serverSahifalash ? sotuvlar : sotuvlar.slice((currentPage - 1) * pageSize, currentPage * pageSize)),
    [currentPage, pageSize, serverSahifalash, sotuvlar]
  );
  const qatorBoshlanishi = serverSahifalash
    ? (serverSahifalash.page - 1) * serverSahifalash.pageSize
    : (currentPage - 1) * pageSize;

  return (
    <div className="px-5 pb-6 sm:px-10 sm:pb-10">
      <div className={`overflow-x-auto transition-opacity ${serverSahifalash?.yuklanmoqda ? "opacity-50" : ""}`}>
        <SmartTable tableId={tableId} replaceColumnControls><table className={`w-full border-collapse text-left text-sm ${tarixKorinish ? "min-w-[1280px]" : "min-w-[1220px]"}`}>
          <thead className="text-[13px] font-medium text-slate-500">
            <tr>
              <th data-column-id="h1" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.sotuvNomi")}</th>
              <th data-column-id="h2" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.mijozNomi")}</th>
              {tarixKorinish && (
                <th data-column-id="h3" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.tolovTuri")}</th>
              )}
              <th data-column-id="h4" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.summa")}</th>
              <th data-column-id="h5" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.chegirma")}</th>
              {!tarixKorinish && (
                <>
                  <th data-column-id="h6" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.tolov")}</th>
                  <th data-column-id="h7" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.holat")}</th>
                </>
              )}
              {tarixKorinish && (
                <>
                  <th data-column-id="h8" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.holati")}</th>
                  <th data-column-id="h9" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.qaytarilganSumma")}</th>
                </>
              )}
              <th data-column-id="h10" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.sana")}</th>
              <th data-column-id="h11" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.masulShaxs")}</th>
              <th data-column-id="h12" className="border-b border-gray-200 px-4 py-3 font-medium">{t("sotuvlarJadvali.columns.telefonRaqam")}</th>
              {tarixKorinish && (
                <th data-column-id="h13" className="border-b border-gray-200 px-4 py-3 text-right font-medium">{t("sotuvlarJadvali.columns.amallar")}</th>
              )}
              {!tarixKorinish && onOchirish && <th data-column-id="h14" className="w-16 border-b border-gray-200 px-4 py-3" />}
            </tr>
          </thead>
          <tbody className="text-[13px] text-[#4B4B4B]">
            {visibleRows.map((sotuv, index) => {
              const nom = sotuvJadvalNomi(sotuv.note, qatorBoshlanishi + index + 1, sotuvSarlavhaMijozi(sotuv));
              // Hujjat sanasi (`date`); eski yozuvlarda — yaratilgan vaqt.
              const sana = sanaVaVaqt(sotuv.date ?? sotuv.createdAt);
              const stat = qaytarishStatistikasi(sotuv, qaytarishlar);
              const tolovTurlari = tolovlarniTurBoyichaYigish(sotuv.payments);
              const holat = sotuvHolati(sotuv);
              const jami = sotuvSummasi(sotuv);
              const chegirma = sotuvChegirmaSummasi(sotuv);
              const tolangan = sotuvTolanganSummasi(sotuv);
              const qarz = sotuvQarzdorlikSummasi(sotuv);
              const tolanganFoiz = tolovFoizi(tolangan, jami, qarz);
              const tolovToliq = jami > 0 && qarz <= 0;
              const mijoz = mijozNomi(sotuv);
              // Mijoz obyekti (qurilish joyi): mijoz nomi ostida kulrang qator.
              const obyektNomi = sotuvObyektNomi(sotuv);
              const mijozYoq = !sotuvdaMijozBiriktirilganmi(sotuv);
              const masulMalumoti = sotuvMasulMalumoti(sotuv, xodimlar, profil);
              const masul = masulMalumoti.nom;

              return (
                <tr
                  key={sotuv.id}
                  onClick={() => onSotuvniOchish(sotuv)}
                  className="cursor-pointer transition hover:bg-orange-50/45"
                  title={t("sotuvlarJadvali.rowTitle", { raqam: nom })}
                >
                  <td className="min-w-40 max-w-64 border-b border-gray-100 px-4 py-3.5">
                    <span className="inline-flex max-w-full rounded-lg border border-gold-200 bg-gold-50 px-3 py-2 text-[13px] font-semibold leading-5 text-gold-700 [overflow-wrap:anywhere]">
                      {nom}
                    </span>
                    {sotuv.isOpeningDebt && <span className="ml-2 inline-flex w-fit rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">{t("xaridor_uchot:openingDebt.title")}</span>}
                  </td>
                  <td className="border-b border-gray-100 px-4 py-3.5 font-medium">
                    {tarixKorinish ? (
                      <>
                        {mijoz}
                        {obyektNomi && <span className="block truncate text-xs font-semibold text-slate-500" title={obyektNomi}>{obyektNomi}</span>}
                      </>
                    ) : (
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Avatar nom={mijoz} bosh={mijozYoq} />
                        <span className="min-w-0">
                          <span className="block truncate">{mijoz}</span>
                          {obyektNomi && <span className="block truncate text-xs font-semibold text-slate-500" title={obyektNomi}>{obyektNomi}</span>}
                        </span>
                      </span>
                    )}
                  </td>
                  {tarixKorinish && (
                    <td className="border-b border-gray-100 px-4 py-3.5">
                      {/* Har bir to'lov turi o'z rangida (TOLOV_TURI_RANGLARI); tor ustunda faqat nomi. */}
                      <span className="flex flex-wrap gap-1.5">
                        {tolovTurlari.length > 0 ? (
                          tolovTurlari.map(({ turi }) => (
                            <TolovTuriBelgisi key={turi} turi={turi}>
                              {turi in tolovTuriKaliti ? t(tolovTuriKaliti[turi as TolovTuri]) : turi}
                            </TolovTuriBelgisi>
                          ))
                        ) : (
                          <TolovTuriBelgisi turi={null}>{t("sotuvlarJadvali.tolovTuri.NONE")}</TolovTuriBelgisi>
                        )}
                      </span>
                    </td>
                  )}
                  <td className="whitespace-nowrap border-b border-gray-100 px-4 py-3.5">
                    <span className="inline-flex rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-bold leading-5 tabular-nums text-emerald-700">
                      {pulniFormatlash(jami, sotuvValyutasi(sotuv))}
                    </span>
                  </td>
                  <td className="whitespace-nowrap border-b border-gray-100 px-4 py-3.5 font-semibold tabular-nums">
                    {chegirma > 0 ? (
                      <span className="text-lime-700">{pulniFormatlash(chegirma, sotuvValyutasi(sotuv))}</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  {!tarixKorinish && (
                    <>
                      <td className="border-b border-gray-100 px-4 py-3.5">
                        {holat === "CANCELLED" ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <div className="flex items-center justify-between gap-2 text-xs font-bold">
                              <span className={tolovToliq ? "text-emerald-600" : tolangan > 0 ? "text-[#2563EB]" : "text-slate-400"}>
                                {tolovToliq
                                  ? t("sotuvlarJadvali.tolovHolati.toliq")
                                  : tolangan > 0
                                    ? t("sotuvlarJadvali.tolovHolati.qisman")
                                    : t("sotuvlarJadvali.tolovHolati.yoq")}
                              </span>
                              <span className="tabular-nums text-slate-400">{tolanganFoiz}%</span>
                            </div>
                            <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${tolovToliq ? "bg-emerald-500" : "bg-[#2563EB]"}`}
                                style={{ width: `${tolanganFoiz}%` }}
                              />
                            </div>
                            {holat === "CONFIRMED" && qarz > 0 && (
                              <p className="whitespace-nowrap text-[11px] font-bold text-rose-500">
                                {t("sotuvlarJadvali.qarzSummasi", { summa: pulniFormatlash(qarz, sotuvValyutasi(sotuv)) })}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="border-b border-gray-100 px-4 py-3.5">
                        <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-black ring-1 ${sotuvHolatiStili[holat]}`}>
                          {t(`sotuvlarJadvali.sotuvHolatlari.${holat}`)}
                        </span>
                      </td>
                    </>
                  )}
                  {tarixKorinish && (
                    <>
                      <td className="border-b border-gray-100 px-4 py-3.5">
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-black ring-1 ${tarixHolatClass[stat.holat]}`}>
                          {t(tarixHolatMatni[stat.holat])}
                        </span>
                      </td>
                      <td className="border-b border-gray-100 px-4 py-3.5 font-semibold text-slate-900">
                        {pulniFormatlash(stat.qaytarilganSumma, sotuvValyutasi(sotuv))}
                      </td>
                    </>
                  )}
                  <td className="border-b border-gray-100 px-4 py-3.5">
                    <span className="whitespace-nowrap">{sana.sana}</span>
                    {sana.vaqt && (
                      <span className="ml-2 whitespace-nowrap text-[10px] text-[#4B4B4B]">
                        {sana.vaqt}
                      </span>
                    )}
                    <KiritilganBelgisi date={sotuv.date} createdAt={sotuv.createdAt} className="mt-0.5" />
                  </td>
                  <td className="border-b border-gray-100 px-4 py-3.5">
                    {tarixKorinish ? (
                      masul
                    ) : (
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Avatar nom={masul} bosh={masul === "-"} />
                        <span className="truncate">{masul}</span>
                      </span>
                    )}
                  </td>
                  <td className="border-b border-gray-100 px-4 py-3.5">
                    {masulMalumoti.telefon}
                  </td>
                  {tarixKorinish && (
                    <td className="border-b border-gray-100 px-4 py-3.5 text-right align-middle">
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          disabled={Boolean(sotuv.isOpeningDebt) || stat.holat === "FULLY_RETURNED" || !onQaytarish}
                          onClick={(event) => {
                            event.stopPropagation();
                            onQaytarish?.(sotuv);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-black text-emerald-700 transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                        >
                          <RotateCcw size={14} />
                          {t("sotuvlarJadvali.qaytarish")}
                        </button>
                      </div>
                    </td>
                  )}
                  {!tarixKorinish && onOchirish && (
                    <td className="border-b border-gray-100 px-4 py-3.5 text-right align-middle">
                      <HujjatOchirish
                        guruh="savdo"
                        status={sotuv.status}
                        nom={`#${sotuvRaqami(sotuv)}`}
                        onTasdiq={() => onOchirish(sotuv.id)}
                        onTiklash={!sotuv.isOpeningDebt && onTiklash ? () => onTiklash(sotuv.id) : undefined}
                      />
                    </td>
                  )}
                </tr>
              );
            })}

            {sotuvlar.length === 0 && (
              <tr>
                <td colSpan={tarixKorinish ? 11 : onOchirish ? 10 : 9} className="px-6 py-20 text-center">
                  <ReceiptText className="mx-auto text-orange-200" size={40} />
                  <p className="mt-3 font-semibold text-gray-500">{effectiveBoshMatn}</p>
                  <p className="mt-1 text-sm text-gray-400">
                    {t("sotuvlarJadvali.emptySubtitle")}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table></SmartTable>
      </div>

      {serverSahifalash ? (
        <TablePagination
          page={serverSahifalash.page}
          pageSize={serverSahifalash.pageSize}
          totalItems={serverSahifalash.total}
          onPageChange={serverSahifalash.onPageChange}
          onPageSizeChange={serverSahifalash.onPageSizeChange}
        />
      ) : (
        <TablePagination page={currentPage} pageSize={pageSize} totalItems={sotuvlar.length} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
      )}
    </div>
  );
}
