import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, reportsTable, auditLogsTable } from "@workspace/db";
import {
  CreateReportBody,
  CreateReportParams,
  UpdateReportBody,
  UpdateReportParams,
  GetReportParams,
  GetReportResponse,
  ListReportsParams,
  ListReportsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects/:projectId/reports", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const reports = await db.select().from(reportsTable).where(eq(reportsTable.projectId, projectId)).orderBy(reportsTable.createdAt);
  res.json(ListReportsResponse.parse(reports));
});

router.post("/projects/:projectId/reports", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = CreateReportBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const aiNarratives: Record<string, string> = {
    world_bank_isr: "AI DRAFT — IMPLEMENTATION STATUS AND RESULTS (ISR)\n\nProject Development Objective: On track. PDO-level indicators trending positively.\n\nOverall Implementation Progress: Moderately Satisfactory. Procurement activities progressing with some delays in contract management.\n\nKey Risks: Fiduciary risk remains moderate. Environmental and social safeguards compliance is satisfactory.\n\nDisbursement: Cumulative disbursement on track against revised disbursement projections.\n\nNote: AI-generated draft. Must be reviewed by TTL before submission to World Bank Client Connection.",
    results_framework: "AI DRAFT — RESULTS FRAMEWORK UPDATE\n\nIndicators performance summary:\n- Output indicators: 7 of 9 on track\n- Outcome indicators: 3 of 4 on track\n- PDO indicators: 2 of 2 on track\n\nBaselines and targets verified against project appraisal document.\n\nNote: AI-generated draft requiring data verification.",
    procurement_progress: "AI DRAFT — PROCUREMENT PROGRESS REPORT\n\nContracts Awarded: Progress consistent with procurement plan. No significant deviations.\n\nProcurement Complaints: None pending.\n\nFairness Assessment: Evaluation procedures followed. Audit trail complete.\n\nNote: AI-generated draft. Legal review required.",
    safeguards: "AI DRAFT — SAFEGUARDS AND ESG MONITORING REPORT\n\nEnvironmental: No Category A impacts triggered. Site monitoring ongoing.\n\nSocial: Grievance redress mechanism active. Community consultations completed.\n\nFiduciary: Internal controls adequate. No audit findings outstanding.\n\nNote: AI-generated draft requiring field verification.",
    donor: "AI DRAFT — DONOR PROGRESS REPORT\n\nProject implementation progressing according to agreed workplan. Financial utilisation tracking per approved budget. No material deviations from approved project scope.\n\nNote: AI-generated draft. Development partner review required.",
  };
  const reportInsert = {
    projectId,
    reportType: parsed.data.reportType,
    title: parsed.data.title,
    periodStart: parsed.data.periodStart ?? null,
    periodEnd: parsed.data.periodEnd ?? null,
    narrative: parsed.data.narrative ?? null,
    financierRef: parsed.data.financierRef ?? null,
    aiDraftNarrative: aiNarratives[parsed.data.reportType] ?? "AI Draft: Report narrative pending.",
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [report] = await db.insert(reportsTable).values(reportInsert as any).returning();
  await db.insert(auditLogsTable).values({ entity: "report", entityId: report.id, action: "created", actor: "System", detail: `${report.reportType} report created`, aiAttributed: true, projectId });
  res.status(201).json(GetReportResponse.parse(report));
});

router.get("/projects/:projectId/reports/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [report] = await db.select().from(reportsTable).where(and(eq(reportsTable.id, id), eq(reportsTable.projectId, projectId)));
  if (!report) { res.status(404).json({ error: "Report not found" }); return; }
  res.json(GetReportResponse.parse(report));
});

router.patch("/projects/:projectId/reports/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const parsed = UpdateReportBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "submitted") updateData.submittedAt = new Date();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [report] = await db.update(reportsTable).set(updateData as any).where(and(eq(reportsTable.id, id), eq(reportsTable.projectId, projectId))).returning();
  if (!report) { res.status(404).json({ error: "Report not found" }); return; }
  res.json(GetReportResponse.parse(report));
});

export default router;
