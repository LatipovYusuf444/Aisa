import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { RASM_TURLARI, savdoNuqtasiRasminiTayyorlash } from "@/lib/rasmYordamchilari";
import type { SfaAgent, SfaOutletChanges, SfaOutletDetail } from "@/types/sfa";
import SfaPhoto from "./SfaPhoto";
import { SfaAmounts, SfaError, SfaField, SfaStatus, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";
import { sfaCoordinates } from "./sfaRules";

export default function SfaOutletEditor({ outlet, office, agents, onSaved, onClose }: {
  outlet?: SfaOutletDetail;
  office: boolean;
  agents: SfaAgent[];
  onSaved: (id: string, message: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(outlet?.name ?? "");
  const [phone, setPhone] = useState(outlet?.phone ?? "");
  const [address, setAddress] = useState(outlet?.address ?? "");
  const [contact, setContact] = useState(outlet?.contactName ?? "");
  const [lat, setLat] = useState(outlet?.lat?.toString() ?? "");
  const [lng, setLng] = useState(outlet?.lng?.toString() ?? "");
  const [agentId, setAgentId] = useState(outlet?.agent?.id ?? "");
  const [file, setFile] = useState<File>();
  const uploaded = useRef<{ file: File; id: string } | null>(null);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editable = office || !outlet;
  const agentsForSelect = agents.filter((agent) => agent.isActive || agent.id === outlet?.agent?.id);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editable || busy.current) return;
    setError("");
    if (!outlet && (!name.trim() || !phone.trim() || (office && !agentId))) { setError("Nom, telefon va ofis uchun agent majburiy."); return; }
    const coordinates = sfaCoordinates(lat, lng);
    if (!coordinates) { setError("Kenglik va uzunlikni birga, belgilangan oraliqda kiriting."); return; }
    busy.current = true;
    setSaving(true);
    try {
      let photoId: string | undefined;
      if (file) {
        if (uploaded.current?.file !== file) {
          const packed = await savdoNuqtasiRasminiTayyorlash(file);
          const { id } = await sfaApi.uploadPhoto(packed);
          uploaded.current = { file, id };
        }
        photoId = uploaded.current.id;
      }
      if (!outlet) {
        const result = await sfaApi.createOutlet({
          name: name.trim(), phone: phone.trim(), contactName: contact.trim() || undefined,
          address: address.trim() || undefined, ...(coordinates.lat !== null ? coordinates : {}),
          ...(office ? { agentId } : {}), photoId,
        });
        onSaved(result.id, result.outletStatus === "PENDING" ? "Nuqta yaratildi. Tasdiq kutilmoqda." : "Savdo nuqtasi yaratildi.");
        return;
      }
      const changes: SfaOutletChanges = {};
      if ((agentId || null) !== (outlet.agent?.id ?? null)) changes.agentId = agentId || null;
      if (coordinates.lat !== outlet.lat || coordinates.lng !== outlet.lng) Object.assign(changes, coordinates);
      if (contact.trim() !== (outlet.contactName ?? "")) changes.contactName = contact.trim();
      if (photoId) changes.photoId = photoId;
      if (!Object.keys(changes).length) return;
      await sfaApi.updateOutlet(outlet.id, changes);
      onSaved(outlet.id, "Savdo nuqtasi yangilandi.");
    } catch (failure) { setError(failure instanceof Error && !('response' in failure) ? failure.message : getApiErrorMessage(failure)); }
    finally { busy.current = false; setSaving(false); }
  }

  async function approve() {
    if (!office || !outlet || busy.current) return;
    busy.current = true;
    setSaving(true); setError("");
    try {
      await sfaApi.approve(outlet.id);
      onSaved(outlet.id, "Savdo nuqtasi tasdiqlandi.");
    } catch (failure) { setError(getApiErrorMessage(failure)); }
    finally { busy.current = false; setSaving(false); }
  }

  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <header className="flex flex-wrap items-start justify-between gap-2">
      <div className="space-y-1"><h2 className="text-lg font-black">{outlet?.name ?? "Yangi savdo nuqtasi"}</h2>{outlet && <SfaStatus status={outlet.outletStatus} />}</div>
      <div className="flex flex-wrap gap-2">
        {!office && outlet && <Link className={sfaPrimary} to={`/sfa/bugun?nuqta=${encodeURIComponent(outlet.id)}`}>Keldim</Link>}
        <button type="button" className={sfaButton} disabled={saving} onClick={onClose}>Yopish</button>
      </div>
    </header>
    <SfaError message={error} />
    {outlet && <div className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
      <p>Telefon: {outlet.phone || "—"}</p><p>Manzil: {outlet.address || "—"}</p>
      {!office && <><p>Aloqa qilinadigan shaxs: {outlet.contactName || "—"}</p><p>Koordinatalar: {outlet.lat !== null && outlet.lng !== null ? `${outlet.lat}, ${outlet.lng}` : "—"}</p></>}
      <div><strong>Qarz{outlet.overdue ? " (muddati o‘tgan)" : ""}</strong><SfaAmounts amounts={outlet.debt} /></div>
    </div>}
    {outlet?.photoId && <SfaPhoto id={outlet.photoId} />}
    {editable && <form onSubmit={(event) => void save(event)} className="space-y-4">
      <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
        {!outlet && <>
          <SfaField label="Nuqta nomi"><input className={sfaInput} required value={name} onChange={(event) => setName(event.target.value)} /></SfaField>
          <SfaField label="Telefon"><input className={sfaInput} type="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} /></SfaField>
          <SfaField label="Manzil"><input className={sfaInput} value={address} onChange={(event) => setAddress(event.target.value)} /></SfaField>
        </>}
        <SfaField label="Aloqa qilinadigan shaxs"><input className={sfaInput} value={contact} onChange={(event) => setContact(event.target.value)} /></SfaField>
        {office && <SfaField label="Savdo agenti"><select className={sfaInput} required={!outlet} value={agentId} onChange={(event) => setAgentId(event.target.value)}>
          <option value="">{outlet ? "Agentsiz" : "Agentni tanlang"}</option>
          {agentId && !agentsForSelect.some((agent) => agent.id === agentId) && <option value={agentId}>{outlet?.agent?.name}</option>}
          {agentsForSelect.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}{agent.isActive ? "" : " (faol emas)"}</option>)}
        </select></SfaField>}
        <SfaField label="Kenglik (−90…90)"><input className={sfaInput} inputMode="decimal" value={lat} onChange={(event) => setLat(event.target.value)} /></SfaField>
        <SfaField label="Uzunlik (−180…180)"><input className={sfaInput} inputMode="decimal" value={lng} onChange={(event) => setLng(event.target.value)} /></SfaField>
        <SfaField label={outlet?.photoId ? "Rasmni almashtirish" : "Savdo nuqtasi rasmi"}><input type="file" className={sfaInput} accept={RASM_TURLARI.join(",")} onChange={(event) => setFile(event.target.files?.[0])} /></SfaField>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={sfaPrimary} disabled={saving}>{saving ? "Saqlanmoqda…" : "Saqlash"}</button>
        {office && outlet?.outletStatus === "PENDING" && <button type="button" className={sfaButton} disabled={saving} onClick={() => void approve()}>Tasdiqlash</button>}
      </div>
    </form>}
    {outlet && <section className="space-y-2 border-t border-slate-100 pt-3">
      <h3 className="font-bold">Oxirgi buyurtmalar</h3>
      {outlet.lastOrders.length ? <ul className="divide-y divide-slate-100">{outlet.lastOrders.map((order) => <li key={order.saleId} className="flex justify-between gap-3 py-2 text-sm">
        <div><strong>{order.docNumber || "Qoralama"}</strong><p className="text-slate-500">{order.date.slice(0, 10)} · {order.status === "CONFIRMED" ? "Tasdiqlangan" : order.status === "DRAFT" ? "Qoralama" : order.status}</p></div>
        <SfaAmounts amounts={order.sums} />
      </li>)}</ul> : <p className="text-sm text-slate-500">Buyurtmalar topilmadi.</p>}
    </section>}
  </section>;
}
