import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export type UserRole = "admin" | "project_manager" | "procurement_officer" | "finance_officer" | "auditor";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  username: string;
  role: UserRole;
  department: string | null;
  avatarInitials: string | null;
  isActive: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("govcap_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetch(`${BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(u => { setUser(u); setLoading(false); })
      .catch(() => { setToken(null); localStorage.removeItem("govcap_token"); setLoading(false); });
  }, [token]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Login failed" }));
      throw new Error(err.error ?? "Login failed");
    }
    const { token: tok, user: u } = await res.json();
    localStorage.setItem("govcap_token", tok);
    setToken(tok);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    if (token) {
      fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    }
    localStorage.removeItem("govcap_token");
    setToken(null);
    setUser(null);
  }, [token]);

  const isRole = useCallback((...roles: UserRole[]) => {
    if (!user) return false;
    return roles.includes(user.role);
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, isRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrator",
  project_manager: "Project Manager",
  procurement_officer: "Procurement Officer",
  finance_officer: "Finance Officer",
  auditor: "Auditor",
};

export const ROLE_COLORS: Record<UserRole, string> = {
  admin: "bg-red-100 text-red-800",
  project_manager: "bg-blue-100 text-blue-800",
  procurement_officer: "bg-purple-100 text-purple-800",
  finance_officer: "bg-green-100 text-green-800",
  auditor: "bg-gray-100 text-gray-800",
};
