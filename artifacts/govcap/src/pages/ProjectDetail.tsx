import { useState, useRef, useCallback } from "react";
import { useParams, Link } from "wouter";
import { useGetProject, useUpdateProject, useAdvanceProjectStage, getGetProjectQueryKey, useListProjectDocuments, getListProjectDocumentsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, ClipboardCheck, FileText, BarChart3, ScrollText, XCircle, Sparkles, MapPin, Building2, DollarSign, Upload, X, Loader2, Trash2, FolderOpen, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, RiskBadge, FundingBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { Input } from "@/components/ui/input";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface PendingFile { file: File; description: string; status: "pending" | "uploading" | "done" | "error" }

function MIME_ICON(mime: string) {
  if (mime.startsWith("image/")) return "🖼️";
  if (mime === "application/pdf") return "📄";
  if (mime.includes("spreadsheet") || mime.includes("excel")) return "📊";
  if (mime.includes("word") || mime.includes("document")) return "📝";
  return "📎";
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DocumentsSection({ projectId }: { projectId: number }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [dragOver, setDragOver] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: docs, isLoading } = useListProjectDocuments(projectId, {
    query: { queryKey: getListProjectDocumentsQueryKey(projectId) },
  });

  const addFiles = useCallback((files: FileList | null) => {
    if (!files) return;
    const toAdd: PendingFile[] = [];
    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        toast({ title: "File too large", description: `${file.name} exceeds 10 MB limit.`, variant: "destructive" });
        continue;
      }
      toAdd.push({ file, description: "", status: "pending" });
    }
    setPendingFiles(prev => [...prev, ...toAdd]);
  }, [toast]);

  const setDesc = (i: number, v: string) => setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, description: v } : f));
  const removeFile = (i: number) => setPendingFiles(prev => prev.filter((_, j) => j !== i));

  async function uploadAll() {
    setUploading(true);
    for (let i = 0; i < pendingFiles.length; i++) {
      if (pendingFiles[i].status !== "pending") continue;
      setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, status: "uploading" } : f));
      try {
        const content = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = e => resolve(e.target!.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(pendingFiles[i].file);
        });
        const res = await fetch(`${BASE}/api/projects/${projectId}/documents`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: pendingFiles[i].file.name, mimeType: pendingFiles[i].file.type || "application/octet-stream", sizeBytes: pendingFiles[i].file.size, content, description: pendingFiles[i].description || null }),
        });
        if (!res.ok) throw new Error();
        setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, status: "done" } : f));
      } catch {
        setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, status: "error" } : f));
      }
    }
    setUploading(false);
    qc.invalidateQueries({ queryKey: getListProjectDocumentsQueryKey(projectId) });
    toast({ title: "Documents uploaded", description: "Files attached and indexed in the Knowledge Base." });
    setTimeout(() => setPendingFiles([]), 1500);
  }

  async function deleteDoc(docId: number, filename: string) {
    await fetch(`${BASE}/api/projects/${projectId}/documents/${docId}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: getListProjectDocumentsQueryKey(projectId) });
    toast({ title: "Document removed", description: `"${filename}" has been deleted.` });
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
          <FolderOpen className="w-4 h-4" />
          Project Documents
          {docs && docs.length > 0 && <span className="ml-auto text-xs font-normal normal-case text-muted-foreground">{docs.length} file{docs.length !== 1 ? "s" : ""}</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Existing docs */}
        {isLoading ? (
          <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : docs && docs.length > 0 ? (
          <div className="space-y-1.5">
            {docs.map(doc => (
              <div key={doc.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-muted/20 group">
                <span className="text-lg flex-shrink-0">{MIME_ICON(doc.mimeType)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{doc.filename}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(doc.sizeBytes)} · {formatDistanceToNow(new Date(doc.uploadedAt), { addSuffix: true })}
                    {doc.description && ` · ${doc.description}`}
                  </p>
                </div>
                <button
                  onClick={() => deleteDoc(doc.id, doc.filename)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded hover:bg-red-50 hover:text-red-600 text-muted-foreground transition-all"
                  title="Remove document"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground text-center py-2">No documents attached yet.</p>
        )}

        {/* Pending files queue */}
        {pendingFiles.length > 0 && (
          <div className="space-y-1.5 border-t border-border pt-3">
            {pendingFiles.map((pf, i) => (
              <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg border border-dashed border-border bg-muted/30">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{pf.file.name} <span className="text-muted-foreground">({formatBytes(pf.file.size)})</span></p>
                  {pf.status === "pending" && (
                    <Input value={pf.description} onChange={e => setDesc(i, e.target.value)} placeholder="Description (optional)" className="mt-1 h-7 text-xs" />
                  )}
                </div>
                <div className="flex-shrink-0 mt-0.5">
                  {pf.status === "pending" && <button onClick={() => removeFile(i)} className="p-1 hover:text-red-600 text-muted-foreground"><X className="w-3.5 h-3.5" /></button>}
                  {pf.status === "uploading" && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
                  {pf.status === "done" && <span className="text-green-600 text-xs font-medium">✓ Done</span>}
                  {pf.status === "error" && <span className="text-red-600 text-xs font-medium">✗ Error</span>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Upload area */}
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/40 hover:bg-muted/30"} ${uploading ? "pointer-events-none opacity-60" : ""}`}
        >
          <Upload className="w-5 h-5 mx-auto mb-1.5 text-muted-foreground" />
          <p className="text-xs font-medium text-foreground">Drop files or click to attach</p>
          <p className="text-xs text-muted-foreground mt-0.5">PDF, DOCX, XLSX, images — max 10 MB · Auto-indexed in Knowledge Base</p>
          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={e => { addFiles(e.target.files); e.target.value = ""; }} />
        </div>

        {pendingFiles.some(f => f.status === "pending") && (
          <Button onClick={uploadAll} disabled={uploading} size="sm" className="w-full gap-2">
            {uploading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Uploading…</> : <><Upload className="w-3.5 h-3.5" />Upload {pendingFiles.filter(f => f.status === "pending").length} file{pendingFiles.filter(f => f.status === "pending").length !== 1 ? "s" : ""}</>}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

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

      {/* Documents */}
      <DocumentsSection projectId={projectId} />

      {/* Module Quick Links */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Project Modules</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { href: `/projects/${project.id}/approvals`, label: "Approvals", icon: ClipboardCheck, desc: "Dept. appraisal flows" },
            { href: `/projects/${project.id}/tenders`, label: "Tenders & NIT", icon: FileText, desc: "Draft, review & publish NIT" },
            { href: `/projects/${project.id}/tenders`, label: "Bid Evaluation & Award", icon: Scale, desc: "Register bids, rank & award vendor" },
            { href: `/projects/${project.id}/reviews`, label: "Reviews", icon: BarChart3, desc: "Periodic oversight" },
            { href: `/projects/${project.id}/reports`, label: "Reports", icon: ScrollText, desc: "Financing-agency outputs" },
            { href: `/projects/${project.id}/closure`, label: "Closure", icon: XCircle, desc: "PCR or halt notice" },
          ].map(({ href, label, icon: Icon, desc }) => (
            <Link key={label} href={href}>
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
