// Vazifalar (backend /tasks, 03.12.2026 — 1-qism): xodimlar o'rtasidagi ish vazifasi. CRM "Bugungi ishlar" (Activity) bilan aralashmaydi.
// UI'siz va `@/` importlarisiz — testlarda to'g'ridan-to'g'ri ishlaydi. Holat jadvali va ruxsatlar backend task-transitions.ts /
// task-permissions.ts bilan bir xil (tugma faqat backend qabul qiladigan amal uchun ko'rinadi).

export type VazifaHolati = "NEW" | "IN_PROGRESS" | "REVIEW" | "DONE" | "CANCELLED" | "DEFERRED";
export type VazifaUstuvorligi = "LOW" | "NORMAL" | "HIGH";
export type IshtirokchiRoli = "CO_EXECUTOR" | "OBSERVER";

// Backend d0771007: har vazifa javobida odamlarning ismi ham keladi (`fullName` bo'sh bo'lsa username).
export type VazifaOdami = { id: string; fullName?: string | null };
export type VazifaIshtirokchisi = { userId: string; role: IshtirokchiRoli; user?: VazifaOdami | null };
export type VazifaChecklistBandi = { id: string; text: string; isDone: boolean };
export type VazifaIzohi = { id: string; authorId: string; text: string; createdAt: string };
export type VazifaTarixi = {
  id: string;
  userId?: string | null;
  action: string;
  oldValue?: Record<string, unknown> | unknown[] | null;
  newValue?: Record<string, unknown> | unknown[] | null;
  createdAt: string;
};

export type Vazifa = {
  id: string;
  title: string;
  description?: string | null;
  creatorId: string;
  responsibleId: string;
  status: VazifaHolati;
  priority: VazifaUstuvorligi;
  deadlineAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  acceptedAt?: string | null;
  requiresAcceptance: boolean;
  partnerId?: string | null;
  saleId?: string | null;
  createdAt: string;
  updatedAt?: string;
  participants: VazifaIshtirokchisi[];
  creator?: VazifaOdami | null;
  responsible?: VazifaOdami | null;
  checklist?: VazifaChecklistBandi[];
  comments?: VazifaIzohi[];
  history?: VazifaTarixi[];
};

export type VazifaHisoblagichlari = { overdue: number; today: number; noDeadline: number; waitingAcceptance: number };

export const HOLATLAR: VazifaHolati[] = ["NEW", "IN_PROGRESS", "REVIEW", "DONE", "DEFERRED", "CANCELLED"];
export const USTUVORLIKLAR: VazifaUstuvorligi[] = ["HIGH", "NORMAL", "LOW"];
export const YAKUNLANGAN: VazifaHolati[] = ["DONE", "CANCELLED"];

// ── Holat o'zgarishi ──
export type VazifaAmali = "start" | "finish" | "accept" | "return" | "defer" | "resume" | "cancel";

/** Har amal uchun backendga yuboriladigan niyat (`POST /tasks/:id/status { status }`). */
export const AMAL_NIYATI: Record<VazifaAmali, VazifaHolati> = {
  start: "IN_PROGRESS",
  finish: "DONE",
  accept: "DONE",
  return: "IN_PROGRESS",
  defer: "DEFERRED",
  resume: "IN_PROGRESS",
  cancel: "CANCELLED",
};

/** Izoh majburiy (qaytarish, bekor qilish) va ixtiyoriy (kechiktirish) amallar. */
export const IZOH_MAJBURIY: ReadonlySet<VazifaAmali> = new Set(["return", "cancel"]);
export const IZOH_SORALADI: ReadonlySet<VazifaAmali> = new Set(["return", "cancel", "defer"]);

const JADVAL: Record<VazifaHolati, VazifaAmali[]> = {
  NEW: ["start", "finish", "defer", "cancel"],
  IN_PROGRESS: ["finish", "defer", "cancel"],
  REVIEW: ["accept", "return", "defer", "cancel"],
  DEFERRED: ["resume", "cancel"],
  DONE: [],
  CANCELLED: [],
};

const IJROCHI_AMALLARI: ReadonlySet<VazifaAmali> = new Set(["start", "finish", "defer", "resume"]);

export type VazifaFoydalanuvchisi = { id: string; rahbar: boolean };

/** Foydalanuvchi shu holatda bajara oladigan amallar (asosiy amal birinchi). */
export function ruxsatEtilganAmallar(vazifa: Pick<Vazifa, "status" | "creatorId" | "responsibleId">, men: VazifaFoydalanuvchisi): VazifaAmali[] {
  // Noma'lum holat (backend yangi holat qo'shsa) — amal yo'q, sahifa yiqilmaydi.
  return (JADVAL[vazifa.status] ?? []).filter((amal) => {
    if (men.rahbar) return true;
    return IJROCHI_AMALLARI.has(amal) ? vazifa.responsibleId === men.id : vazifa.creatorId === men.id;
  });
}

/** Amal natijasida vazifa tushadigan holat (qabul talab qilinsa "Bajarildi" → Tekshiruvda; davom ettirish boshlanmagan bo'lsa → Yangi). */
export function amalNatijasi(vazifa: Pick<Vazifa, "requiresAcceptance" | "startedAt">, amal: VazifaAmali): VazifaHolati {
  if (amal === "finish") return vazifa.requiresAcceptance ? "REVIEW" : "DONE";
  if (amal === "resume") return vazifa.startedAt ? "IN_PROGRESS" : "NEW";
  return AMAL_NIYATI[amal];
}

export function tahrirlashMumkin(vazifa: Pick<Vazifa, "status" | "creatorId">, men: VazifaFoydalanuvchisi) {
  return !YAKUNLANGAN.includes(vazifa.status) && (men.rahbar || vazifa.creatorId === men.id);
}

export function ochirishMumkin(vazifa: Pick<Vazifa, "status" | "creatorId">, men: VazifaFoydalanuvchisi) {
  return men.rahbar || (vazifa.creatorId === men.id && vazifa.status === "NEW");
}

// ── Kanban: ustunlar holat bo'yicha; ustunga tashlash = amal ──
export type KanbanUstuni = "NEW" | "IN_PROGRESS" | "REVIEW" | "DONE";
export const KANBAN_USTUNLARI: KanbanUstuni[] = ["NEW", "IN_PROGRESS", "REVIEW", "DONE"];

/** Kartochka qaysi ustunda turadi (Kechiktirilgan — Yangi ustunida, bekor qilingan — hech birida). */
export function kanbanUstuni(holat: VazifaHolati): KanbanUstuni | null {
  if (holat === "CANCELLED") return null;
  if (holat === "DEFERRED") return "NEW";
  return holat;
}

/**
 * Kartochka boshqa ustunga tashlanganda qaysi amal: ruxsat va jadval bo'yicha bitta mos amal, yo'q bo'lsa `null`
 * (masalan, "Yangi" ustuniga qaytarib bo'lmaydi; "Tekshiruvda"ga faqat qabul talab qilinadigan vazifa "Bajarildi" bilan tushadi).
 */
export function kanbanAmali(
  vazifa: Pick<Vazifa, "status" | "creatorId" | "responsibleId" | "requiresAcceptance" | "startedAt">,
  ustun: KanbanUstuni,
  men: VazifaFoydalanuvchisi,
): VazifaAmali | null {
  const mumkin = ruxsatEtilganAmallar(vazifa, men);
  // Kechiktirilgan vazifa "Yangi" ustunida turadi: uni "Bajarilmoqda"ga tashlash — davom ettirish (server o'zi boshlanmagan bo'lsa
  // Yangiga, boshlangan bo'lsa Bajarilmoqdaga qaytaradi). O'z ustuniga qaytarib tashlash — hech narsa (tasodifiy sudrash).
  if (vazifa.status === "DEFERRED") return ustun === "IN_PROGRESS" && mumkin.includes("resume") ? "resume" : null;
  if (kanbanUstuni(vazifa.status) === ustun) return null;
  return mumkin.find((amal) => amal !== "defer" && amal !== "cancel" && amalNatijasi(vazifa, amal) === ustun) ?? null;
}

// ── Muddat ──
const kun = (sana: Date) => `${sana.getFullYear()}-${String(sana.getMonth() + 1).padStart(2, "0")}-${String(sana.getDate()).padStart(2, "0")}`;

export type TezMuddat = "bugun" | "ertaga" | "haftaOxiri";

/**
 * Tez muddat tugmalari: "Bugun 18:00" — aniq vaqt (ISO); "Ertaga" va "Hafta oxiri" (yakshanba) — faqat sana `YYYY-MM-DD`
 * (backend uni ish joyi vaqt mintaqasida o'sha kunning oxiri deb oladi). Bugun 18:00 o'tib ketgan bo'lsa — bugun kun oxiri.
 */
export function tezMuddat(tur: TezMuddat, hozir = new Date()): string {
  if (tur === "bugun") {
    const soat18 = new Date(hozir.getFullYear(), hozir.getMonth(), hozir.getDate(), 18, 0, 0, 0);
    return soat18.getTime() > hozir.getTime() ? soat18.toISOString() : kun(hozir);
  }
  const sana = new Date(hozir.getFullYear(), hozir.getMonth(), hozir.getDate());
  if (tur === "ertaga") sana.setDate(sana.getDate() + 1);
  else sana.setDate(sana.getDate() + ((7 - sana.getDay()) % 7 || 7));
  return kun(sana);
}

/** Forma qiymati (`datetime-local` yoki `YYYY-MM-DD`) → backend `deadlineAt`; bo'sh — `undefined`. */
export function muddatniYuborish(qiymat: string): string | undefined {
  const toza = qiymat.trim();
  if (!toza) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(toza)) return toza;
  const sana = new Date(toza);
  return Number.isNaN(sana.getTime()) ? undefined : sana.toISOString();
}

/** Backend `deadlineAt` → `datetime-local` qiymati (mahalliy vaqt). */
export function muddatMaydoni(deadlineAt: string | null | undefined): string {
  if (!deadlineAt) return "";
  const sana = new Date(deadlineAt);
  if (Number.isNaN(sana.getTime())) return "";
  return `${kun(sana)}T${String(sana.getHours()).padStart(2, "0")}:${String(sana.getMinutes()).padStart(2, "0")}`;
}

/** Sana formati: 03.12.2026 20:00 (TZ §5). */
export function sanaVaqtMatni(qiymat: string | null | undefined): string {
  if (!qiymat) return "";
  const sana = new Date(qiymat);
  if (Number.isNaN(sana.getTime())) return "";
  const d = (n: number) => String(n).padStart(2, "0");
  return `${d(sana.getDate())}.${d(sana.getMonth() + 1)}.${sana.getFullYear()} ${d(sana.getHours())}:${d(sana.getMinutes())}`;
}

/** Ochiq vazifa (Yangi yoki Bajarilmoqda) muddati o'tganmi — backend `overdue` hisobi bilan bir xil. */
export function kechikkanmi(vazifa: Pick<Vazifa, "status" | "deadlineAt">, hozir = new Date()) {
  if (!vazifa.deadlineAt || (vazifa.status !== "NEW" && vazifa.status !== "IN_PROGRESS")) return false;
  return new Date(vazifa.deadlineAt).getTime() < hozir.getTime();
}

/** Kechikish matni uchun: { birlik, son } — "2 soat kechikdi", "3 kun kechikdi"; kechikmagan bo'lsa `null`. */
export function kechikish(vazifa: Pick<Vazifa, "status" | "deadlineAt">, hozir = new Date()): { birlik: "daqiqa" | "soat" | "kun"; son: number } | null {
  if (!kechikkanmi(vazifa, hozir)) return null;
  const daqiqa = Math.max(1, Math.floor((hozir.getTime() - new Date(vazifa.deadlineAt as string).getTime()) / 60000));
  if (daqiqa < 60) return { birlik: "daqiqa", son: daqiqa };
  if (daqiqa < 60 * 24) return { birlik: "soat", son: Math.floor(daqiqa / 60) };
  return { birlik: "kun", son: Math.floor(daqiqa / (60 * 24)) };
}

/** Muddati bugun tugaydigan ochiq vazifa (mahalliy kun; kechikkanlar bu yerga kirmaydi). */
export function bugungimi(vazifa: Pick<Vazifa, "status" | "deadlineAt">, hozir = new Date()) {
  if (!vazifa.deadlineAt || (vazifa.status !== "NEW" && vazifa.status !== "IN_PROGRESS")) return false;
  const muddat = new Date(vazifa.deadlineAt);
  return muddat.getTime() >= hozir.getTime() && kun(muddat) === kun(hozir);
}

// ── Ro'yxat tablari (TZ 1.1) ──
export type VazifaTabi = "menga" | "menBergan" | "kuzatuvchi" | "kechikkan" | "bugun" | "qabul" | "hammasi";
export const VAZIFA_TABLARI: VazifaTabi[] = ["menga", "menBergan", "kuzatuvchi", "kechikkan", "bugun", "qabul"];
/** Rahbar (ADMIN/DIREKTOR) uchun qo'shimcha tab: ish joyining barcha vazifalari (mas'ul bo'yicha filtr bilan). */
export const RAHBAR_TABLARI: VazifaTabi[] = [...VAZIFA_TABLARI, "hammasi"];

/** Tab uchun backend so'rovi (`GET /tasks`); backendda filtri yo'q tablar keyin `tabgaMos` bilan saralanadi. */
export function tabSorovi(tab: VazifaTabi, menId: string): { responsibleId?: string; creatorId?: string; status?: VazifaHolati; overdue?: boolean } {
  switch (tab) {
    case "hammasi": return {};
    case "menga": return { responsibleId: menId };
    case "menBergan": return { creatorId: menId };
    case "kechikkan": return { responsibleId: menId, overdue: true };
    case "bugun": return { responsibleId: menId };
    case "qabul": return { creatorId: menId, status: "REVIEW" };
    case "kuzatuvchi": return {};
  }
}

/** Backend filtri yo'q tablar uchun mijoz tomoni sarasi ("Kuzatuvchiman", "Bugun"). */
export function tabgaMos(vazifa: Vazifa, tab: VazifaTabi, menId: string, hozir = new Date()) {
  if (tab === "kuzatuvchi") return vazifa.participants.some((p) => p.userId === menId && p.role === "OBSERVER");
  if (tab === "bugun") return bugungimi(vazifa, hozir);
  return true;
}

// ── Qo'shimcha filtrlar (mijoz tomonida: ustuvorlik, muddat oralig'i) ──
export type VazifaFiltri = { ustuvorlik?: VazifaUstuvorligi | ""; dan?: string; gacha?: string };

export function filtrgaMos(vazifa: Vazifa, filtr: VazifaFiltri) {
  if (filtr.ustuvorlik && vazifa.priority !== filtr.ustuvorlik) return false;
  if (filtr.dan || filtr.gacha) {
    if (!vazifa.deadlineAt) return false;
    const muddatKuni = kun(new Date(vazifa.deadlineAt));
    if (filtr.dan && muddatKuni < filtr.dan) return false;
    if (filtr.gacha && muddatKuni > filtr.gacha) return false;
  }
  return true;
}

// ── Kalendar: oy to'ri (dushanbadan), muddat kuni bo'yicha guruh ──
export function oyKunlari(yil: number, oy: number): Array<{ sana: string; joriyOy: boolean }> {
  const birinchi = new Date(yil, oy, 1);
  const boshlanish = new Date(yil, oy, 1 - ((birinchi.getDay() + 6) % 7));
  const kunlar: Array<{ sana: string; joriyOy: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const sana = new Date(boshlanish.getFullYear(), boshlanish.getMonth(), boshlanish.getDate() + i);
    kunlar.push({ sana: kun(sana), joriyOy: sana.getMonth() === oy });
  }
  return kunlar;
}

export function muddatKunlari(vazifalar: readonly Vazifa[]): Map<string, Vazifa[]> {
  const guruh = new Map<string, Vazifa[]>();
  for (const vazifa of vazifalar) {
    if (!vazifa.deadlineAt) continue;
    const kalit = kun(new Date(vazifa.deadlineAt));
    guruh.set(kalit, [...(guruh.get(kalit) ?? []), vazifa]);
  }
  return guruh;
}

export const mahalliyKun = kun;

// ── Checklist ──
export function checklistHolati(vazifa: Pick<Vazifa, "checklist">) {
  const bandlar = vazifa.checklist ?? [];
  return { bajarilgan: bandlar.filter((band) => band.isDone).length, jami: bandlar.length };
}

// ── Yaratish/tahrirlash tanasi ──
export type VazifaFormasi = {
  title: string;
  description: string;
  responsibleId: string;
  priority: VazifaUstuvorligi;
  deadline: string;
  requiresAcceptance: boolean;
  hamkorlar: string[];
  kuzatuvchilar: string[];
  partnerId: string;
};

export function bosForma(menId: string): VazifaFormasi {
  return { title: "", description: "", responsibleId: menId, priority: "NORMAL", deadline: "", requiresAcceptance: false, hamkorlar: [], kuzatuvchilar: [], partnerId: "" };
}

export function vazifadanForma(vazifa: Vazifa): VazifaFormasi {
  return {
    title: vazifa.title,
    description: vazifa.description ?? "",
    responsibleId: vazifa.responsibleId,
    priority: vazifa.priority,
    deadline: muddatMaydoni(vazifa.deadlineAt),
    requiresAcceptance: vazifa.requiresAcceptance,
    hamkorlar: vazifa.participants.filter((p) => p.role === "CO_EXECUTOR").map((p) => p.userId),
    kuzatuvchilar: vazifa.participants.filter((p) => p.role === "OBSERVER").map((p) => p.userId),
    partnerId: vazifa.partnerId ?? "",
  };
}

/** Ishtirokchilar: mas'ul va takrorlar olib tashlanadi (backend task_participants_invalid); hamkor kuzatuvchidan ustun. */
export function ishtirokchilar(forma: Pick<VazifaFormasi, "responsibleId" | "hamkorlar" | "kuzatuvchilar">): VazifaIshtirokchisi[] {
  const korilgan = new Set([forma.responsibleId]);
  const natija: VazifaIshtirokchisi[] = [];
  for (const [royxat, role] of [[forma.hamkorlar, "CO_EXECUTOR"], [forma.kuzatuvchilar, "OBSERVER"]] as const) {
    for (const userId of royxat) {
      if (!userId || korilgan.has(userId)) continue;
      korilgan.add(userId);
      natija.push({ userId, role });
    }
  }
  return natija;
}

/** POST /tasks tanasi: majburiy — nomi va mas'ul; qolganlari faqat to'ldirilgan bo'lsa. */
export function yaratishTanasi(forma: VazifaFormasi) {
  const muddat = muddatniYuborish(forma.deadline);
  const qatnashchilar = ishtirokchilar(forma);
  return {
    title: forma.title.trim(),
    responsibleId: forma.responsibleId,
    priority: forma.priority,
    ...(forma.description.trim() ? { description: forma.description.trim() } : {}),
    ...(muddat ? { deadlineAt: muddat } : {}),
    ...(forma.requiresAcceptance && forma.responsibleId ? { requiresAcceptance: true } : {}),
    ...(qatnashchilar.length ? { participants: qatnashchilar } : {}),
    ...(forma.partnerId ? { partnerId: forma.partnerId } : {}),
  };
}

/** PATCH /tasks/:id tanasi: faqat o'zgargan maydonlar (muddat/mijoz tozalansa — null); o'zgarish yo'q bo'lsa bo'sh obyekt. */
export function tahrirTanasi(asl: Vazifa, forma: VazifaFormasi) {
  const eski = vazifadanForma(asl);
  const tana: Record<string, unknown> = {};
  if (forma.title.trim() !== eski.title) tana.title = forma.title.trim();
  if (forma.description.trim() !== eski.description.trim()) tana.description = forma.description.trim();
  if (forma.responsibleId !== eski.responsibleId) tana.responsibleId = forma.responsibleId;
  if (forma.priority !== eski.priority) tana.priority = forma.priority;
  if (forma.deadline !== eski.deadline) tana.deadlineAt = muddatniYuborish(forma.deadline) ?? null;
  if (forma.requiresAcceptance !== eski.requiresAcceptance) tana.requiresAcceptance = forma.requiresAcceptance;
  if (forma.partnerId !== eski.partnerId) tana.partnerId = forma.partnerId || null;
  const yangi = ishtirokchilar(forma);
  const imzo = (r: VazifaIshtirokchisi[]) => r.map((p) => `${p.role}:${p.userId}`).sort().join(",");
  if (imzo(yangi) !== imzo(ishtirokchilar(eski))) tana.participants = yangi;
  return tana;
}

// ── Tarix matni uchun ──
export function tarixHolatlari(qator: VazifaTarixi): { eski?: VazifaHolati; yangi?: VazifaHolati; amal?: string } {
  const ol = (qiymat: unknown, kalit: string) => (qiymat && typeof qiymat === "object" && !Array.isArray(qiymat) ? (qiymat as Record<string, unknown>)[kalit] : undefined);
  const eski = ol(qator.oldValue, "status");
  const yangi = ol(qator.newValue, "status");
  const amal = ol(qator.newValue, "transition");
  return {
    eski: typeof eski === "string" ? (eski as VazifaHolati) : undefined,
    yangi: typeof yangi === "string" ? (yangi as VazifaHolati) : undefined,
    amal: typeof amal === "string" ? amal : undefined,
  };
}

export function tarixMaydoni(qator: VazifaTarixi): string | undefined {
  const qiymat = qator.newValue;
  const maydon = qiymat && typeof qiymat === "object" && !Array.isArray(qiymat) ? (qiymat as Record<string, unknown>).field : undefined;
  return typeof maydon === "string" ? maydon : undefined;
}

/** Vazifa javobidagi ismlar (yaratuvchi, mas'ul, ishtirokchilar): [id, ism]. Backend topa olmagan odamga ism o'rniga ID qo'yadi — u olinmaydi. */
export function vazifaOdamlari(vazifa: Pick<Vazifa, "creator" | "responsible" | "participants">): Array<[string, string]> {
  const odamlar = [vazifa.creator, vazifa.responsible, ...(vazifa.participants ?? []).map((p) => p.user)];
  const natija: Array<[string, string]> = [];
  for (const odam of odamlar) {
    const nom = String(odam?.fullName ?? "").trim();
    if (odam?.id && nom && nom !== odam.id) natija.push([odam.id, nom]);
  }
  return natija;
}

/** GET /tasks/assignees qatori → tanlov elementi (ism bo'sh bo'lsa tashlanmaydi, ID bilan). */
export function ijrochiJavobi(raw: unknown): { id: string; nom: string; role?: string } | null {
  const x = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const id = typeof x.id === "string" ? x.id : "";
  if (!id) return null;
  const nom = String(x.fullName ?? x.username ?? "").trim() || id;
  return { id, nom, ...(typeof x.role === "string" ? { role: x.role } : {}) };
}
