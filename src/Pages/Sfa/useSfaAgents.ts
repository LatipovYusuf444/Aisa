import { useEffect, useState } from "react";
import { sfaApi } from "@/api/sfaApi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import type { SfaAgent } from "@/types/sfa";
import { useSfaSettings } from "./SfaSettingsContext";

export function useSfaAgents(needed = true) {
  const enabled = useSfaSettings().settings?.enabled === true;
  const owner = useAuthProfileStore((state) => `${state.profil?.workspaceId ?? ""}:${state.profil?.id ?? ""}`);
  const [result, setResult] = useState<{ owner: string; agents: SfaAgent[] }>();
  useEffect(() => {
    if (!enabled || !needed) return;
    const controller = new AbortController();
    void sfaApi.agents(controller.signal).then((agents) => {
      if (!controller.signal.aborted) setResult({ owner, agents });
    }).catch(() => {
      if (!controller.signal.aborted) setResult(undefined);
    });
    return () => controller.abort();
  }, [enabled, needed, owner]);

  return enabled && result?.owner === owner ? result.agents : undefined;
}
