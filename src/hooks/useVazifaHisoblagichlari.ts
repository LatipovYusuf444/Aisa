import { useCallback, useEffect, useState } from "react";
import { vazifalarApi } from "@/api/vazifalarApi";
import type { VazifaHisoblagichlari } from "@/lib/vazifalar";

/** Vazifa yaratilganda / holati o'zgarganda yuboriladigan hodisa: menyu hisoblagichi darhol yangilanadi. */
export const VAZIFALAR_HODISASI = "vazifalar:ozgardi";

export function vazifalarOzgardi() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VAZIFALAR_HODISASI));
}

/**
 * GET /tasks/counters — joriy foydalanuvchi: kechikkan, bugungi, muddatsiz, qabul kutayotgan. 60 soniyada (sahifa ko'rinib turganda),
 * sahifaga qaytilganda va `vazifalarOzgardi()` dan keyin yangilanadi. Xato bo'lsa (masalan ruxsat yo'q) — nollar.
 */
export function useVazifaHisoblagichlari(yoqilgan = true) {
  const [hisob, setHisob] = useState<VazifaHisoblagichlari>({ overdue: 0, today: 0, noDeadline: 0, waitingAcceptance: 0 });
  const yangilash = useCallback(async () => {
    try { setHisob(await vazifalarApi.hisoblagichlar()); } catch { /* menyu nishonsiz qoladi */ }
  }, []);

  useEffect(() => {
    if (!yoqilgan) return;
    const korinsa = () => { if (document.visibilityState === "visible") void yangilash(); };
    korinsa();
    const taymer = window.setInterval(korinsa, 60000);
    document.addEventListener("visibilitychange", korinsa);
    window.addEventListener(VAZIFALAR_HODISASI, korinsa);
    return () => {
      window.clearInterval(taymer);
      document.removeEventListener("visibilitychange", korinsa);
      window.removeEventListener(VAZIFALAR_HODISASI, korinsa);
    };
  }, [yoqilgan, yangilash]);

  return { hisob, yangilash, menyuSoni: hisob.overdue + hisob.waitingAcceptance };
}
