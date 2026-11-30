import { Fragment } from "react";
import { Building2, PiggyBank, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  qisqaHujjatRaqami,
  taqsimotQatoriBoshlangichmi,
  taqsimotQatoriRaqami,
  taqsimotQatoriValyutasi,
  taqsimotValyutasi,
  yopilganQatorlar,
} from "@/lib/qarzTaqsimoti";
import { obyektBoyichaGuruhlash } from "@/lib/obyektOrtiqcha";
import type { QarzTaqsimoti, QarzTaqsimotQatori } from "@/types/qarzTaqsimoti";
import { kassaSummasi } from "./yordamchilar";

type Props = {
  taqsimot: QarzTaqsimoti;
  tolovValyutasi?: "UZS" | "USD";
  /** Obyekt nomi (uuid yoki "NONE" bo'yicha): qatorlar obyektlar bo'yicha guruhlanganda sarlavha uchun. */
  obyektNomi?: (kalit: string) => string;
  /** Saqlangan hujjat: avans qatori "Avansda qoldi", oldindan ko'rishda — "Avansga". */
  saqlangan?: boolean;
};

// Mijoz to'lovi qaysi qarzlarni yopgani (yoki yopishi): har qator — savdo raqami, yopilgan qism savdo valyutasida
// (to'lov valyutasi boshqa bo'lsa to'lovdan olingan qism va kurs qavsda), qolgan qarz; oxirida hisobga tushgan qism.
// Obyekt to'lovida (30.11): pul bir necha obyektga o'tgan bo'lsa qatorlar obyektlar bo'yicha guruhlanadi, avansga tushgan pul
// (`toObyekt`) avans valyutasida alohida qatorda.
export default function TaqsimotQatorlari({ taqsimot, tolovValyutasi, obyektNomi, saqlangan = false }: Props) {
  const { t } = useTranslation("kassa_uchot");
  const yopilgan = new Set(yopilganQatorlar(taqsimot).map((qator) => qator.saleId));
  const hisobga = Number(taqsimot.toAccount ?? 0);
  const avanslar = (taqsimot.toObyekt ?? []).filter((avans) => Number(avans.amount) > 0);
  const guruhlar = obyektNomi ? obyektBoyichaGuruhlash(taqsimot.allocated, avanslar) : null;

  const qatorni = (qator: QarzTaqsimotQatori) => {
    const valyuta = taqsimotQatoriValyutasi(qator);
    const yopiq = yopilgan.has(qator.saleId);
    const kurs = Number(qator.rate ?? 0);
    const qoldiq = Number(qator.debtRemaining ?? 0);
    return (
      <li key={qator.saleId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-100">
        <span className="min-w-0 font-bold text-slate-800">
          {taqsimotQatoriBoshlangichmi(qator) ? t("taqsimot.openingDebt") : t("taqsimot.sale")} {qisqaHujjatRaqami(taqsimotQatoriRaqami(qator))}
          <span className={`ml-2 rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase ${yopiq ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {yopiq ? t("taqsimot.closed") : t("taqsimot.partial")}
          </span>
        </span>
        <span className="text-right font-black tabular-nums text-slate-900">
          {kassaSummasi(Number(qator.settledAmount ?? qator.amount), valyuta)}
          {tolovValyutasi && tolovValyutasi !== valyuta && (
            <span className="ml-1.5 text-xs font-semibold text-slate-400">
              ({kassaSummasi(Number(qator.amount), tolovValyutasi)}
              {kurs > 0 ? `, ${t("taqsimot.rate", { kurs: kurs.toLocaleString("uz-UZ") })}` : ""})
            </span>
          )}
          {!yopiq && qoldiq > 0 && <span className="ml-1.5 text-xs font-semibold text-amber-700">{t("taqsimot.remaining", { summa: kassaSummasi(qoldiq, valyuta) })}</span>}
        </span>
      </li>
    );
  };

  return (
    <ul className="space-y-1.5" data-testid="taqsimot-qatorlari">
      {guruhlar
        ? guruhlar.map((guruh) => (
            <Fragment key={`guruh:${guruh.kalit}`}>
              <li className="flex items-center gap-1.5 px-1 pt-1 text-[11px] font-black uppercase tracking-wide text-slate-500" data-obyekt-guruhi={guruh.kalit}>
                <Building2 size={13} aria-hidden className="shrink-0 text-slate-400" />
                <span className="min-w-0 truncate">{obyektNomi?.(guruh.kalit)}</span>
              </li>
              {guruh.qatorlar.map(qatorni)}
            </Fragment>
          ))
        : taqsimot.allocated.map(qatorni)}
      {avanslar.map((avans) => {
        const nom = avans.obyektName || obyektNomi?.(avans.obyektId) || "";
        const summa = kassaSummasi(Number(avans.amount), taqsimotValyutasi(avans.currency));
        return (
          <li key={`avans:${avans.obyektId}:${avans.currency}`} className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-sm font-bold text-sky-700 ring-1 ring-sky-100" data-testid="taqsimot-avans">
            <PiggyBank size={15} aria-hidden className="shrink-0" />
            <span className="min-w-0 break-words">{t(saqlangan ? "obyekt.advanceLeft" : "obyekt.toAdvanceRow", { nom, summa })}</span>
          </li>
        );
      })}
      {(hisobga > 0 || (taqsimot.allocated.length === 0 && avanslar.length === 0)) && (
        <li className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-sm font-bold text-sky-700 ring-1 ring-sky-100">
          <Wallet size={15} aria-hidden />
          {t("taqsimot.toAccount", { summa: kassaSummasi(hisobga, taqsimotValyutasi(taqsimot.accountCurrency)) })}
        </li>
      )}
    </ul>
  );
}
