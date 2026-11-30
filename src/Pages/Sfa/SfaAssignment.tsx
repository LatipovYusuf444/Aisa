import { useEffect, useState, type FormEvent } from "react";
import { mijozlarApi } from "@/api/partnersApi";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { mijozMosmi } from "@/lib/mijozQidiruvi";
import type { Mijoz } from "@/types/partner";
import type { SfaAgent } from "@/types/sfa";
import { SfaError, SfaField, SfaStatus, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";

export default function SfaAssignment({ agents, onSaved, onClose }: { agents: SfaAgent[]; onSaved: (message: string) => void; onClose: () => void }) {
  const [customers, setCustomers] = useState<Mijoz[] | null>(null);
  const [search, setSearch] = useState("");
  const [agentId, setAgentId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void mijozlarApi.royxat().then((items) => { if (active) setCustomers(items); })
      .catch((failure: unknown) => { if (active) setError(getApiErrorMessage(failure)); });
    return () => { active = false; };
  }, [reload]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!selected.length || !agentId || saving) return;
    setError(""); setSaving(true);
    try {
      const { updated } = await sfaApi.assign(selected, agentId === "none" ? null : agentId);
      onSaved(`${updated} ta mijoz kartasi yangilandi.`);
    } catch (failure) { setError(getApiErrorMessage(failure)); }
    finally { setSaving(false); }
  }

  const shown = customers?.filter((item) => mijozMosmi([`${item.firstName} ${item.lastName ?? ""}`], item.phone, search));
  return <form onSubmit={(event) => void save(event)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-black">Mavjud mijozlarni biriktirish</h2><button type="button" disabled={saving} className={sfaButton} onClick={onClose}>Yopish</button></div>
    <SfaError message={error} />
    {customers === null && (error ? <button type="button" className={sfaButton} onClick={() => { setError(""); setReload((n) => n + 1); }}>Qayta yuklash</button> : <p role="status">Mijozlar yuklanmoqda…</p>)}
    {shown && <fieldset disabled={saving} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <SfaField label="Mijoz nomi yoki telefoni"><input className={sfaInput} type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></SfaField>
        <SfaField label="Agent"><select className={sfaInput} required value={agentId} onChange={(event) => setAgentId(event.target.value)}>
          <option value="">Amalni tanlang</option><option value="none">Agentni olib tashlash</option>
          {agents.filter((agent) => agent.isActive).map((agent) => <option value={agent.id} key={agent.id}>{agent.name}</option>)}
        </select></SfaField>
      </div>
      <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 p-2">
        {shown.length ? shown.map((item) => <label key={item.id} className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
          <input type="checkbox" className="mt-1" checked={selected.includes(item.id)} disabled={selected.length === 500 && !selected.includes(item.id)} onChange={(event) => {
            const checked = event.target.checked;
            setSelected((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id));
          }} />
          <span>{`${item.firstName} ${item.lastName ?? ""}`.trim()} · {item.phone} <SfaStatus status={item.outletStatus ?? null} /></span>
        </label>) : <p className="px-2 py-1.5 text-sm text-slate-500">Mijoz topilmadi.</p>}
      </div>
      <p className="text-sm text-slate-500">{selected.length} / 500 ta tanlandi</p>
      <button className={sfaPrimary} disabled={!selected.length || !agentId || saving}>{saving ? "Saqlanmoqda…" : "Biriktirishni saqlash"}</button>
    </fieldset>}
  </form>;
}
