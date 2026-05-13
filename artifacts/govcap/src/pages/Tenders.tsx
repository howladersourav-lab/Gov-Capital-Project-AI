import { useState } from "react";
import { useParams, Link } from "wouter";
import { useListTenders, useGetProject, useCreateTender, useUpdateTender, getListTendersQueryKey, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, FileText, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

const tenderSchema = z.object({
  title: z.string().min(3),
  procurementMethod: z.string().min(1),
  estimatedValue: z.coerce.number().positive().optional(),
  currency: z.string().default("USD"),
  closingDate: z.string().optional(),
});
type TenderForm = z.infer<typeof tenderSchema>;

export default function Tenders() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: tenders, isLoading } = useListTenders(projectId);
  const createTender = useCreateTender();
  const updateTender = useUpdateTender();

  const form = useForm<TenderForm>({
    resolver: zodResolver(tenderSchema),
    defaultValues: { title: "", procurementMethod: "", currency: "USD" },
  });

  const onSubmit = (data: TenderForm) => {
    createTender.mutate(
      { projectId, data: { ...data, estimatedValue: data.estimatedValue } },
      {
        onSuccess: () => {
          toast({ title: "Tender created", description: "AI draft pack generated." });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
          setOpen(false);
          form.reset();
        },
        onError: () => toast({ title: "Error", description: "Failed to create tender", variant: "destructive" }),
      }
    );
  };

  const handlePublish = (tenderId: number) => {
    updateTender.mutate(
      { projectId, id: tenderId, data: { status: "published" } },
      {
        onSuccess: () => {
          toast({ title: "Tender published", description: "Tender is now live on the government portal." });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
        },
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
          <h1 className="text-xl font-bold text-foreground">Tenders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">AI-drafted procurement packages for this project</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-tender" className="gap-2">
              <Plus className="w-4 h-4" />
              New Tender
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Create Tender Package</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tender Title</FormLabel>
                    <FormControl><Input data-testid="input-tender-title" placeholder="e.g. Supply and Installation of Solar Panels" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="procurementMethod" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Procurement Method</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger data-testid="select-procurement-method"><SelectValue placeholder="Select method" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="open_national">Open National</SelectItem>
                        <SelectItem value="open_international">Open International</SelectItem>
                        <SelectItem value="limited">Limited</SelectItem>
                        <SelectItem value="direct">Direct</SelectItem>
                        <SelectItem value="framework">Framework</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="estimatedValue" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estimated Value</FormLabel>
                      <FormControl><Input data-testid="input-tender-value" type="number" placeholder="0" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="currency" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="USD">USD</SelectItem>
                          <SelectItem value="EUR">EUR</SelectItem>
                          <SelectItem value="GBP">GBP</SelectItem>
                          <SelectItem value="NGN">NGN</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="closingDate" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Closing Date</FormLabel>
                    <FormControl><Input data-testid="input-closing-date" type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="flex gap-3 pt-1">
                  <Button type="submit" disabled={createTender.isPending} data-testid="button-submit-tender" className="flex-1">
                    {createTender.isPending ? "Creating..." : "Create & Draft"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : (tenders ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center">
            <FileText className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No tenders yet. Create one to generate an AI draft pack.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {(tenders ?? []).map(tender => (
            <Card key={tender.id} data-testid={`card-tender-${tender.id}`}>
              <CardContent className="py-4 px-5">
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-foreground">{tender.title}</span>
                      <StatusBadge status={tender.status} />
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="capitalize">{tender.procurementMethod?.replace(/_/g, " ")}</span>
                      {tender.estimatedValue && <span>{tender.currency} {(Number(tender.estimatedValue) / 1e6).toFixed(2)}M</span>}
                      {tender.closingDate && <span>Closes: {new Date(tender.closingDate).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {tender.status === "draft" && (
                      <Button size="sm" variant="outline" data-testid={`button-publish-${tender.id}`} onClick={() => handlePublish(tender.id)} disabled={updateTender.isPending}>
                        Publish
                      </Button>
                    )}
                    <Link href={`/tenders/${tender.id}`}>
                      <Button size="sm" variant="ghost" data-testid={`button-view-tender-${tender.id}`} className="gap-1">
                        View
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
