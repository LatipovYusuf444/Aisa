import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { MapPin, Plus, RefreshCw } from "lucide-react";
import { sfaApi, sfaOchirilganmi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { bugungiToshkentKuni, vaqtMatni } from "@/lib/hujjatSanasi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import type { SfaOutlet, SfaOutletPage, SfaToday as Today, SfaVisit } from "@/types/sfa";
import SfaCamera from "./SfaCamera";
import SfaVisitDetails, { SfaVisitStatus } from "./SfaVisitDetails";
import { SfaAmounts, SfaError, SfaField, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";
import { useSfaCheckIn } from "./useSfaCheckIn";

export default function SfaToday() {
  const owner = useAuthProfileStore((state) => `${state.profil?.workspaceId ?? ""}:${state.profil?.id ?? ""}`);
  return <TodayPage key={owner} storageKey={`aisa:sfa:checkin:${owner}`} />;
}

function TodayPage({ storageKey }: { storageKey: string }) {
  const setDisabled = useOutletContext<((disabled: boolean) => void) | null>();
  const [query, setQuery] = useSearchParams();
  const targetId = query.get("nuqta");
  const [data, setData] = useState<Today>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [chooser, setChooser] = useState(false);
  const [visit, setVisit] = useState<SfaVisit>();
  const [conflict, setConflict] = useState<{ id?: string }>();
  const [loadingConflict, setLoadingConflict] = useState(false);
  const progress = useRef<HTMLDivElement>(null);
  const reload = () => { setError(""); setRevision((n) => n + 1); };

  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.today(undefined, controller.signal).then((today) => {
      if (!controller.signal.aborted) { setData(today); setDisabled?.(false); }
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      if (sfaOchirilganmi(failure)) { setDisabled?.(true); setData(undefined); }
      setError(getApiErrorMessage(failure));
    });
    return () => controller.abort();
  }, [revision, setDisabled]);

  useEffect(() => {
    if (targetId && data) document.getElementById(`sfa-stop-${targetId}`)?.scrollIntoView({ block: "nearest" });
  }, [targetId, data]);

  function visitSaved(next: SfaVisit) {
    setVisit(next);
    setConflict(undefined);
    setData((current) => {
      if (!current || bugungiToshkentKuni(new Date(next.checkInAt)) !== current.date) return current;
      const inPlan = current.stops.some(({ outlet }) => outlet.id === next.outlet.id);
      const unplanned = current.unplanned.filter((item) => item.id !== next.id);
      return { ...current, stops: current.stops.map((stop) => stop.outlet.id === next.outlet.id ? { ...stop, visit: next } : stop), unplanned: inPlan ? unplanned : [...unplanned, next] };
    });
    reload();
  }

  const checkIn = useSfaCheckIn({ storageKey, photoRequired: data?.settings.photoRequired ?? true, onVisit: visitSaved, onOpenVisit: (id) => setConflict({ id }) });
  const existingOpen = [...(data?.stops.flatMap((stop) => stop.visit ? [stop.visit] : []) ?? []), ...(data?.unplanned ?? [])].find((item) => !item.checkOutAt);
  const mayStart = !checkIn.attempt && !checkIn.busy && !existingOpen && !conflict;

  async function showOpen() {
    if (loadingConflict) return;
    if (existingOpen && (!conflict?.id || conflict.id === existingOpen.id)) { setVisit(existingOpen); return; }
    setLoadingConflict(true);
    try {
      const open = conflict?.id ? await sfaApi.visit(conflict.id) : (await sfaApi.agentVisits(data?.date)).find((item) => !item.checkOutAt);
      if (open) setVisit(open);
      else { setConflict(undefined); reload(); }
    } catch (failure) { setError(getApiErrorMessage(failure)); }
    finally { setLoadingConflict(false); }
  }

  function start(outlet: SfaOutlet) {
    setChooser(false);
    if (targetId) setQuery({}, { replace: true });
    progress.current?.scrollIntoView({ block: "start" });
    void checkIn.begin(outlet.id, outlet.name);
  }

  return <section className="space-y-4 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-black">Bugungi marshrut</h1>{data && <p className="text-sm text-slate-600">{data.date}</p>}</div><button type="button" className={sfaButton} onClick={reload}><RefreshCw size={16} />Yangilash</button></header>
    <div ref={progress} className="scroll-mt-5 space-y-2"><SfaError message={error} /><SfaError message={checkIn.error} /></div>
    {!data && !error && <p role="status">Marshrut yuklanmoqda…</p>}
    {data && <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric label="Rejadagi nuqtalar">{data.summary.planned}</Metric><Metric label="Tashriflar">{data.summary.visited}</Metric>
        <Metric label="Buyurtmalar">{data.summary.orders}</Metric><Metric label="Jami summa"><SfaAmounts amounts={data.summary.sums} /></Metric>
      </div>
      {(existingOpen || conflict) && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 p-3 text-sm text-blue-950">
        <p>{existingOpen ? `${existingOpen.outlet.name}da ochiq tashrif bor.` : "Ochiq tashrif bor. Avval uni yakunlaysizmi?"}</p>
        <button type="button" className={sfaButton} disabled={loadingConflict} onClick={() => void showOpen()}>{loadingConflict ? "Yuklanmoqda…" : "Tashrifni ochish"}</button>
      </div>}
      {checkIn.busy && <p role="status" className="text-sm text-blue-900">Tashrif tayyorlanmoqda…</p>}
      {checkIn.attempt && !checkIn.busy && !checkIn.camera && <div className="space-y-2 rounded-xl border border-blue-200 bg-white p-3">
        <p className="text-sm font-bold">{checkIn.attempt.name ?? "Tugallanmagan check-in"}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={sfaPrimary} disabled={Boolean(existingOpen || conflict)} onClick={() => void checkIn.retry()}>{checkIn.attempt.ready || checkIn.attempt.file ? "Qayta yuborish" : "Kamerani ochish"}</button>
          {!data.settings.photoRequired && !checkIn.attempt.ready && !checkIn.attempt.file && <button type="button" className={sfaButton} onClick={() => void checkIn.skipPhoto()}>Rasmsiz davom etish</button>}
          <button type="button" className={sfaButton} onClick={checkIn.cancel}>Urinishni bekor qilish</button>
        </div>
      </div>}
      <section className="space-y-2"><h2 className="text-lg font-black">Rejadagi nuqtalar</h2>
        {!data.stops.length && <p className="text-sm text-slate-600">Bugunga savdo nuqtalari rejalashtirilmagan.</p>}
        {[...data.stops].sort((a, b) => a.position - b.position).map(({ outlet, position, visit: stopVisit }) => <div key={outlet.id} id={`sfa-stop-${outlet.id}`} className={`space-y-3 rounded-2xl border bg-white p-4 ${targetId === outlet.id ? "border-blue-400" : "border-slate-200"}`}>
          <div className="flex flex-wrap justify-between gap-2"><h3 className="font-black">{position}. {outlet.name}</h3><SfaVisitStatus visit={stopVisit} /></div>
          {outlet.address && <p className="flex gap-1.5 break-words text-sm text-slate-600"><MapPin size={15} className="mt-0.5 shrink-0" />{outlet.address}</p>}
          {outlet.overdue && <p className="text-sm font-bold text-red-700">Muddati o‘tgan qarz bor</p>}
          {stopVisit?.distanceWarning && <p className="text-sm font-semibold text-amber-800">Masofa ogohlantirishi · {stopVisit.distanceM} m</p>}
          <div className="flex flex-wrap gap-2">
            {(!stopVisit || stopVisit.checkOutAt) && <button type="button" className={sfaPrimary} disabled={!mayStart} onClick={() => start(outlet)}>Keldim</button>}
            {stopVisit && <button type="button" className={sfaButton} onClick={() => setVisit(stopVisit)}>{stopVisit.checkOutAt ? "Tafsilotlar" : "Tashrifni ochish"}</button>}
          </div>
        </div>)}
      </section>
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-black">Marshrutdan tashqari tashriflar</h2><button type="button" className={sfaButton} disabled={!mayStart} onClick={() => setChooser(!chooser)}><Plus size={16} />Marshrutdan tashqari tashrif</button></div>
        {targetId && !data.stops.some(({ outlet }) => outlet.id === targetId) && mayStart && <DirectOutlet id={targetId} onStart={start} />}
        {chooser && mayStart && <OutletChooser planned={data.stops.map(({ outlet }) => outlet.id)} onSelect={start} />}
        {!data.unplanned.length && <p className="text-sm text-slate-600">Hali tashrif yo‘q.</p>}
        {data.unplanned.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
          <div><strong>{item.outlet.name}</strong><p className="text-sm text-slate-600">{vaqtMatni(item.checkInAt)}</p>{item.distanceWarning && <p className="text-sm text-amber-800">Masofa ogohlantirishi</p>}</div>
          <SfaVisitStatus visit={item} /><button type="button" className={sfaButton} onClick={() => setVisit(item)}>{item.checkOutAt ? "Tafsilotlar" : "Tashrifni ochish"}</button>
        </div>)}
      </section>
    </>}
    {checkIn.camera && <SfaCamera onPhoto={checkIn.takePhoto} onClose={checkIn.closeCamera} />}
    {visit && <SfaVisitDetails key={visit.id} visit={visit} reasons={data?.settings.reasons} onSaved={visitSaved} onClose={() => setVisit(undefined)} />}
  </section>;
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs font-semibold text-slate-600">{label}</p><div className="mt-1 text-lg font-black">{children}</div></div>;
}

function DirectOutlet({ id, onStart }: { id: string; onStart: (outlet: SfaOutlet) => void }) {
  const [outlet, setOutlet] = useState<SfaOutlet>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.outlet(id, controller.signal).then((value) => { if (!controller.signal.aborted) setOutlet(value); })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [id]);
  return <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3"><SfaError message={error} />
    {outlet?.id === id && <><strong>{outlet.name}</strong><button type="button" className={sfaPrimary} onClick={() => onStart(outlet)}>Keldim</button></>}
    <Link className={sfaButton} to="/sfa/bugun" replace>Tanlovni yopish</Link>
  </div>;
}

function OutletChooser({ planned, onSelect }: { planned: string[]; onSelect: (outlet: SfaOutlet) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<{ search: string; cursor?: string; attempt?: number }>({ search: "" });
  const [page, setPage] = useState<SfaOutletPage>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void sfaApi.outlets({ search: filter.search || undefined, cursor: filter.cursor, limit: 50 }, controller.signal).then((result) => {
      if (!controller.signal.aborted) setPage((previous) => ({ ...result, items: filter.cursor ? [...(previous?.items ?? []), ...result.items] : result.items }));
    }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getApiErrorMessage(failure)); });
    return () => controller.abort();
  }, [filter]);
  const outside = page?.items.filter((item) => !planned.includes(item.id)) ?? [];
  return <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); setError(""); setPage(undefined); setFilter({ search: query.trim() }); }}>
      <div className="flex-1"><SfaField label="O‘z savdo nuqtalaringiz"><input className={sfaInput} type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></SfaField></div><button className={sfaButton}>Qidirish</button>
    </form>
    <SfaError message={error} />
    {!page && !error && <p role="status">Yuklanmoqda…</p>}
    {page && !outside.length && <p className="text-sm text-slate-600">Bu ro‘yxatda marshrutdan tashqari nuqta topilmadi.</p>}
    <ul className="max-h-64 space-y-1 overflow-auto">{outside.map((outlet) => <li key={outlet.id}><button type="button" className={sfaButton} onClick={() => onSelect(outlet)}>{outlet.name} · Keldim</button></li>)}</ul>
    {error && <button type="button" className={sfaButton} onClick={() => { setError(""); setFilter({ ...filter, attempt: (filter.attempt ?? 0) + 1 }); }}>Qayta yuklash</button>}
    {page?.nextCursor && !error && <button type="button" className={sfaButton} onClick={() => setFilter({ ...filter, cursor: page.nextCursor ?? undefined })}>Yana ko‘rsatish</button>}
  </section>;
}
