import { useEffect, useState } from "react";
import { AlertTriangle, HardHat, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import KengaytiriladiganJadval, { type Ustun } from "../HisobotUchot/KengaytiriladiganJadval";
import { mijozQarzlariniOlish } from "@/api/mijozQarzlariApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { qisqaHujjatRaqami, taqsimotSummasi } from "@/lib/qarzTaqsimoti";
import { filtrJamiQarzi, korinadiganObyektQarzlari, musbatSummalar, obyektFiltriKaliti, obyektFiltriMavjudmi, obyektliQarzlarmi, qarzlarniObyektBoyicha, type ObyektFiltri } from "@/lib/mijozObyektlari";
import { avansBormi } from "@/types/obyekt";
import type { MijozQarzQatori, MijozQarzlari } from "@/types/qarzTaqsimoti";
import { sanaFormat } from "./yordamchilar";
import MijozAvanslari from "./MijozAvanslari";

// Mijozning ochiq qarzlari (GET /partners/customers/:id/debts) to'lov tartibida: eng eskisi birinchi yopiladi.
// Kassadagi "Mijoz hisobini to'ldirish" va mijoz hisobidagi pul shu tartibda yopadi.
// Obyektli mijozda (byObyekt da haqiqiy obyekt bor) — obyektlar kartalari (qarz, avans) va obyekt bo'yicha filtr (mijoz tomonida:
// bitta so'rov, byObyekt doim butun mijoz bo'yicha). Obyekti yo'q mijozda tab avvalgidek chiziladi.
export default function MijozQarzlariTab({ xaridorId }: { xaridorId: string }) {
  const { t } = useTranslation("xaridor_uchot");
  const [malumot, setMalumot] = useState<MijozQarzlari | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xatolik, setXatolik] = useState("");
  const [yangilanish, setYangilanish] = useState(0);
  const [obyektFiltri, setObyektFiltri] = useState<ObyektFiltri>("ALL");

  useEffect(() => {
    const yangilash = () => setYangilanish((value) => value + 1);
    window.addEventListener("savdo:yangilandi", yangilash);
    return () => window.removeEventListener("savdo:yangilandi", yangilash);
  }, []);

  useEffect(() => {
    let active = true;
    setYuklanmoqda(true);
    setXatolik("");
    mijozQarzlariniOlish(xaridorId, true)
      .then((javob) => { if (active) setMalumot(javob); })
      .catch((error) => { if (active) setXatolik(getApiErrorMessage(error)); })
      .finally(() => { if (active) setYuklanmoqda(false); });
    return () => { active = false; };
  }, [xaridorId, yangilanish]);

  if (yuklanmoqda) return <div className="px-9 py-7 text-sm font-bold text-slate-500">{t("qarzlarTab.loading")}</div>;
  if (xatolik) return <div className="px-9 py-7 text-sm font-bold text-red-600">{xatolik}</div>;

  const obyektli = obyektliQarzlarmi(malumot?.byObyekt);
  const obyektKartalari = korinadiganObyektQarzlari(malumot?.byObyekt);
  // Tanlangan obyekt qayta yuklashdan keyin yo'qolgan bo'lsa (o'chirilgan, arxivda va qarzsiz) — hammasi ko'rsatiladi.
  const filtr: ObyektFiltri = obyektli && obyektFiltriMavjudmi(obyektKartalari, obyektFiltri) ? obyektFiltri : "ALL";
  const qatorlar = qarzlarniObyektBoyicha(malumot?.items ?? [], filtr).map((qarz) => ({ ...qarz, id: qarz.saleId }));
  const jamilar = filtrJamiQarzi(malumot, filtr).map((item): [string, number] => [item.currency, item.amount]);
  const hisob = Number(malumot?.accountBalance ?? 0);
  const avansJamilari = obyektli ? musbatSummalar(malumot?.obyektAdvanceTotals) : [];
  const qatorObyekti = (qarz: MijozQarzQatori) => qarz.obyektName || (qarz.obyektId ? "—" : t("common:obyekt.none"));

  const ustunlar: Ustun<MijozQarzQatori & { id: string }>[] = [
    {
      id: "hujjat",
      nom: t("qarzlarTab.columns.hujjat"),
      kenglik: 200,
      katak: (qarz) => (
        <span className="block min-w-0">
          <span className="font-black text-slate-900">{qarz.isOpeningDebt ? t("openingDebt.title") : qisqaHujjatRaqami(qarz.docNumber) || "—"}</span>
          {obyektli && <span className="mt-1 flex w-fit max-w-full items-center gap-1 truncate rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700"><HardHat size={11} aria-hidden className="shrink-0" />{qatorObyekti(qarz)}</span>}
        </span>
      ),
    },
    { id: "sana", nom: t("qarzlarTab.columns.sana"), kenglik: 130, katak: (qarz) => <span className="text-slate-500">{qarz.date ? sanaFormat(qarz.date) : "—"}</span> },
    { id: "jami", nom: t("qarzlarTab.columns.jami"), kenglik: 150, katak: (qarz) => <span className="font-bold text-slate-700">{taqsimotSummasi(qarz.totalAmount, qarz.currency)}</span> },
    { id: "tolangan", nom: t("qarzlarTab.columns.tolangan"), kenglik: 150, katak: (qarz) => <span className="font-bold text-emerald-600">{taqsimotSummasi(qarz.paidAmount, qarz.currency)}</span> },
    { id: "qarz", nom: t("qarzlarTab.columns.qarz"), kenglik: 150, katak: (qarz) => <span className="font-black text-red-600">{taqsimotSummasi(qarz.debtAmount, qarz.currency)}</span> },
    {
      id: "holat",
      nom: t("qarzlarTab.columns.holat"),
      kenglik: 160,
      katak: (qarz) => (
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${qarz.status === "PARTIALLY_PAID" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"}`}>
          {t(`qarzlarTab.status.${qarz.status ?? "UNPAID"}`, { defaultValue: qarz.status ?? "" })}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4 px-9 py-7">
      <div className="flex flex-wrap items-center gap-2">
        {jamilar.length === 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100">{t("qarzlarTab.noDebt")}</span>
        ) : (
          jamilar.map(([valyuta, summa]) => (
            <span key={valyuta} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 ring-1 ring-red-100">
              <AlertTriangle size={13} aria-hidden />
              {t("qarzlarTab.total", { valyuta })}: {taqsimotSummasi(summa, valyuta)}
            </span>
          ))
        )}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 ring-1 ring-sky-100">
          <Wallet size={13} aria-hidden />
          {t("qarzlarTab.account")}: {taqsimotSummasi(hisob, malumot?.accountCurrency)}
        </span>
        {avansJamilari.map((avans) => (
          <span key={avans.currency} data-testid="obyekt-avans-jami" title={t("common:obyekt.advanceHint")} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100">
            <HardHat size={13} aria-hidden />
            {t("qarzlarTab.obyektAdvance", { valyuta: avans.currency })}: {taqsimotSummasi(avans.amount, avans.currency)}
          </span>
        ))}
      </div>
      <p className="text-xs font-semibold text-slate-400">{t("qarzlarTab.hint")}</p>
      {obyektli && (
        <section data-testid="obyekt-qarzlari" aria-label={t("common:obyekt.plural")} className="space-y-2">
          <p className="text-xs font-semibold leading-5 text-slate-400">{t("qarzlarTab.obyektHint")}</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <ObyektKartasi faol={filtr === "ALL"} onClick={() => setObyektFiltri("ALL")} nom={t("qarzlarTab.allObyekts")} />
            {obyektKartalari.map((qator) => {
              const kalit = obyektFiltriKaliti(qator.obyektId);
              const qarzlar = musbatSummalar(qator.debtTotals);
              const avans = avansBormi(qator.advance) ? qator.advance : null;
              return (
                <ObyektKartasi key={kalit} faol={filtr === kalit} onClick={() => setObyektFiltri(kalit)} nom={qator.obyektId ? qator.name || "—" : t("common:obyekt.none")} izoh={qator.obyektId ? undefined : t("common:obyekt.noneHint")}>
                  {qator.isArchived && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-500">{t("common:obyekt.archived")}</span>}
                  {qarzlar.length === 0
                    ? <span className="text-[11px] font-bold text-emerald-600">{t("common:obyekt.noDebt")}</span>
                    : qarzlar.map((qarz) => <span key={qarz.currency} className="text-[11px] font-black text-red-600">{taqsimotSummasi(qarz.amount, qarz.currency)}</span>)}
                  {avans && <span className="text-[11px] font-bold text-emerald-700">{t("common:obyekt.advance")}: {taqsimotSummasi(avans.amount, avans.currency)}</span>}
                </ObyektKartasi>
              );
            })}
          </div>
        </section>
      )}
      <MijozAvanslari xaridorId={xaridorId} yangilanish={yangilanish} />
      {qatorlar.length === 0 ? (
        <p className="rounded-[26px] border border-dashed border-orange-200 bg-white/60 p-16 text-center font-bold text-slate-400">{t("qarzlarTab.empty")}</p>
      ) : (
        <KengaytiriladiganJadval tableId="XaridorUchot/MijozQarzlariTab/kengaytiriladiganjadval-1" ustunlar={ustunlar} qatorlar={qatorlar} kengaytir />
      )}
    </div>
  );
}

function ObyektKartasi({ faol, onClick, nom, izoh, children }: { faol: boolean; onClick: () => void; nom: string; izoh?: string; children?: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={faol}
      onClick={onClick}
      title={izoh}
      className={`flex min-w-[132px] max-w-[220px] shrink-0 flex-col items-start gap-1 rounded-2xl px-3 py-2.5 text-left ring-1 transition ${faol ? "bg-orange-50 ring-2 ring-orange-400" : "bg-white ring-slate-200 hover:bg-slate-50"}`}
    >
      <span className={`max-w-full truncate text-sm font-black ${faol ? "text-orange-700" : "text-slate-800"}`}>{nom}</span>
      {children}
    </button>
  );
}
