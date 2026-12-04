import type { NomliEntity } from "../types/ombor.ts";

type YetkazibBeruvchi = NomliEntity & { partner?: { id: string } | null };
type Kirim = { supplierId?: string; supplier?: YetkazibBeruvchi | null };

function nomi(item?: YetkazibBeruvchi | null): string {
  return item?.name?.trim() || item?.fullName?.trim() || "";
}

export function kirimYetkazibBeruvchiNomi(hujjat: Kirim, royxat: readonly YetkazibBeruvchi[] = []): string {
  const nom = nomi(hujjat.supplier);
  if (nom || !hujjat.supplierId) return nom;
  return nomi(royxat.find(item => item.id === hujjat.supplierId || item.partner?.id === hujjat.supplierId));
}

// Backend kirim ro'yxati yetkazib beruvchini qaytarmaydi (faqat supplierId). Nom avval umumiy ro'yxatdan (GET /partners/suppliers —
// bitta so'rov) olinadi; ro'yxatda yo'q (o'chirilgan/eski) yetkazib beruvchigina alohida GET bilan — bir paytda ko'pi bilan
// PARALLEL_CHEGARA ta va sessiya davomida keshlanadi. 04.12.2026 gacha har kirim ro'yxatida har yetkazib beruvchi uchun cheklovsiz
// alohida so'rov ketardi (120 yetkazib beruvchi — 120 ta bir vaqtdagi so'rov). Saqlash payloadiga tegilmaydi.
const PARALLEL_CHEGARA = 4;
const keshlangan = new Map<string, Promise<YetkazibBeruvchi | null>>();
let faol = 0;
const navbat: Array<() => void> = [];
function cheklangan<T>(ish: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const boshlash = () => {
      faol += 1;
      Promise.resolve().then(ish).then(resolve, reject).finally(() => { faol -= 1; navbat.shift()?.(); });
    };
    if (faol < PARALLEL_CHEGARA) boshlash();
    else navbat.push(boshlash);
  });
}

/** Testlar uchun: alohida olingan yetkazib beruvchilar keshini tozalash. */
export function kirimYetkazibBeruvchiKeshiniTozalash() {
  keshlangan.clear();
}

export async function kirimYetkazibBeruvchilariniToldirish<T extends Kirim>(
  hujjatlar: readonly T[],
  olish: (id: string) => Promise<YetkazibBeruvchi>,
  royxat: readonly YetkazibBeruvchi[] = [],
): Promise<T[]> {
  return Promise.all(hujjatlar.map(async hujjat => {
    if (nomi(hujjat.supplier) || !hujjat.supplierId) return hujjat;
    const id = hujjat.supplierId;
    const royxatdagi = royxat.find(item => item.id === id || item.partner?.id === id);
    if (royxatdagi && nomi(royxatdagi)) return { ...hujjat, supplier: { ...hujjat.supplier, ...royxatdagi } };
    let sorov = keshlangan.get(id);
    if (!sorov) {
      sorov = cheklangan(() => olish(id)).catch(() => null);
      keshlangan.set(id, sorov);
      // Xato (masalan tarmoq) keshda qolmaydi: keyingi ro'yxat yuklanishida qayta uriniladi.
      void sorov.then((natija) => { if (!natija) keshlangan.delete(id); });
    }
    const supplier = await sorov;
    return supplier && nomi(supplier) ? { ...hujjat, supplier: { ...hujjat.supplier, ...supplier } } : hujjat;
  }));
}
