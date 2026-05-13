import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, closuresTable, auditLogsTable } from "@workspace/db";
import {
  CreateClosureBody,
  CreateClosureParams,
  UpdateClosureBody,
  UpdateClosureParams,
  GetClosureParams,
  GetClosureResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects/:projectId/closure", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const [closure] = await db.select().from(closuresTable).where(eq(closuresTable.projectId, projectId));
  if (!closure) { res.status(404).json({ error: "No closure record found" }); return; }
  res.json(GetClosureResponse.parse(closure));
});

router.post("/projects/:projectId/closure", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = CreateClosureBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const isHalt = parsed.data.closureType === "halt_for_cause";
  const aiPcr = isHalt
    ? `AI DRAFT — HALT NOTIFICATION\n\nThis notice confirms that the project has been halted for cause: ${parsed.data.haltTrigger?.replace(/_/g, " ") ?? "unspecified trigger"}.\n\nIMPACT ASSESSMENT: Works completed to date will be assessed for residual value. Outstanding obligations are being identified.\n\nRECOVERY OPTIONS: Re-tender, restructure, or terminate. Decision pending governance review.\n\nLESSONS LEARNED: ${parsed.data.lessonsLearned ?? "To be captured through post-project evaluation."}\n\nNote: AI-generated draft. Legal review required before issuance to stakeholders.`
    : `AI DRAFT — PROJECT COMPLETION REPORT (PCR)\n\nThis Project Completion Report documents the successful completion of the project.\n\nOUTPUTS DELIVERED: All committed outputs have been delivered as per the project agreement.\n\nFINANCIAL CLOSE-OUT: Final accounts reconciled. Performance security release initiated.\n\nLESSONS LEARNED: ${parsed.data.lessonsLearned ?? "To be captured through structured debrief with implementing agency."}\n\nKNOWLEDGE TRANSFER: Key lessons will be ingested into the platform knowledge base for future project appraisals.\n\nNote: AI-generated draft. Independent evaluator review required.`;
  const [closure] = await db.insert(closuresTable).values({
    projectId,
    closureType: parsed.data.closureType,
    haltTrigger: parsed.data.haltTrigger ?? null,
    lessonsLearned: parsed.data.lessonsLearned ?? null,
    aiDraftPcr: aiPcr,
  }).returning();
  await db.insert(auditLogsTable).values({ entity: "closure", entityId: closure.id, action: "initiated", actor: "System", detail: `Closure type: ${closure.closureType}`, aiAttributed: true, projectId });
  res.status(201).json(GetClosureResponse.parse(closure));
});

router.patch("/projects/:projectId/closure", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = UpdateClosureBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "finalised") updateData.closedAt = new Date();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [closure] = await db.update(closuresTable).set(updateData as any).where(eq(closuresTable.projectId, projectId)).returning();
  if (!closure) { res.status(404).json({ error: "Closure not found" }); return; }
  res.json(GetClosureResponse.parse(closure));
});

export default router;
