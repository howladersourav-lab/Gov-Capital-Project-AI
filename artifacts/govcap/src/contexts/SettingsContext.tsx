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

export interface AppSettings {
  branding: AppBranding;
  roleMenuAccess: RoleMenuConfig;
  defaultCurrency: string;
}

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
  defaultCurrency: "INR",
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
  updateRoleMenu: (r: Partial<RoleMenuConfig>) => Promise<void>;
  updateSetting: (key: string, value: string) => Promise<void>;
  canAccess: (menu: keyof RoleMenuConfig, role: UserRole | null | undefined) => boolean;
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
        if (raw.defaultCurrency) merged.defaultCurrency = raw.defaultCurrency;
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

  const updateRoleMenu = useCallback(async (r: Partial<RoleMenuConfig>) => {
    const next = { ...settings.roleMenuAccess, ...r };
    await fetch(`${BASE}/api/settings/roleMenuAccess`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: JSON.stringify(next) }) });
    setSettings(s => ({ ...s, roleMenuAccess: next }));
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

  return (
    <SettingsContext.Provider value={{ settings, loading, updateBranding, updateRoleMenu, updateSetting, canAccess }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be inside SettingsProvider");
  return ctx;
}
