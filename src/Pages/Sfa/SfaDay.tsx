import { useEffect, useState } from "react";
import SmartTable from "@/Components/common/smart-table/SmartTable";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { bugungiToshkentKuni, vaqtMatni } from "@/lib/hujjatSanasi";
import type { SfaDayRow, SfaVisit, SfaVisitPage } from "@/types/sfa";
import SfaOfficeGate from "./SfaOfficeGate";
import SfaVisitDetails, { SfaVisitStatus } from "./SfaVisitDetails";
import { SfaAmounts, SfaError, SfaField, sfaButton, sfaInput } from "./SfaUi";

export default function SfaDay() {
  return <SfaOfficeGate><DayTable /></SfaOfficeGate>;
}

function DayTable() {
  const [date, setDate] = useState(() => bugungiToshkentKuni());
  const [rows, setRows] = useState<SfaDayRow[]>();
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [agentId, setAgentId] = useState("");
  const [visit, setVisit] = useState<SfaVisit>();
  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    void sfaApi.day(date, controller.signal).then((items) => { if (!controller.signal.aborted) setRows(items); })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [date, reload]);
  const selected = rows?.find(({ agent }) => agent.id === agentId);

  return <section className="space-y-4 text-slate-900">
    <header className="flex flex-wrap items-end justify-between gap-3"><h1 className="text-2xl font-black">Agentlarning kun jadvali</h1>
      <SfaField label="Sana"><input type="date" className={sfaInput} value={date} onChange={(event) => { setDate(event.target.value); setRows(undefined); setError(""); setVisit(undefined); }} /></SfaField>
    </header>
    <SfaError message={error} />
    {error && <button type="button" className={sfaButton} onClick={() => { setError(""); setReload((n) => n + 1); }}>Qayta yuklash</button>}
    {!date && <p className="text-sm">Sanani tanlang.</p>}
    {date && !rows && !error && <p role="status">Kun jadvali yuklanmoqda…</p>}
    {rows && !rows.length && <p className="text-sm text-slate-600">Faol agentlar topilmadi.</p>}
    {rows && rows.length > 0 && <div className="overflow-auto rounded-2xl border border-slate-200 bg-white">
      <SmartTable tableId="Sfa/SfaDay/table-1"><table className="w-full min-w-[830px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-700"><tr>{["Agent", "Rejada", "Rejada tashrif", "Rejadan tashqari", "Buyurtmalar", "Jami", "Masofa", "Ochiq tashrif", "Oxirgi check-in"].map((label, index) => <th scope="col" data-column-id={`c${index + 1}`} className="px-3 py-2.5" key={label}>{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.agent.id} className={agentId === row.agent.id ? "bg-blue-50" : ""}>
          <th scope="row" className="px-3 py-3"><button type="button" className="font-black text-blue-800 hover:underline" onClick={() => setAgentId(agentId === row.agent.id ? "" : row.agent.id)}>{row.agent.name}</button></th>
          <td className="px-3 py-3">{row.planned}</td><td className="px-3 py-3">{row.visitedPlanned}</td><td className="px-3 py-3">{row.unplanned}</td><td className="px-3 py-3">{row.orders}</td>
          <td className="px-3 py-3"><SfaAmounts amounts={row.sums} /></td><td className={`px-3 py-3 ${row.distanceWarnings ? "font-bold text-amber-900" : ""}`}>{row.distanceWarnings}</td>
          <td className="px-3 py-3">{row.openVisit ? <button type="button" className="font-semibold text-blue-800 hover:underline" onClick={() => setVisit(row.openVisit ?? undefined)}>{row.openVisit.outlet.name}</button> : "—"}</td>
          <td className="px-3 py-3">{row.lastCheckIn ? <><p>{row.lastCheckIn.outlet.name}</p><p className="text-xs text-slate-600">{vaqtMatni(row.lastCheckIn.at)}</p><p className="text-xs tabular-nums text-slate-600">{row.lastCheckIn.lat.toFixed(5)}, {row.lastCheckIn.lng.toFixed(5)}</p></> : "—"}</td>
        </tr>)}</tbody>
      </table></SmartTable>
    </div>}
    {selected && date && <AgentVisits key={`${agentId}:${date}`} agentId={agentId} name={selected.agent.name} date={date} onSelect={setVisit} />}
    {visit && <SfaVisitDetails key={visit.id} visit={visit} onClose={() => setVisit(undefined)} />}
  </section>;
}

function AgentVisits({ agentId, name, date, onSelect }: { agentId: string; name: string; date: string; onSelect: (visit: SfaVisit) => void }) {
  const [page, setPage] = useState<SfaVisitPage>();
  const [request, setRequest] = useState<{ cursor?: string; attempt?: number }>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.officeVisits({ agentId, date, cursor: request.cursor, limit: 50 }, controller.signal).then((value) => {
      if (!controller.signal.aborted) setPage((current) => ({ ...value, items: request.cursor ? [...(current?.items ?? []), ...value.items] : value.items }));
    }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [agentId, date, request]);

  return <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <h2 className="text-lg font-black">{name} · tashriflar</h2>
    <SfaError message={error} />
    {error && <button type="button" className={sfaButton} onClick={() => { setError(""); setLoading(true); setRequest({ ...request, attempt: (request.attempt ?? 0) + 1 }); }}>Qayta yuklash</button>}
    {loading && <p role="status" className="text-sm">Tashriflar yuklanmoqda…</p>}
    {page && !page.items.length && <p className="text-sm text-slate-600">Bu sanada tashrif yo‘q.</p>}
    <ul className="divide-y divide-slate-100">{page?.items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div><strong>{item.outlet.name}</strong><p className="text-xs text-slate-600">{vaqtMatni(item.checkInAt)} · {item.planned ? "Rejada" : "Rejadan tashqari"}</p></div>
      {item.distanceWarning && <span className="text-xs font-bold text-amber-900">Masofa ogohlantirishi</span>}
      <SfaVisitStatus visit={item} /><button type="button" className={sfaButton} onClick={() => onSelect(item)}>{item.photoId ? "Rasm va tafsilotlar" : "Tafsilotlar"}</button>
    </li>)}</ul>
    {page?.nextCursor && !error && <button type="button" className={sfaButton} disabled={loading} onClick={() => { setLoading(true); setRequest({ cursor: page.nextCursor ?? undefined }); }}>Yana ko‘rsatish</button>}
  </section>;
}
