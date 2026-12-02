import { useEffect, useState, type FormEvent } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { sfaApi, sfaOchirilganmi } from "@/api/sfaApi";
import { useAuthStore } from "@/store/authStore";
import { useAuthProfileStore } from "@/store/authProfileStore";
import { SfaError, SfaField, sfaButton, sfaInput, sfaPrimary } from "./SfaUi";
import { ModulYoqilmagan } from "@/Components/common/ModulDarvozasi";
import { modulYoqilganmi, yolModuli } from "@/lib/modullar";

export default function SfaAgentLayout() {
  const logout = useAuthStore((state) => state.logout);
  const [disabled, setDisabled] = useState<boolean | null>(null);
  const pathname = useLocation().pathname;
  const accountPage = pathname.replace(/\/+$/, "") === "/sfa/hisob";
  // CRM moduli tarifga kirmasa (SFA shu modulda) agent sahifalari o'rniga "Tarifingizga kirmaydi"; Hisob sahifasi ochiq qoladi.
  const crmYoqilgan = useAuthProfileStore((state) => modulYoqilganmi(state.profil, "CRM"));
  const sahifaYopiq = !crmYoqilgan && yolModuli(pathname) === "CRM";
  useEffect(() => {
    if (!accountPage || disabled !== null) return;
    if (!crmYoqilgan) {
      setDisabled(true);
      return;
    }
    const controller = new AbortController();
    void sfaApi.today(undefined, controller.signal).then(() => {
      if (!controller.signal.aborted) setDisabled(false);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && sfaOchirilganmi(error)) setDisabled(true);
    });
    return () => controller.abort();
  }, [accountPage, disabled, crmYoqilgan]);
  return <div className="min-h-dvh bg-slate-50">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span className="font-black text-slate-900">Savdo agenti</span>
        <nav aria-label="Agent menyusi" className="flex flex-wrap gap-2">
          {disabled === false && crmYoqilgan && <Link to="/sfa/nuqtalar" className={sfaButton}>Savdo nuqtalari</Link>}
          {disabled === false && crmYoqilgan && <Link to="/sfa/bugun" className={sfaButton}>Bugungi marshrut</Link>}
          <Link to="/sfa/hisob" className={sfaButton}>Hisob</Link>
          <button type="button" className={sfaButton} onClick={() => void logout()}>Chiqish</button>
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-5xl px-4 py-5">{sahifaYopiq ? <ModulYoqilmagan modul="CRM" qaytishYoli="/sfa/hisob" /> : <Outlet context={setDisabled} />}</main>
  </div>;
}

export function SfaAgentAccount() {
  const profile = useAuthProfileStore((state) => state.profil);
  const changePassword = useAuthProfileStore((state) => state.parolniYangilash);
  const error = useAuthProfileStore((state) => state.xatolik);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaved(false);
    try {
      if (await changePassword({ oldPassword, newPassword })) {
        setOldPassword(""); setNewPassword(""); setSaved(true);
      }
    } finally { setSaving(false); }
  }

  return <section className="max-w-md space-y-4">
    <h1 className="text-2xl font-black">Hisob</h1>
    <p className="text-sm text-slate-600">{profile?.fullName || profile?.username}</p>
    <form onSubmit={(event) => void save(event)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold">Parolni almashtirish</h2>
      <SfaError message={error ?? ""} />
      {saved && <p role="status" className="text-sm text-emerald-700">Parol yangilandi.</p>}
      <SfaField label="Eski parol"><input type="password" autoComplete="current-password" required className={sfaInput} value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} /></SfaField>
      <SfaField label="Yangi parol"><input type="password" autoComplete="new-password" required className={sfaInput} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></SfaField>
      <button className={sfaPrimary} disabled={saving}>{saving ? "Saqlanmoqda…" : "Parolni saqlash"}</button>
    </form>
  </section>;
}
