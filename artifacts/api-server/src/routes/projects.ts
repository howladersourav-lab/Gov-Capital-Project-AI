import { Router, type IRouter } from "express";
import { eq, ilike, and, type SQL } from "drizzle-orm";
import { db, projectsTable, approvalsTable, tendersTable, reviewsTable, reportsTable, auditLogsTable, projectDocumentsTable, knowledgeBaseTable } from "@workspace/db";
import {
  CreateProjectBody,
  UpdateProjectBody,
  GetProjectParams,
  GetProjectResponse,
  UpdateProjectParams,
  UpdateProjectResponse,
  DeleteProjectParams,
  ListProjectsResponse,
  AdvanceProjectStageParams,
  AdvanceProjectStageBody,
  AdvanceProjectStageResponse,
  ListProjectsQueryParams,
  ListProjectDocumentsParams,
  ListProjectDocumentsResponse,
  UploadProjectDocumentParams,
  UploadProjectDocumentBody,
  DeleteProjectDocumentParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// ── AI Summary builder ─────────────────────────────────────────────────────

type ProjectRow = typeof projectsTable.$inferSelect;
type DocMeta = { filename: string; description?: string | null; uploadedAt: Date | string };

function formatCost(cost: number, currency: string): string {
  if (currency === "INR" || currency === "₹") {
    if (cost >= 1e7) return `₹${(cost / 1e7).toFixed(2)} Cr`;
    if (cost >= 1e5) return `₹${(cost / 1e5).toFixed(2)} Lakh`;
    return `₹${cost.toLocaleString("en-IN")}`;
  }
  if (cost >= 1e9) return `${currency} ${(cost / 1e9).toFixed(2)}B`;
  if (cost >= 1e6) return `${currency} ${(cost / 1e6).toFixed(2)}M`;
  return `${currency} ${cost.toLocaleString()}`;
}

function buildProjectSummary(project: ProjectRow, docs: DocMeta[]): string {
  const cost = Number(project.estimatedCost);
  const costStr = formatCost(cost, project.currency);
  const stage = (project.stage ?? "intake").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const status = (project.status ?? "draft").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const sector = (project.sector ?? "General Infrastructure").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const funding = (project.fundingSource ?? "").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const risk = (project.riskLevel ?? "medium").replace(/\b\w/g, c => c.toUpperCase());

  const locationParts = [project.location, project.implementingAgency].filter(Boolean);
  const locationStr = locationParts.join(", ");

  const now = new Date();

  const docSection = docs.length > 0
    ? `\nREFERENCE DOCUMENTS ON FILE (${docs.length})\n${docs.map((d, i) => `  ${i + 1}. ${d.filename}${d.description ? ` — ${d.description}` : ""}`).join("\n")}\n`
    : "\nNo project documents uploaded yet.\n";

  const completion = project.completionPercent != null ? `${Number(project.completionPercent).toFixed(0)}%` : "Not started";

  return `═══════════════════════════════════════════════════════════
AI PROJECT SUMMARY
Generated: ${now.toUTCString()}
═══════════════════════════════════════════════════════════

PROJECT: ${project.title}
${project.description ? `\nOVERVIEW\n${project.description}\n` : ""}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
KEY DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Sector               : ${sector}
  Implementing Agency  : ${project.implementingAgency}
  Location             : ${locationStr || "Not specified"}
  Funding Source       : ${funding}
  Estimated Cost       : ${costStr}
  Lifecycle Stage      : ${stage}
  Project Status       : ${status}
  Completion           : ${completion}
  Risk Level           : ${risk}${project.dprRef ? `\n  DPR Reference        : ${project.dprRef}` : ""}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
AI APPRAISAL NOTES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This ${sector} project implemented by ${project.implementingAgency} is financed through ${funding}. The estimated project outlay of ${costStr} places it in the ${cost >= 1e9 || cost >= 1e7 ? "large capital expenditure" : cost >= 1e8 || cost >= 1e6 ? "medium-scale" : "small-scale"} bracket, requiring ${cost >= 1e9 || cost >= 5e7 ? "multi-departmental appraisal and financing agency no-objection" : "standard departmental appraisal"} before tendering.

Risk Profile: The project carries a ${risk} risk rating.${risk === "High" || risk === "Critical" ? " Elevated risk requires enhanced monitoring, quarterly oversight reviews, and escalation protocols." : risk === "Medium" ? " Standard oversight and periodic supervision reviews recommended." : " Routine monitoring with standard reporting intervals is adequate."}

Procurement Readiness: ${docs.length > 0 ? `${docs.length} project document(s) have been uploaded and indexed into the Knowledge Base, enriching the AI-drafted tender pack with project-specific technical data.` : "No reference documents uploaded yet. Uploading the DPR, feasibility study, or technical specifications will significantly enrich the AI-generated tender pack."}

Next Steps: ${stage === "Intake" ? "Complete project onboarding and submit for departmental appraisal." : stage === "Approval" ? "Departmental appraisal in progress. Ensure all clearances are obtained before advancing to tendering." : stage === "Tendering" ? "Tender preparation underway. Issue NIT through the designated procurement portal." : stage === "Evaluation" ? "Bid evaluation in progress. Ensure compliance with procurement norms." : stage === "Oversight" ? "Project implementation under active supervision. Conduct periodic review missions." : "Project advancing through lifecycle. Maintain audit trail and reporting cadence."}
${docSection}
────────────────────────────────────────────────────────────
⚠  This is an AI-generated summary based on entered project
   data and uploaded documents. Verify all facts before
   official use.
────────────────────────────────────────────────────────────`;
}

// ── Projects ───────────────────────────────────────────────────────────────

router.get("/projects", async (req, res): Promise<void> => {
  const query = ListProjectsQueryParams.safeParse(req.query);
  const conditions: SQL[] = [];
  if (query.success) {
    if (query.data.status) conditions.push(eq(projectsTable.status, query.data.status));
    if (query.data.stage) conditions.push(eq(projectsTable.stage, query.data.stage));
    if (query.data.fundingSource) conditions.push(eq(projectsTable.fundingSource, query.data.fundingSource));
    if (query.data.agency) conditions.push(eq(projectsTable.implementingAgency, query.data.agency));
    if (query.data.search) conditions.push(ilike(projectsTable.title, `%${query.data.search}%`));
  }
  const projects = await db.select().from(projectsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(projectsTable.createdAt);
  res.json(ListProjectsResponse.parse(projects.map(p => ({
    ...p,
    estimatedCost: Number(p.estimatedCost),
    completionPercent: p.completionPercent != null ? Number(p.completionPercent) : null,
  }))));
});

router.post("/projects", async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [project] = await db.insert(projectsTable).values({
    ...parsed.data,
    estimatedCost: String(parsed.data.estimatedCost),
    aiSummary: "",
  }).returning();

  const summary = buildProjectSummary(project, []);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updated] = await db.update(projectsTable).set({ aiSummary: summary } as any).where(eq(projectsTable.id, project.id)).returning();

  await db.insert(auditLogsTable).values({ entity: "project", entityId: project.id, action: "created", actor: "System", detail: `Project "${project.title}" onboarded with AI summary`, aiAttributed: true, projectId: project.id });
  res.status(201).json(GetProjectResponse.parse({ ...updated, estimatedCost: Number(updated.estimatedCost), completionPercent: updated.completionPercent != null ? Number(updated.completionPercent) : null }));
});

router.get("/projects/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(GetProjectResponse.parse({ ...project, estimatedCost: Number(project.estimatedCost), completionPercent: project.completionPercent != null ? Number(project.completionPercent) : null }));
});

router.patch("/projects/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.estimatedCost !== undefined) updateData.estimatedCost = String(parsed.data.estimatedCost);
  if (parsed.data.completionPercent !== undefined) updateData.completionPercent = String(parsed.data.completionPercent);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [project] = await db.update(projectsTable).set(updateData as any).where(eq(projectsTable.id, id)).returning();
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  await db.insert(auditLogsTable).values({ entity: "project", entityId: id, action: "updated", actor: "User", detail: `Fields updated: ${Object.keys(parsed.data).join(", ")}`, aiAttributed: false, projectId: id });
  res.json(UpdateProjectResponse.parse({ ...project, estimatedCost: Number(project.estimatedCost), completionPercent: project.completionPercent != null ? Number(project.completionPercent) : null }));
});

router.delete("/projects/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [project] = await db.delete(projectsTable).where(eq(projectsTable.id, id)).returning();
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.sendStatus(204);
});

router.post("/projects/:id/advance-stage", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = AdvanceProjectStageBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [project] = await db.update(projectsTable).set({ stage: parsed.data.nextStage }).where(eq(projectsTable.id, id)).returning();
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  const docs = await db.select({ filename: projectDocumentsTable.filename, description: projectDocumentsTable.description, uploadedAt: projectDocumentsTable.uploadedAt })
    .from(projectDocumentsTable).where(eq(projectDocumentsTable.projectId, id));
  const summary = buildProjectSummary(project, docs);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await db.update(projectsTable).set({ aiSummary: summary } as any).where(eq(projectsTable.id, id));

  await db.insert(auditLogsTable).values({ entity: "project", entityId: id, action: "stage_advanced", actor: "User", detail: `Stage advanced to ${parsed.data.nextStage}`, aiAttributed: false, projectId: id });
  res.json(AdvanceProjectStageResponse.parse({ ...project, stage: parsed.data.nextStage, aiSummary: summary, estimatedCost: Number(project.estimatedCost), completionPercent: project.completionPercent != null ? Number(project.completionPercent) : null }));
});

// ── Project Documents ──────────────────────────────────────────────────────

router.get("/projects/:projectId/documents", async (req, res): Promise<void> => {
  const params = ListProjectDocumentsParams.safeParse({ projectId: parseInt(req.params.projectId, 10) });
  if (!params.success || isNaN(params.data.projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const docs = await db
    .select({ id: projectDocumentsTable.id, projectId: projectDocumentsTable.projectId, filename: projectDocumentsTable.filename, mimeType: projectDocumentsTable.mimeType, sizeBytes: projectDocumentsTable.sizeBytes, description: projectDocumentsTable.description, uploadedAt: projectDocumentsTable.uploadedAt })
    .from(projectDocumentsTable)
    .where(eq(projectDocumentsTable.projectId, params.data.projectId))
    .orderBy(projectDocumentsTable.uploadedAt);
  res.json(ListProjectDocumentsResponse.parse(docs));
});

router.post("/projects/:projectId/documents", async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.projectId, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  const parsed = UploadProjectDocumentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [doc] = await db.insert(projectDocumentsTable).values({ projectId, ...parsed.data }).returning();

  // Auto-index into knowledge base
  const kbSummary = `Project: ${project.title} | Document: ${parsed.data.filename}${parsed.data.description ? ` | ${parsed.data.description}` : ""}. Sector: ${project.sector ?? "N/A"}. Agency: ${project.implementingAgency}. Stage: ${project.stage}. Uploaded as project reference document.`;
  await db.insert(knowledgeBaseTable).values({ projectId, title: `[Doc] ${parsed.data.filename}`, summary: kbSummary, tags: `document,${project.sector ?? ""},${project.stage}` });

  // Re-generate AI summary to include the new document
  const allDocs = await db.select({ filename: projectDocumentsTable.filename, description: projectDocumentsTable.description, uploadedAt: projectDocumentsTable.uploadedAt })
    .from(projectDocumentsTable).where(eq(projectDocumentsTable.projectId, projectId));
  const updatedSummary = buildProjectSummary(project, allDocs);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await db.update(projectsTable).set({ aiSummary: updatedSummary } as any).where(eq(projectsTable.id, projectId));

  await db.insert(auditLogsTable).values({ entity: "document", entityId: doc.id, action: "uploaded", actor: "User", detail: `Document "${parsed.data.filename}" uploaded to project "${project.title}" — AI summary refreshed`, aiAttributed: true, projectId });
  res.status(201).json({ id: doc.id, projectId: doc.projectId, filename: doc.filename, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes, description: doc.description, uploadedAt: doc.uploadedAt });
});

router.delete("/projects/:projectId/documents/:documentId", async (req, res): Promise<void> => {
  const params = DeleteProjectDocumentParams.safeParse({ projectId: parseInt(req.params.projectId, 10), documentId: parseInt(req.params.documentId, 10) });
  if (!params.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [doc] = await db.delete(projectDocumentsTable).where(eq(projectDocumentsTable.id, params.data.documentId)).returning();
  if (!doc) { res.status(404).json({ error: "Document not found" }); return; }

  // Re-generate AI summary without the deleted document
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.projectId));
  if (project) {
    const remainingDocs = await db.select({ filename: projectDocumentsTable.filename, description: projectDocumentsTable.description, uploadedAt: projectDocumentsTable.uploadedAt })
      .from(projectDocumentsTable).where(eq(projectDocumentsTable.projectId, params.data.projectId));
    const updatedSummary = buildProjectSummary(project, remainingDocs);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.update(projectsTable).set({ aiSummary: updatedSummary } as any).where(eq(projectsTable.id, params.data.projectId));
  }
  res.sendStatus(204);
});

export default router;
