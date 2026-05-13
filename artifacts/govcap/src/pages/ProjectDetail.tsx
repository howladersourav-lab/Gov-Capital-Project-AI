import { useParams, Link } from "wouter";
import { useGetProject, useUpdateProject, useAdvanceProjectStage, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, ClipboardCheck, FileText, BarChart3, ScrollText, XCircle, Sparkles, MapPin, Building2, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, RiskBadge, FundingBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

const STAGES = ["intake", "approval", "tendering", "evaluation", "oversight", "closure"];
const STAGE_LABELS: Record<string, string> = { intake: "Intake", approval: "Approval", tendering: "Tendering", evaluation: "Evaluation", oversight: "Oversight", closure: "Closure" };
const NEXT_STAGES: Record<string, string> = { intake: "approval", approval: "tendering", tendering: "evaluation", evaluation: "oversight", oversight: "closure" };

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: project, isLoading } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const advanceStage = useAdvanceProjectStage();

  const handleAdvance = () => {
    if (!project) return;
    const next = NEXT_STAGES[project.stage];
    if (!next) return;
    advanceStage.mutate(
      { id: projectId, data: { nextStage: next } },
      {
        onSuccess: () => {
          toast({ title: "Stage advanced", description: `Project moved to ${STAGE_LABELS[next]}` });
          qc.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        },
        onError: () => toast({ title: "Error", description: "Failed to advance stage", variant: "destructive" }),
      }
    );
  };

  if (isLoading) return (
    <div className="max-w-5xl mx-auto space-y-5">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );

  if (!project) return (
    <div className="text-center py-20">
      <p className="text-muted-foreground">Project not found</p>
      <Link href="/projects"><Button variant="link" className="mt-2">Back to Projects</Button></Link>
    </div>
  );

  const currentStageIdx = STAGES.indexOf(project.stage);
  const nextStage = NEXT_STAGES[project.stage];

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Back */}
      <Link href="/projects">
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" data-testid="button-back-projects">
          <ArrowLeft className="w-4 h-4" />
          Projects
        </Button>
      </Link>

      {/* Header */}
      <Card>
        <CardContent className="pt-5 pb-5 px-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h1 className="text-xl font-bold text-foreground">{project.title}</h1>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                <StatusBadge status={project.status} />
                <FundingBadge source={project.fundingSource} />
                {project.riskLevel && <RiskBadge level={project.riskLevel} />}
              </div>
              {project.description && <p className="text-sm text-muted-foreground mb-3">{project.description}</p>}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Building2 className="w-3.5 h-3.5" />
                  <span className="truncate">{project.implementingAgency}</span>
                </div>
                {project.location && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5" />
                    <span className="truncate">{project.location}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-foreground font-semibold">
                  <DollarSign className="w-3.5 h-3.5 text-muted-foreground" />
                  {project.currency} {(Number(project.estimatedCost) / 1e6).toFixed(2)}M
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {nextStage && project.status !== "halted" && (
                <Button
                  data-testid="button-advance-stage"
                  onClick={handleAdvance}
                  disabled={advanceStage.isPending}
                  size="sm"
                  className="gap-2 whitespace-nowrap"
                >
                  Advance to {STAGE_LABELS[nextStage]}
                  <ChevronRight className="w-4 h-4" />
                </Button>
              )}
              <p className="text-xs text-muted-foreground text-right">
                Created {formatDistanceToNow(new Date(project.createdAt), { addSuffix: true })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lifecycle Progress */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Lifecycle Stage</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-1 overflow-x-auto pb-2">
            {STAGES.map((stage, idx) => {
              const done = idx < currentStageIdx;
              const current = idx === currentStageIdx;
              return (
                <div key={stage} className="flex items-center gap-1 flex-shrink-0">
                  <div className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    current ? "bg-primary text-primary-foreground" :
                    done ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" :
                    "bg-muted text-muted-foreground"
                  }`} data-testid={`stage-${stage}`}>
                    {STAGE_LABELS[stage]}
                  </div>
                  {idx < STAGES.length - 1 && (
                    <ChevronRight className={`w-3 h-3 flex-shrink-0 ${done || current ? "text-primary" : "text-muted-foreground/40"}`} />
                  )}
                </div>
              );
            })}
          </div>
          {project.completionPercent != null && (
            <div className="mt-3">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Overall Completion</span>
                <span className="font-medium">{Number(project.completionPercent).toFixed(0)}%</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${project.completionPercent}%` }} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Summary */}
      {project.aiSummary && (
        <AiDraftPanel content={project.aiSummary} label="AI Project Summary" />
      )}

      {/* Module Quick Links */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Project Modules</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { href: `/projects/${project.id}/approvals`, label: "Approvals", icon: ClipboardCheck, desc: "Dept. appraisal flows" },
            { href: `/projects/${project.id}/tenders`, label: "Tenders", icon: FileText, desc: "Procurement & award" },
            { href: `/projects/${project.id}/reviews`, label: "Reviews", icon: BarChart3, desc: "Periodic oversight" },
            { href: `/projects/${project.id}/reports`, label: "Reports", icon: ScrollText, desc: "Financing-agency outputs" },
            { href: `/projects/${project.id}/closure`, label: "Closure", icon: XCircle, desc: "PCR or halt notice" },
          ].map(({ href, label, icon: Icon, desc }) => (
            <Link key={href} href={href}>
              <Card data-testid={`link-module-${label.toLowerCase()}`} className="hover:shadow-md transition-shadow cursor-pointer group">
                <CardContent className="py-4 px-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                      <Icon className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {project.dprRef && (
        <Card>
          <CardContent className="py-3 px-5">
            <p className="text-xs text-muted-foreground">DPR Reference: <span className="font-medium text-foreground">{project.dprRef}</span></p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
