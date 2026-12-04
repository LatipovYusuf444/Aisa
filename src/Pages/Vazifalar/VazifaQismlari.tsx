import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CalendarClock, Flag, LoaderCircle, X } from "lucide-react";
import AppModal from "@/Components/common/AppModal";
import { cn } from "@/lib/utils";
import {
  IZOH_MAJBURIY,
  kechikish,
  sanaVaqtMatni,
  type Vazifa,
  type VazifaAmali,
  type VazifaHolati,
  type VazifaUstuvorligi,
} from "@/lib/vazifalar";

const HOLAT_RANGI: Record<VazifaHolati, string> = {
  NEW: "bg-sky-50 text-sky-700 ring-sky-200",
  IN_PROGRESS: "bg-amber-50 text-amber-700 ring-amber-200",
  REVIEW: "bg-violet-50 text-violet-700 ring-violet-200",
  DONE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  DEFERRED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-rose-50 text-rose-600 ring-rose-200",
};

export function HolatBelgisi({ holat, className }: { holat: VazifaHolati; className?: string }) {
  const { t } = useTranslation("vazifalar");
  return <span data-vazifa-holati={holat} className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-black ring-1", HOLAT_RANGI[holat], className)}>{t(`holat.${holat}`)}</span>;
}

const USTUVORLIK_RANGI: Record<VazifaUstuvorligi, string> = {
  HIGH: "text-rose-600",
  NORMAL: "text-slate-500",
  LOW: "text-slate-400",
};

export function UstuvorlikBelgisi({ ustuvorlik, qisqa = false }: { ustuvorlik: VazifaUstuvorligi; qisqa?: boolean }) {
  const { t } = useTranslation("vazifalar");
  if (qisqa && ustuvorlik !== "HIGH") return null;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold", USTUVORLIK_RANGI[ustuvorlik])}>
      <Flag size={13} aria-hidden fill={ustuvorlik === "HIGH" ? "currentColor" : "none"} />
      {t(`ustuvorlik.${ustuvorlik}`)}
    </span>
  );
}

/** Muddat: "03.12.2026 20:00"; kechiksa qizil va "2 soat kechikdi". */
export function MuddatMatni({ vazifa, className }: { vazifa: Pick<Vazifa, "status" | "deadlineAt">; className?: string }) {
  const { t } = useTranslation("vazifalar");
  if (!vazifa.deadlineAt) return <span className={cn("text-xs font-semibold text-slate-400", className)}>{t("muddatsiz")}</span>;
  const kech = kechikish(vazifa);
  return (
    <span className={cn("inline-flex flex-col text-xs font-semibold", kech ? "text-rose-600" : "text-slate-600", className)}>
      <span className="inline-flex items-center gap-1 whitespace-nowrap"><CalendarClock size={13} aria-hidden />{sanaVaqtMatni(vazifa.deadlineAt)}</span>
      {kech && <span data-kechikkan className="inline-flex items-center gap-1 whitespace-nowrap font-black"><AlertTriangle size={12} aria-hidden />{t(`kechikdi.${kech.birlik}`, { son: kech.son })}</span>}
    </span>
  );
}

const AVATAR_RANGLARI = ["bg-sky-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-rose-500", "bg-teal-500"];

export function XodimAvatar({ id, nom, kichik = false }: { id: string; nom: string; kichik?: boolean }) {
  const harflar = nom.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("") || "?";
  const rang = AVATAR_RANGLARI[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_RANGLARI.length];
  return <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-black text-white", rang, kichik ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs")}>{harflar}</span>;
}

export function XodimQatori({ id, nom, kichik }: { id: string; nom: string; kichik?: boolean }) {
  return <span className="inline-flex min-w-0 items-center gap-2"><XodimAvatar id={id} nom={nom} kichik={kichik} /><span className="truncate text-sm font-bold text-slate-700">{nom}</span></span>;
}

/** Izoh so'raladigan amal (qaytarish va bekor qilish — majburiy, kechiktirish — ixtiyoriy) uchun oyna. */
export function IzohOynasi({ amal, band, onTasdiq, onYopish }: { amal: VazifaAmali; band: boolean; onTasdiq: (izoh: string) => void; onYopish: () => void }) {
  const { t } = useTranslation("vazifalar");
  const [izoh, setIzoh] = useState("");
  const [xato, setXato] = useState("");
  const majburiy = IZOH_MAJBURIY.has(amal);
  return (
    <AppModal onClose={onYopish} actionRail={false} ozgarishBor={izoh.trim().length > 0}>
      <form
        className="w-full max-w-md rounded-[24px] bg-white p-5 shadow-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          if (majburiy && !izoh.trim()) { setXato(t("izohOynasi.kerak")); return; }
          onTasdiq(izoh);
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-black text-slate-900">{t(`izohOynasi.${amal}`)}</h2>
          <button type="button" onClick={onYopish} aria-label={t("izohOynasi.bekor")} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200"><X size={16} /></button>
        </div>
        <textarea
          autoFocus
          value={izoh}
          onChange={(event) => { setIzoh(event.target.value); setXato(""); }}
          rows={4}
          maxLength={2000}
          aria-invalid={Boolean(xato) || undefined}
          placeholder={t("izohOynasi.placeholder")}
          className={cn("input mt-4 min-h-28 w-full resize-y py-3", xato && "border-rose-300 ring-2 ring-rose-100")}
        />
        {xato && <p role="alert" className="mt-1.5 text-sm font-semibold text-rose-600">{xato}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onYopish} className="h-11 rounded-2xl bg-slate-100 px-5 font-bold text-slate-700">{t("izohOynasi.bekor")}</button>
          <button type="submit" disabled={band} className={cn("inline-flex h-11 items-center gap-2 rounded-2xl px-5 font-black text-white disabled:opacity-50", amal === "cancel" ? "bg-rose-600" : "bg-orange-500")}>
            {band && <LoaderCircle size={16} className="animate-spin" />}{t(`amal.${amal}`)}
          </button>
        </div>
      </form>
    </AppModal>
  );
}

const AMAL_USLUBI: Record<VazifaAmali, string> = {
  start: "bg-orange-500 text-white hover:bg-orange-600",
  finish: "bg-emerald-600 text-white hover:bg-emerald-700",
  accept: "bg-emerald-600 text-white hover:bg-emerald-700",
  return: "bg-amber-100 text-amber-800 hover:bg-amber-200",
  resume: "bg-orange-500 text-white hover:bg-orange-600",
  defer: "bg-slate-100 text-slate-700 hover:bg-slate-200",
  cancel: "bg-rose-50 text-rose-600 hover:bg-rose-100",
};

export function AmalTugmasi({ amal, band, onClick, katta = false }: { amal: VazifaAmali; band?: boolean; onClick: () => void; katta?: boolean }) {
  const { t } = useTranslation("vazifalar");
  return (
    <button type="button" data-vazifa-amali={amal} disabled={band} onClick={onClick} className={cn("inline-flex items-center justify-center gap-2 rounded-2xl font-black transition disabled:opacity-50", katta ? "h-12 px-6 text-base" : "h-10 px-4 text-sm", AMAL_USLUBI[amal])}>
      {band && <LoaderCircle size={16} className="animate-spin" />}{t(`amal.${amal}`)}
    </button>
  );
}
