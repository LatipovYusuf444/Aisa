import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, UserPlus } from "lucide-react";
import { sfaApi, sfaOchirilganmi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { savdoVakilimi } from "@/lib/roles";
import { useAuthProfileStore } from "@/store/authProfileStore";
import type { OutletStatus, SfaAgent, SfaOutletDetail, SfaOutletPage } from "@/types/sfa";
import SfaAssignment from "./SfaAssignment";
import SfaOfficeGate from "./SfaOfficeGate";
import SfaOutletEditor from "./SfaOutletEditor";
import { SfaAmounts, SfaError, SfaField, SfaStatus, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";

export default function SfaOutlets() {
  const office = !useAuthProfileStore((state) => savdoVakilimi(state.profil));
  return office ? <SfaOfficeGate><OutletList office /></SfaOfficeGate> : <OutletList office={false} />;
}

const STATUS = { PENDING: "Tasdiqlanmagan", ACTIVE: "Faol" } as const;

function OutletList({ office }: { office: boolean }) {
  const setModuleDisabled = useOutletContext<((disabled: boolean) => void) | null>();
  const [agents, setAgents] = useState<SfaAgent[]>([]);
  const [agentsError, setAgentsError] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [agentId, setAgentId] = useState("");
  const [status, setStatus] = useState<OutletStatus | "">("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [page, setPage] = useState<SfaOutletPage>();
  const [error, setError] = useState("");
  const [disabled, setDisabled] = useState(false);
  const [revision, setRevision] = useState(0);
  const [opened, setOpened] = useState<string | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  const cursor = cursors.at(-1);

  useEffect(() => {
    if (opened) editor.current?.scrollIntoView({ block: "start" });
  }, [opened]);

  useEffect(() => {
    if (!office) return;
    const controller = new AbortController();
    void sfaApi.agents(controller.signal).then((items) => {
      if (!controller.signal.aborted) { setAgents(items); setAgentsError(""); }
    }).catch((failure: unknown) => { if (!controller.signal.aborted) setAgentsError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [office, revision]);

  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.outlets({ agentId: office ? agentId || undefined : undefined, status: office ? status || undefined : undefined, search: search || undefined, cursor, limit: 50 }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setPage(result); setError(""); setDisabled(false);
        if (!office) setModuleDisabled?.(false);
      }).catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        const isDisabled = sfaOchirilganmi(failure);
        setDisabled(isDisabled); setError(isDisabled ? "Savdo agentlari moduli o‘chiq." : getApiErrorMessage(failure));
        if (!office) setModuleDisabled?.(isDisabled);
      });
    return () => controller.abort();
  }, [agentId, status, search, cursor, revision, office, setModuleDisabled]);

  function reload() {
    setPage(undefined); setError(""); setRevision((n) => n + 1);
  }

  function updateSearch(value: string) {
    if (value === search && !cursor) return;
    setSearch(value); setCursors([]); setPage(undefined); setError("");
  }

  function saved(id: string | null, message: string) {
    setOpened(id); setNotice(message); setCursors([]); reload();
  }

  return <section className="space-y-4 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-black">Savdo nuqtalari</h1>
      {!disabled && page && <div className="flex flex-wrap gap-2">
        {office && <button type="button" className={sfaButton} onClick={() => setOpened("assign")}><UserPlus size={16} />Biriktirish</button>}
        <button type="button" className={sfaPrimary} onClick={() => setOpened("new")}><Plus size={16} />Nuqta qo‘shish</button>
      </div>}
    </header>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">{notice}</p>}
    <SfaError message={error} />
    <SfaError message={agentsError} />
    {(error || agentsError) && <button type="button" className={sfaButton} onClick={reload}>Qayta yuklash</button>}
    {!disabled && <>
      {opened && <div ref={editor} className="scroll-mt-5">
        {opened === "new" && <SfaOutletEditor office={office} agents={agents} onSaved={saved} onClose={() => setOpened(null)} />}
        {office && opened === "assign" && <SfaAssignment agents={agents} onSaved={(message) => saved(null, message)} onClose={() => setOpened(null)} />}
        {opened !== "new" && opened !== "assign" && <OutletDetails key={`${opened}:${revision}`} id={opened} office={office} agents={agents} onSaved={saved} onClose={() => setOpened(null)} />}
      </div>}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <form onSubmit={(event) => { event.preventDefault(); updateSearch(query.trim()); }} className="flex min-w-0 flex-1 items-end gap-2">
          <div className="min-w-0 flex-1"><SfaField label="Nomi yoki telefoni"><input className={sfaInput} type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></SfaField></div>
          <button className={sfaButton}><Search size={16} />Qidirish</button>
        </form>
        {office && <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2">
          <SfaField label="Savdo agenti"><select className={sfaInput} value={agentId} onChange={(event) => { setAgentId(event.target.value); setCursors([]); setPage(undefined); setError(""); }}>
            <option value="">Barcha agentlar</option>{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </select></SfaField>
          <SfaField label="Holati"><select className={sfaInput} value={status} onChange={(event) => { setStatus(event.target.value as OutletStatus | ""); setCursors([]); setPage(undefined); setError(""); }}>
            <option value="">Barcha holatlar</option>{Object.entries(STATUS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select></SfaField>
        </div>}
      </div>
      {!page && !error && <p role="status">Yuklanmoqda…</p>}
      {page && <div className="space-y-3">
        {page.items.length ? <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {page.items.map((outlet) => <li key={outlet.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <button type="button" className="min-w-0 break-words text-left font-black text-blue-800 hover:underline" onClick={() => setOpened(outlet.id)}>{outlet.name}</button>
              <SfaStatus status={outlet.outletStatus} />
            </div>
            <p className="mt-2 break-words text-sm text-slate-700">{outlet.phone}{outlet.address ? ` · ${outlet.address}` : ""}</p>
            {office && outlet.agent && <p className="mt-1 text-sm text-slate-700">Agent: {outlet.agent.name}</p>}
            <div className="mt-3 border-t border-slate-100 pt-2"><strong className={`text-xs ${outlet.overdue ? "text-red-700" : "text-slate-600"}`}>{outlet.overdue ? "Muddati o‘tgan qarz bor" : "Qarz"}</strong><SfaAmounts amounts={outlet.debt} /></div>
          </li>)}
        </ul> : <p className="rounded-xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">Savdo nuqtasi topilmadi.</p>}
        {(cursors.length > 0 || page.nextCursor) && <nav aria-label="Sahifalash" className="flex gap-2">
          <button type="button" className={sfaButton} disabled={!cursors.length} onClick={() => { setPage(undefined); setCursors(cursors.slice(0, -1)); }}>Oldingi</button>
          <button type="button" className={sfaButton} disabled={!page.nextCursor} onClick={() => { if (page.nextCursor) { setPage(undefined); setCursors([...cursors, page.nextCursor]); } }}>Keyingi</button>
        </nav>}
      </div>}
    </>}
  </section>;
}

function OutletDetails({ id, office, agents, onSaved, onClose }: { id: string; office: boolean; agents: SfaAgent[]; onSaved: (id: string, message: string) => void; onClose: () => void }) {
  const [outlet, setOutlet] = useState<SfaOutletDetail>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.outlet(id, controller.signal).then((item) => { if (!controller.signal.aborted) setOutlet(item); })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [id]);
  if (outlet) return <SfaOutletEditor outlet={outlet} office={office} agents={agents} onSaved={onSaved} onClose={onClose} />;
  return <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    {error ? <SfaError message={error} /> : <p role="status">Nuqta yuklanmoqda…</p>}
    <button type="button" className={sfaButton} onClick={onClose}>Yopish</button>
  </div>;
}
