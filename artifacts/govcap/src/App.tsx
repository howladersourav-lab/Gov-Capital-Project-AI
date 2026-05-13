import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import Layout from "@/components/Layout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Projects from "@/pages/Projects";
import ProjectDetail from "@/pages/ProjectDetail";
import Approvals from "@/pages/Approvals";
import Tenders from "@/pages/Tenders";
import TenderDetail from "@/pages/TenderDetail";
import Reviews from "@/pages/Reviews";
import Reports from "@/pages/Reports";
import Closure from "@/pages/Closure";
import AuditLog from "@/pages/AuditLog";
import MasterData from "@/pages/MasterData";
import Settings from "@/pages/Settings";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center animate-pulse">
            <span className="text-primary-foreground text-xs font-bold">GC</span>
          </div>
          <p className="text-sm text-muted-foreground">Loading GovCap…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Login />;

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/projects" component={Projects} />
        <Route path="/projects/:id/approvals" component={Approvals} />
        <Route path="/projects/:id/tenders" component={Tenders} />
        <Route path="/projects/:id/reviews" component={Reviews} />
        <Route path="/projects/:id/reports" component={Reports} />
        <Route path="/projects/:id/closure" component={Closure} />
        <Route path="/projects/:id" component={ProjectDetail} />
        <Route path="/tenders/:tenderId" component={TenderDetail} />
        <Route path="/audit" component={AuditLog} />
        <Route path="/master-data" component={MasterData} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <CurrencyProvider>
          <AuthProvider>
            <TooltipProvider>
              <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                <AuthGate />
              </WouterRouter>
              <Toaster />
            </TooltipProvider>
          </AuthProvider>
        </CurrencyProvider>
      </SettingsProvider>
    </QueryClientProvider>
  );
}

export default App;
