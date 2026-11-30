import { useTranslation } from "react-i18next";
import { useSfaSettings } from "@/Pages/Sfa/SfaSettingsContext";
import type { OutletStatus } from "@/types/sfa";

export default function OutletPendingBadge({ status, fromOrder = false }: { status?: OutletStatus | null; fromOrder?: boolean }) {
  const { t } = useTranslation("common");
  const enabled = useSfaSettings().settings?.enabled;
  return (enabled || fromOrder) && status === "PENDING"
    ? <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">{t("sfaPending")}</span>
    : null;
}
