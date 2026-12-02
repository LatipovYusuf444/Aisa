/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { foydalanuvchiAdminmi } from "@/lib/roles";
import { modulYoqilganmi } from "@/lib/modullar";
import { useAuthProfileStore } from "@/store/authProfileStore";
import type { SfaSettings } from "@/types/sfa";

const Context = createContext<{
  settings: SfaSettings | null;
  error: string;
  reload: () => void;
  setSettings: (settings: SfaSettings) => void;
}>({ settings: null, error: "", reload() {}, setSettings() {} });

export function SfaSettingsProvider({ children }: { children: ReactNode }) {
  const profile = useAuthProfileStore((state) => state.profil);
  // CRM moduli tarifga kirmasa SFA sozlamalari yo'li ham yopiq (403 module_disabled) — so'ralmaydi, SFA o'chiq hisoblanadi.
  const crm = modulYoqilganmi(profile, "CRM");
  const owner = foydalanuvchiAdminmi(profile) && crm ? JSON.stringify([profile?.workspaceId, profile?.id]) : "";
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ owner: string; settings: SfaSettings | null; error: string }>();

  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    void sfaApi.settings(controller.signal).then((settings) => {
      if (!controller.signal.aborted) setResult({ owner, settings, error: "" });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ owner, settings: null, error: getApiErrorMessage(error) });
    });
    return () => controller.abort();
  }, [owner, attempt]);

  return <Context.Provider value={{
    settings: result?.owner === owner ? result.settings : null,
    error: result?.owner === owner ? result.error : "",
    reload: () => { setResult(undefined); setAttempt((n) => n + 1); },
    setSettings: (settings) => setResult({ owner, settings, error: "" }),
  }}>{children}</Context.Provider>;
}

export function useSfaSettings() {
  return useContext(Context);
}
