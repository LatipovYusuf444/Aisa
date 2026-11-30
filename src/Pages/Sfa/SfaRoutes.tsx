import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { bugungiToshkentKuni } from "@/lib/hujjatSanasi";
import type { SfaAgent, SfaOutlet, SfaRouteDay } from "@/types/sfa";
import SfaOfficeGate from "./SfaOfficeGate";
import { SfaError, SfaField, SfaStatus, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";
import { sfaMoveStop } from "./sfaRules";

const DAYS = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];

export default function SfaRoutes() {
  return <SfaOfficeGate><RouteSelection /></SfaOfficeGate>;
}

function RouteSelection() {
  const [agents, setAgents] = useState<SfaAgent[]>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [agentId, setAgentId] = useState("");
  const today = bugungiToshkentKuni();
  const [date, setDate] = useState(today);
  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.agents(controller.signal).then((items) => { if (!controller.signal.aborted) setAgents(items); })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [attempt]);

  return <section className="space-y-4 text-slate-900">
    <h1 className="text-2xl font-black">Haftalik marshrutlar</h1>
    <SfaError message={error} />
    {error && <button type="button" className={sfaButton} onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Qayta yuklash</button>}
    {!agents && !error && <p role="status">Agentlar yuklanmoqda…</p>}
    {agents && <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
      <SfaField label="Savdo agenti"><select className={sfaInput} value={agentId} onChange={(event) => setAgentId(event.target.value)}>
        <option value="">Agentni tanlang</option>{agents.map((agent) => <option value={agent.id} key={agent.id}>{agent.name}{agent.isActive ? "" : " (faol emas)"}</option>)}
      </select></SfaField>
      <SfaField label="Reja sanasi"><input type="date" className={sfaInput} value={date} onChange={(event) => setDate(event.target.value)} /></SfaField>
    </div>}
    {agentId && date && <RoutePlanner key={`${agentId}:${date}`} agentId={agentId} date={date} editable={date === today} />}
  </section>;
}

async function loadOutlets(agentId: string, signal: AbortSignal) {
  let cursor: string | undefined;
  const outlets = new Map<string, SfaOutlet>();
  do {
    const page = await sfaApi.outlets({ agentId, cursor, limit: 100 }, signal);
    for (const outlet of page.items) outlets.set(outlet.id, outlet);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && !signal.aborted);
  return [...outlets.values()];
}

function RoutePlanner({ agentId, date, editable }: { agentId: string; date: string; editable: boolean }) {
  const [days, setDays] = useState<SfaRouteDay[]>();
  const [outlets, setOutlets] = useState<SfaOutlet[]>([]);
  const [weekday, setWeekday] = useState(1);
  const [drafts, setDrafts] = useState<Partial<Record<number, string[]>>>({});
  const [choice, setChoice] = useState("");
  const [dragged, setDragged] = useState<string>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([sfaApi.routes(agentId, date, controller.signal), editable ? loadOutlets(agentId, controller.signal) : []])
      .then(([plan, items]) => { if (!controller.signal.aborted) { setDays(plan); setOutlets(items); } })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [agentId, date, editable, attempt]);

  const day = days?.find((item) => item.weekday === weekday);
  const stops = [...day?.stops ?? []].sort((a, b) => a.position - b.position);
  const original = stops.map((stop) => stop.outlet.id);
  const current = drafts[weekday] ?? original;
  const catalog = new Map([...outlets, ...stops.map((stop) => stop.outlet)].map((outlet) => [outlet.id, outlet]));
  const remaining = outlets.filter((outlet) => !current.includes(outlet.id));
  const changed = original.length !== current.length || original.some((id, index) => id !== current[index]);

  function change(ids: string[]) {
    setNotice("");
    setDrafts((state) => ({ ...state, [weekday]: ids }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editable || saving || !changed) return;
    setError(""); setNotice(""); setSaving(true);
    try {
      const saved = await sfaApi.saveRoute(agentId, weekday, current);
      setDays((state) => state?.map((item) => item.weekday === saved.weekday ? saved : item));
      setDrafts((state) => ({ ...state, [saved.weekday]: undefined }));
      setNotice(`${DAYS[saved.weekday - 1]} rejasi saqlandi.`);
    } catch (failure) { setError(getApiErrorMessage(failure)); }
    finally { setSaving(false); }
  }

  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <SfaError message={error} />
    {notice && <p role="status" className="text-sm font-semibold text-emerald-800">{notice}</p>}
    {!editable && <p className="text-sm text-slate-600">{date} holatidagi reja. O‘zgartirish uchun bugungi sanani tanlang.</p>}
    {!days ? error ? <button type="button" className={sfaButton} onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Qayta yuklash</button> : <p role="status">Marshrut yuklanmoqda…</p> : <form onSubmit={(event) => void save(event)}>
      <fieldset disabled={saving} className="space-y-4">
        <div role="group" aria-label="Hafta kuni" className="flex flex-wrap gap-2">
          {DAYS.map((label, index) => <button type="button" key={label} aria-pressed={weekday === index + 1} className={weekday === index + 1 ? sfaPrimary : sfaButton} onClick={() => { setWeekday(index + 1); setChoice(""); }}>
            {label}{drafts[index + 1] ? " *" : ""}
          </button>)}
        </div>
        {current.length ? <ol className="space-y-2">
          {current.map((id, index) => {
            const outlet = catalog.get(id);
            return <li key={id} draggable={editable && !saving} onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", id); event.dataTransfer.effectAllowed = "move"; setDragged(id);
            }} onDragOver={(event) => { if (editable && dragged) event.preventDefault(); }} onDragEnd={() => setDragged(undefined)} onDrop={(event) => {
              if (!editable || !dragged) return;
              event.preventDefault(); change(sfaMoveStop(current, dragged, index)); setDragged(undefined);
            }} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
              {editable && <GripVertical size={16} className="cursor-grab text-slate-400" aria-hidden />}
              <span className="text-sm font-bold text-slate-500">{index + 1}.</span>
              <div className="min-w-36 flex-1"><strong>{outlet?.name}</strong> {outlet && <SfaStatus status={outlet.outletStatus} />}<p className="text-sm text-slate-500">{outlet?.address}</p></div>
              {editable && <div className="flex gap-1">
                <button type="button" className={sfaButton} aria-label={`${outlet?.name}: yuqoriga`} disabled={index === 0} onClick={() => change(sfaMoveStop(current, id, index - 1))}><ArrowUp size={15} /></button>
                <button type="button" className={sfaButton} aria-label={`${outlet?.name}: pastga`} disabled={index === current.length - 1} onClick={() => change(sfaMoveStop(current, id, index + 1))}><ArrowDown size={15} /></button>
                <button type="button" className={sfaButton} aria-label={`${outlet?.name}: olib tashlash`} onClick={() => change(current.filter((value) => value !== id))}><X size={15} /></button>
              </div>}
            </li>;
          })}
        </ol> : <p className="text-sm text-slate-500">Bu kunda bekat yo‘q.</p>}
        {editable && <>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-48 flex-1"><SfaField label="Bekat qo‘shish"><select className={sfaInput} value={choice} onChange={(event) => setChoice(event.target.value)}>
              <option value="">Savdo nuqtasini tanlang</option>{remaining.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select></SfaField></div>
            <button type="button" className={sfaButton} disabled={!choice} onClick={() => { if (choice && !current.includes(choice)) change([...current, choice]); setChoice(""); }}><Plus size={15} />Qo‘shish</button>
          </div>
          <button className={sfaPrimary} disabled={!changed}>{saving ? "Saqlanmoqda…" : "Kun rejasini saqlash"}</button>
        </>}
      </fieldset>
    </form>}
  </section>;
}
