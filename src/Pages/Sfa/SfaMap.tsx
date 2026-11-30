import { useEffect, useRef, useState } from "react";
import { circleMarker, latLngBounds, map as leafletMap, tileLayer } from "leaflet";
import "leaflet/dist/leaflet.css";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { bugungiToshkentKuni, vaqtMatni } from "@/lib/hujjatSanasi";
import type { SfaAgent, SfaMapData } from "@/types/sfa";
import SfaOfficeGate from "./SfaOfficeGate";
import { SfaError, SfaField, sfaButton, sfaInput } from "./SfaUi";

const COLORS = { visited: "#15803d", planned: "#b45309", other: "#475569", warning: "#b91c1c", visit: "#1d4ed8" };
const LEGEND = [["Tashrif qilingan", COLORS.visited], ["Rejada, hali tashrif yo‘q", COLORS.planned], ["Rejadan tashqari nuqta", COLORS.other], ["Masofa ogohlantirishi", COLORS.warning], ["Check-in joyi", COLORS.visit]];

export default function SfaMap() {
  return <SfaOfficeGate><MapPage /></SfaOfficeGate>;
}

function MapPage() {
  const [date, setDate] = useState(() => bugungiToshkentKuni());
  const [agentId, setAgentId] = useState("");
  const [agents, setAgents] = useState<SfaAgent[]>([]);
  const [agentsError, setAgentsError] = useState("");
  const [data, setData] = useState<SfaMapData>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.agents(controller.signal).then((items) => { if (!controller.signal.aborted) { setAgents(items); setAgentsError(""); } })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setAgentsError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    void sfaApi.map(date, agentId || undefined, controller.signal).then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [date, agentId, revision]);

  return <section className="space-y-4 text-slate-900">
    <h1 className="text-2xl font-black">Savdo nuqtalari xaritasi</h1>
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
      <SfaField label="Sana"><input type="date" className={sfaInput} value={date} onChange={(event) => { setDate(event.target.value); setData(undefined); setError(""); }} /></SfaField>
      <SfaField label="Savdo agenti"><select className={sfaInput} value={agentId} onChange={(event) => { setAgentId(event.target.value); setData(undefined); setError(""); }}>
        <option value="">Barcha agentlar</option>{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
      </select></SfaField>
    </div>
    <SfaError message={error || agentsError} />
    {(error || agentsError) && <button type="button" className={sfaButton} onClick={() => { setError(""); setAgentsError(""); setRevision((n) => n + 1); }}>Qayta yuklash</button>}
    {!date && <p className="text-sm">Sanani tanlang.</p>}
    {date && !data && !error && <p role="status">Xarita ma’lumotlari yuklanmoqda…</p>}
    {data && <>
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700">{LEGEND.map(([label, color]) => <li key={label} className="inline-flex items-center gap-2"><span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: color }} />{label}</li>)}</ul>
      {!data.outlets.length && !data.visits.length && <p className="text-sm text-slate-600">Ushbu filtrda xaritada ko‘rsatiladigan nuqtalar yo‘q.</p>}
      <MapCanvas data={data} />
    </>}
  </section>;
}

function popup(title: string, caption: string) {
  const content = document.createElement("div");
  const heading = document.createElement("strong");
  const detail = document.createElement("div");
  heading.textContent = title;
  detail.textContent = caption;
  content.append(heading, detail);
  return content;
}

function isPoint(point: { lat: number; lng: number }) {
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}

function MapCanvas({ data }: { data: SfaMapData }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const map = leafletMap(host.current, { scrollWheelZoom: false }).setView([41.311081, 69.240562], 11);
    tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      referrerPolicy: "strict-origin-when-cross-origin",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    const bounds = latLngBounds([]);
    const outlets = new Map(data.outlets.map((item) => [item.id, item.name]));
    for (const item of data.outlets.filter(isPoint)) {
      const color = item.distanceWarning ? COLORS.warning : item.visited ? COLORS.visited : item.planned ? COLORS.planned : COLORS.other;
      const status = item.distanceWarning ? "Masofa ogohlantirishi" : item.visited ? "Tashrif qilingan" : item.planned ? "Rejada, hali tashrif yo‘q" : "Rejadan tashqari nuqta";
      circleMarker([item.lat, item.lng], { radius: 10, color, fillColor: color, fillOpacity: 0.75, weight: 2 })
        .bindPopup(popup(item.name, status)).addTo(map);
      bounds.extend([item.lat, item.lng]);
    }
    for (const visit of data.visits.filter(isPoint)) {
      const color = visit.distanceWarning ? COLORS.warning : COLORS.visit;
      circleMarker([visit.lat, visit.lng], { radius: 4, color: "#ffffff", fillColor: color, fillOpacity: 1, weight: 1 })
        .bindPopup(popup(outlets.get(visit.outletId) ?? "Check-in", `${vaqtMatni(visit.checkInAt)}${visit.distanceWarning ? " · Masofa ogohlantirishi" : ""}`)).addTo(map);
      bounds.extend([visit.lat, visit.lng]);
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 16 });
    return () => { map.remove(); };
  }, [data]);
  return <div ref={host} role="region" aria-label="Savdo nuqtalari va check-in xaritasi" className="relative isolate h-[min(65dvh,640px)] min-h-80 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100" />;
}
