import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { vazifalarApi } from "@/api/vazifalarApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { xatoKodi } from "@/api/xatoKodlari";
import { muvaffaqiyatXabari, xatolikXabari } from "@/lib/toast";
import { AMAL_NIYATI, IZOH_SORALADI, type Vazifa, type VazifaAmali } from "@/lib/vazifalar";
import { IzohOynasi } from "./VazifaQismlari";

/**
 * Vazifa holatini o'zgartirish: izoh kerak bo'lsa avval oyna, keyin POST /tasks/:id/status. Natija — backend qaytargan vazifa
 * (qabul talab qilinsa "Bajarildi" → Tekshiruvda). `oyna` — sahifaga qo'yiladigan izoh oynasi.
 */
export function useVazifaAmali(onYangilandi: (vazifa: Vazifa) => void, onEskirdi?: () => void) {
  const { t } = useTranslation("vazifalar");
  const [band, setBand] = useState<string | null>(null);
  const [sorov, setSorov] = useState<{ vazifa: Vazifa; amal: VazifaAmali } | null>(null);

  async function yuborish(vazifa: Vazifa, amal: VazifaAmali, izoh?: string) {
    setBand(vazifa.id);
    try {
      const yangi = await vazifalarApi.holat(vazifa.id, AMAL_NIYATI[amal], izoh);
      muvaffaqiyatXabari(t(`amalBajarildi.${yangi.status}`));
      setSorov(null);
      onYangilandi(yangi);
    } catch (error) {
      xatolikXabari(getApiErrorMessage(error));
      // Holatni boshqa kishi allaqachon o'zgartirgan (ikki joydan bosish): 400 task_transition_not_allowed — vazifa qayta yuklanadi.
      if (xatoKodi((error as { response?: { data?: unknown } })?.response?.data)?.includes("task_transition_not_allowed")) {
        setSorov(null);
        onEskirdi?.();
      }
    } finally {
      setBand(null);
    }
  }

  function bajarish(vazifa: Vazifa, amal: VazifaAmali) {
    if (IZOH_SORALADI.has(amal)) { setSorov({ vazifa, amal }); return; }
    void yuborish(vazifa, amal);
  }

  const oyna: ReactNode = sorov ? (
    <IzohOynasi
      key={`${sorov.vazifa.id}-${sorov.amal}`}
      amal={sorov.amal}
      band={band === sorov.vazifa.id}
      onYopish={() => setSorov(null)}
      onTasdiq={(izoh) => void yuborish(sorov.vazifa, sorov.amal, izoh)}
    />
  ) : null;

  return { bajarish, band, oyna };
}
