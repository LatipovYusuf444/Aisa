import { useTranslation } from "react-i18next";
import { nomQismlari } from "./nomQismlari";
import type { KassaAmaliyoti } from "./types";

// Jadvaldagi "Nomi" katagi: sotuv raqami va mahsulot nomlari qatorning o'zidan (backend GET /finance/transactions → `sale`, 04.12).
// Avval har qator uchun GET /sales/:id so'ralardi — endi so'rov yo'q.
export default function NomiKatagi({ amaliyot }: { amaliyot: KassaAmaliyoti }) {
  const { t } = useTranslation("kassa_uchot");
  const { sarlavha, tafsilot } = nomQismlari(amaliyot, amaliyot.sotuv, t);
  return (
    <span className="block min-w-0" title={[sarlavha, tafsilot].filter(Boolean).join(" — ")}>
      <span className="block truncate font-semibold text-slate-700">{sarlavha}</span>
      {tafsilot && <span className="block truncate text-xs font-semibold text-slate-400">{tafsilot}</span>}
    </span>
  );
}
