import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import KengaytiriladiganJadval, { type Ustun } from "../HisobotUchot/KengaytiriladiganJadval";
import KassaAmaliyotModal from "../KassaUchot/KassaAmaliyotModal";
import type { KassaAmaliyoti } from "../KassaUchot/types";
import { kassaSummasi, sanaFormat } from "../KassaUchot/yordamchilar";
import { cashOperationsApi } from "@/api/cashOperationsApi";
import { qisqaHujjatRaqami, taqsimotQatoriRaqami, taqsimotniOqish } from "@/lib/qarzTaqsimoti";
import { sotuvlarRoyxatiniOlish } from "@/api/savdoApi";
import { barchaFinanceTransactions } from "@/api/tolovApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { hujjatRaqamiMatni } from "@/lib/hujjatRaqamiMatni";
import { valyutaYokiAsosiy } from "@/lib/asosiyValyuta";

// Mijozning kassadagi to'lovlari: sotuv to'lovlari va kassadagi "Mijoz hisobini to'ldirish" / "Hisobdan naqd qaytarish" hujjatlari
// (tasdiqlanganda qaysi qarzlar eng eskisidan yopilgani bilan). Qatorni bosganda kassa amaliyoti oynasi ochiladi.
export default function XaridorTolovlariTab({ xaridorId }: { xaridorId: string }) {
  const { t } = useTranslation(["kassa_uchot", "common"]);
  const [tolovlar, setTolovlar] = useState<KassaAmaliyoti[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xatolik, setXatolik] = useState("");
  const [korilayotgan, setKorilayotgan] = useState<KassaAmaliyoti | null>(null);
  const [yangilanish, setYangilanish] = useState(0);

  useEffect(() => {
    const yangilash = () => setYangilanish((value) => value + 1);
    window.addEventListener("savdo:yangilandi", yangilash);
    return () => window.removeEventListener("savdo:yangilandi", yangilash);
  }, []);

  useEffect(() => {
    let active = true;
    setYuklanmoqda(true);
    setXatolik("");
    Promise.all([
      sotuvlarRoyxatiniOlish(),
      barchaFinanceTransactions({ source: "SALE" }),
      cashOperationsApi.barchasi(),
    ])
      .then(([sales, transactions, cashOperations]) => {
        if (!active) return;
        const saleIds = new Set(sales.filter((sale) => sale.customerId === xaridorId || sale.customer?.id === xaridorId).map((sale) => sale.id));
        const kassaHujjatlari = cashOperations.items
          .filter((item) =>
            (item.type === "CUSTOMER_PAYMENT" || item.type === "CUSTOMER_REFUND") &&
            item.status !== "DRAFT" &&
            (item.customerId === xaridorId || (item.counterpartyType === "CUSTOMER" && item.counterpartyId === xaridorId))
          )
          .map<KassaAmaliyoti>((item) => {
            const turi = item.type === "CUSTOMER_PAYMENT" ? "xaridor_tolovi" : "xaridorga_qaytarish";
            return {
              id: item.id,
              kanal: item.paymentMethod === "BANK" ? "bank" : item.paymentMethod === "CARD" ? "ilova" : "naqd",
              yonalish: item.direction === "INCOME" ? "tushum" : "chiqim",
              turi,
              holat: item.status === "CANCELLED" ? "bekor_qilingan" : "tasdiqlangan",
              xaridorId,
              raqam: item.docNumber,
              hujjatRaqami: item.docNumber || undefined,
              nomi: item.name || t(`types.${turi}`),
              kontragent: "",
              summa: Number(item.amount ?? 0),
              valyuta: valyutaYokiAsosiy(item.currency),
              hisobValyutasi: item.settleCurrency === "USD" ? "USD" : item.settleCurrency === "UZS" ? "UZS" : undefined,
              hisoblanganSumma: item.settledAmount != null && Number(item.settledAmount) > 0 ? Number(item.settledAmount) : undefined,
              kurs: item.rate != null && Number(item.rate) > 0 ? Number(item.rate) : undefined,
              sana: item.date,
              kiritilgan: item.createdAt,
              masul: item.responsible?.fullName || t("systemFallback"),
              izoh: item.note ?? "",
              backendSource: "CASH_OPERATION",
              backendRefId: item.id,
              readonly: true,
              taqsimot: taqsimotniOqish(item)?.allocated,
              hisobgaTushgan: item.accountAmount != null ? Number(item.accountAmount) : undefined,
              // Mijoz to'lovi obyekti (30.11): ko'rinish oynasida obyekt, ortiqcha pul tanlovi va avans ko'rsatiladi.
              ...(item.obyektNone ? { obyektId: "NONE" } : item.obyektId ? { obyektId: item.obyektId } : {}),
              ...(item.obyekt?.name ? { obyektNomi: item.obyekt.name } : {}),
              ...(item.excess ? { excess: item.excess } : {}),
            };
          });
        const sotuvTolovlari = transactions
          .filter((item) => item.counterpartyId === xaridorId || Boolean(item.refId && saleIds.has(item.refId)))
          .map<KassaAmaliyoti>((item) => ({
            id: item.id,
            kanal: item.paymentType === "BANK" ? "bank" : item.paymentType === "CARD" ? "ilova" : "naqd",
            yonalish: "tushum",
            // Bu xaridorning sotuv to'lovlari: mijozli sotuv ("Donalik savdo" emas).
            turi: "xaridor_sotuv_tolovi",
            holat: "tasdiqlangan",
            xaridorId,
            raqam: hujjatRaqamiMatni(item.refDocNumber),
            nomi: item.refDocNumber || t("xaridorTab.salePayment"),
            kontragent: "",
            summa: Number(item.amount ?? 0),
            valyuta: valyutaYokiAsosiy(item.currency),
            sana: item.date,
            masul: t("systemFallback"),
            izoh: item.note ?? "",
            backendSource: "SALE",
            backendRefId: item.refId ?? item.id,
            readonly: true,
          }));
        setTolovlar([...sotuvTolovlari, ...kassaHujjatlari].sort((a, b) => new Date(b.sana).getTime() - new Date(a.sana).getTime()));
      })
      .catch((error) => setXatolik(getApiErrorMessage(error)))
      .finally(() => { if (active) setYuklanmoqda(false); });
    return () => { active = false; };
  }, [t, xaridorId, yangilanish]);

  if (yuklanmoqda) {
    return <div className="px-9 py-7 text-sm font-bold text-slate-500">{t("xaridorTab.loading")}</div>;
  }

  if (xatolik) {
    return <div className="px-9 py-7 text-sm font-bold text-red-600">{xatolik}</div>;
  }

  if (tolovlar.length === 0) {
    return (
      <div className="px-9 py-7">
        <p className="rounded-[26px] border border-dashed border-orange-200 bg-white/60 p-16 text-center font-bold text-slate-400">
          {t("xaridorTab.empty")}
        </p>
      </div>
    );
  }

  const ustunlar: Ustun<KassaAmaliyoti>[] = [
    {
      id: "sana",
      nom: t("xaridorTab.columns.sana"),
      kenglik: 130,
      katak: (a) => <span className="text-slate-500">{sanaFormat(a.sana)}</span>,
    },
    {
      id: "raqam",
      nom: t("xaridorTab.columns.hujjat"),
      kenglik: 130,
      katak: (a) => <span className="font-black text-slate-900">{a.raqam}</span>,
    },
    {
      id: "turi",
      nom: t("xaridorTab.columns.turi"),
      kenglik: 220,
      katak: (a) => (
        <span className="inline-block rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-[#2563EB]">
          {t(`types.${a.turi}`)}
        </span>
      ),
    },
    {
      id: "kanal",
      nom: t("xaridorTab.columns.kanal"),
      kenglik: 120,
      katak: (a) => <span className="text-slate-500">{t(`channels.${a.kanal}`)}</span>,
    },
    {
      id: "izoh",
      nom: t("xaridorTab.columns.izoh"),
      kenglik: 180,
      katak: (a) => (
        <span className="text-slate-500">
          {a.obyektId && (
            <span className="mr-1.5 inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
              {a.obyektId === "NONE" ? t("common:obyekt.none") : a.obyektNomi || t("common:obyekt.label")}
            </span>
          )}
          {a.taqsimot?.length
            ? t("taqsimot.closedShort", { raqamlar: a.taqsimot.map((qator) => qisqaHujjatRaqami(taqsimotQatoriRaqami(qator))).filter(Boolean).join(", ") })
            : a.izoh || "—"}
        </span>
      ),
    },
    {
      id: "summa",
      nom: t("xaridorTab.columns.summa"),
      kenglik: 150,
      katak: (a) => (
        <span
          className={`font-black ${a.yonalish === "tushum" ? "text-emerald-600" : "text-red-500"}`}
        >
          {a.yonalish === "tushum" ? "+" : "−"} {kassaSummasi(a.summa, a.valyuta)}
        </span>
      ),
    },
  ];

  return (
    <div className="px-9 py-7">
      <KengaytiriladiganJadval tableId="XaridorUchot/XaridorTolovlariTab/kengaytiriladiganjadval-1"
        ustunlar={ustunlar}
        qatorlar={tolovlar}
        kengaytir
        onQatorBosildi={setKorilayotgan}
      />

      {korilayotgan && (
        <KassaAmaliyotModal
          boshlangich={korilayotgan}
          boshlangichKanal={korilayotgan.kanal}
          boshlangichTuri={korilayotgan.turi}
          onYopish={() => setKorilayotgan(null)}
          onSaqlash={() => setKorilayotgan(null)}
        />
      )}
    </div>
  );
}
