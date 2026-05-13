import { useState } from "react";
import { useAuth, ROLE_LABELS, type UserRole } from "@/contexts/AuthContext";
import { BarChart3, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";

const DEMO_ACCOUNTS: { username: string; password: string; role: UserRole; name: string; hint: string }[] = [
  { username: "admin", password: "admin123", role: "admin", name: "System Administrator", hint: "Full access + Settings" },
  { username: "pm.kamara", password: "pm123", role: "project_manager", name: "Aisha Kamara", hint: "Projects & Oversight" },
  { username: "proc.obi", password: "proc123", role: "procurement_officer", name: "Engr. Chidi Obi", hint: "Tenders & Bids" },
  { username: "fin.sharma", password: "fin123", role: "finance_officer", name: "Ms. Priya Sharma", hint: "Approvals & Reports" },
  { username: "audit.asante", password: "audit123", role: "auditor", name: "Dr. Kwame Asante", hint: "Read-only Audit" },
];

const ROLE_COLOR: Record<UserRole, string> = {
  admin: "border-red-200 bg-red-50 hover:bg-red-100",
  project_manager: "border-blue-200 bg-blue-50 hover:bg-blue-100",
  procurement_officer: "border-purple-200 bg-purple-50 hover:bg-purple-100",
  finance_officer: "border-emerald-200 bg-emerald-50 hover:bg-emerald-100",
  auditor: "border-gray-200 bg-gray-50 hover:bg-gray-100",
};
const ROLE_BADGE: Record<UserRole, string> = {
  admin: "bg-red-100 text-red-700",
  project_manager: "bg-blue-100 text-blue-700",
  procurement_officer: "bg-purple-100 text-purple-700",
  finance_officer: "bg-emerald-100 text-emerald-700",
  auditor: "bg-gray-100 text-gray-700",
};

export default function Login() {
  const { login } = useAuth();
  const { settings } = useSettings();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username, password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  function quickLogin(acc: typeof DEMO_ACCOUNTS[number]) {
    setUsername(acc.username);
    setPassword(acc.password);
    setError(null);
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "radial-gradient(circle at 30% 30%, #3b82f6 0%, transparent 50%), radial-gradient(circle at 70% 70%, #8b5cf6 0%, transparent 50%)" }} />
        <div className="relative">
          <div className="flex items-center gap-3 mb-16">
            {settings.logoImage ? (
              <img src={settings.logoImage} alt="Logo" className="w-10 h-10 rounded-lg object-contain bg-white/10 p-1 flex-shrink-0" />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
            )}
            <div>
              <p className="text-white font-bold text-lg leading-tight">{settings.branding.appName}</p>
              <p className="text-slate-400 text-sm">{settings.branding.tagline}</p>
            </div>
          </div>
          <h1 className="text-4xl font-bold text-white mb-4 leading-tight">
            AI-Powered Government<br />Capital Projects Platform
          </h1>
          <p className="text-slate-400 text-lg mb-8">
            Complete lifecycle management from intake to closure — funding, tendering, oversight, and reporting.
          </p>
          <div className="grid grid-cols-2 gap-4">
            {[
              ["7 Lifecycle Stages", "Intake → Closure"],
              ["AI Drafting", "Auto-generate documents"],
              ["Multi-currency", "INR default"],
              ["Audit Trail", "Immutable log"],
            ].map(([title, sub]) => (
              <div key={title} className="bg-white/5 rounded-xl p-4 border border-white/10">
                <p className="text-white font-semibold text-sm">{title}</p>
                <p className="text-slate-400 text-xs mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-slate-500 text-xs relative">
          World Bank-Ready Reporting · OECD Procurement Standards · IFI Compliance
        </p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            {settings.logoImage ? (
              <img src={settings.logoImage} alt="Logo" className="w-8 h-8 rounded-lg object-contain bg-white/10 p-0.5 flex-shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                <BarChart3 className="w-4 h-4 text-white" />
              </div>
            )}
            <span className="text-white font-bold">{settings.branding.appName}</span>
          </div>

          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
              <p className="text-slate-500 text-sm mt-1">Access your GovCap workspace</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  required
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full px-3.5 py-2.5 pr-10 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition-colors flex items-center justify-center gap-2">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</> : "Sign In"}
              </button>
            </form>

            <div className="mt-8">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Demo Accounts — click to fill</p>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map(acc => (
                  <button key={acc.username} type="button" onClick={() => quickLogin(acc)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${ROLE_COLOR[acc.role]}`}>
                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-xs font-bold text-slate-700 flex-shrink-0 shadow-sm">
                      {acc.name.split(" ").map(w => w[0]).join("").slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{acc.name}</p>
                      <p className="text-xs text-slate-500">{acc.username} · {acc.hint}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${ROLE_BADGE[acc.role]}`}>
                      {ROLE_LABELS[acc.role].split(" ")[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
