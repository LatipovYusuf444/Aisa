import { useEffect, useMemo, useState } from "react";
import { IJROCHI_CHEGARASI, vazifaOdamNomi, vazifalarApi, type VazifaIjrochisi } from "@/api/vazifalarApi";
import { malumotnomaniOlish } from "@/lib/malumotnomaKeshi";
import { xodimNomi } from "@/lib/mijozMasuli";
import { foydalanuvchiAdminmi } from "@/lib/roles";
import { useAuthProfileStore } from "@/store/authProfileStore";

export type VazifaXodimi = { id: string; nom: string };

// Vazifa uchun xodimlar: mas'ul/ishtirokchi tanlash va ID → ism.
// Tanlov — GET /tasks/assignees (backend d0771007): barcha vazifa rollariga ochiq, ya'ni kassir va omborchi ham boshqa xodimga vazifa
// bera oladi; ro'yxat backend yaratishda qabul qiladiganlar bilan bir xil (faol, FIELD_AGENT'siz). Ismlar avval vazifa javobidan
// (creator / responsible / participants[].user — o'chirilgan xodim ham), keyin shu ro'yxatdan.
// Bir sahifada hook bir necha marta chaqiriladi (ro'yxat, karta, panel) — so'rov umumiy, 5 daqiqa keshlanadi. Kesh umumiy
// ma'lumotnoma keshida ("foydalanuvchilar" guruhi): Xodimlar bo'limida xodim qo'shilsa/o'zgarsa/o'chirilsa va sessiya almashsa tozalanadi.
const KESH_MUDDATI = 5 * 60_000;
// Ro'yxat va server qidiruvidan kelgan ismlar (qidiruvda topib tanlangan xodim ham keyin ismi bilan ko'rinsin).
const ijrochiIsmlari = new Map<string, string>();
function ismlarniYozish(royxat: VazifaIjrochisi[]) {
  for (const x of royxat) ijrochiIsmlari.set(x.id, x.nom);
  return royxat;
}

/** Server qidiruvi (GET /tasks/assignees?q=) — ro'yxat chegaraga yetganda (500 dan ko'p xodim) tanlov oynasi shuni ishlatadi. */
function ijrochilarniQidirish(q: string): Promise<VazifaXodimi[]> {
  return vazifalarApi.ijrochilar(q).then(ismlarniYozish).then((r) => r.map(({ id, nom }) => ({ id, nom })));
}

function ijrochilarniOlish(): Promise<VazifaIjrochisi[]> {
  // Xato keshda qolmaydi (malumotnomaniOlish): keyingi ochilishda qayta so'raladi.
  return malumotnomaniOlish("foydalanuvchilar", "vazifa-ijrochilar", () => vazifalarApi.ijrochilar(), KESH_MUDDATI).then(ismlarniYozish);
}

export function useVazifaXodimlari() {
  const profil = useAuthProfileStore((state) => state.profil);
  const rahbar = foydalanuvchiAdminmi(profil);
  const [royxat, setRoyxat] = useState<VazifaIjrochisi[]>([]);
  const [yuklandi, setYuklandi] = useState(false);

  useEffect(() => {
    let faol = true;
    void ijrochilarniOlish()
      .then((javob) => { if (faol) setRoyxat(javob); })
      .catch(() => { if (faol) setRoyxat([]); })
      .finally(() => { if (faol) setYuklandi(true); });
    return () => { faol = false; };
  }, [profil?.id]);

  return useMemo(() => {
    const menId = profil?.id ?? "";
    const menNomi = xodimNomi(profil) || profil?.username || "";
    const tanlov: VazifaXodimi[] = royxat.map(({ id, nom }) => ({ id, nom }));
    // O'zi ro'yxatda bo'lmasa ham (javob kelmagan/xato) o'ziga vazifa qo'ya oladi.
    if (menId && !tanlov.some((x) => x.id === menId)) tanlov.unshift({ id: menId, nom: menNomi });
    const nomlar = new Map(royxat.map((x) => [x.id, x.nom]));
    return {
      men: { id: menId, rahbar },
      menNomi,
      tanlov,
      yuklandi,
      /** Ro'yxat to'liq emas bo'lishi mumkin (chegaraga yetgan) — qidiruv serverda. Aks holda `undefined` (qidiruv ro'yxat ichida). */
      qidirish: royxat.length >= IJROCHI_CHEGARASI ? ijrochilarniQidirish : undefined,
      /** ID → ism (vazifa javobidan, keyin tanlov ro'yxatidan); topilmasa `null` (UI "Xodim" deb ko'rsatadi). */
      nomi: (id: string | null | undefined) => {
        if (!id) return null;
        if (id === menId && menNomi) return menNomi;
        return vazifaOdamNomi(id) ?? nomlar.get(id) ?? ijrochiIsmlari.get(id) ?? null;
      },
    };
  }, [profil, rahbar, royxat, yuklandi]);
}
