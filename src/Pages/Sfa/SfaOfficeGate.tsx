import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSfaSettings } from "./SfaSettingsContext";
import { SfaError, sfaButton } from "./SfaUi";

export default function SfaOfficeGate({ children }: { children: ReactNode }) {
  const { settings, error, reload } = useSfaSettings();
  if (error) return <div className="space-y-3"><SfaError message={error} /><button type="button" className={sfaButton} onClick={reload}>Qayta yuklash</button></div>;
  if (!settings) return <p role="status">Yuklanmoqda…</p>;
  if (!settings.enabled) return <div className="space-y-3"><p>Savdo agentlari moduli o‘chiq.</p><Link to="/sfa/sozlamalar" className={sfaButton}>Modul sozlamalari</Link></div>;
  return children;
}
