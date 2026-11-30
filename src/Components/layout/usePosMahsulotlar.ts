import { useEffect, useRef, useState } from "react";
import {
  katalogModifikatsiyalariniQoldiqTanlovigaOlish,
  katalogYangilanishigaObuna,
  omborQoldiqlariniOlish,
  qoldiqNomlariniBoyitish,
} from "@/api/savdoApi";
import { useShallow } from "zustand/react/shallow";
import type { QoldiqTanlovi } from "@/types/savdo";
import { useValyutaStore } from "@/lib/valyuta";
import { usePosStore } from "@/store/posStore";
import { mahsulotNomi, posSavatValyutasi, qoldiqBirlashtirish, qoldiqNarxi, type PosNarxRejimi } from "./posMahsulotlari";

export type PosMahsulotlarXatosi = "" | "stock" | "warehouseStock" | "catalog";

/** Joriy valyuta rejimi (Sozlamalar → Valyuta) bo'yicha POS narx rejimi — hodisa ichida (getState). */
export function posNarxRejimi(): PosNarxRejimi {
  const { rejim, kurs, kursBor } = useValyutaStore.getState();
  return { rejim, kurs: kursBor && kurs > 0 ? kurs : undefined };
}

/** Komponentlar uchun `posNarxRejimi()`: rejim yoki kurs o'zgarsa qayta chiziladi (qiymat sayoz teng bo'lsa o'sha obyekt). */
export function usePosNarxRejimi(): PosNarxRejimi {
  return useValyutaStore(useShallow((holat) => ({ rejim: holat.rejim, kurs: holat.kursBor && holat.kurs > 0 ? holat.kurs : undefined })));
}

/** Savatchaga qo'shishdan oldin: savatcha boshqa valyutada (rejim almashgan) bo'lsa tozalanadi, narxlar aralashib ketmaydi. */
export function savatniRejimgaMoslash(rejim: PosNarxRejimi) {
  usePosStore.getState().savatValyutasiniMoslash(posSavatValyutasi(rejim));
}

type Natija = { kalit: string; mahsulotlar: QoldiqTanlovi[]; xato: PosMahsulotlarXatosi };

// Tanlangan ombordagi sotiladigan mahsulotlar: ombor qoldig'i + katalog (nom, narx, birliklar) birlashtiriladi.
// MahsulotTanlashModal bilan bir xil manbalar va birlashtirish qoidasi; faqat UI'siz (Bosh sahifadagi savatcha jadvali uchun).
export function usePosMahsulotlar(warehouseId: string, yangilash = 0, qoldiqYangilash = 0) {
  const kalit = `${warehouseId}|${yangilash}|${qoldiqYangilash}`;
  const [natija, setNatija] = useState<Natija | null>(null);
  // Katalog keshi eskirgan nusxani darhol beradi va fonda yangilaydi: yangisi kelganda ro'yxat jimgina (eski ro'yxat ko'rinib turgan holda)
  // qayta yig'iladi — yangi narx/nom ochiq oynada ham ko'rinadi.
  const [katalogVersiyasi, setKatalogVersiyasi] = useState(0);
  useEffect(() => katalogYangilanishigaObuna(() => setKatalogVersiyasi((versiya) => versiya + 1)), []);
  // "Yangilash" tugmasi katalogni faqat bir marta majburan qayta yuklaydi (keyingi qayta yig'ishlar keshdan — aks holda cheksiz aylanadi).
  const majburlanganYangilash = useRef(0);
  // Ombor qoldig'i shu kalit (ombor + "Yangilash" soni) uchun bir marta olinadi: katalog yangilanishidan qayta yig'ish faqat qayta birlashtiradi.
  // Avvalgi ro'yxat shu so'rovdan qurilgan, shuning uchun qayta yig'ish yaxshi ro'yxatni xato holatiga almashtirib qo'ymaydi.
  const qoldiqSorovi = useRef<{ kalit: string; sorov: Promise<QoldiqTanlovi[]> } | null>(null);

  useEffect(() => {
    if (!warehouseId) return;
    let active = true;
    const majbur = yangilash > 0 && majburlanganYangilash.current !== yangilash;
    majburlanganYangilash.current = yangilash;
    if (qoldiqSorovi.current?.kalit !== kalit) qoldiqSorovi.current = { kalit, sorov: omborQoldiqlariniOlish(warehouseId) };
    const stockSorovi = qoldiqSorovi.current.sorov;
    const yuklash = async () => {
      const [stockResult, catalogResult] = await Promise.allSettled([
        stockSorovi,
        katalogModifikatsiyalariniQoldiqTanlovigaOlish(majbur),
      ]);
      if (!active) return;

      const stock =
        stockResult.status === "fulfilled"
          ? stockResult.value.filter((item) => {
              const itemWarehouseId = item.warehouseId ?? item.warehouse?.id;
              return !itemWarehouseId || String(itemWarehouseId) === warehouseId;
            })
          : [];
      const catalog = catalogResult.status === "fulfilled" ? catalogResult.value : [];
      const birlashgan = qoldiqBirlashtirish(stock, catalog);
      const xato: PosMahsulotlarXatosi =
        stockResult.status === "rejected" && catalogResult.status === "rejected"
          ? "stock"
          : stockResult.status === "rejected"
            ? "warehouseStock"
            : catalogResult.status === "rejected"
              ? "catalog"
              : "";
      setNatija({ kalit, mahsulotlar: birlashgan, xato });

      // Nomi yoki narxi hali topilmagan mahsulotlar katalogdan to'ldiriladi (faqat qoldig'i borlari).
      const toldirish = birlashgan.filter((item) => (!mahsulotNomi(item) || !qoldiqNarxi(item, "chakana")));
      if (!toldirish.length) return;
      try {
        const boyitilgan = await qoldiqNomlariniBoyitish(toldirish);
        if (!active) return;
        const xaritasi = new Map(boyitilgan.map((item) => [item.modificationId, item]));
        setNatija((joriy) =>
          joriy && joriy.kalit === kalit
            ? {
                ...joriy,
                mahsulotlar: joriy.mahsulotlar.map((item) => {
                  const yangi = xaritasi.get(item.modificationId);
                  return yangi ? qoldiqBirlashtirish([item], [yangi])[0] ?? item : item;
                }),
              }
            : joriy
        );
      } catch {
        // To'ldirish muvaffaqiyatsiz bo'lsa, mavjud ma'lumot bilan davom etiladi.
      }
    };
    void yuklash();
    return () => {
      active = false;
    };
  }, [warehouseId, yangilash, kalit, katalogVersiyasi]);

  const joriy = warehouseId && natija?.kalit === kalit ? natija : null;
  return {
    mahsulotlar: joriy?.mahsulotlar ?? [],
    yuklanmoqda: Boolean(warehouseId) && !joriy,
    xato: joriy?.xato ?? ("" as PosMahsulotlarXatosi),
  };
}
