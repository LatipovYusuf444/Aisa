import { useEffect, useState, type ReactNode } from "react";
import TolovTuriBelgisi from "@/Components/common/TolovTuriBelgisi";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Banknote,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Hash,
  Info,
  Landmark,
  Link2,
  ListOrdered,
  MessageSquare,
  PenLine,
  PencilLine,
  PiggyBank,
  ShieldCheck,
  Smartphone,
  UserRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { KiritilganBelgisi } from "@/Components/common/HujjatSanasi";
import { useHujjatniBekorQilishMumkinmi } from "@/hooks/useHujjatniOchirishMumkinmi";
import { toshkentKuni } from "@/lib/hujjatSanasi";
import SotuvTolovTahrirlash from "@/Pages/Savdo/SotuvTolovTahrirlash";
import { cashOperationsApi } from "@/api/cashOperationsApi";
import { taqsimotniOqish } from "@/lib/qarzTaqsimoti";
import { useMijozObyektlari } from "@/hooks/useMijozObyektlari";
import { ortiqchaMatni, zanjirQadamlari } from "@/lib/obyektOrtiqcha";
import { OBYEKTSIZ } from "@/types/obyekt";
import type { QarzTaqsimoti } from "@/types/qarzTaqsimoti";
import TaqsimotQatorlari from "./TaqsimotQatorlari";
import KassaAmaliyotTarixi from "./KassaAmaliyotTarixi";
import type { KassaAmaliyoti, KassaHolati, KassaKanali } from "./types";
import { kassaSummasi, partiyaTuri, sanaFormat } from "./yordamchilar";
import { valyutaYokiAsosiy } from "@/lib/asosiyValyuta";

const kanalIkonlari: Record<KassaKanali, typeof Banknote> = {
  naqd: Banknote,
  bank: Landmark,
  ilova: Smartphone,
};

const holatUslublari: Record<
  KassaHolati,
  { ikonka: typeof CheckCircle2; karta: string; nishon: string; matn: string }
> = {
  tasdiqlangan: {
    ikonka: CheckCircle2,
    karta: "border-emerald-200 bg-emerald-50/60",
    nishon: "bg-emerald-500 text-white shadow-emerald-200",
    matn: "text-emerald-700",
  },
  qoralama: {
    ikonka: PencilLine,
    karta: "border-amber-200 bg-amber-50/60",
    nishon: "bg-amber-500 text-white shadow-amber-200",
    matn: "text-amber-700",
  },
  bekor_qilingan: {
    ikonka: Ban,
    karta: "border-red-200 bg-red-50/60",
    nishon: "bg-red-500 text-white shadow-red-200",
    matn: "text-red-700",
  },
};

function boshHarflar(nom: string) {
  const sozlar = nom.trim().split(/\s+/).filter(Boolean);
  return (sozlar[0]?.[0] ?? "") + (sozlar[1]?.[0] ?? "");
}

type Props = {
  amaliyot: KassaAmaliyoti;
  /** Sotuv to'lovi tahrirlangach (kassa yozuvi eskirgani uchun) ko'rinish oynasi yopiladi. */
  onYopish?: () => void;
};

const KANAL_TOLOV_TURI: Record<KassaKanali, string> = { naqd: "CASH", bank: "BANK", ilova: "CARD" };

// Mavjud kassa amaliyotini ko'rish (faqat o'qish): summa, tur, kontragent, mas'ul, holat va izoh bir qarashda.
// Yangi amaliyot yaratish va qoralamani tahrirlash formasi alohida (KassaAmaliyotModal) — bu yerda hech narsa o'zgartirilmaydi.
export default function KassaAmaliyotKorinishi({ amaliyot, onYopish }: Props) {
  const { t } = useTranslation(["kassa_uchot", "common"]);
  const bekorMumkin = useHujjatniBekorQilishMumkinmi("savdo");
  const [tolovTahrirlanmoqda, setTolovTahrirlanmoqda] = useState(false);
  // Mijoz hisobini to'ldirish: tasdiqlashda qaysi qarzlar (eng eskisidan) yopilgani. Ro'yxatda `allocations` kelmasa hujjat tafsiloti fonda olinadi.
  const taqsimotKerak = amaliyot.backendSource === "CASH_OPERATION" && amaliyot.turi === "xaridor_tolovi" && (amaliyot.holat ?? "tasdiqlangan") !== "qoralama";
  const [taqsimot, setTaqsimot] = useState<QarzTaqsimoti | null>(() =>
    amaliyot.taqsimot?.length
      ? { allocated: amaliyot.taqsimot, toAccount: amaliyot.hisobgaTushgan ?? null, accountCurrency: amaliyot.hisobValyutasi ?? null, closedSales: null }
      : null
  );
  useEffect(() => {
    if (!taqsimotKerak || amaliyot.taqsimot?.length || !amaliyot.backendRefId) return;
    let faol = true;
    cashOperationsApi
      .olish(amaliyot.backendRefId, true)
      .then((hujjat) => { if (faol) setTaqsimot(taqsimotniOqish(hujjat)); })
      .catch(() => undefined);
    return () => { faol = false; };
  }, [taqsimotKerak, amaliyot.taqsimot, amaliyot.backendRefId]);
  // Mijoz to'lovi obyekti (30.11): obyekt nomi (yoki "Obyektsiz"), saqlangan ortiqcha pul tanlovi va avansda qolgan pul. Zanjirdagi
  // boshqa obyektlar nomi javobda yo'q — kerak bo'lsa mijoz obyektlari (arxivdagilar bilan) fonda olinadi.
  const obyektKorinadi = amaliyot.turi === "xaridor_tolovi" && Boolean(amaliyot.obyektId);
  const zanjir = obyektKorinadi ? amaliyot.excess ?? null : null;
  const nomlarKerak =
    obyektKorinadi &&
    (zanjirQadamlari(zanjir).some((qadam) => qadam.mode === "MOVE") || (!amaliyot.obyektNomi && amaliyot.obyektId !== OBYEKTSIZ) || Boolean(taqsimot?.allocated.some((qator) => qator.obyektId)));
  const { obyektlar } = useMijozObyektlari(nomlarKerak ? amaliyot.xaridorId : null, { arxivBilan: true });
  const obyektNomi = (kalit: string) => {
    if (kalit === OBYEKTSIZ) return t("common:obyekt.none");
    if (kalit === amaliyot.obyektId && amaliyot.obyektNomi) return amaliyot.obyektNomi;
    return (
      obyektlar.find((obyekt) => obyekt.id === kalit)?.name ||
      taqsimot?.toObyekt?.find((avans) => avans.obyektId === kalit)?.obyektName ||
      t("obyekt.unknown")
    );
  };
  const tushum = amaliyot.yonalish === "tushum";
  const holat: KassaHolati = amaliyot.holat ?? "tasdiqlangan";
  const holatUslubi = holatUslublari[holat];
  const HolatIkonka = holatUslubi.ikonka;
  const KanalIkonka = kanalIkonlari[amaliyot.kanal];
  const partiya = partiyaTuri(amaliyot.turi);
  const kontragentNomi =
    partiya === "xaridor" || amaliyot.turi === "donalik_savdo"
      ? t("view.customer")
      : partiya === "xodim"
        ? t("view.employee")
        : partiya === "yetkazib"
          ? t("view.supplier")
          : tushum
            ? t("table.kontragentFrom")
            : t("table.kontragentTo");
  const kontragent = amaliyot.kontragent.trim();
  const manba = amaliyot.backendSource;
  const manbaIzohi = manba === "SALE" || manba === "RETURN" ? t(`view.sourceHint.${manba}`) : "";
  const nomMatni = [amaliyot.nomSarlavhasi || amaliyot.nomi, amaliyot.nomTafsiloti].filter((qism) => qism?.trim()).join(" — ");
  const izoh = amaliyot.izoh.trim();
  // Tasdiqlangan sotuv to'lovini shu yerning o'zida tahrirlash mumkin (sotuv id'si — backendRefId; u bo'lmasa yozuv id'sining o'zi).
  const tahrirlanadiganSotuvId = manba === "SALE" && holat === "tasdiqlangan" && amaliyot.backendRefId && amaliyot.backendRefId !== amaliyot.id ? amaliyot.backendRefId : "";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
      {/* Chap: summa va ma'lumotlar */}
      <div className="min-w-0 space-y-5">
        <section
          className={`overflow-hidden rounded-[26px] border p-5 shadow-sm sm:p-6 ${
            tushum
              ? "border-emerald-100 bg-linear-to-br from-emerald-50 via-white to-white"
              : "border-red-100 bg-linear-to-br from-red-50 via-white to-white"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2.5">
              <span
                aria-hidden
                className={`flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-md ${
                  tushum ? "bg-emerald-500 shadow-emerald-200" : "bg-red-500 shadow-red-200"
                }`}
              >
                {tushum ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
              </span>
              <span className="text-xs font-black uppercase tracking-wide text-slate-500">
                {tushum ? t("view.amountIncome") : t("view.amountExpense")}
              </span>
            </span>
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-black tabular-nums text-slate-700 ring-1 ring-slate-200">
              <Hash size={13} aria-hidden className="shrink-0 text-slate-400" />
              <span className="truncate">{amaliyot.raqam}</span>
            </span>
          </div>

          <p
            className={`mt-4 break-words text-3xl font-black tabular-nums tracking-tight sm:text-[40px] sm:leading-tight ${
              tushum ? "text-emerald-600" : "text-red-500"
            }`}
          >
            {tushum ? "+" : "−"} {kassaSummasi(amaliyot.summa, amaliyot.valyuta)}
          </p>
          {amaliyot.hisoblanganSumma !== undefined && amaliyot.hisobValyutasi && valyutaYokiAsosiy(amaliyot.valyuta) !== amaliyot.hisobValyutasi && (
            <p className="mt-2 text-sm font-bold text-slate-500">
              {t("view.settledLine", {
                summa: kassaSummasi(amaliyot.hisoblanganSumma, amaliyot.hisobValyutasi),
                kurs: amaliyot.kurs ? amaliyot.kurs.toLocaleString("uz-UZ") : "—",
              })}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-[#2563EB] ring-1 ring-orange-100">
              {t(`types.${amaliyot.turi}`)}
            </span>
          </div>
        </section>

        <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
          <KartaSarlavhasi ikonka={<FileText size={18} />} matn={t("view.detailsTitle")} />
          <div className="grid gap-3 sm:grid-cols-2">
            {nomMatni && (
              <Qator ikonka={<FileText size={17} />} nom={t("view.name")}>
                {nomMatni}
              </Qator>
            )}
            {amaliyot.hujjatRaqami && (
              <Qator ikonka={<Hash size={17} />} nom={t("view.documentNumber")}>
                <span className="tabular-nums">{amaliyot.hujjatRaqami}</span>
              </Qator>
            )}
            <Qator ikonka={<UserRound size={17} />} nom={kontragentNomi}>
              {kontragent ? (
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[11px] font-black uppercase text-[#2563EB]"
                  >
                    {boshHarflar(kontragent)}
                  </span>
                  <span className="min-w-0 break-words">{kontragent}</span>
                </span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </Qator>
            <Qator ikonka={<ShieldCheck size={17} />} nom={t("modal.responsibleLabel")}>
              {amaliyot.masul || <span className="text-slate-400">—</span>}
            </Qator>
            <Qator ikonka={<CalendarDays size={17} />} nom={tushum ? t("modal.incomeDateLabel") : t("modal.expenseDateLabel")}>
              <span className="tabular-nums">{sanaFormat(amaliyot.sana)}</span>
              <KiritilganBelgisi date={amaliyot.sana} createdAt={amaliyot.kiritilgan} />
            </Qator>
            <Qator ikonka={<KanalIkonka size={17} />} nom={t("modal.paymentTypeLabel")}>
              <TolovTuriBelgisi turi={amaliyot.kanal}>{t(`channels.${amaliyot.kanal}`)}</TolovTuriBelgisi>
            </Qator>
            {obyektKorinadi && amaliyot.obyektId && (
              <Qator ikonka={<Building2 size={17} />} nom={t("common:obyekt.label")}>
                <span data-testid="kassa-obyekt">{obyektNomi(amaliyot.obyektId)}</span>
              </Qator>
            )}
            {zanjir && amaliyot.obyektId && (
              <Qator ikonka={<PiggyBank size={17} />} nom={t("obyekt.excessLabel")}>
                <span data-testid="kassa-ortiqcha">{`${obyektNomi(amaliyot.obyektId)} → ${ortiqchaMatni(zanjir, obyektNomi, t("common:obyekt.advance"))}`}</span>
              </Qator>
            )}
          </div>
        </section>

        {taqsimotKerak && taqsimot && (
          <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
            <KartaSarlavhasi ikonka={<ListOrdered size={18} />} matn={t("taqsimot.closedTitle")} />
            <TaqsimotQatorlari taqsimot={taqsimot} tolovValyutasi={amaliyot.valyuta} saqlangan {...(obyektKorinadi ? { obyektNomi } : {})} />
            {holat === "bekor_qilingan" && <p className="mt-3 text-xs font-semibold leading-5 text-slate-500">{t("taqsimot.cancelledHint")}</p>}
          </section>
        )}
      </div>

      {/* O'ng: holat, izoh */}
      <div className="min-w-0 space-y-5">
        <section className={`rounded-[26px] border p-5 shadow-sm ${holatUslubi.karta}`}>
          <div className="flex items-center gap-3.5">
            <span
              aria-hidden
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-md ${holatUslubi.nishon}`}
            >
              <HolatIkonka size={22} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{t("view.statusTitle")}</p>
              <p className={`text-lg font-black ${holatUslubi.matn}`}>{t(`view.status.${holat}`)}</p>
            </div>
          </div>
          <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">{t(`view.statusHint.${holat}`)}</p>

          {manba && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-white/80 p-3.5 ring-1 ring-white">
              <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#2563EB] shadow-sm ring-1 ring-orange-100">
                <Link2 size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{t("view.sourceTitle")}</p>
                <p className="mt-0.5 text-sm font-extrabold text-slate-900">{t(`view.source.${manba}`)}</p>
                {manbaIzohi && (
                  <p className="mt-1 flex items-start gap-1.5 text-xs font-semibold leading-5 text-slate-500">
                    <Info size={13} aria-hidden className="mt-0.5 shrink-0 text-slate-400" />
                    {manbaIzohi}
                  </p>
                )}
                {tahrirlanadiganSotuvId && (
                  <div className="mt-3">
                    <button
                      type="button"
                      disabled={!bekorMumkin}
                      title={bekorMumkin ? t("view.editPaymentHint") : t("view.editPaymentNoPermission")}
                      onClick={() => setTolovTahrirlanmoqda(true)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-sm font-bold text-white shadow-[0_8px_20px_rgba(37,99,235,.22)] transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <PenLine size={15} aria-hidden />
                      {t("view.editPayment")}
                    </button>
                    <p className="mt-1.5 text-[11px] font-semibold leading-4 text-slate-400">{bekorMumkin ? t("view.editPaymentHint") : t("view.editPaymentNoPermission")}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-[26px] border border-orange-100 bg-white p-5 shadow-sm">
          <KartaSarlavhasi ikonka={<MessageSquare size={18} />} matn={t("modal.commentTitle")} />
          {izoh ? (
            <p className="whitespace-pre-wrap break-words rounded-2xl bg-slate-50 p-4 text-sm font-semibold leading-6 text-slate-700 ring-1 ring-slate-100">
              {izoh}
            </p>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-center text-sm font-semibold text-slate-400">
              {t("view.noComment")}
            </p>
          )}
        </section>

        {/* Tarix (audit): kassa amaliyoti va eski kirim/xarajat yozuvlari uchun; savdo/qaytarish tarixi o'z hujjatida. */}
        {amaliyot.backendRefId && (manba === "CASH_OPERATION" || manba === "CASH_IN" || manba === "EXPENSE") && (
          <KassaAmaliyotTarixi refId={amaliyot.backendRefId} valyuta={amaliyot.valyuta} {...(obyektKorinadi ? { obyektNomi } : {})} />
        )}
      </div>

      {tolovTahrirlanmoqda && tahrirlanadiganSotuvId && (
        <SotuvTolovTahrirlash
          sotuvId={tahrirlanadiganSotuvId}
          ishora={{ id: amaliyot.id, paymentType: KANAL_TOLOV_TURI[amaliyot.kanal], summa: amaliyot.summa, kun: toshkentKuni(amaliyot.sana) }}
          onYopish={() => setTolovTahrirlanmoqda(false)}
          onTugadi={onYopish}
        />
      )}
    </div>
  );
}

function KartaSarlavhasi({ ikonka, matn }: { ikonka: ReactNode; matn: string }) {
  return (
    <div className="mb-4 flex items-center gap-2 border-b border-orange-100 pb-3">
      <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#2563EB]">
        {ikonka}
      </span>
      <h3 className="text-sm font-black uppercase tracking-wide text-slate-600">{matn}</h3>
    </div>
  );
}

function Qator({ ikonka, nom, children }: { ikonka: ReactNode; nom: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-2xl bg-slate-50/70 p-3.5 ring-1 ring-slate-100">
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#2563EB] shadow-sm ring-1 ring-orange-100">
        {ikonka}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{nom}</p>
        <div className="mt-0.5 break-words text-sm font-extrabold text-slate-900">{children}</div>
      </div>
    </div>
  );
}
