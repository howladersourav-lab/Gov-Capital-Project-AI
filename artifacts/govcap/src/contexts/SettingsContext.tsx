import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import type { UserRole } from "./AuthContext";

export type ColorTheme = "default" | "emerald" | "violet" | "orange" | "rose";

export interface AppBranding {
  appName: string;
  tagline: string;
  primaryColor: ColorTheme;
  logoText: string;
}

export interface RoleMenuConfig {
  dashboard: UserRole[];
  projects: UserRole[];
  audit: UserRole[];
  masterData: UserRole[];
  settings: UserRole[];
}

export type CrudOp = "create" | "read" | "update" | "delete";

export interface CrudEntry {
  create: UserRole[];
  read: UserRole[];
  update: UserRole[];
  delete: UserRole[];
}

export interface RoleCrudConfig {
  projects: CrudEntry;
  approvals: CrudEntry;
  tenders: CrudEntry;
  bids: CrudEntry;
  reviews: CrudEntry;
}

export interface AppSettings {
  branding: AppBranding;
  roleMenuAccess: RoleMenuConfig;
  roleCrudAccess: RoleCrudConfig;
  defaultCurrency: string;
  logoImage: string | null;
}

const ALL: UserRole[] = ["admin", "project_manager", "procurement_officer", "finance_officer", "auditor"];
const NO_AUDITOR: UserRole[] = ["admin", "project_manager", "procurement_officer", "finance_officer"];

const DEFAULT_CRUD: RoleCrudConfig = {
  projects: {
    create: ["admin", "project_manager"],
    read: ALL,
    update: ["admin", "project_manager"],
    delete: ["admin"],
  },
  approvals: {
    create: ["admin", "finance_officer"],
    read: ALL,
    update: ["admin", "finance_officer"],
    delete: ["admin"],
  },
  tenders: {
    create: ["admin", "procurement_officer"],
    read: ALL,
    update: ["admin", "procurement_officer"],
    delete: ["admin"],
  },
  bids: {
    create: ["admin", "procurement_officer"],
    read: NO_AUDITOR,
    update: ["admin", "procurement_officer"],
    delete: ["admin"],
  },
  reviews: {
    create: ["admin", "project_manager", "finance_officer"],
    read: ALL,
    update: ["admin", "project_manager", "finance_officer"],
    delete: ["admin"],
  },
};

const DEFAULT_SETTINGS: AppSettings = {
  branding: {
    appName: "GovCap",
    tagline: "Capital Projects Platform",
    primaryColor: "default",
    logoText: "GC",
  },
  roleMenuAccess: {
    dashboard: ["admin", "project_manager", "procurement_officer", "finance_officer", "auditor"],
    projects: ["admin", "project_manager", "procurement_officer", "finance_officer"],
    audit: ["admin", "project_manager", "procurement_officer", "finance_officer", "auditor"],
    masterData: ["admin"],
    settings: ["admin"],
  },
  roleCrudAccess: DEFAULT_CRUD,
  defaultCurrency: "INR",
  logoImage: null,
};

export const THEME_CLASSES: Record<ColorTheme, { sidebar: string; accent: string; badge: string }> = {
  default: { sidebar: "bg-slate-900", accent: "bg-blue-600", badge: "bg-blue-100 text-blue-800" },
  emerald: { sidebar: "bg-emerald-900", accent: "bg-emerald-600", badge: "bg-emerald-100 text-emerald-800" },
  violet: { sidebar: "bg-violet-900", accent: "bg-violet-600", badge: "bg-violet-100 text-violet-800" },
  orange: { sidebar: "bg-orange-900", accent: "bg-orange-600", badge: "bg-orange-100 text-orange-800" },
  rose: { sidebar: "bg-rose-900", accent: "bg-rose-600", badge: "bg-rose-100 text-rose-800" },
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface SettingsContextValue {
  settings: AppSettings;
  loading: boolean;
  updateBranding: (b: Partial<AppBranding>) => Promise<void>;
  updateLogoImage: (dataUrl: string | null) => Promise<void>;
  updateRoleMenu: (r: Partial<RoleMenuConfig>) => Promise<void>;
  updateRoleCrud: (module: keyof RoleCrudConfig, op: CrudOp, roles: UserRole[]) => Promise<void>;
  updateSetting: (key: string, value: string) => Promise<void>;
  canAccess: (menu: keyof RoleMenuConfig, role: UserRole | null | undefined) => boolean;
  canCrud: (module: keyof RoleCrudConfig, op: CrudOp, role: UserRole | null | undefined) => boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/settings`)
      .then(r => r.ok ? r.json() : {})
      .then((raw: Record<string, string>) => {
        const merged = { ...DEFAULT_SETTINGS };
        if (raw.branding) {
          try { merged.branding = { ...DEFAULT_SETTINGS.branding, ...JSON.parse(raw.branding) }; } catch {}
        }
        if (raw.roleMenuAccess) {
          try { merged.roleMenuAccess = { ...DEFAULT_SETTINGS.roleMenuAccess, ...JSON.parse(raw.roleMenuAccess) }; } catch {}
        }
        if (raw.roleCrudAccess) {
          try {
            const parsed = JSON.parse(raw.roleCrudAccess);
            merged.roleCrudAccess = {
              projects: { ...DEFAULT_CRUD.projects, ...parsed.projects },
              approvals: { ...DEFAULT_CRUD.approvals, ...parsed.approvals },
              tenders: { ...DEFAULT_CRUD.tenders, ...parsed.tenders },
              bids: { ...DEFAULT_CRUD.bids, ...parsed.bids },
              reviews: { ...DEFAULT_CRUD.reviews, ...parsed.reviews },
            };
          } catch {}
        }
        if (raw.defaultCurrency) merged.defaultCurrency = raw.defaultCurrency;
        if (raw.logoImage) merged.logoImage = raw.logoImage === "null" ? null : raw.logoImage;
        setSettings(merged);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const updateBranding = useCallback(async (b: Partial<AppBranding>) => {
    const next = { ...settings.branding, ...b };
    await fetch(`${BASE}/api/settings/branding`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: JSON.stringify(next) }) });
    setSettings(s => ({ ...s, branding: next }));
  }, [settings]);

  const updateLogoImage = useCallback(async (dataUrl: string | null) => {
    await fetch(`${BASE}/api/settings/logoImage`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: dataUrl ?? "null" }) });
    setSettings(s => ({ ...s, logoImage: dataUrl }));
  }, []);

  const updateRoleMenu = useCallback(async (r: Partial<RoleMenuConfig>) => {
    const next = { ...settings.roleMenuAccess, ...r };
    await fetch(`${BASE}/api/settings/roleMenuAccess`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: JSON.stringify(next) }) });
    setSettings(s => ({ ...s, roleMenuAccess: next }));
  }, [settings]);

  const updateRoleCrud = useCallback(async (module: keyof RoleCrudConfig, op: CrudOp, roles: UserRole[]) => {
    const next: RoleCrudConfig = {
      ...settings.roleCrudAccess,
      [module]: { ...settings.roleCrudAccess[module], [op]: roles },
    };
    await fetch(`${BASE}/api/settings/roleCrudAccess`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: JSON.stringify(next) }) });
    setSettings(s => ({ ...s, roleCrudAccess: next }));
  }, [settings]);

  const updateSetting = useCallback(async (key: string, value: string) => {
    await fetch(`${BASE}/api/settings/${key}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value }) });
    setSettings(s => {
      if (key === "defaultCurrency") return { ...s, defaultCurrency: value };
      return s;
    });
  }, []);

  const canAccess = useCallback((menu: keyof RoleMenuConfig, role: UserRole | null | undefined) => {
    if (!role) return false;
    return settings.roleMenuAccess[menu]?.includes(role) ?? false;
  }, [settings]);

  const canCrud = useCallback((module: keyof RoleCrudConfig, op: CrudOp, role: UserRole | null | undefined) => {
    if (!role) return false;
    return settings.roleCrudAccess[module]?.[op]?.includes(role) ?? false;
  }, [settings]);

  return (
    <SettingsContext.Provider value={{ settings, loading, updateBranding, updateLogoImage, updateRoleMenu, updateRoleCrud, updateSetting, canAccess, canCrud }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be inside SettingsProvider");
  return ctx;
}
