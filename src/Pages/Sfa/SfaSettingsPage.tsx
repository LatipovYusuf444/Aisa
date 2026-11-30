import { useEffect, useState, type FormEvent } from "react";
import { foydalanuvchilarApi } from "@/api/accountsApi";
import { omborlarApi } from "@/api/omborApi";
import { sfaApi } from "@/api/sfaApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import type { SfaSettings } from "@/types/sfa";
import { useSfaSettings } from "./SfaSettingsContext";
import { SfaError, SfaField, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";
import { sfaReasons, sfaSettingsChanges } from "./sfaRules";

export default function SfaSettingsPage() {
  const { settings, error, reload, setSettings } = useSfaSettings();
  const [saved, setSaved] = useState(false);
  return <section className="mx-auto max-w-4xl space-y-4">
    <h1 className="text-2xl font-black text-slate-900">Savdo agentlari sozlamalari</h1>
    <SfaError message={error} />
    {saved && <p role="status" className="text-sm font-semibold text-emerald-800">Sozlamalar saqlandi.</p>}
    {error && <button type="button" className={sfaButton} onClick={reload}>Qayta yuklash</button>}
    {settings ? <SettingsForm key={JSON.stringify(settings)} initial={settings} onSave={(next) => { setSettings(next); setSaved(true); }} /> : !error && <p role="status">Yuklanmoqda…</p>}
  </section>;
}

type Option = { id: string; name: string };

function SettingsForm({ initial, onSave }: { initial: SfaSettings; onSave: (settings: SfaSettings) => void }) {
  const [form, setForm] = useState(initial);
  const [reasons, setReasons] = useState(initial.noOrderReasons.join("\n"));
  const [radius, setRadius] = useState(String(initial.checkInRadiusM));
  const [options, setOptions] = useState<{ warehouses: Option[]; managers: Option[] }>();
  const [optionsError, setOptionsError] = useState("");
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([omborlarApi.royxat(), foydalanuvchilarApi.royxat()]).then(([warehouses, users]) => {
      if (!active) return;
      setOptions({
        warehouses: warehouses.filter((item) => item.isActive !== false && !item.isDeleted),
        managers: users.filter((item) => item.isActive && !item.isDeleted && item.role !== "FIELD_AGENT" && !item.isStaff)
          .map((item) => ({ id: item.id, name: item.fullName || item.username })),
      });
    }).catch((error: unknown) => { if (active) setOptionsError(getApiErrorMessage(error)); });
    return () => { active = false; };
  }, [optionsAttempt]);

  function change<K extends keyof SfaSettings>(field: K, value: SfaSettings[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError("");
    const noOrderReasons = sfaReasons(reasons);
    if (!noOrderReasons) { setError("1–20 ta takrorsiz sabab kiriting. Har biri 60 belgidan oshmasin."); return; }
    const checkInRadiusM = Number(radius);
    if (!Number.isInteger(checkInRadiusM) || checkInRadiusM < 10 || checkInRadiusM > 5000) {
      setError("Tashrif radiusi 10–5000 metr orasida bo‘lishi kerak."); return;
    }
    const changes = sfaSettingsChanges(initial, { ...form, noOrderReasons, checkInRadiusM });
    if (!Object.keys(changes).length) return;
    setSaving(true);
    try { onSave(await sfaApi.saveSettings(changes)); }
    catch (error) { setError(getApiErrorMessage(error)); }
    finally { setSaving(false); }
  }

  return <form onSubmit={(event) => void save(event)} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
    <SfaError message={error} />
    <SfaError message={optionsError} />
    {optionsError && <button type="button" className={sfaButton} onClick={() => { setOptionsError(""); setOptionsAttempt((n) => n + 1); }}>Ombor va xodimlarni qayta yuklash</button>}
    <fieldset disabled={saving} className="space-y-5">
      <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" className="size-4 accent-orange-600" checked={form.enabled} onChange={(event) => change("enabled", event.target.checked)} />Modul yoqilgan</label>
      <div className="grid gap-4 sm:grid-cols-2">
        <SfaField label="Ombor"><SettingsSelect options={options?.warehouses} value={form.warehouseId} onChange={(id) => change("warehouseId", id)} /></SfaField>
        <SfaField label="Buyurtmalar bo‘yicha mas’ul"><SettingsSelect options={options?.managers} value={form.orderManagerId} onChange={(id) => change("orderManagerId", id)} /></SfaField>
        <SfaField label="Narx turi"><select className={sfaInput} value={form.priceType} onChange={(event) => change("priceType", event.target.value === "RETAIL" ? "RETAIL" : "WHOLESALE")}><option value="WHOLESALE">Ulgurji</option><option value="RETAIL">Chakana</option></select></SfaField>
        <SfaField label="Tashrif radiusi (metr)"><input className={sfaInput} type="number" required min={10} max={5000} value={radius} onChange={(event) => setRadius(event.target.value)} /></SfaField>
      </div>
      <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" className="size-4 accent-orange-600" checked={form.photoRequired} onChange={(event) => change("photoRequired", event.target.checked)} />Tashrifda rasm majburiy</label>
      <SfaField label="Buyurtma olinmagan sabablar"><textarea className={sfaInput} rows={5} value={reasons} onChange={(event) => setReasons(event.target.value)} /><span className="text-xs font-normal text-slate-500">Har bir sababni alohida qatorga yozing.</span></SfaField>
      <button className={sfaPrimary}>{saving ? "Saqlanmoqda…" : "Saqlash"}</button>
    </fieldset>
  </form>;
}

function SettingsSelect({ options, value, onChange }: { options?: Option[]; value: string | null; onChange: (value: string | null) => void }) {
  return <select className={sfaInput} value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
    <option value="">Tanlanmagan</option>
    {value && !options?.some((item) => item.id === value) && <option value={value}>{options ? "Avvalgi tanlov faol emas" : "Tanlangan qiymat"}</option>}
    {options?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
  </select>;
}
