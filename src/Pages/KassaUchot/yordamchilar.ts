import { toshkentKuni } from "@/lib/hujjatSanasi";
import { cashAmount } from "@/lib/cashReports";
import type { KassaKanali, KassaYonalishi } from "./types";
import { valyutaYokiAsosiy } from "@/lib/asosiyValyuta";

export const maydonKlass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold outline-none transition focus:border-[#2563EB] focus:ring-4 focus:ring-orange-100 aria-invalid:border-red-400 aria-invalid:ring-4 aria-invalid:ring-red-100 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-70";

export function yangiId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function hozir() {
  const sana = new Date();
  const offset = new Date(sana.getTime() - sana.getTimezoneOffset() * 60000);
  return offset.toISOString().slice(0, 16); // datetime-local uchun
}

// Keyingi hujjat raqami: FP1, FP2, ... — mavjudlardagi eng katta FP raqamdan +1.
export function keyingiRaqam(amaliyotlar: { raqam: string }[]) {
  let engKatta = 0;
  for (const a of amaliyotlar) {
    const mos = /^FP(\d+)$/.exec(a.raqam);
    if (mos) engKatta = Math.max(engKatta, Number(mos[1]));
  }
  return `FP${engKatta + 1}`;
}

export function summaFormat(summa: number) {
  return cashAmount(summa, "UZS");
}

// Zavod bonusi valyutasi: maydon bo'lmagan (eski) bonuslar — so'm.
export function bonusValyutasi(bonus: { currency?: string | null }): "UZS" | "USD" {
  return bonus.currency === "USD" ? "USD" : "UZS";
}

// Valyutalar bo'yicha jami (so'm va dollar qo'shilmaydi): "1 500 000 so'm · $1 500"; bo'sh bo'lsa "0 so'm".
export function valyutalarJamiMatni(jami: Partial<Record<"UZS" | "USD", number>>) {
  const qismlar = (["UZS", "USD"] as const).filter((kod) => jami[kod]).map((kod) => kassaSummasi(jami[kod]!, kod));
  return qismlar.length ? qismlar.join(" · ") : summaFormat(0);
}

// Har ikkala valyuta ham o'z valyutasida qoladi.
export function kassaSummasi(summa: number, valyuta?: "UZS" | "USD") {
  return cashAmount(summa, valyutaYokiAsosiy(valyuta));
}

// Valyuta (so'm/dollar) tanlanadigan turlar: mijoz hisobi (to'ldirish/qaytarish) va yetkazib beruvchiga to'lov.
export function valyutaTanlanadiganTur(turi: import("./types").KassaAmaliyotTuri) {
  return turi === "xaridor_tolovi" || turi === "xaridorga_qaytarish" || turi === "taminot_tolovi";
}

// Hujjat sanasi Toshkent kuni bo'yicha (backend ham shunday hisoblaydi): brauzer vaqt mintaqasi kunni siljitmaydi.
export function sanaFormat(sana: string) {
  const kun = toshkentKuni(sana);
  if (!kun) return sana;
  return new Intl.DateTimeFormat("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${kun}T12:00:00Z`));
}

export const kanalMatni: Record<KassaKanali, string> = {
  naqd: "Naqd",
  bank: "Bank",
  ilova: "Ilova",
};

export const yonalishMatni: Record<KassaYonalishi, string> = {
  tushum: "Tushum",
  chiqim: "Chiqim",
};

// Har turning yo'nalishi (kirim yoki chiqim).
export const turYonalishi: Record<import("./types").KassaAmaliyotTuri, KassaYonalishi> = {
  xaridor_tolovi: "tushum",
  hisobdor_qaytardi: "tushum",
  taminotchi_qaytardi: "tushum",
  boshqa_kirim: "tushum",
  donalik_savdo: "tushum",
  xaridor_sotuv_tolovi: "tushum",
  taminot_tolovi: "chiqim",
  xaridorga_qaytarish: "chiqim",
  ish_haqi: "chiqim",
  boshqa_chiqim: "chiqim",
  xarajat: "chiqim",
};

// Turga qarab qaysi tomon ko'rsatiladi: mijoz / xodim / yetkazib beruvchi.
export function partiyaTuri(
  turi: import("./types").KassaAmaliyotTuri
): "xaridor" | "xodim" | "yetkazib" | null {
  if (turi === "xaridor_tolovi" || turi === "xaridor_sotuv_tolovi" || turi === "xaridorga_qaytarish") return "xaridor";
  if (turi === "hisobdor_qaytardi" || turi === "ish_haqi") return "xodim";
  if (turi === "taminotchi_qaytardi" || turi === "taminot_tolovi") return "yetkazib";
  return null;
}

// Izoh (kommentariya) majburiy bo'lgan turlar.
export function izohMajburiy(turi: import("./types").KassaAmaliyotTuri) {
  return turi === "boshqa_chiqim";
}
