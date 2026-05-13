import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  FolderKanban,
  Shield,
  Settings,
  Database,
  Menu,
  X,
  ChevronRight,
  BarChart3,
  LogOut,
  ChevronDown,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth, ROLE_LABELS, ROLE_COLORS, type UserRole } from "@/contexts/AuthContext";
import { useSettings, THEME_CLASSES, type ColorTheme } from "@/contexts/SettingsContext";
import { useCurrency, CURRENCIES, type CurrencyCode } from "@/contexts/CurrencyContext";

const ALL_NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, menuKey: "dashboard" as const },
  { href: "/projects", label: "Projects", icon: FolderKanban, menuKey: "projects" as const },
  { href: "/audit", label: "Audit & Knowledge", icon: Shield, menuKey: "audit" as const },
  { href: "/master-data", label: "Master Data", icon: Database, menuKey: "masterData" as const },
  { href: "/settings", label: "Settings", icon: Settings, menuKey: "settings" as const },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { settings, canAccess } = useSettings();
  const { currency, setCurrency } = useCurrency();

  const theme = settings.branding.primaryColor as ColorTheme;
  const themeClass = THEME_CLASSES[theme] ?? THEME_CLASSES.default;

  const navItems = ALL_NAV.filter(item => canAccess(item.menuKey, user?.role as UserRole | null));

  const initials = user?.avatarInitials ?? user?.name?.split(" ").map(w => w[0]).join("").slice(0, 2) ?? "??";

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-200 lg:relative lg:translate-x-0",
          themeClass.sidebar,
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
          {settings.logoImage ? (
            <img src={settings.logoImage} alt="Logo" className="w-8 h-8 rounded-lg object-contain flex-shrink-0 bg-white/10 p-0.5" />
          ) : (
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", themeClass.accent)}>
              <BarChart3 className="w-4 h-4 text-white" />
            </div>
          )}
          <div>
            <p className="text-sm font-semibold text-white leading-tight">{settings.branding.appName}</p>
            <p className="text-xs text-white/50 leading-tight">{settings.branding.tagline}</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          <p className="px-3 py-1 text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Navigation</p>
          {navItems.map(({ href, label, icon: Icon, menuKey }) => {
            const active = href === "/" ? location === "/" : location.startsWith(href);
            return (
              <Link key={href} href={href}>
                <div
                  data-testid={`nav-${label.toLowerCase().replace(/\s+/g, "-")}`}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer transition-colors",
                    active
                      ? cn(themeClass.accent, "text-white")
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  )}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  {label}
                  {active && <ChevronRight className="w-3 h-3 ml-auto opacity-60" />}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* User info */}
        <div className="px-3 py-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-md">
            <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0", themeClass.accent)}>
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <p className="text-xs text-white/50 truncate">{user ? ROLE_LABELS[user.role as UserRole] : ""}</p>
            </div>
            <button onClick={logout} title="Sign out" className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors flex-shrink-0">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-white/25 px-3 mt-2">AI-Powered Platform v1.0</p>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-14 border-b border-border bg-card flex items-center px-4 gap-4 flex-shrink-0">
          <button
            data-testid="button-menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-1.5 rounded hover:bg-accent"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">
              {settings.branding.appName} — Government Capital-Projects Platform
            </p>
          </div>

          {/* Currency selector */}
          <div className="relative">
            <button
              onClick={() => { setCurrencyOpen(!currencyOpen); setUserMenuOpen(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-sm font-medium transition-colors"
            >
              <span className="text-base leading-none">{currency.symbol}</span>
              <span className="text-foreground">{currency.code}</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
            {currencyOpen && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-card border border-border rounded-xl shadow-lg z-50 py-1 overflow-hidden">
                <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Select Currency</p>
                {CURRENCIES.map(c => (
                  <button key={c.code} onClick={() => { setCurrency(c.code as CurrencyCode); setCurrencyOpen(false); }}
                    className={cn("w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted transition-colors text-left",
                      currency.code === c.code && "bg-primary/5 font-medium")}>
                    <span className="w-6 text-center font-semibold text-base">{c.symbol}</span>
                    <span className="flex-1 text-foreground">{c.code}</span>
                    <span className="text-xs text-muted-foreground truncate">{c.label}</span>
                    {currency.code === c.code && <span className="text-primary text-xs">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* AI badge */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            AI Active
          </div>

          {/* User menu */}
          <div className="relative">
            <button onClick={() => { setUserMenuOpen(!userMenuOpen); setCurrencyOpen(false); }}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted transition-colors">
              <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold", themeClass.accent)}>
                {initials}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-medium text-foreground leading-tight">{user?.name?.split(" ")[0]}</p>
                <p className="text-xs text-muted-foreground leading-tight">{user ? ROLE_LABELS[user.role as UserRole] : ""}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-64 bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold", themeClass.accent)}>
                      {initials}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{user?.name}</p>
                      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", user ? ROLE_COLORS[user.role as UserRole] : "")}>
                        {user ? ROLE_LABELS[user.role as UserRole] : ""}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="py-1">
                  <div className="px-4 py-2 text-xs text-muted-foreground">
                    <p><span className="font-medium">Email:</span> {user?.email}</p>
                    {user?.department && <p><span className="font-medium">Dept:</span> {user.department}</p>}
                  </div>
                  <button onClick={() => { logout(); setUserMenuOpen(false); }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Click-away for dropdowns */}
        {(currencyOpen || userMenuOpen) && (
          <div className="fixed inset-0 z-40" onClick={() => { setCurrencyOpen(false); setUserMenuOpen(false); }} />
        )}

        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
