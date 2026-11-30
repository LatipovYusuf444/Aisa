import { useRef, useState, type FormEvent } from "react";
import { HardHat, LoaderCircle, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import AppModal from "@/Components/common/AppModal";
import XatoliMaydon from "@/Components/common/XatoliMaydon";
import { obyektlarApi } from "@/api/obyektApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import { OBYEKT_MATNI_UZUNLIGI, OBYEKT_NOMI_UZUNLIGI, obyektFormasi, obyektPatchi } from "@/lib/mijozObyektlari";
import type { MijozObyekti } from "@/types/obyekt";

// Server xatosi maydonga: validatsiya `errors[].field` bo'yicha; 409 errors.obyekt.name_taken — nom maydoni ostida.
const OBYEKT_XATO_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  name: { maydonlar: ["name"], toliqKodlar: ["errors.obyekt.name_taken"] },
  address: { maydonlar: ["address"] },
  note: { maydonlar: ["note"] },
};

/** Obyekt qo'shish / tahrirlash (nom, manzil, izoh). Saqlangach `onSaqlandi` — ota komponent ro'yxatni qayta oladi. */
export default function ObyektFormaModal({ customerId, obyekt, onClose, onSaqlandi }: {
  customerId: string;
  obyekt?: MijozObyekti | null;
  onClose: () => void;
  onSaqlandi: () => void;
}) {
  const { t } = useTranslation("xaridor_uchot");
  const fx = useMaydonXatolari(OBYEKT_XATO_QOIDALARI);
  const [name, setName] = useState(obyekt?.name ?? "");
  const [address, setAddress] = useState(obyekt?.address ?? "");
  const [note, setNote] = useState(obyekt?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const tahrir = Boolean(obyekt);
  const ozgarishBor = name !== (obyekt?.name ?? "") || address !== (obyekt?.address ?? "") || note !== (obyekt?.note ?? "");
  const fieldClass = "h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:opacity-60";

  async function saqlash(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const natija = obyektFormasi({ name, address, note });
    if (natija.error) {
      setError("");
      fx.ornat({ [natija.error === "nameLong" ? "name" : natija.error]: t(`obyektlar.errors.${natija.error}`, { max: natija.error === "nameLong" ? OBYEKT_NOMI_UZUNLIGI : OBYEKT_MATNI_UZUNLIGI }) });
      return;
    }
    const patch = obyekt ? obyektPatchi(obyekt, natija.payload) : null;
    if (obyekt && !patch) { onClose(); return; }
    lock.current = true;
    setSaving(true);
    setError("");
    fx.ornat({});
    try {
      if (obyekt && patch) await obyektlarApi.yangilash(customerId, obyekt.id, patch);
      else await obyektlarApi.yaratish(customerId, natija.payload);
      onSaqlandi();
      onClose();
    } catch (cause) {
      fx.serverdan(axios.isAxiosError(cause) ? cause.response?.data : undefined);
      setError(getApiErrorMessage(cause));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <AppModal onClose={() => { if (!lock.current) onClose(); }} actionRail={false} ozgarishBor={ozgarishBor && !saving}>
      <section role="dialog" aria-modal="true" aria-labelledby="obyekt-forma-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><HardHat size={21} aria-hidden /></span>
            <div className="min-w-0">
              <h2 id="obyekt-forma-title" className="text-lg font-bold text-slate-900">{t(tahrir ? "obyektlar.editTitle" : "obyektlar.addTitle")}</h2>
              <p className="mt-0.5 break-words text-sm text-slate-500">{tahrir ? obyekt?.name : t("obyektlar.formHint")}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label={t("openingDebt.close")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:opacity-40"><X size={19} /></button>
        </header>
        <form onSubmit={(event) => void saqlash(event)} className="space-y-5 p-5 sm:p-6">
          <XatoliMaydon xato={fx.xato("name")}><label className="grid gap-1.5 text-sm font-semibold text-slate-600">{t("obyektlar.fields.name")}<input autoFocus required value={name} maxLength={OBYEKT_NOMI_UZUNLIGI} onChange={(event) => { fx.tozala("name"); setName(event.target.value); }} disabled={saving} placeholder={t("obyektlar.fields.namePlaceholder")} className={fieldClass} /></label></XatoliMaydon>
          <XatoliMaydon xato={fx.xato("address")}><label className="grid gap-1.5 text-sm font-semibold text-slate-600">{t("obyektlar.fields.address")}<input value={address} maxLength={OBYEKT_MATNI_UZUNLIGI} onChange={(event) => { fx.tozala("address"); setAddress(event.target.value); }} disabled={saving} placeholder={t("obyektlar.fields.addressPlaceholder")} className={fieldClass} /></label></XatoliMaydon>
          <XatoliMaydon xato={fx.xato("note")}><label className="grid gap-1.5 text-sm font-semibold text-slate-600">{t("obyektlar.fields.note")}<textarea value={note} maxLength={OBYEKT_MATNI_UZUNLIGI} onChange={(event) => { fx.tozala("note"); setNote(event.target.value); }} disabled={saving} rows={3} className={`${fieldClass} h-auto resize-y py-3`} /></label></XatoliMaydon>
          {(fx.tepadagi || (fx.bor ? "" : error)) && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{fx.tepadagi || error}</p>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} disabled={saving} className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 disabled:opacity-50">{t("openingDebt.cancel")}</button>
            <button type="submit" disabled={saving || !name.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving && <LoaderCircle size={16} className="animate-spin" />}{t(saving ? "openingDebt.saving" : "obyektlar.save")}</button>
          </div>
        </form>
      </section>
    </AppModal>
  );
}
