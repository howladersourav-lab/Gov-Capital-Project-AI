import { useState } from "react";
import { useParams, Link } from "wouter";
import { useGetClosure, useGetProject, useCreateClosure, useUpdateClosure, getGetClosureQueryKey, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

const closureSchema = z.object({
  closureType: z.enum(["successful_completion", "halt_for_cause"]),
  haltTrigger: z.string().optional(),
  lessonsLearned: z.string().optional(),
});
type ClosureForm = z.infer<typeof closureSchema>;

export default function Closure() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: closure, isLoading, error } = useGetClosure(projectId, { query: { enabled: !!projectId, queryKey: getGetClosureQueryKey(projectId) } });
  const createClosure = useCreateClosure();
  const updateClosure = useUpdateClosure();

  const noClosureYet = !isLoading && !closure;

  const form = useForm<ClosureForm>({
    resolver: zodResolver(closureSchema),
    defaultValues: { closureType: "successful_completion" },
  });

  const watchType = form.watch("closureType");

  const onSubmit = (data: ClosureForm) => {
    createClosure.mutate(
      { projectId, data },
      {
        onSuccess: () => {
          toast({ title: "Closure initiated", description: "AI has drafted the PCR / Halt Notice." });
          qc.invalidateQueries({ queryKey: getGetClosureQueryKey(projectId) });
          setOpen(false);
          form.reset();
        },
        onError: () => toast({ title: "Error", description: "Failed to initiate closure", variant: "destructive" }),
      }
    );
  };

  const handleFinalise = () => {
    updateClosure.mutate(
      { projectId, data: { status: "finalised" } },
      {
        onSuccess: () => { toast({ title: "Closure finalised" }); qc.invalidateQueries({ queryKey: getGetClosureQueryKey(projectId) }); },
      }
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <Link href={`/projects/${projectId}`}>
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" data-testid="button-back-project">
          <ArrowLeft className="w-4 h-4" />
          {project?.title ?? "Project"}
        </Button>
      </Link>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Project Closure</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Successful completion or halt-for-cause with AI-drafted PCR</p>
        </div>
        {noClosureYet && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-initiate-closure">Initiate Closure</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Initiate Project Closure</DialogTitle></DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField control={form.control} name="closureType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Closure Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger data-testid="select-closure-type"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="successful_completion">Successful Completion</SelectItem>
                          <SelectItem value="halt_for_cause">Halt for Cause</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  {watchType === "halt_for_cause" && (
                    <FormField control={form.control} name="haltTrigger" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Halt Trigger</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value ?? ""}>
                          <FormControl><SelectTrigger data-testid="select-halt-trigger"><SelectValue placeholder="Select trigger" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="default">Default / Non-Performance</SelectItem>
                            <SelectItem value="force_majeure">Force Majeure</SelectItem>
                            <SelectItem value="fraud">Fraud / Corruption</SelectItem>
                            <SelectItem value="policy">Policy Change</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  )}
                  <FormField control={form.control} name="lessonsLearned" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lessons Learned</FormLabel>
                      <FormControl><Textarea data-testid="textarea-lessons-learned" rows={3} placeholder="Key lessons for future projects..." {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <div className="flex gap-3 pt-1">
                    <Button type="submit" disabled={createClosure.isPending} data-testid="button-confirm-closure" className="flex-1">
                      {createClosure.isPending ? "Initiating..." : "Initiate & Draft"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-60 w-full" /></div>
      ) : noClosureYet ? (
        <Card>
          <CardContent className="py-20 flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <XCircle className="w-8 h-8 text-muted-foreground/40" />
            </div>
            <p className="text-sm font-medium text-foreground">No closure record yet</p>
            <p className="text-sm text-muted-foreground mt-1 text-center max-w-sm">
              When the project reaches end-of-life, initiate closure as either successful completion or halt-for-cause.
            </p>
          </CardContent>
        </Card>
      ) : closure ? (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  {closure.closureType === "successful_completion" ? (
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-red-600" />
                  )}
                  <div>
                    <CardTitle className="text-base">
                      {closure.closureType === "successful_completion" ? "Successful Completion" : "Halt for Cause"}
                    </CardTitle>
                    {closure.haltTrigger && (
                      <p className="text-xs text-muted-foreground capitalize">{closure.haltTrigger.replace(/_/g, " ")}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={closure.status} />
                  {closure.status !== "finalised" && (
                    <Button size="sm" data-testid="button-finalise-closure" onClick={handleFinalise} disabled={updateClosure.isPending}>
                      Finalise
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {closure.lessonsLearned && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Lessons Learned</p>
                  <p className="text-sm">{closure.lessonsLearned}</p>
                </div>
              )}
              {closure.closedAt && (
                <p className="text-xs text-muted-foreground">Closed {formatDistanceToNow(new Date(closure.closedAt), { addSuffix: true })}</p>
              )}
            </CardContent>
          </Card>

          {closure.aiDraftPcr && (
            <AiDraftPanel
              content={closure.aiDraftPcr}
              label={closure.closureType === "halt_for_cause" ? "AI Draft — Halt Notification" : "AI Draft — Project Completion Report (PCR)"}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
