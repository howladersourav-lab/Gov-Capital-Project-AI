import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, approvalsTable, auditLogsTable } from "@workspace/db";
import {
  CreateApprovalBody,
  CreateApprovalParams,
  UpdateApprovalBody,
  UpdateApprovalParams,
  GetApprovalParams,
  GetApprovalResponse,
  ListApprovalsParams,
  ListApprovalsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects/:projectId/approvals", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const approvals = await db.select().from(approvalsTable).where(eq(approvalsTable.projectId, projectId)).orderBy(approvalsTable.createdAt);
  res.json(ListApprovalsResponse.parse(approvals));
});

router.post("/projects/:projectId/approvals", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = CreateApprovalBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const draftNotes: Record<string, string> = {
    operations: "AI Draft — Operations Appraisal Note: Project sponsor demonstrates adequate implementation capacity. Scope is realistic relative to the implementing agency's track record. Site readiness confirmed. Risk mitigation measures are adequate. Recommended for approval subject to minor clarifications on community engagement plan.",
    finance: "AI Draft — Finance Appraisal Note: Project cost estimates are within ±10% of comparable projects in the sector. Funding alignment with government budget cycle confirmed. Fiscal risk is moderate. Disbursement schedule is achievable. Foreign exchange exposure is hedged. Recommended for approval.",
    technical: "AI Draft — Technical Appraisal Note: Design specifications comply with applicable national standards. Structural calculations reviewed and found adequate. Bill of Quantities is complete and accurately priced. Environmental screening completed with no Category A impacts identified. Recommended for approval with minor design revisions.",
  };
  const [approval] = await db.insert(approvalsTable).values({
    projectId,
    department: parsed.data.department,
    assignedTo: parsed.data.assignedTo ?? null,
    aiDraftNote: draftNotes[parsed.data.department] ?? "AI Draft — Appraisal Note: Review pending.",
  }).returning();
  await db.insert(auditLogsTable).values({ entity: "approval", entityId: approval.id, action: "initiated", actor: "System", detail: `${parsed.data.department} appraisal flow initiated`, aiAttributed: true, projectId });
  res.status(201).json(GetApprovalResponse.parse(approval));
});

router.get("/projects/:projectId/approvals/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [approval] = await db.select().from(approvalsTable).where(and(eq(approvalsTable.id, id), eq(approvalsTable.projectId, projectId)));
  if (!approval) { res.status(404).json({ error: "Approval not found" }); return; }
  res.json(GetApprovalResponse.parse(approval));
});

router.patch("/projects/:projectId/approvals/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const parsed = UpdateApprovalBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.decision) updateData.decidedAt = new Date();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [approval] = await db.update(approvalsTable).set(updateData as any).where(and(eq(approvalsTable.id, id), eq(approvalsTable.projectId, projectId))).returning();
  if (!approval) { res.status(404).json({ error: "Approval not found" }); return; }
  await db.insert(auditLogsTable).values({ entity: "approval", entityId: id, action: "updated", actor: "User", detail: `${approval.department} approval status: ${approval.status}`, aiAttributed: false, projectId });
  res.json(GetApprovalResponse.parse(approval));
});

export default router;
