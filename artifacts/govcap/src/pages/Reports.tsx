import { useState } from "react";
import { useParams, Link } from "wouter";
import { useListReports, useGetProject, useCreateReport, useUpdateReport, getListReportsQueryKey, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, ScrollText, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

const reportSchema = z.object({
  reportType: z.string().min(1),
  title: z.string().min(3),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
  financierRef: z.string().optional(),
  narrative: z.string().optional(),
});
type ReportForm = z.infer<typeof reportSchema>;

const REPORT_TYPE_LABELS: Record<string, string> = {
  world_bank_isr: "World Bank ISR",
  results_framework: "Results Framework",
  procurement_progress: "Procurement Progress",
  safeguards: "Safeguards & ESG",
  donor: "Donor Report",
};

export default function Reports() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: reports, isLoading } = useListReports(projectId);
  const createReport = useCreateReport();
  const updateReport = useUpdateReport();

  const form = useForm<ReportForm>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reportType: "world_bank_isr", title: "" },
  });

  const onSubmit = (data: ReportForm) => {
    createReport.mutate(
      { projectId, data },
      {
        onSuccess: () => {
          toast({ title: "Report created", description: "AI narrative draft generated." });
          qc.invalidateQueries({ queryKey: getListReportsQueryKey(projectId) });
          setOpen(false);
          form.reset();
        },
        onError: () => toast({ title: "Error", description: "Failed to create report", variant: "destructive" }),
      }
    );
  };

  const handleSubmit = (reportId: number) => {
    updateReport.mutate(
      { projectId, id: reportId, data: { status: "submitted" } },
      {
        onSuccess: () => { toast({ title: "Report submitted to financier" }); qc.invalidateQueries({ queryKey: getListReportsQueryKey(projectId) }); },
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
          <h1 className="text-xl font-bold text-foreground">Financing-Agency Reports</h1>
          <p className="text-sm text-muted-foreground mt-0.5">World Bank ISR, Results Framework, Procurement, Safeguards</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-report" className="gap-2"><Plus className="w-4 h-4" />New Report</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Create Financing-Agency Report</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="reportType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Report Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger data-testid="select-report-type"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="world_bank_isr">World Bank ISR</SelectItem>
                        <SelectItem value="results_framework">Results Framework</SelectItem>
                        <SelectItem value="procurement_progress">Procurement Progress</SelectItem>
                        <SelectItem value="safeguards">Safeguards & ESG</SelectItem>
                        <SelectItem value="donor">Donor Report</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Report Title</FormLabel>
                    <FormControl><Input data-testid="input-report-title" placeholder="e.g. Q2 2026 Implementation Status Report" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="periodStart" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Period Start</FormLabel>
                      <FormControl><Input data-testid="input-period-start" type="date" {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="periodEnd" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Period End</FormLabel>
                      <FormControl><Input data-testid="input-period-end" type="date" {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="financierRef" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Financier Reference</FormLabel>
                    <FormControl><Input data-testid="input-financier-ref" placeholder="e.g. P-NG-1234" {...field} /></FormControl>
                  </FormItem>
                )} />
                <div className="flex gap-3 pt-1">
                  <Button type="submit" disabled={createReport.isPending} data-testid="button-submit-report-form" className="flex-1">
                    {createReport.isPending ? "Creating..." : "Create & Draft Narrative"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}</div>
      ) : (reports ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center">
            <ScrollText className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No reports yet. Generate AI-drafted World Bank ISR and other financier reports.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {(reports ?? []).map(report => (
            <Card key={report.id} data-testid={`card-report-${report.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <CardTitle className="text-base">{report.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {REPORT_TYPE_LABELS[report.reportType] ?? report.reportType}
                      {report.periodStart && report.periodEnd && ` — ${report.periodStart} to ${report.periodEnd}`}
                      {report.financierRef && ` (${report.financierRef})`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={report.status} />
                    {report.status === "finalised" && (
                      <Button size="sm" variant="outline" className="gap-1" data-testid={`button-submit-report-${report.id}`} onClick={() => handleSubmit(report.id)} disabled={updateReport.isPending}>
                        <Send className="w-3.5 h-3.5" />
                        Submit
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {report.narrative && <div><p className="text-xs font-medium text-muted-foreground mb-1">Narrative</p><p className="text-sm">{report.narrative}</p></div>}
                {report.aiDraftNarrative && <AiDraftPanel content={report.aiDraftNarrative} label={`AI Draft — ${REPORT_TYPE_LABELS[report.reportType] ?? "Report"}`} />}
                <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
