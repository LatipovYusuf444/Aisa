import { useTranslation } from "react-i18next";
import { AlertTriangle, BookOpen, ChevronDown } from "lucide-react";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import type { MahsulotImportNatijasi } from "@/types/catalog";

type ImportQatori = MahsulotImportNatijasi["errors"][number];

/**
 * Mahsulot importi ogohlantirishlari (POST /catalog/products/import → warnings): qator baribir yoziladi, import to'xtamaydi.
 * Masalan, tanilmagan ustun (row 1) yoki ombor harakatlari bor birlik koeffitsienti o'zgargani. 500 tagacha — ortig'i warningsTruncated.
 */
export function ImportOgohlantirishlari({ qatorlar, qisqartirilgan }: { qatorlar: ImportQatori[]; qisqartirilgan: boolean }) {
  const { t } = useTranslation("mahsulotlar");
  if (!qatorlar.length && !qisqartirilgan) return null;
  return (
    <div data-import-ogohlantirishlar className="space-y-3">
      {qisqartirilgan && <div className="rounded-2xl bg-amber-50 p-4 font-bold text-amber-800">{t("excelImport.warningsTruncated")}</div>}
      {qatorlar.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-amber-200">
          <div className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-4 py-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
            <div>
              <h3 className="font-black text-amber-800">{t("excelImport.rowWarningsTitle")}</h3>
              <p className="mt-0.5 text-xs font-semibold text-amber-700">{t("excelImport.rowWarningsHint")}</p>
            </div>
          </div>
          <div className="max-h-80 overflow-auto">
            <SmartTable tableId="Mahsulotlar/MahsulotImportQoshimcha/table-1" replaceColumnControls>
              <table className="min-w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-black uppercase tracking-[0.1em] text-slate-500">
                  <tr>
                    <th data-column-id="row" className="px-4 py-3">{t("excelImport.table.row")}</th>
                    <th data-column-id="column" className="px-4 py-3">{t("excelImport.table.column")}</th>
                    <th data-column-id="message" className="px-4 py-3">{t("excelImport.table.message")}</th>
                    <th data-column-id="value" className="px-4 py-3">{t("excelImport.table.value")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {qatorlar.map((qator, index) => (
                    <tr key={`${qator.row}-${qator.column ?? ""}-${qator.code}-${index}`} data-ogohlantirish-kodi={qator.code}>
                      <td className="px-4 py-3 font-black text-slate-800">{qator.row}</td>
                      <td className="px-4 py-3 font-bold text-slate-600">{qator.column ?? "—"}</td>
                      <td className="min-w-56 px-4 py-3 text-slate-700">{qator.message}</td>
                      <td className="max-w-64 break-all px-4 py-3 text-slate-500">{qator.value ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SmartTable>
          </div>
        </div>
      )}
    </div>
  );
}

// Shablon ustunlari (backend sarlavhalari bo'yicha; tartib muhim emas, katta-kichik harf farqsiz). Matnlar i18n'da, sarlavha — fayldagi o'zi.
const USTUN_GURUHLARI: Array<{ kalit: string; ustunlar: string[] }> = [
  { kalit: "required", ustunlar: ["Nomi*", "Kategoriya*", "Birlik*", "Sotuv narx*"] },
  { kalit: "identity", ustunlar: ["Tizim ID", "Shtrix-kod", "Artikul", "Variatsiya", "Min. qoldiq"] },
  { kalit: "prices", ustunlar: ["Tan narx", "Ulgurji narx", "Valyuta", "Sotuv narx valyuta", "Tan narx valyuta", "Ulgurji narx valyuta"] },
  { kalit: "extraUnits", ustunlar: ["Qo'shimcha birlik 1", "Koeffitsient 1", "Qo'shimcha birlik narxi 1", "Qo'shimcha birlik shtrix-kodi 1"] },
];

/** Import yo'riqnomasi: shablondagi ustunlar va ularning qoidalari (yig'iladigan blok). */
export function ImportUstunlari() {
  const { t } = useTranslation("mahsulotlar");
  return (
    <details data-import-ustunlari className="group rounded-2xl border border-slate-200 bg-slate-50/60">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm font-black text-slate-800 [&::-webkit-details-marker]:hidden">
        <BookOpen size={17} className="shrink-0 text-blue-600" aria-hidden />
        <span className="flex-1">{t("excelImport.columns.title")}</span>
        <ChevronDown size={16} className="shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-4 border-t border-slate-200 px-4 py-4 text-sm">
        <p className="leading-6 text-slate-600">{t("excelImport.columns.intro")}</p>
        {USTUN_GURUHLARI.map((guruh) => (
          <section key={guruh.kalit}>
            <h4 className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">{t(`excelImport.columns.groups.${guruh.kalit}`)}</h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {guruh.ustunlar.map((ustun) => (
                <code key={ustun} className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200">{ustun}</code>
              ))}
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">{t(`excelImport.columns.notes.${guruh.kalit}`)}</p>
          </section>
        ))}
      </div>
    </details>
  );
}
