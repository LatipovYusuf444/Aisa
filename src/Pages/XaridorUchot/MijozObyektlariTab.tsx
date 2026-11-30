import { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, HardHat, LoaderCircle, MapPin, Pencil, Plus, RefreshCw, Trash2, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { obyektlarApi } from "@/api/obyektApi";
import { useMijozObyektlari } from "@/hooks/useMijozObyektlari";
import { OBYEKTLAR_YANGILANDI_HODISASI, musbatSummalar, obyektlarTartibi, obyektniBoshqaraOladimi, obyektQoshaOladimi } from "@/lib/mijozObyektlari";
import { taqsimotSummasi } from "@/lib/qarzTaqsimoti";
import { tasdiqSorash } from "@/lib/tasdiqSorovi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { avansBormi, type MijozObyekti } from "@/types/obyekt";
import ObyektFormaModal from "./ObyektFormaModal";

// Mijozning obyektlari (qurilish joylari): qarz har obyekt bo'yicha alohida, avans — faqat shu obyektning qarzlarini yopadi.
// Ro'yxat bir marta arxivdagilar bilan olinadi, "Arxivdagilar" almashtirgichi mijoz tomonida filtrlaydi. Qo'shish/tahrirlash —
// KASSIR/ADMIN/DIREKTOR, arxiv/qaytarish/o'chirish — ADMIN/DIREKTOR. Xatolar (in_use, has_advance, not_found) umumiy toastda chiqadi.
export default function MijozObyektlariTab({ xaridorId }: { xaridorId: string }) {
  const { t } = useTranslation("xaridor_uchot");
  const profil = useAuthProfileStore((holat) => holat.profil);
  const profilniYuklash = useAuthProfileStore((holat) => holat.profilniYuklash);
  useEffect(() => { if (!profil) void profilniYuklash(); }, [profil, profilniYuklash]);
  const qoshaOladi = obyektQoshaOladimi(profil);
  const boshqaradi = obyektniBoshqaraOladimi(profil);
  const { obyektlar, yuklanmoqda, xato, qaytaYuklash } = useMijozObyektlari(xaridorId, { arxivBilan: true });
  const [arxivniKorsatish, setArxivniKorsatish] = useState(false);
  const [forma, setForma] = useState<{ obyekt: MijozObyekti | null } | null>(null);
  const [band, setBand] = useState("");
  const lock = useRef(false);

  // To'lov, boshlang'ich qarz, sotuv tasdig'i obyektning qarzi va avansini o'zgartiradi.
  useEffect(() => {
    window.addEventListener("savdo:yangilandi", qaytaYuklash);
    return () => window.removeEventListener("savdo:yangilandi", qaytaYuklash);
  }, [qaytaYuklash]);

  function ozgardi() {
    qaytaYuklash();
    window.dispatchEvent(new CustomEvent(OBYEKTLAR_YANGILANDI_HODISASI, { detail: { customerId: xaridorId } }));
  }

  async function amal(obyekt: MijozObyekti, tur: "archive" | "restore" | "delete") {
    if (lock.current) return;
    const savol = t(`obyektlar.confirm.${tur}`, { nom: obyekt.name });
    const javob = await tasdiqSorash(savol, {
      sarlavha: t(`obyektlar.confirm.${tur}Title`),
      ...(tur === "delete" ? { ochirish: true } : { ohang: "sariq" as const, ha: t(`obyektlar.actions.${tur}`) }),
    });
    if (!javob.rozi) return;
    lock.current = true;
    setBand(obyekt.id);
    try {
      if (tur === "archive") await obyektlarApi.arxivlash(xaridorId, obyekt.id);
      else if (tur === "restore") await obyektlarApi.tiklash(xaridorId, obyekt.id);
      else await obyektlarApi.ochirish(xaridorId, obyekt.id);
    } catch {
      // Xato matni (in_use, has_advance, not_found) umumiy toastda; holat o'zgargan bo'lishi mumkin — ro'yxat baribir yangilanadi.
    } finally {
      lock.current = false;
      setBand("");
      ozgardi();
    }
  }

  const tartiblangan = obyektlarTartibi(obyektlar);
  const arxivdagilarSoni = tartiblangan.filter((item) => item.isArchived).length;
  const korinadigan = arxivniKorsatish ? tartiblangan : tartiblangan.filter((item) => !item.isArchived);

  return (
    <div className="space-y-4 px-4 py-6 sm:px-9 sm:py-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-600"><HardHat size={16} aria-hidden />{t("obyektlar.title")}{obyektlar.length > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">{tartiblangan.length - arxivdagilarSoni}</span>}</h2>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-400">{t("obyektlar.hint")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {arxivdagilarSoni > 0 && (
            <button type="button" aria-pressed={arxivniKorsatish} onClick={() => setArxivniKorsatish((qiymat) => !qiymat)} className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold ring-1 transition ${arxivniKorsatish ? "bg-slate-800 text-white ring-slate-800" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>
              <Archive size={14} aria-hidden />{t("obyektlar.showArchived", { count: arxivdagilarSoni })}
            </button>
          )}
          {qoshaOladi && (
            <button type="button" onClick={() => setForma({ obyekt: null })} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(37,99,235,.24)] transition hover:bg-[#1D4ED8]">
              <Plus size={16} aria-hidden />{t("common:obyekt.add")}
            </button>
          )}
        </div>
      </div>

      {xato && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">
          {t("common:obyekt.loadFailed")}
          <button type="button" onClick={qaytaYuklash} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs ring-1 ring-red-100"><RefreshCw size={13} aria-hidden />{t("common:obyekt.retry")}</button>
        </div>
      )}
      {yuklanmoqda && obyektlar.length === 0 && !xato && <p role="status" className="flex items-center gap-2 text-sm font-bold text-slate-500"><LoaderCircle size={16} className="animate-spin" aria-hidden />{t("common:obyekt.loading")}</p>}
      {!yuklanmoqda && !xato && korinadigan.length === 0 && (
        <p className="rounded-[26px] border border-dashed border-orange-200 bg-white/60 p-10 text-center text-sm font-bold leading-6 text-slate-400 sm:p-16">{t(obyektlar.length ? "obyektlar.emptyActive" : "obyektlar.empty")}</p>
      )}

      {korinadigan.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {korinadigan.map((obyekt) => {
            const qarzlar = musbatSummalar(obyekt.debt);
            const avans = avansBormi(obyekt.advance) ? obyekt.advance : null;
            const ishlanmoqda = band === obyekt.id;
            return (
              <li key={obyekt.id} data-testid="mijoz-obyekti" className={`flex min-w-0 flex-col gap-3 rounded-[22px] bg-white/92 p-4 shadow-[0_12px_32px_rgba(37,99,235,.06)] ring-1 ${obyekt.isArchived ? "ring-slate-200 opacity-80" : "ring-orange-100/80"}`}>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-base font-black text-slate-900">{obyekt.name}</p>
                    {obyekt.address && <p className="mt-0.5 flex items-start gap-1 break-words text-xs font-semibold text-slate-500"><MapPin size={12} className="mt-0.5 shrink-0" aria-hidden />{obyekt.address}</p>}
                    {obyekt.note && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-slate-400">{obyekt.note}</p>}
                  </div>
                  {obyekt.isArchived && <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-black text-slate-500 ring-1 ring-slate-200">{t("common:obyekt.archived")}</span>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {qarzlar.length === 0 ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100">{t("common:obyekt.noDebt")}</span>
                  ) : qarzlar.map((qarz) => (
                    <span key={qarz.currency} className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 ring-1 ring-red-100">{t("common:obyekt.debt")}: {taqsimotSummasi(qarz.amount, qarz.currency)}</span>
                  ))}
                  {avans && (
                    <span title={t("common:obyekt.advanceHint")} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100">
                      <Wallet size={12} aria-hidden />{t("common:obyekt.advance")}: {taqsimotSummasi(avans.amount, avans.currency)}
                    </span>
                  )}
                </div>
                {(qoshaOladi || boshqaradi) && (
                  <div className="mt-auto flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                    {qoshaOladi && <KartaTugmasi onClick={() => setForma({ obyekt })} disabled={ishlanmoqda} ikonka={<Pencil size={13} />} matn={t("obyektlar.actions.edit")} />}
                    {boshqaradi && (obyekt.isArchived
                      ? <KartaTugmasi onClick={() => void amal(obyekt, "restore")} disabled={ishlanmoqda} ikonka={<ArchiveRestore size={13} />} matn={t("obyektlar.actions.restore")} />
                      : <KartaTugmasi onClick={() => void amal(obyekt, "archive")} disabled={ishlanmoqda || Boolean(avans)} title={avans ? t("obyektlar.hasAdvanceHint") : undefined} ikonka={<Archive size={13} />} matn={t("obyektlar.actions.archive")} />)}
                    {boshqaradi && <KartaTugmasi onClick={() => void amal(obyekt, "delete")} disabled={ishlanmoqda} ikonka={<Trash2 size={13} />} matn={t("obyektlar.actions.delete")} qizil />}
                    {ishlanmoqda && <LoaderCircle size={16} className="ml-auto animate-spin self-center text-slate-400" aria-hidden />}
                  </div>
                )}
                {avans && boshqaradi && !obyekt.isArchived && <p className="text-[11px] font-semibold leading-4 text-slate-400">{t("obyektlar.hasAdvanceHint")}</p>}
              </li>
            );
          })}
        </ul>
      )}

      {forma && (
        <ObyektFormaModal
          customerId={xaridorId}
          obyekt={forma.obyekt}
          onClose={() => setForma(null)}
          onSaqlandi={ozgardi}
        />
      )}
    </div>
  );
}

function KartaTugmasi({ onClick, disabled, ikonka, matn, title, qizil = false }: { onClick: () => void; disabled?: boolean; ikonka: React.ReactNode; matn: string; title?: string; qizil?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold ring-1 transition disabled:cursor-not-allowed disabled:opacity-50 ${qizil ? "bg-red-50 text-red-600 ring-red-100 hover:bg-red-100" : "bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100"}`}>
      {ikonka}{matn}
    </button>
  );
}
