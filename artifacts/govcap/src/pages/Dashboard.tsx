import { Link } from "wouter";
import { useGetDashboardSummary, useGetPipelineByStage, useGetRecentActivity, useGetRiskHeatmap, useGetFundingBreakdown } from "@workspace/api-client-react";
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { FolderKanban, ClipboardCheck, FileText, AlertTriangle, TrendingUp, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RiskBadge, StatusBadge } from "@/components/StatusBadge";
import { formatDistanceToNow } from "date-fns";
import { useCurrency } from "@/contexts/CurrencyContext";

const STAGE_COLORS = ["#1e3a5f", "#2563eb", "#0d9488", "#7c3aed", "#d97706", "#dc2626"];
const FUNDING_COLORS = ["#1e3a5f", "#0d9488", "#1d4ed8", "#7c3aed", "#4338ca"];

function KpiCard({ label, value, icon: Icon, sublabel, href, loading }: { label: string; value: number | string; icon: React.ElementType; sublabel?: string; href?: string; loading?: boolean }) {
  const content = (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="pt-5 pb-4 px-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
            {loading ? (
              <Skeleton className="h-8 w-20 mt-1" />
            ) : (
              <p className="text-3xl font-bold text-foreground mt-1" data-testid={`kpi-${label.toLowerCase().replace(/\s+/g, "-")}`}>{value}</p>
            )}
            {sublabel && <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>}
          </div>
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Icon className="w-5 h-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
  if (href) return <Link href={href}>{content}</Link>;
  return content;
}

function StageLabel(stage: string) {
  const labels: Record<string, string> = { intake: "Intake", approval: "Approval", tendering: "Tendering", evaluation: "Evaluation", oversight: "Oversight", closure: "Closure" };
  return labels[stage] ?? stage;
}

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: pipeline, isLoading: loadingPipeline } = useGetPipelineByStage();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity({ limit: 15 });
  const { data: riskItems, isLoading: loadingRisk } = useGetRiskHeatmap();
  const { data: funding, isLoading: loadingFunding } = useGetFundingBreakdown();
  const { format: fmtCurrency, currency, fromUSD } = useCurrency();

  const pipelineData = (pipeline ?? []).map(p => ({ name: StageLabel(p.stage), count: p.count, value: p.totalValue }));
  const fundingData = (funding ?? []).filter(f => f.count > 0).map(f => ({ name: f.fundingSource.replace(/_/g, " "), value: f.count }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Portfolio Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Real-time overview of all capital projects across the portfolio</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Projects" value={summary?.totalProjects ?? 0} icon={FolderKanban} href="/projects" loading={loadingSummary} />
        <KpiCard label="Active Projects" value={summary?.activeProjects ?? 0} icon={TrendingUp} sublabel="Currently executing" loading={loadingSummary} />
        <KpiCard label="Pending Approvals" value={summary?.pendingApprovals ?? 0} icon={ClipboardCheck} sublabel="Awaiting review" loading={loadingSummary} />
        <KpiCard label="Open Tenders" value={summary?.openTenders ?? 0} icon={FileText} sublabel="Live on portal" loading={loadingSummary} />
      </div>

      {/* Portfolio Value */}
      {!loadingSummary && summary && (
        <Card>
          <CardContent className="pt-4 pb-4 px-5">
            <div className="flex flex-wrap gap-6">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Portfolio Value</p>
                <p className="text-2xl font-bold text-foreground">
                  {fmtCurrency(summary.totalPortfolioValue * 84.5)}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">≈ {currency.code === "USD" ? "" : `USD ${(summary.totalPortfolioValue / 1e6).toFixed(1)}M`}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                {Object.entries(summary.projectsByStatus).map(([status, count]) => (
                  <div key={status} className="flex items-center gap-2">
                    <StatusBadge status={status} />
                    <span className="text-sm font-semibold text-foreground">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline by Stage */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Pipeline by Lifecycle Stage</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingPipeline ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={pipelineData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6 }} />
                  <Bar dataKey="count" fill="#1e3a5f" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Funding Breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Projects by Funding Source</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingFunding ? (
              <Skeleton className="h-48 w-full" />
            ) : fundingData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No funding data yet</div>
            ) : (
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="60%" height={180}>
                  <PieChart>
                    <Pie data={fundingData} dataKey="value" cx="50%" cy="50%" outerRadius={70} innerRadius={35}>
                      {fundingData.map((_, i) => (
                        <Cell key={i} fill={FUNDING_COLORS[i % FUNDING_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2">
                  {fundingData.map((d, i) => (
                    <div key={d.name} className="flex items-center gap-2 text-xs">
                      <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: FUNDING_COLORS[i % FUNDING_COLORS.length] }} />
                      <span className="text-muted-foreground flex-1 capitalize">{d.name}</span>
                      <span className="font-semibold text-foreground">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Risk Heat-map */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Portfolio Risk Register
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingRisk ? (
              <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : (riskItems ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No active projects with risk data</p>
            ) : (
              <div className="space-y-2">
                {(riskItems ?? []).slice(0, 6).map(item => (
                  <Link key={item.projectId} href={`/projects/${item.projectId}`}>
                    <div data-testid={`risk-item-${item.projectId}`} className="flex items-center gap-3 py-2 px-3 rounded-md hover:bg-accent/50 cursor-pointer transition-colors">
                      <RiskBadge level={item.riskLevel} />
                      <span className="text-sm text-foreground flex-1 truncate">{item.projectTitle}</span>
                      <span className="text-xs text-muted-foreground">{item.completionPercent?.toFixed(0) ?? 0}%</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activity Feed */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingActivity ? (
              <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
            ) : (activity ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No activity yet</p>
            ) : (
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {(activity ?? []).map(entry => (
                  <div key={entry.id} data-testid={`activity-${entry.id}`} className="flex flex-col py-2 px-3 rounded-md hover:bg-accent/30 transition-colors border-l-2 border-transparent hover:border-primary">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-foreground truncate flex-1">{entry.description}</span>
                      <span className="text-xs text-muted-foreground flex-shrink-0">{formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground truncate">{entry.projectTitle}</span>
                      <span className="text-xs text-muted-foreground">&mdash;</span>
                      <span className="text-xs text-muted-foreground">{entry.actor}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
