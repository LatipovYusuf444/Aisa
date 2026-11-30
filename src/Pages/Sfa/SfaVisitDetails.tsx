import { useRef, useState, type FormEvent } from "react";
import AppModal from "@/Components/common/AppModal";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { vaqtMatni } from "@/lib/hujjatSanasi";
import { useAuthProfileStore } from "@/store/authProfileStore";
import type { SfaCheckOut, SfaOrder, SfaVisit } from "@/types/sfa";
import SfaOrderEditor from "./SfaOrderEditor";
import SfaPhoto from "./SfaPhoto";
import { SfaAmounts, SfaError, SfaField, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";
import { pendingSfaOrder } from "./sfaOrderAttempt";
import { sfaVisitResultLabel } from "./sfaRules";

export function SfaVisitStatus({ visit }: { visit: SfaVisit | null }) {
  const label = !visit ? "Tashrif bo‘lmadi" : !visit.checkOutAt ? "Hozir shu yerda" : sfaVisitResultLabel(visit.result);
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${!visit ? "bg-slate-100 text-slate-700" : !visit.checkOutAt ? "bg-blue-100 text-blue-800" : "bg-emerald-100 text-emerald-800"}`}>{label}</span>;
}

export default function SfaVisitDetails({ visit, reasons, onSaved, onClose }: {
  visit: SfaVisit; reasons?: string[]; onSaved?: (visit: SfaVisit) => void; onClose: () => void;
}) {
  const [result, setResult] = useState<SfaCheckOut["result"]>();
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const running = useRef(false);
  const owner = useAuthProfileStore((state) => `${state.profil?.workspaceId ?? ""}:${state.profil?.id ?? ""}`);
  const storageKey = `aisa:sfa:order:${owner}:${visit.id}`;
  const [editor, setEditor] = useState(() => Boolean(onSaved && pendingSfaOrder(storageKey)));
  const [orderBusy, setOrderBusy] = useState(false);
  const canOrder = !visit.checkOutAt && Boolean(onSaved);
  const retryOrder = Boolean(onSaved && pendingSfaOrder(storageKey));
  const hasOrders = visit.orders.length > 0;
  const outcome = hasOrders ? "ORDER" : result;

  function accepted(order: SfaOrder) {
    const { saleId, docNumber, sums } = order;
    const orders = [...visit.orders.filter((entry) => entry.saleId !== saleId), { saleId, docNumber, sums }];
    onSaved?.({ ...visit, orders });
  }

  async function checkout(event: FormEvent) {
    event.preventDefault();
    if (!canOrder || running.current || !outcome || (outcome === "NO_ORDER" && !reasons?.includes(reason))) return;
    running.current = true; setSaving(true); setError("");
    const fields: SfaCheckOut = outcome === "ORDER" ? { result: "ORDER" } :
      outcome === "NO_ORDER" ? { result: "NO_ORDER", noOrderReason: reason, comment: comment || undefined } :
        { result: "CLOSED", comment: comment || undefined };
    try { onSaved?.(await sfaApi.checkOut(visit.id, fields)); }
    catch (failure) {
      setError(getApiErrorMessage(failure));
      // Office actions can change the live orders while the visit is open.
      const latest = await sfaApi.visit(visit.id).catch(() => undefined);
      if (latest) onSaved?.(latest);
    }
    finally { running.current = false; setSaving(false); }
  }

  return <AppModal onClose={() => { if (!running.current && !orderBusy) onClose(); }} actionRail={false}>
    <section role="dialog" aria-modal="true" aria-label="Tashrif tafsilotlari" className="max-h-[85dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-xl font-black">{visit.outlet.name}</h2><SfaVisitStatus visit={visit} /></div><button type="button" className={sfaButton} disabled={saving || orderBusy} onClick={onClose}>Yopish</button></header>
      {editor ? <>
        <div className="flex items-center justify-between gap-2"><h3 className="font-bold">Buyurtma</h3><button type="button" className={sfaButton} disabled={orderBusy} onClick={() => setEditor(false)}>Tashrifga qaytish</button></div>
        <SfaOrderEditor visitId={visit.id} storageKey={storageKey} onAccepted={accepted} onBusy={setOrderBusy} />
      </> : <>
      <SfaError message={error} />
      <dl className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
        <div><dt className="font-bold">Kelgan vaqt</dt><dd>{vaqtMatni(visit.checkInAt)}</dd></div>
        {visit.checkOutAt && <div><dt className="font-bold">Yakunlangan vaqt</dt><dd>{vaqtMatni(visit.checkOutAt)}</dd></div>}
        <div><dt className="font-bold">Masofa</dt><dd>{visit.distanceM === null ? "—" : `${visit.distanceM} m`}</dd></div>
        {visit.noOrderReason && <div><dt className="font-bold">Sabab</dt><dd>{visit.noOrderReason}</dd></div>}
      </dl>
      {visit.distanceWarning && <p role="status" className="rounded-xl bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900">Masofa belgilangan {visit.radiusM} m radiusdan uzoq. Tashrif qayd etilgan.</p>}
      {visit.locationSet && <p className="text-sm text-slate-600">Shu tashrif koordinatalari savdo nuqtasiga yozildi.</p>}
      {visit.comment && <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{visit.comment}</p>}
      {visit.photoId && <SfaPhoto id={visit.photoId} />}
      {hasOrders && <section className="space-y-2 border-t border-slate-200 pt-3">
        <h3 className="font-bold">Buyurtmalar</h3>
        <ul className="space-y-2">{visit.orders.map((order) => <li key={order.saleId} className="rounded-xl bg-slate-50 p-2 text-sm">
          <p className="font-semibold">{order.docNumber || "Qabul qilindi"}</p><SfaAmounts amounts={order.sums} />
        </li>)}</ul>
      </section>}
      {(canOrder || retryOrder) && <button type="button" className={sfaPrimary} disabled={saving} onClick={() => setEditor(true)}>
        {retryOrder ? "Buyurtmani qayta yuborish" : "Buyurtma"}
      </button>}
      {canOrder && !retryOrder && <form onSubmit={(event) => void checkout(event)} className="space-y-3 border-t border-slate-200 pt-3">
        <fieldset disabled={saving} className="space-y-3">
          <legend className="mb-2 font-bold">Tashrifni yakunlash</legend>
          {hasOrders ? <button className={sfaPrimary}>{saving ? "Yuborilmoqda…" : "Buyurtma bilan yakunlash"}</button> : <>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={result === "NO_ORDER"} className={result === "NO_ORDER" ? sfaPrimary : sfaButton} onClick={() => setResult("NO_ORDER")}>Buyurtmasiz yakunlash</button>
            <button type="button" aria-pressed={result === "CLOSED"} className={result === "CLOSED" ? sfaPrimary : sfaButton} onClick={() => setResult("CLOSED")}>Yopiq edi</button>
          </div>
          {result === "NO_ORDER" && <SfaField label="Sabab"><select required className={sfaInput} value={reason} onChange={(event) => setReason(event.target.value)}><option value="">Sababni tanlang</option>{reasons?.map((value) => <option key={value}>{value}</option>)}</select></SfaField>}
          {result && <><SfaField label="Izoh"><textarea className={sfaInput} rows={2} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} /></SfaField><button className={sfaPrimary}>{saving ? "Yuborilmoqda…" : "Yakunlash"}</button></>}
          </>}
        </fieldset>
      </form>}
      </>}
    </section>
  </AppModal>;
}
