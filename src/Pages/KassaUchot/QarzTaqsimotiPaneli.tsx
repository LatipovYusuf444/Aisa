import { useEffect, useState } from "react";
import { ArrowRight, Building2, Info, ListOrdered, LoaderCircle, PiggyBank, Undo2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cashOperationsApi } from "@/api/cashOperationsApi";
import { mijozQarzlariniOlish } from "@/api/mijozQarzlariApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { obyektQarzdanOshdi, xatoKodi } from "@/api/xatoKodlari";
import { useMijozObyektlari } from "@/hooks/useMijozObyektlari";
import { qisqaHujjatRaqami, taqsimotValyutasi } from "@/lib/qarzTaqsimoti";
import {
  keyingiTanlovlar,
  obyektlarBormi,
  obyektVariantlari,
  ortiqchaTanlash,
  tolovObyektlari,
  zanjirOxiriniOlibTashlash,
  zanjirQadamlari,
  type ObyektVarianti,
  type OrtiqchaQadam,
} from "@/lib/obyektOrtiqcha";
import Tanlov from "@/Pages/XaridorUchot/Tanlov";
import type { ObyektOrtiqchasi, ObyektQarzdanOshdi, ObyektQarzi } from "@/types/obyekt";
import type { MijozQarzQatori, QarzTaqsimoti } from "@/types/qarzTaqsimoti";
import TaqsimotQatorlari from "./TaqsimotQatorlari";
import { kassaSummasi, sanaFormat } from "./yordamchilar";

/** Oynaga ma'lum qilinadigan holat: mijozda obyekt bormi va to'lov obyekt qarzidan oshib, ortiqcha pul uchun tanlov kutilyaptimi. */
export type ObyektPaneliHolati = { obyektFaol: boolean; ortiqchaKutilmoqda: boolean; korishKutilmoqda: boolean };

type Props = {
  customerId: string;
  /** Kiritilgan summa (to'lov valyutasida); 0 bo'lsa oldindan ko'rish so'ralmaydi. */
  amount: number;
  currency: "UZS" | "USD";
  rate?: number;
  /** Birinchi yopiladigan savdo (ixtiyoriy); bo'sh — eng eski qarzdan boshlanadi. */
  saleId: string;
  onSaleIdChange: (saleId: string) => void;
  /** Oldindan ko'rish so'rovi kiritish to'xtagach shuncha ms dan keyin yuboriladi. */
  kechikishMs?: number;
  /** To'lov obyekti: "" — tanlanmagan (butun navbat, avvalgidek), "NONE" — obyektsiz qarzlar, yoki obyekt id. */
  obyektId?: string;
  onObyektIdChange?: (obyektId: string) => void;
  /** Obyekt qarzidan oshgan pul tanlovi (KEEP/MOVE zanjiri); null — tanlanmagan. */
  ortiqcha?: ObyektOrtiqchasi | null;
  onOrtiqchaChange?: (ortiqcha: ObyektOrtiqchasi | null) => void;
  onHolat?: (holat: ObyektPaneliHolati) => void;
  /** Tasdiqlangan to'lovni almashtirish: eski to'lov hali bekor qilinmagan, oldindan ko'rish uni ham hisobga oladi. */
  eskiTolovBor?: boolean;
};

const OBYEKTSIZ = "NONE";
const tugmaKlass = "inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition";

// "Mijoz hisobini to'ldirish": mijozning ochiq qarzlari (eng eskisi birinchi) va kiritilgan summa qaysi qarzlarni yopishi
// (POST /finance/cash-operations/allocation-preview — hech narsa saqlanmaydi). Kassir xohlasa birinchi yopiladigan savdoni tanlaydi (`saleId`).
// Mijozning obyektlari bo'lsa (30.11): to'lov obyekti tanlanadi (qarzi va avansi bilan), summa obyekt qarzidan oshsa — ortiqcha pulni
// shu obyekt avansida qoldirish yoki boshqa obyektga o'tkazish (zanjir, ko'pi bilan 4 ta o'tkazish). Obyekti yo'q mijozda hech narsa o'zgarmaydi.
export default function QarzTaqsimotiPaneli({
  customerId,
  amount,
  currency,
  rate,
  saleId,
  onSaleIdChange,
  kechikishMs = 400,
  obyektId = "",
  onObyektIdChange,
  ortiqcha = null,
  onOrtiqchaChange,
  onHolat,
  eskiTolovBor = false,
}: Props) {
  const { t } = useTranslation(["kassa_uchot", "common"]);
  const [qarzlar, setQarzlar] = useState<MijozQarzQatori[] | null>(null);
  const [byObyekt, setByObyekt] = useState<ObyektQarzi[]>([]);
  const [qarzXatosi, setQarzXatosi] = useState("");
  const [korish, setKorish] = useState<QarzTaqsimoti | null>(null);
  const [korishYuklanmoqda, setKorishYuklanmoqda] = useState(false);
  // Oldindan ko'rish 400 errors.obyekt.payment_exceeds_debt: ko'pi bilan qancha to'lash mumkin va pul qaysi obyektda qoldi.
  const [oshdi, setOshdi] = useState<ObyektQarzdanOshdi | null>(null);
  // Boshqa obyekt xatosi (masalan, arxivdagi obyektda avans, obyekt topilmadi): kod va backend matni (tarjima renderda).
  const [korishXatosi, setKorishXatosi] = useState<{ kod: string; matn: string } | null>(null);
  const [nishonTanlovi, setNishonTanlovi] = useState(false);
  const [zanjirXatosi, setZanjirXatosi] = useState("");
  const { obyektlar } = useMijozObyektlari(customerId, { arxivBilan: true });

  useEffect(() => {
    let faol = true;
    setQarzlar(null);
    setByObyekt([]);
    setQarzXatosi("");
    mijozQarzlariniOlish(customerId, true)
      .then((malumot) => {
        if (!faol) return;
        setQarzlar(malumot.items);
        setByObyekt(Array.isArray(malumot.byObyekt) ? malumot.byObyekt : []);
      })
      .catch((error) => { if (faol) setQarzXatosi(getApiErrorMessage(error)); });
    return () => { faol = false; };
  }, [customerId]);

  // Zanjir obyekt sifatida o'zgarmasa ham (har renderda yangi) so'rov qayta yuborilmasin: kalit — uning matni.
  const zanjirKaliti = obyektId && ortiqcha ? JSON.stringify(ortiqcha) : "";
  useEffect(() => {
    setOshdi(null);
    setKorishXatosi(null);
    if (!(amount > 0)) {
      setKorish(null);
      setKorishYuklanmoqda(false);
      return;
    }
    let faol = true;
    setKorishYuklanmoqda(true);
    const timer = window.setTimeout(() => {
      const excess = zanjirKaliti ? (JSON.parse(zanjirKaliti) as ObyektOrtiqchasi) : null;
      cashOperationsApi
        .taqsimotOldindanKorish({
          customerId,
          amount,
          currency,
          ...(rate ? { rate } : {}),
          ...(saleId ? { saleId } : {}),
          ...(obyektId ? { obyektId } : {}),
          ...(obyektId && excess ? { excess } : {}),
        })
        .then((natija) => { if (faol) setKorish(natija); })
        .catch((error) => {
          if (!faol) return;
          setKorish(null);
          if (!obyektId) return;
          const malumot = (error as { response?: { data?: unknown } } | null)?.response?.data;
          const oshish = obyektQarzdanOshdi(malumot);
          if (oshish) {
            setOshdi(oshish);
            return;
          }
          const kod = xatoKodi(malumot) ?? "";
          if (kod.startsWith("errors.obyekt.")) setKorishXatosi({ kod, matn: getApiErrorMessage(error) });
        })
        .finally(() => { if (faol) setKorishYuklanmoqda(false); });
    }, kechikishMs);
    return () => { faol = false; window.clearTimeout(timer); };
  }, [customerId, amount, currency, rate, saleId, kechikishMs, obyektId, zanjirKaliti]);

  const obyektFaol = obyektlarBormi(byObyekt, obyektlar);
  const ortiqchaKutilmoqda = Boolean(obyektId) && oshdi !== null;
  const korishKutilmoqda = Boolean(obyektId) && korishYuklanmoqda;
  useEffect(() => {
    onHolat?.({ obyektFaol, ortiqchaKutilmoqda, korishKutilmoqda });
  }, [obyektFaol, ortiqchaKutilmoqda, korishKutilmoqda, onHolat]);

  const variantlar = obyektVariantlari(byObyekt, obyektlar);
  const tanlanadigan = tolovObyektlari(variantlar, obyektId);
  const variantNomi = (variant: Pick<ObyektVarianti, "id" | "nomi"> | undefined, zaxira = "") =>
    variant?.id === OBYEKTSIZ ? t("common:obyekt.none") : variant?.nomi || zaxira || t("obyekt.unknown");
  const obyektNomi = (kalit: string) => (kalit === OBYEKTSIZ ? t("common:obyekt.none") : variantNomi(variantlar.find((variant) => variant.id === kalit)));
  const qarzMatni = (variant: ObyektVarianti) => {
    const qismlar = (Object.entries(variant.qarz) as ["UZS" | "USD", number][])
      .filter(([, summa]) => summa > 0)
      .map(([valyuta, summa]) => kassaSummasi(summa, valyuta));
    return qismlar.length ? qismlar.join(" · ") : t("common:obyekt.noDebt");
  };
  const variantYorligi = (variant: ObyektVarianti) =>
    [
      `${variantNomi(variant)}${variant.arxivda ? ` (${t("common:obyekt.archived")})` : ""}`,
      qarzMatni(variant),
      ...(variant.avans ? [`${t("common:obyekt.advance")}: ${kassaSummasi(Number(variant.avans.amount), variant.avans.currency)}`] : []),
    ].join(" — ");
  const tanlangan = variantlar.find((variant) => variant.id === obyektId);

  // Obyekt tanlansa ro'yxatda faqat shu obyektning qarzlari ("Avval shu" ham shulardan); tanlanmasa — hammasi, obyekt nomi bilan.
  const korinadiganQarzlar =
    qarzlar && obyektId ? qarzlar.filter((qarz) => (obyektId === OBYEKTSIZ ? qarz.obyektId == null : qarz.obyektId === obyektId)) : qarzlar;

  const tanlovlar = obyektId && oshdi ? keyingiTanlovlar({ manba: obyektId, zanjir: ortiqcha, variantlar }) : null;
  const qadamlar = zanjirQadamlari(ortiqcha);

  function tanlash(qadam: OrtiqchaQadam) {
    if (!obyektId) return;
    const natija = ortiqchaTanlash({ manba: obyektId, zanjir: ortiqcha, qadam, variantlar });
    setNishonTanlovi(false);
    if (natija.xato) {
      setZanjirXatosi(t(`obyekt.chainErrors.${natija.xato}`));
      return;
    }
    setZanjirXatosi("");
    onOrtiqchaChange?.(natija.zanjir);
  }

  const oshganJoyNomi = oshdi ? (oshdi.obyektId ? variantNomi(variantlar.find((variant) => variant.id === oshdi.obyektId), oshdi.obyektName) : t("common:obyekt.none")) : "";
  const ortiqchaSumma = oshdi ? Math.max(0, amount - oshdi.debt) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4" data-testid="qarz-taqsimoti">
      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-500">
        <ListOrdered size={15} aria-hidden />
        {t("taqsimot.title")}
      </div>

      {obyektFaol && (
        <div className="mt-3 space-y-2" data-testid="obyekt-tanlovi">
          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-600">
            <Building2 size={15} aria-hidden className="text-slate-400" />
            {t("common:obyekt.label")}
          </p>
          <div data-maydon-boshqaruvi className="rounded-2xl">
            <Tanlov
              qiymat={obyektId}
              onChange={(id) => {
                setZanjirXatosi("");
                setNishonTanlovi(false);
                onObyektIdChange?.(id);
              }}
              placeholder={t("common:obyekt.choose")}
              qidiruv={tanlanadigan.length > 6}
              variantlar={[{ value: "", label: t("obyekt.allDebts") }, ...tanlanadigan.map((variant) => ({ value: variant.id, label: variantYorligi(variant) }))]}
            />
          </div>
          {!obyektId ? (
            <p className="flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800 ring-1 ring-amber-100" data-testid="obyekt-eslatma">
              <Info size={14} aria-hidden className="mt-0.5 shrink-0 text-amber-600" />
              {t("obyekt.chooseHint")}
            </p>
          ) : tanlangan ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-500">
              <span>{t("common:obyekt.debt")}: <b className="tabular-nums text-red-600">{qarzMatni(tanlangan)}</b></span>
              {tanlangan.avans && (
                <span title={t("common:obyekt.advanceHint")}>
                  {t("common:obyekt.advance")}: <b className="tabular-nums text-sky-700">{kassaSummasi(Number(tanlangan.avans.amount), tanlangan.avans.currency)}</b>
                </span>
              )}
            </p>
          ) : null}
          {obyektId && eskiTolovBor && (
            <p className="text-xs font-semibold leading-5 text-slate-500">{t("obyekt.replaceHint")}</p>
          )}
        </div>
      )}

      {qarzXatosi ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{qarzXatosi}</p>
      ) : korinadiganQarzlar === null ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-400"><LoaderCircle size={14} className="animate-spin" />{t("taqsimot.loading")}</p>
      ) : korinadiganQarzlar.length === 0 ? (
        <p className="mt-2 text-sm font-semibold text-slate-500">{obyektId ? t("obyekt.emptyDebts") : t("taqsimot.empty")}</p>
      ) : (
        <>
          <p className="mt-2 text-xs text-slate-400">{t("taqsimot.orderHint")}</p>
          <ul className="mt-2 space-y-1.5">
            {korinadiganQarzlar.map((qarz, index) => {
              const birinchi = saleId === qarz.saleId;
              return (
                <li key={qarz.saleId}>
                  <button
                    type="button"
                    aria-pressed={birinchi}
                    onClick={() => onSaleIdChange(birinchi ? "" : qarz.saleId)}
                    className={`flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl px-3 py-2 text-left text-sm ring-1 transition ${
                      birinchi ? "bg-orange-50 ring-orange-300" : "bg-white ring-slate-100 hover:ring-orange-200"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="font-bold text-slate-800">
                        {index + 1}. {qarz.isOpeningDebt ? t("taqsimot.openingDebt") : t("taqsimot.sale")} {qisqaHujjatRaqami(qarz.docNumber)}
                      </span>
                      {qarz.date && <span className="ml-2 text-xs text-slate-400">{sanaFormat(qarz.date)}</span>}
                      {obyektFaol && !obyektId && (
                        <span className="ml-2 inline-flex max-w-full items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 align-middle text-[10px] font-bold text-slate-600">
                          <Building2 size={11} aria-hidden className="shrink-0" />
                          <span className="truncate">{qarz.obyektId ? qarz.obyektName || obyektNomi(qarz.obyektId) : t("common:obyekt.none")}</span>
                        </span>
                      )}
                      {birinchi && <span className="ml-2 rounded-md bg-orange-500 px-1.5 py-0.5 text-[10px] font-black uppercase text-white">{t("taqsimot.first")}</span>}
                    </span>
                    <span className="font-black tabular-nums text-red-600">{kassaSummasi(Number(qarz.debtAmount), taqsimotValyutasi(qarz.currency))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-400">{t("taqsimot.firstHint")}</p>
        </>
      )}

      {/* Tanlangan ortiqcha pul yo'li: "Chilonzor → Yunusobod → avans"; oxirgi qadamni qaytarish yoki hammasini tozalash. */}
      {obyektId && qadamlar.length > 0 && (
        <div className="mt-3 rounded-xl bg-white p-3 ring-1 ring-slate-100" data-testid="ortiqcha-zanjiri">
          <p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{t("obyekt.chain")}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
            <span className="rounded-lg bg-slate-100 px-2 py-1">{obyektNomi(obyektId)}</span>
            {qadamlar.map((qadam, indeks) => (
              <span key={`${indeks}:${qadam.mode === "MOVE" ? qadam.obyektId : "KEEP"}`} className="inline-flex items-center gap-1.5">
                <ArrowRight size={12} aria-hidden className="text-slate-400" />
                {qadam.mode === "MOVE" ? (
                  <span className="rounded-lg bg-slate-100 px-2 py-1">{obyektNomi(qadam.obyektId)}</span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-sky-700"><PiggyBank size={12} aria-hidden />{t("common:obyekt.advance")}</span>
                )}
              </span>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => { setZanjirXatosi(""); onOrtiqchaChange?.(zanjirOxiriniOlibTashlash(ortiqcha)); }} className={`${tugmaKlass} bg-slate-100 text-slate-600 hover:bg-slate-200`}>
              <Undo2 size={13} aria-hidden /> {t("obyekt.undo")}
            </button>
            <button type="button" onClick={() => { setZanjirXatosi(""); onOrtiqchaChange?.(null); }} className={`${tugmaKlass} bg-slate-100 text-slate-600 hover:bg-slate-200`}>
              <X size={13} aria-hidden /> {t("obyekt.clear")}
            </button>
          </div>
        </div>
      )}

      {amount > 0 && (korinadiganQarzlar !== null || obyektId) && (
        <div className="mt-3 border-t border-slate-200 pt-3">
          <p className="text-xs font-black uppercase tracking-wide text-slate-500">{t("taqsimot.previewTitle")}</p>
          {korishYuklanmoqda ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-400"><LoaderCircle size={14} className="animate-spin" />{t("taqsimot.loading")}</p>
          ) : korish ? (
            <div className="mt-2">
              <TaqsimotQatorlari taqsimot={korish} tolovValyutasi={currency} {...(obyektFaol ? { obyektNomi } : {})} />
            </div>
          ) : oshdi && tanlovlar ? (
            // To'lov obyekt (yoki zanjirdagi oxirgi obyekt) qarzidan oshdi: ortiqcha pul uchun tanlov.
            <div className="mt-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200" role="status" data-testid="obyekt-ortiqcha">
              <p className="text-sm font-black text-amber-900">{t("common:obyekt.excessTitle")}: {oshganJoyNomi}</p>
              <p className="mt-1 text-xs font-semibold leading-5 text-amber-800">
                {oshdi.debt > 0 ? t("common:obyekt.maxPayable", { summa: kassaSummasi(oshdi.debt, oshdi.currency) }) : t("obyekt.noDebtHere")}
                {ortiqchaSumma > 0 && <> · {t("obyekt.excessAmount", { summa: kassaSummasi(ortiqchaSumma, currency) })}</>}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {tanlovlar.keepMumkin && (
                  <button type="button" onClick={() => tanlash({ mode: "KEEP" })} className={`${tugmaKlass} bg-sky-600 text-white hover:bg-sky-700`} data-ortiqcha="KEEP">
                    <PiggyBank size={14} aria-hidden /> {t("common:obyekt.keep")}
                  </button>
                )}
                {tanlovlar.moveNishonlari.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={nishonTanlovi}
                    onClick={() => setNishonTanlovi((ochiq) => !ochiq)}
                    className={`${tugmaKlass} bg-white text-slate-700 ring-1 ring-amber-200 hover:bg-amber-100`}
                    data-ortiqcha="MOVE"
                  >
                    <ArrowRight size={14} aria-hidden /> {t("common:obyekt.move")}
                  </button>
                )}
              </div>
              {nishonTanlovi && tanlovlar.moveNishonlari.length > 0 && (
                <div className="mt-2.5">
                  <p className="mb-1.5 text-xs font-bold text-amber-900">{t("obyekt.moveTarget")}</p>
                  <Tanlov
                    qiymat=""
                    onChange={(id) => { if (id) tanlash({ mode: "MOVE", obyektId: id }); }}
                    placeholder={t("common:obyekt.choose")}
                    variantlar={tanlovlar.moveNishonlari.map((variant) => ({ value: variant.id, label: variantYorligi(variant) }))}
                  />
                </div>
              )}
              {!tanlovlar.keepMumkin && tanlovlar.moveNishonlari.length === 0 && (
                <p className="mt-2 text-xs font-bold text-amber-900">{t("obyekt.noChoice")}</p>
              )}
              {zanjirXatosi && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{zanjirXatosi}</p>}
            </div>
          ) : korishXatosi ? (
            // Arxivdagi obyektda KEEP: backend matni sotuv haqida — o'zimizning aniq matnimiz.
            <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{korishXatosi.kod === "errors.obyekt.archived" ? t("obyekt.archivedKeep") : korishXatosi.matn}</p>
          ) : (
            <p className="mt-2 text-sm text-slate-400">{t("taqsimot.previewUnavailable")}</p>
          )}
        </div>
      )}
    </div>
  );
}
