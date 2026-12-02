import SmartTable from "@/Components/common/smart-table/SmartTable";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Building2, Clock, LayoutGrid, Pencil, Plus, Power, PowerOff, Trash2, Users } from "lucide-react";
import LoadingState from "@/Components/common/LoadingState";
import TasdiqlashOynasi from "@/Components/common/TasdiqlashOynasi";
import { platformApi } from "@/api/platformApi";
import { getApiErrorMessage } from "@/api/sozlamalarApi";
import { useMaydonXatolari } from "@/hooks/useMaydonXatolari";
import type { XatoMaydonQoidasi } from "@/lib/maydonXatolari";
import type { PlatformKompaniya, PlatformKompaniyaYaratish } from "@/types/platform";
import KompaniyaModullari from "./KompaniyaModullari";
import { AdminModal, AmalTugmasi, Avatar, BoshHolat, Belgi, Maydon, MiniKarta, QidiruvMaydoni, SahifaSarlavhasi, ShakldaTugmalar, XatoXabari, asosiyTugmaKlass, inputKlass, jadvalKlass, tbodyKlass, tdKlass, theadKlass, thKlass, trKlass } from "./AdminUI";

const VAQT_ZONALARI = ["Asia/Tashkent", "Asia/Samarkand", "Asia/Almaty", "Asia/Bishkek", "Europe/Moscow", "UTC"];

function slugYasash(matn: string) {
  return matn
    .toLowerCase()
    .replace(/[ʻʼ'’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type FormaHolati = {
  name: string;
  slug: string;
  slugQolda: boolean;
  timezone: string;
  isActive: boolean;
  direktorYaratish: boolean;
  username: string;
  password: string;
  fullName: string;
};

const BOSH_FORMA: FormaHolati = {
  name: "",
  slug: "",
  slugQolda: false,
  timezone: "Asia/Tashkent",
  isActive: true,
  direktorYaratish: true,
  username: "",
  password: "",
  fullName: "",
};

// Server xatosi → forma maydoni (kalitlar — so'rov tanasidagi yo'llar). Masalan, 409 errors.user.username_exists → direktor logini.
const KOMPANIYA_QOIDALARI: Record<string, XatoMaydonQoidasi> = {
  // "name" kodi yolg'iz emas: u "username_exists" ichida ham bor (direktor logini xatosi nomga tushmasin).
  name: { maydonlar: ["name"], kodlar: ["workspace_name", "company_name"] },
  slug: { maydonlar: ["slug"], kodlar: ["slug"], sozlar: ["slug"] },
  timezone: { maydonlar: ["timezone"], kodlar: ["timezone"] },
  "director.username": { maydonlar: ["director.username", "username"], kodlar: ["username"], sozlar: ["login", "логин", "username"] },
  "director.password": { maydonlar: ["director.password", "password"], kodlar: ["password"], sozlar: ["parol", "пароль", "password"] },
  "director.fullName": { maydonlar: ["director.fullName", "fullName"] },
};

function KompaniyaModali({ tahrir, onYopish, onSaqlandi }: { tahrir: PlatformKompaniya | null; onYopish: () => void; onSaqlandi: () => void }) {
  const { t } = useTranslation("admin");
  const [forma, setForma] = useState<FormaHolati>(() =>
    tahrir ? { ...BOSH_FORMA, name: tahrir.name, slug: tahrir.slug, slugQolda: true, timezone: tahrir.timezone || "Asia/Tashkent", isActive: tahrir.isActive, direktorYaratish: false } : BOSH_FORMA
  );
  const [bajarilmoqda, setBajarilmoqda] = useState(false);
  const [xato, setXato] = useState("");
  const fx = useMaydonXatolari(KOMPANIYA_QOIDALARI);

  function ozgartirish<K extends keyof FormaHolati>(kalit: K, qiymat: FormaHolati[K]) {
    setForma((joriy) => ({ ...joriy, [kalit]: qiymat }));
  }

  async function yuborish(event: FormEvent) {
    event.preventDefault();
    setXato("");
    fx.ornat({});
    // Har bir xatoli maydon o'z joyida ko'rsatiladi (qoidalar va matnlar o'sha-o'sha).
    const xatolar: Record<string, string> = {};
    if (!forma.name.trim()) xatolar.name = t("kompaniyalar.xatolar.nomKerak");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(forma.slug)) xatolar.slug = t("kompaniyalar.xatolar.slugNotogri");
    const direktor = !tahrir && forma.direktorYaratish;
    if (direktor) {
      if (forma.username.trim().length < 3) xatolar["director.username"] = t("kompaniyalar.xatolar.loginKerak");
      if (forma.password.length < 6) xatolar["director.password"] = t("kompaniyalar.xatolar.parolQisqa");
    }
    if (Object.keys(xatolar).length) return fx.ornat(xatolar);
    setBajarilmoqda(true);
    try {
      if (tahrir) {
        await platformApi.kompaniyalar.yangilash(tahrir.id, { name: forma.name.trim(), slug: forma.slug, timezone: forma.timezone });
      } else {
        const body: PlatformKompaniyaYaratish = {
          name: forma.name.trim(),
          slug: forma.slug,
          timezone: forma.timezone,
          isActive: forma.isActive,
          ...(direktor ? { director: { username: forma.username.trim(), password: forma.password, ...(forma.fullName.trim() ? { fullName: forma.fullName.trim() } : {}) } } : {}),
        };
        await platformApi.kompaniyalar.yaratish(body);
      }
      onSaqlandi();
      onYopish();
    } catch (error) {
      // Masalan, 409 errors.user.username_exists: kompaniya ham yaratilmaydi.
      setXato(getApiErrorMessage(error));
      fx.serverdan(axios.isAxiosError(error) ? error.response?.data : undefined);
    } finally {
      setBajarilmoqda(false);
    }
  }

  return (
    <AdminModal sarlavha={t(tahrir ? "kompaniyalar.tahrirlash" : "kompaniyalar.yangi")} onYopish={onYopish} kenglik="max-w-xl" ikonka={<Building2 size={20} />}>
      <form onSubmit={(event) => void yuborish(event)} className="space-y-4">
        <Maydon nom={t("kompaniyalar.nomi")} xato={fx.xato("name")}>
          <input
            autoFocus
            value={forma.name}
            onChange={(event) => {
              const nom = event.target.value;
              fx.tozala("name");
              if (!forma.slugQolda) fx.tozala("slug");
              setForma((joriy) => ({ ...joriy, name: nom, slug: joriy.slugQolda ? joriy.slug : slugYasash(nom) }));
            }}
            placeholder={t("kompaniyalar.nomiPlaceholder")}
            className={inputKlass}
          />
        </Maydon>
        <div className="grid gap-4 sm:grid-cols-2">
          <Maydon nom="Slug" izoh={t("kompaniyalar.slugIzoh")} xato={fx.xato("slug")}>
            <input
              value={forma.slug}
              onChange={(event) => {
                fx.tozala("slug");
                setForma((joriy) => ({ ...joriy, slug: slugYasash(event.target.value), slugQolda: true }));
              }}
              placeholder="my-company"
              className={inputKlass}
            />
          </Maydon>
          <Maydon nom={t("kompaniyalar.vaqtZonasi")} xato={fx.xato("timezone")}>
            <select
              value={forma.timezone}
              onChange={(event) => {
                fx.tozala("timezone");
                ozgartirish("timezone", event.target.value);
              }}
              className={inputKlass}
            >
              {[...new Set([forma.timezone, ...VAQT_ZONALARI])].map((zona) => (
                <option key={zona} value={zona}>
                  {zona}
                </option>
              ))}
            </select>
          </Maydon>
        </div>

        {!tahrir && (
          <>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-orange-200">
              <input type="checkbox" checked={forma.isActive} onChange={(event) => ozgartirish("isActive", event.target.checked)} className="h-4 w-4 accent-orange-500" />
              {t("kompaniyalar.faolBoshlash")}
            </label>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-black text-slate-800">
                <input
                  type="checkbox"
                  checked={forma.direktorYaratish}
                  onChange={(event) => {
                    fx.tozala("director");
                    ozgartirish("direktorYaratish", event.target.checked);
                  }}
                  className="h-4 w-4 accent-orange-500"
                />
                {t("kompaniyalar.direktorYaratish")}
              </label>
              <p className="mt-1 pl-7 text-xs font-medium text-slate-400">{t("kompaniyalar.direktorIzoh")}</p>
              {forma.direktorYaratish && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Maydon nom={t("kompaniyalar.login")} xato={fx.xato("director.username")}>
                    <input
                      value={forma.username}
                      onChange={(event) => {
                        fx.tozala("director.username");
                        ozgartirish("username", event.target.value.replace(/\s/g, ""));
                      }}
                      autoComplete="off"
                      className={inputKlass}
                    />
                  </Maydon>
                  <Maydon nom={t("kompaniyalar.parol")} izoh={t("kompaniyalar.parolIzoh")} xato={fx.xato("director.password")}>
                    <input
                      type="password"
                      value={forma.password}
                      onChange={(event) => {
                        fx.tozala("director.password");
                        ozgartirish("password", event.target.value);
                      }}
                      autoComplete="new-password"
                      className={inputKlass}
                    />
                  </Maydon>
                  <div className="sm:col-span-2">
                    <Maydon nom={t("kompaniyalar.toliqIsm")} xato={fx.xato("director.fullName")}>
                      <input
                        value={forma.fullName}
                        onChange={(event) => {
                          fx.tozala("director.fullName");
                          ozgartirish("fullName", event.target.value);
                        }}
                        className={inputKlass}
                      />
                    </Maydon>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {(fx.tepadagi || (fx.bor ? "" : xato)) && <XatoXabari matn={fx.tepadagi || xato} />}
        <ShakldaTugmalar ortga={{ matn: t("common.bekor"), onClick: onYopish }} bajarilmoqda={bajarilmoqda} saqlashMatni={t(tahrir ? "common.saqlash" : "kompaniyalar.yaratish")} />
      </form>
    </AdminModal>
  );
}

export default function AdminKompaniyalar() {
  const { t } = useTranslation("admin");
  const [royxat, setRoyxat] = useState<PlatformKompaniya[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xatolik, setXatolik] = useState("");
  const [qidiruv, setQidiruv] = useState("");
  const [modal, setModal] = useState<{ tahrir: PlatformKompaniya | null } | null>(null);
  const [holatTasdiq, setHolatTasdiq] = useState<PlatformKompaniya | null>(null);
  const [ochirishTasdiq, setOchirishTasdiq] = useState<PlatformKompaniya | null>(null);
  const [modullarOynasi, setModullarOynasi] = useState<PlatformKompaniya | null>(null);

  const yuklash = useCallback(async () => {
    setYuklanmoqda(true);
    setXatolik("");
    try {
      setRoyxat(await platformApi.kompaniyalar.royxat());
    } catch (error) {
      setXatolik(getApiErrorMessage(error));
    } finally {
      setYuklanmoqda(false);
    }
  }, []);

  useEffect(() => {
    void yuklash();
  }, [yuklash]);

  const korinadigan = useMemo(() => {
    const soz = qidiruv.trim().toLowerCase();
    return soz ? royxat.filter((item) => `${item.name} ${item.slug}`.toLowerCase().includes(soz)) : royxat;
  }, [qidiruv, royxat]);

  async function holatniOzgartirish(kompaniya: PlatformKompaniya) {
    try {
      await platformApi.kompaniyalar.holat(kompaniya.id, !kompaniya.isActive);
      return true;
    } catch {
      return false;
    } finally {
      await yuklash();
    }
  }

  async function ochirish(kompaniya: PlatformKompaniya) {
    try {
      await platformApi.kompaniyalar.ochirish(kompaniya.id);
      return true;
    } catch {
      return false;
    } finally {
      await yuklash();
    }
  }

  return (
    <div className="space-y-6">
      <SahifaSarlavhasi
        eyebrow={t("eyebrow")}
        sarlavha={t("kompaniyalar.title")}
        tavsif={t("kompaniyalar.subtitle")}
        ikonka={<Building2 size={26} />}
        amallar={
          <button type="button" onClick={() => setModal({ tahrir: null })} className={asosiyTugmaKlass}>
            <Plus size={17} /> {t("kompaniyalar.yangi")}
          </button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <QidiruvMaydoni qiymat={qidiruv} onOzgarish={setQidiruv} placeholder={t("kompaniyalar.qidiruv")} className="lg:max-w-md" />
        <div className="flex flex-wrap gap-2">
          <MiniKarta nom={t("common.jami")} qiymat={royxat.length} />
          <MiniKarta nom={t("common.faol")} qiymat={royxat.filter((item) => item.isActive).length} ohang="emerald" />
          <MiniKarta nom={t("common.nofaol")} qiymat={royxat.filter((item) => !item.isActive).length} ohang="slate" />
        </div>
      </div>

      {xatolik && <XatoXabari matn={xatolik} />}

      {yuklanmoqda && royxat.length === 0 ? (
        <LoadingState matn={t("common.yuklanmoqda")} ikonka={<Building2 size={24} />} />
      ) : korinadigan.length === 0 ? (
        <BoshHolat matn={t("kompaniyalar.bosh")} />
      ) : (
        <div className={jadvalKlass}>
          <div className="overflow-x-auto">
            <SmartTable tableId="Admin/Kompaniyalar/table-1" replaceColumnControls><table className="w-full min-w-[760px]">
              <thead className={theadKlass}>
                <tr>
                  <th data-column-id="h1" className={thKlass}>{t("kompaniyalar.nomi")}</th>
                  <th data-column-id="h2" className={thKlass}>{t("kompaniyalar.vaqtZonasi")}</th>
                  <th data-column-id="h3" className={thKlass}>{t("common.holati")}</th>
                  <th data-column-id="h4" className={thKlass}>{t("common.yaratilgan")}</th>
                  <th data-column-id="h5" className="w-64 px-5 py-4" />
                </tr>
              </thead>
              <tbody className={tbodyKlass}>
                {korinadigan.map((kompaniya) => (
                  <tr key={kompaniya.id} className={trKlass}>
                    <td className={tdKlass}>
                      <div className="flex items-center gap-3">
                        <Avatar nom={kompaniya.name} />
                        <div className="min-w-0">
                          <p className="truncate font-black text-slate-900">{kompaniya.name}</p>
                          <p className="mt-0.5 truncate font-mono text-xs text-slate-400">{kompaniya.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className={tdKlass}>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200/70">
                        <Clock size={13} className="text-slate-400" /> {kompaniya.timezone || "—"}
                      </span>
                    </td>
                    <td className={tdKlass}>{kompaniya.isActive ? <Belgi rang="yashil">{t("common.faol")}</Belgi> : <Belgi rang="kulrang">{t("common.nofaol")}</Belgi>}</td>
                    <td className={tdKlass}>{kompaniya.createdAt ? new Date(kompaniya.createdAt).toLocaleDateString("uz-UZ") : "—"}</td>
                    <td className={`${tdKlass} text-right`}>
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/admin/foydalanuvchilar?workspaceId=${kompaniya.id}`}
                          title={t("kompaniyalar.foydalanuvchilar")}
                          aria-label={t("kompaniyalar.foydalanuvchilar")}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-orange-50 hover:text-orange-600"
                        >
                          <Users size={16} />
                        </Link>
                        <AmalTugmasi matn={t("kompaniyalar.modullar.tugma")} ikonka={<LayoutGrid size={16} />} onClick={() => setModullarOynasi(kompaniya)} />
                        <AmalTugmasi matn={t("common.tahrirlash")} ikonka={<Pencil size={16} />} onClick={() => setModal({ tahrir: kompaniya })} />
                        <AmalTugmasi
                          matn={t(kompaniya.isActive ? "kompaniyalar.ochirib" : "kompaniyalar.yoqish")}
                          ikonka={kompaniya.isActive ? <PowerOff size={16} /> : <Power size={16} />}
                          ohang={kompaniya.isActive ? "sariq" : "yashil"}
                          onClick={() => setHolatTasdiq(kompaniya)}
                        />
                        <AmalTugmasi matn={t("common.ochirish")} ikonka={<Trash2 size={16} />} ohang="qizil" onClick={() => setOchirishTasdiq(kompaniya)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></SmartTable>
          </div>
          <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs font-semibold text-slate-400">{t("common.natija", { count: korinadigan.length })}</div>
        </div>
      )}

      {modullarOynasi && <KompaniyaModullari kompaniya={modullarOynasi} onYopish={() => setModullarOynasi(null)} />}

      {modal && <KompaniyaModali tahrir={modal.tahrir} onYopish={() => setModal(null)} onSaqlandi={() => void yuklash()} />}

      {holatTasdiq && (
        <TasdiqlashOynasi
          ikonka={holatTasdiq.isActive ? <PowerOff size={24} /> : <Power size={24} />}
          ohang={holatTasdiq.isActive ? "sariq" : "yashil"}
          sarlavha={t(holatTasdiq.isActive ? "kompaniyalar.ochirishSarlavha" : "kompaniyalar.yoqishSarlavha")}
          nom={holatTasdiq.name}
          tavsif={t(holatTasdiq.isActive ? "kompaniyalar.ochirishTavsif" : "kompaniyalar.yoqishTavsif")}
          ortgaMatni={t("common.bekor")}
          tasdiqMatni={t("common.ha")}
          jarayonMatni={t("common.bajarilmoqda")}
          onTasdiq={() => holatniOzgartirish(holatTasdiq)}
          onYopish={() => setHolatTasdiq(null)}
        />
      )}

      {ochirishTasdiq && (
        <TasdiqlashOynasi
          ikonka={<Trash2 size={24} />}
          sarlavha={t("kompaniyalar.ochirishSarlavhaButunlay")}
          nom={ochirishTasdiq.name}
          tavsif={t("kompaniyalar.ochirishButunlayTavsif")}
          ortgaMatni={t("common.bekor")}
          tasdiqMatni={t("common.ochirish")}
          jarayonMatni={t("common.bajarilmoqda")}
          onTasdiq={() => ochirish(ochirishTasdiq)}
          onYopish={() => setOchirishTasdiq(null)}
        />
      )}
    </div>
  );
}
