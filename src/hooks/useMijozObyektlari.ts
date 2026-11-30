import { useCallback, useEffect, useState } from "react";
import { obyektlarApi } from "@/api/obyektApi";
import type { MijozObyekti } from "@/types/obyekt";

// Tanlangan mijozning obyektlari (sotuv formasi, POS, kassa to'lovi, boshlang'ich qarz). Mijoz almashsa eski ro'yxat ko'rinmaydi.
// Xato bo'lsa toast chiqmaydi: `xato` bilan chaqiruvchi o'zi ko'rsatadi; obyektlari yo'q mijoz uchun `obyektlar` bo'sh — forma
// avvalgidek ishlaydi. `arxivBilan` — arxivdagilar ham (kassada arxivdagi obyekt qarzini to'lash mumkin).
export function useMijozObyektlari(customerId: string | null | undefined, { arxivBilan = false }: { arxivBilan?: boolean } = {}) {
  const [yangilash, setYangilash] = useState(0);
  const kalit = customerId ? `${customerId}|${arxivBilan ? 1 : 0}|${yangilash}` : "";
  const [holat, setHolat] = useState<{ kalit: string; obyektlar: MijozObyekti[]; xato: boolean } | null>(null);

  useEffect(() => {
    if (!customerId) return;
    let faol = true;
    const joriyKalit = `${customerId}|${arxivBilan ? 1 : 0}|${yangilash}`;
    obyektlarApi
      .royxat(customerId, { arxivBilan, fon: true })
      .then((obyektlar) => {
        if (faol) setHolat({ kalit: joriyKalit, obyektlar: Array.isArray(obyektlar) ? obyektlar : [], xato: false });
      })
      .catch(() => {
        if (faol) setHolat({ kalit: joriyKalit, obyektlar: [], xato: true });
      });
    return () => {
      faol = false;
    };
  }, [customerId, arxivBilan, yangilash]);

  const qaytaYuklash = useCallback(() => setYangilash((n) => n + 1), []);
  const tayyor = Boolean(kalit) && holat?.kalit === kalit;
  // Shu mijozni qayta yuklash paytida eski ro'yxat ko'rinib turadi (miltillamaydi); boshqa mijozniki hech qachon ko'rinmaydi.
  const prefiks = customerId ? `${customerId}|${arxivBilan ? 1 : 0}|` : "";
  const obyektlar = prefiks && holat?.kalit.startsWith(prefiks) ? holat.obyektlar : [];
  return {
    obyektlar,
    /** Faol (arxivda bo'lmagan) obyektlar: sotuvga faqat shular yoziladi; bittasi bo'lsa ham tasdiqlashda obyekt majburiy. */
    faolObyektlar: obyektlar.filter((item) => !item.isArchived),
    yuklanmoqda: Boolean(customerId) && !tayyor,
    xato: tayyor && Boolean(holat?.xato),
    qaytaYuklash,
  };
}
