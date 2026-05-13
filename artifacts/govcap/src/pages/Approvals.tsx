import { useState } from "react";
import { useParams, Link } from "wouter";
import { useListApprovals, useGetProject, useCreateApproval, useUpdateApproval, getListApprovalsQueryKey, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle, XCircle, MessageSquare, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

const DEPT_LABELS: Record<string, string> = { operations: "Operations", finance: "Finance", technical: "Technical" };

export default function Approvals() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [newDept, setNewDept] = useState("operations");
  const [openDialog, setOpenDialog] = useState(false);
  const [decision, setDecision] = useState<Record<number, { status: string; comments: string }>>({});

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: approvals, isLoading } = useListApprovals(projectId);
  const createApproval = useCreateApproval();
  const updateApproval = useUpdateApproval();

  const handleCreate = () => {
    createApproval.mutate(
      { projectId, data: { department: newDept } },
      {
        onSuccess: () => {
          toast({ title: "Approval flow initiated", description: `${DEPT_LABELS[newDept]} appraisal started with AI draft note.` });
          qc.invalidateQueries({ queryKey: getListApprovalsQueryKey(projectId) });
          setOpenDialog(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to initiate approval", variant: "destructive" }),
      }
    );
  };

  const handleDecision = (approvalId: number, status: string, comments: string) => {
    updateApproval.mutate(
      { projectId, id: approvalId, data: { status, comments, decision: status === "approved" ? "Approved" : "Rejected" } },
      {
        onSuccess: () => {
          toast({ title: `Approval ${status}`, description: "Decision recorded in the audit trail." });
          qc.invalidateQueries({ queryKey: getListApprovalsQueryKey(projectId) });
        },
        onError: () => toast({ title: "Error", description: "Failed to record decision", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <Link href={`/projects/${projectId}`}>
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" data-testid="button-back-project">
          <ArrowLeft className="w-4 h-4" />
          {project?.title ?? "Project"}
        </Button>
      </Link>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Multi-Departmental Approvals</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Parallel appraisal flows — Operations, Finance, Technical</p>
        </div>
        <Dialog open={openDialog} onOpenChange={setOpenDialog}>
          <DialogTrigger asChild>
            <Button data-testid="button-initiate-approval" className="gap-2">
              <Plus className="w-4 h-4" />
              Initiate Flow
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Initiate Approval Flow</DialogTitle></DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <p className="text-sm font-medium text-foreground mb-2">Department</p>
                <Select value={newDept} onValueChange={setNewDept}>
                  <SelectTrigger data-testid="select-department">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="operations">Operations</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="technical">Technical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">AI will draft an appraisal note for this department automatically.</p>
              <div className="flex gap-3">
                <Button onClick={handleCreate} disabled={createApproval.isPending} data-testid="button-confirm-initiate" className="flex-1">
                  {createApproval.isPending ? "Initiating..." : "Initiate"}
                </Button>
                <Button variant="outline" onClick={() => setOpenDialog(false)}>Cancel</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-lg" />)}</div>
      ) : (approvals ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center">
            <p className="text-sm text-muted-foreground">No approval flows initiated yet</p>
            <p className="text-xs text-muted-foreground mt-1">Initiate parallel flows for Operations, Finance, and Technical departments</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(approvals ?? []).map(approval => (
            <Card key={approval.id} data-testid={`card-approval-${approval.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{DEPT_LABELS[approval.department] ?? approval.department}</CardTitle>
                  <StatusBadge status={approval.status} />
                </div>
                {approval.assignedTo && <p className="text-xs text-muted-foreground">Assigned to: {approval.assignedTo}</p>}
              </CardHeader>
              <CardContent className="space-y-3">
                {approval.aiDraftNote && <AiDraftPanel content={approval.aiDraftNote} label="AI Appraisal Draft" />}

                {approval.appraisalNote && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">Appraisal Note</p>
                    <p className="text-sm text-foreground">{approval.appraisalNote}</p>
                  </div>
                )}

                {approval.comments && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                    <p>{approval.comments}</p>
                  </div>
                )}

                {approval.decision && (
                  <div className="flex items-center gap-2">
                    {approval.decision === "Approved" ? (
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600" />
                    )}
                    <span className="text-sm font-medium">{approval.decision}</span>
                    {approval.decidedAt && (
                      <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(approval.decidedAt), { addSuffix: true })}</span>
                    )}
                  </div>
                )}

                {approval.status !== "approved" && approval.status !== "rejected" && (
                  <div className="space-y-2 pt-1">
                    <Textarea
                      data-testid={`textarea-comments-${approval.id}`}
                      placeholder="Add reviewer comments..."
                      rows={2}
                      value={decision[approval.id]?.comments ?? ""}
                      onChange={e => setDecision(prev => ({ ...prev, [approval.id]: { ...prev[approval.id], comments: e.target.value, status: prev[approval.id]?.status ?? "" } }))}
                      className="text-sm"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1 bg-green-700 hover:bg-green-800"
                        data-testid={`button-approve-${approval.id}`}
                        onClick={() => handleDecision(approval.id, "approved", decision[approval.id]?.comments ?? "")}
                        disabled={updateApproval.isPending}
                      >
                        <CheckCircle className="w-3.5 h-3.5 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="flex-1"
                        data-testid={`button-reject-${approval.id}`}
                        onClick={() => handleDecision(approval.id, "rejected", decision[approval.id]?.comments ?? "")}
                        disabled={updateApproval.isPending}
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
