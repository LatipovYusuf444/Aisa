import { useTranslation } from "react-i18next";
import type { SfaPaymentIntent } from "@/types/sfa";

export default function FieldOrderBadge({ name, payment }: { name?: string | null; payment?: SfaPaymentIntent | null }) {
  const { t } = useTranslation("common");
  return <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold text-slate-700">
    <span className="rounded-full bg-blue-100 px-2 py-0.5 font-bold text-blue-800">{t("fieldOrder.badge")}</span>
    {name && <span className="break-words">{name}</span>}
    {payment && <span className="rounded-md bg-slate-100 px-1.5 py-0.5">{t(`fieldOrder.${payment}`)}</span>}
  </span>;
}
