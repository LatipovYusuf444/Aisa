import { useState } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Download, LoaderCircle } from "lucide-react";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { bugunFaylSanasi, blobniSaqlash, dispositionFaylNomi } from "@/lib/faylSaqlash";
import { xatolikXabari } from "@/lib/toast";

const QATOR_CHEGARASI_KODI = "errors.partners.export_row_limit_exceeded";

/**
 * Mijozlar / kompaniyalar / yetkazib beruvchilar ro'yxatini Excel'ga eksport (GET /partners/.../export, .xlsx blob).
 * Fayl nomi serverdan (Content-Disposition), kelmasa `<prefiks>-YYYY-MM-DD.xlsx`. 20 000 qatordan ko'p bo'lsa backend xabari
 * ko'rsatiladi; `qidiruvMaslahati` (mijozlar) bo'lsa qidiruv bilan toraytirish taklif qilinadi.
 */
export default function ExcelEksportTugmasi({
  yuklash,
  faylPrefiksi,
  qidiruvMaslahati = false,
}: {
  yuklash: () => Promise<{ blob: Blob; contentDisposition: string }>;
  faylPrefiksi: string;
  qidiruvMaslahati?: boolean;
}) {
  const { t } = useTranslation("xaridor_uchot");
  const [band, setBand] = useState(false);

  async function eksport() {
    if (band) return;
    setBand(true);
    try {
      const fayl = await yuklash();
      blobniSaqlash(fayl.blob, dispositionFaylNomi(fayl.contentDisposition) || `${faylPrefiksi}-${bugunFaylSanasi()}.xlsx`);
    } catch (error) {
      const tana = axios.isAxiosError(error) ? (error.response?.data as { code?: unknown } | undefined) : undefined;
      const chegara = tana?.code === QATOR_CHEGARASI_KODI;
      const xabar = getApiErrorMessage(error) || t("excelEksport.xato");
      xatolikXabari(chegara && qidiruvMaslahati ? `${xabar} ${t("excelEksport.qidiruvBilanToraytiring")}` : xabar);
    } finally {
      setBand(false);
    }
  }

  return (
    <button
      type="button"
      data-excel-eksport
      onClick={() => void eksport()}
      disabled={band}
      aria-busy={band}
      title={t("excelEksport.title")}
      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60"
    >
      {band ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <Download size={17} aria-hidden />}
      {band ? t("excelEksport.yuklanmoqda") : t("excelEksport.tugma")}
    </button>
  );
}
