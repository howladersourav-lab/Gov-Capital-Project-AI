import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Layout from "@/components/Layout";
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
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});

function Router() {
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
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
