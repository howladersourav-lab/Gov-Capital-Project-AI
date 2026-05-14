import { useState, useRef } from "react";
import { useSettings, type ColorTheme, type RoleMenuConfig, type RoleCrudConfig, type CrudOp, THEME_CLASSES } from "@/contexts/SettingsContext";
import { useAuth, ROLE_LABELS, type UserRole } from "@/contexts/AuthContext";
import { useCurrency, CURRENCIES, type CurrencyCode } from "@/contexts/CurrencyContext";
import { useCurrencies } from "@/hooks/use-currencies";
import { Check, Palette, Shield, Banknote, Building2, Lock, Upload, X, ImageIcon } from "lucide-react";

const ALL_ROLES: UserRole[] = ["admin", "project_manager", "procurement_officer", "finance_officer", "auditor"];

const MENUS: { key: keyof RoleMenuConfig; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "projects", label: "Projects" },
  { key: "audit", label: "Audit & Knowledge" },
  { key: "masterData", label: "Master Data" },
  { key: "settings", label: "Settings" },
];

const CRUD_MODULES: { key: keyof RoleCrudConfig; label: string }[] = [
  { key: "projects", label: "Projects" },
  { key: "approvals", label: "Approvals" },
  { key: "tenders", label: "Tenders" },
  { key: "bids", label: "Bids" },
  { key: "reviews", label: "Reviews" },
];

const CRUD_OPS: { key: CrudOp; label: string; color: string }[] = [
  { key: "create", label: "C", color: "bg-emerald-500" },
  { key: "read",   label: "R", color: "bg-blue-500" },
  { key: "update", label: "U", color: "bg-amber-500" },
  { key: "delete", label: "D", color: "bg-red-500" },
];

const ROLE_SHORT: Record<UserRole, string> = {
  admin: "Admin",
  project_manager: "PM",
  procurement_officer: "Proc",
  finance_officer: "Fin",
  auditor: "Audit",
};

const THEMES: { key: ColorTheme; label: string; preview: string }[] = [
  { key: "default", label: "Navy Blue", preview: "bg-slate-900" },
  { key: "emerald", label: "Emerald", preview: "bg-emerald-900" },
  { key: "violet", label: "Violet", preview: "bg-violet-900" },
  { key: "orange", label: "Amber", preview: "bg-orange-900" },
  { key: "rose", label: "Rose", preview: "bg-rose-900" },
];

const ACCENT: Record<ColorTheme, string> = {
  default: "bg-blue-600",
  emerald: "bg-emerald-500",
  violet: "bg-violet-500",
  orange: "bg-orange-500",
  rose: "bg-rose-500",
};

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className={`px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
      {children}
    </button>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-primary" />
        <h3 className="font-semibold text-foreground text-sm">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export default function Settings() {
  const { settings, updateBranding, updateLogoImage, updateRoleMenu, updateRoleCrud } = useSettings();
  const { setCurrency, currency } = useCurrency();
  const { isRole } = useAuth();
  const { currencies: mdCurrencies } = useCurrencies();
  const [tab, setTab] = useState<"branding" | "theme" | "roles" | "crud" | "currency">("branding");
  const [appName, setAppName] = useState(settings.branding.appName);
  const [tagline, setTagline] = useState(settings.branding.tagline);
  const [saved, setSaved] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isRole("admin")) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center text-muted-foreground">
          <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Access Restricted</p>
          <p className="text-sm">Only administrators can access Settings.</p>
        </div>
      </div>
    );
  }

  async function saveBranding() {
    await updateBranding({ appName, tagline });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    if (!file.type.startsWith("image/")) {
      setLogoError("Please select an image file (PNG, JPG, SVG, WebP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("Image must be under 2 MB.");
      return;
    }
    setLogoUploading(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      await updateLogoImage(dataUrl);
      setLogoUploading(false);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function removeLogo() {
    await updateLogoImage(null);
  }

  async function toggleRoleMenu(menu: keyof RoleMenuConfig, role: UserRole) {
    const current = settings.roleMenuAccess[menu] ?? [];
    const next = current.includes(role) ? current.filter(r => r !== role) : [...current, role];
    await updateRoleMenu({ [menu]: next });
  }

  async function toggleCrud(module: keyof RoleCrudConfig, op: CrudOp, role: UserRole) {
    const current = settings.roleCrudAccess[module][op] ?? [];
    const next = current.includes(role) ? current.filter(r => r !== role) : [...current, role];
    await updateRoleCrud(module, op, next);
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Platform Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Configure branding, themes, currency, and role-based access</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted p-1 rounded-xl w-fit flex-wrap">
        <TabBtn active={tab === "branding"} onClick={() => setTab("branding")}>Branding</TabBtn>
        <TabBtn active={tab === "theme"} onClick={() => setTab("theme")}>Color Theme</TabBtn>
        <TabBtn active={tab === "roles"} onClick={() => setTab("roles")}>Menu Access</TabBtn>
        <TabBtn active={tab === "crud"} onClick={() => setTab("crud")}>CRUD Permissions</TabBtn>
        <TabBtn active={tab === "currency"} onClick={() => setTab("currency")}>Currency</TabBtn>
      </div>

      {/* Branding */}
      {tab === "branding" && (
        <Section title="Application Branding" icon={Building2}>
          {/* Logo upload */}
          <div>
            <label className="text-xs text-muted-foreground mb-2 block font-medium">Brand Logo</label>
            <div className="flex items-start gap-4">
              {/* Current logo preview */}
              <div className="w-20 h-20 rounded-xl border-2 border-dashed border-border bg-muted/40 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {settings.logoImage ? (
                  <img src={settings.logoImage} alt="Logo" className="w-full h-full object-contain p-2" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <p className="text-xs text-muted-foreground">Upload your organisation's logo. It will appear in the sidebar and login screen. PNG, JPG, SVG, or WebP — max 2 MB.</p>
                <div className="flex gap-2 flex-wrap">
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoFile} />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={logoUploading}
                    className="flex items-center gap-2 px-3 py-1.5 border border-border rounded-lg text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50">
                    <Upload className="w-3.5 h-3.5" />
                    {logoUploading ? "Uploading…" : settings.logoImage ? "Replace Logo" : "Upload Logo"}
                  </button>
                  {settings.logoImage && (
                    <button
                      onClick={removeLogo}
                      className="flex items-center gap-2 px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 transition-colors">
                      <X className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
                {logoError && <p className="text-xs text-red-600">{logoError}</p>}
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4 grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Application Name</label>
              <input value={appName} onChange={e => setAppName(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Tagline / Subtitle</label>
              <input value={tagline} onChange={e => setTagline(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div className="p-4 bg-muted/50 rounded-lg border border-border">
            <p className="text-xs text-muted-foreground mb-2">Sidebar preview</p>
            <div className="flex items-center gap-2">
              {settings.logoImage ? (
                <img src={settings.logoImage} alt="Logo" className="w-8 h-8 rounded-lg object-contain bg-slate-800 p-0.5 flex-shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold flex-shrink-0">
                  {appName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-foreground">{appName || "GovCap"}</p>
                <p className="text-xs text-muted-foreground">{tagline || "Capital Projects Platform"}</p>
              </div>
            </div>
          </div>
          <button onClick={saveBranding}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
            {saved ? <><Check className="w-4 h-4" /> Saved!</> : "Save Name & Tagline"}
          </button>
        </Section>
      )}

      {/* Theme */}
      {tab === "theme" && (
        <Section title="Color Scheme" icon={Palette}>
          <p className="text-sm text-muted-foreground">Choose the platform's color theme. Changes apply to the sidebar and primary accents.</p>
          <div className="grid grid-cols-5 gap-3">
            {THEMES.map(t => (
              <button key={t.key} onClick={() => updateBranding({ primaryColor: t.key })}
                className={`relative p-4 rounded-xl border-2 transition-all ${settings.branding.primaryColor === t.key ? "border-primary shadow-md scale-105" : "border-border hover:border-muted-foreground"}`}>
                <div className={`w-full h-12 rounded-lg ${t.preview} mb-2`} />
                <div className={`w-full h-2 rounded-full ${ACCENT[t.key]}`} />
                <p className="text-xs font-medium text-center text-foreground mt-2">{t.label}</p>
                {settings.branding.primaryColor === t.key && (
                  <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                    <Check className="w-3 h-3 text-primary-foreground" />
                  </div>
                )}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {Object.entries(THEME_CLASSES).map(([key, cls]) => (
              <div key={key} className="flex items-center gap-2 p-3 bg-muted/40 rounded-lg border border-border">
                <div className={`w-4 h-4 rounded ${cls.accent}`} />
                <span className="text-xs text-foreground capitalize">{key === "default" ? "Navy Blue" : key}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Menu access */}
      {tab === "roles" && (
        <Section title="Role-Based Menu Access" icon={Shield}>
          <p className="text-sm text-muted-foreground mb-4">Control which roles can see each menu item. Admin always has full access.</p>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="text-left text-xs font-semibold text-muted-foreground pb-3 pr-4 min-w-32">Menu</th>
                  {ALL_ROLES.map(r => (
                    <th key={r} className="text-center text-xs font-semibold text-muted-foreground pb-3 px-2">
                      {ROLE_SHORT[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MENUS.map(menu => (
                  <tr key={menu.key} className="border-t border-border/50">
                    <td className="py-3 pr-4">
                      <span className="text-sm font-medium text-foreground">{menu.label}</span>
                    </td>
                    {ALL_ROLES.map(role => {
                      const locked = menu.key === "settings" && role === "admin";
                      const checked = settings.roleMenuAccess[menu.key]?.includes(role) ?? false;
                      return (
                        <td key={role} className="py-3 px-2 text-center">
                          <button
                            onClick={() => !locked && toggleRoleMenu(menu.key, role)}
                            disabled={locked}
                            title={locked ? "Admin always has settings access" : `Toggle ${ROLE_LABELS[role]} access to ${menu.label}`}
                            className={`w-6 h-6 rounded border-2 mx-auto flex items-center justify-center transition-colors ${checked ? "bg-primary border-primary" : "border-border hover:border-muted-foreground"} ${locked ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                            {checked && <Check className="w-3.5 h-3.5 text-primary-foreground" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-3 pt-2 text-xs text-muted-foreground border-t border-border">
            {ALL_ROLES.map(r => (
              <span key={r}><span className="font-semibold text-foreground">{ROLE_SHORT[r]}</span> = {ROLE_LABELS[r]}</span>
            ))}
          </div>
        </Section>
      )}

      {/* CRUD permissions */}
      {tab === "crud" && (
        <Section title="CRUD Operation Permissions" icon={Lock}>
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>Control create, read, update, and delete permissions per module per role. Admin always retains full access.</p>
            <div className="flex items-center gap-4 pt-1 flex-wrap">
              {CRUD_OPS.map(op => (
                <span key={op.key} className="flex items-center gap-1.5 text-xs">
                  <span className={`w-4 h-4 rounded text-white flex items-center justify-center text-[10px] font-bold ${op.color}`}>{op.label}</span>
                  <span className="font-medium text-foreground capitalize">{op.key}</span>
                </span>
              ))}
              <span className="flex items-center gap-1.5 text-xs">
                <span className="text-foreground">|</span>
              </span>
              {ALL_ROLES.map(r => (
                <span key={r} className="text-xs"><span className="font-semibold text-foreground">{ROLE_SHORT[r]}</span> = {ROLE_LABELS[r]}</span>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left font-semibold text-muted-foreground pb-2 pr-3 min-w-24">Module</th>
                  <th className="text-center font-semibold text-muted-foreground pb-2 px-1 w-8">Op</th>
                  {ALL_ROLES.map(r => (
                    <th key={r} className="text-center font-semibold text-muted-foreground pb-2 px-2">{ROLE_SHORT[r]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CRUD_MODULES.map((mod, modIdx) => (
                  CRUD_OPS.map((op, opIdx) => {
                    const isFirstOp = opIdx === 0;
                    const isLastOp = opIdx === CRUD_OPS.length - 1;
                    return (
                      <tr key={`${mod.key}-${op.key}`}
                        className={`${isFirstOp && modIdx > 0 ? "border-t-2 border-border" : isFirstOp ? "" : "border-t border-border/30"}`}>
                        {isFirstOp && (
                          <td className="pr-3 font-semibold text-foreground align-top pt-2.5" rowSpan={CRUD_OPS.length}>
                            {mod.label}
                          </td>
                        )}
                        <td className={`py-1.5 px-1 text-center ${isLastOp ? "pb-2.5" : ""}`}>
                          <span className={`inline-flex w-5 h-5 rounded items-center justify-center text-white font-bold text-[10px] ${op.color}`}>
                            {op.label}
                          </span>
                        </td>
                        {ALL_ROLES.map(role => {
                          const locked = role === "admin";
                          const checked = locked || (settings.roleCrudAccess[mod.key][op.key]?.includes(role) ?? false);
                          return (
                            <td key={role} className="py-1.5 px-2 text-center">
                              <button
                                onClick={() => !locked && toggleCrud(mod.key, op.key, role)}
                                disabled={locked}
                                title={locked ? "Admin always has full access" : `Toggle ${ROLE_LABELS[role]} ${op.key} on ${mod.label}`}
                                className={`w-5 h-5 rounded border mx-auto flex items-center justify-center transition-colors ${checked ? (locked ? "bg-muted-foreground/40 border-muted-foreground/40" : "bg-primary border-primary") : "border-border hover:border-muted-foreground"} ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                                {checked && <Check className="w-3 h-3 text-white" />}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Currency */}
      {tab === "currency" && (
        <Section title="Currency Settings" icon={Banknote}>
          <p className="text-sm text-muted-foreground">Select the default display currency. INR (Indian Rupee) is the platform default. Users can switch using the header selector.</p>
          <div className="grid grid-cols-2 gap-3">
            {mdCurrencies.map(mc => {
              const known = CURRENCIES.find(k => k.code === mc.code);
              const symbol = known?.symbol ?? mc.code.slice(0, 3);
              const label = mc.label && mc.label !== mc.code ? mc.label : (known?.label ?? mc.code);
              return (
                <button key={mc.code} onClick={() => setCurrency(mc.code as CurrencyCode)}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${currency.code === mc.code ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}>
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center text-lg font-bold text-foreground flex-shrink-0">
                    {symbol}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{mc.code} — {label}</p>
                    {known && <p className="text-xs text-muted-foreground">1 USD = {(known.rateToINR / 84.5).toFixed(4)} {mc.code}</p>}
                  </div>
                  {currency.code === mc.code && (
                    <Check className="w-4 h-4 text-primary ml-auto" />
                  )}
                </button>
              );
            })}
          </div>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-xs font-semibold text-amber-800 mb-1">Note on Exchange Rates</p>
            <p className="text-xs text-amber-700">Exchange rates shown are indicative. For official financial reporting, use rates from the Reserve Bank of India or your treasury office on the relevant transaction date.</p>
          </div>
        </Section>
      )}
    </div>
  );
}
