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
    aiSummary: `AI Summary: This ${parsed.data.sector ?? "infrastructure"} project by ${parsed.data.implementingAgency} is funded through ${parsed.data.fundingSource.replace(/_/g, " ")}. Estimated cost: ${parsed.data.currency} ${Number(parsed.data.estimatedCost).toLocaleString()}. DPR has been parsed and the project is ready for departmental appraisal.`,
  }).returning();
  await db.insert(auditLogsTable).values({ entity: "project", entityId: project.id, action: "created", actor: "System", detail: `Project "${project.title}" onboarded`, aiAttributed: false, projectId: project.id });
  res.status(201).json(GetProjectResponse.parse({ ...project, estimatedCost: Number(project.estimatedCost), completionPercent: project.completionPercent != null ? Number(project.completionPercent) : null }));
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
  await db.insert(auditLogsTable).values({ entity: "project", entityId: id, action: "stage_advanced", actor: "User", detail: `Stage advanced to ${parsed.data.nextStage}`, aiAttributed: false, projectId: id });
  res.json(AdvanceProjectStageResponse.parse({ ...project, estimatedCost: Number(project.estimatedCost), completionPercent: project.completionPercent != null ? Number(project.completionPercent) : null }));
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
  // Auto-index into knowledge base for AI search
  const kbSummary = `Project: ${project.title} | Document: ${parsed.data.filename}${parsed.data.description ? ` | ${parsed.data.description}` : ""}. Sector: ${project.sector ?? "N/A"}. Agency: ${project.implementingAgency}. Stage: ${project.stage}. Uploaded as project reference document.`;
  await db.insert(knowledgeBaseTable).values({ projectId, title: `[Doc] ${parsed.data.filename}`, summary: kbSummary, tags: `document,${project.sector ?? ""},${project.stage}` });
  await db.insert(auditLogsTable).values({ entity: "document", entityId: doc.id, action: "uploaded", actor: "User", detail: `Document "${parsed.data.filename}" uploaded to project "${project.title}"`, aiAttributed: false, projectId });
  res.status(201).json({ id: doc.id, projectId: doc.projectId, filename: doc.filename, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes, description: doc.description, uploadedAt: doc.uploadedAt });
});

router.delete("/projects/:projectId/documents/:documentId", async (req, res): Promise<void> => {
  const params = DeleteProjectDocumentParams.safeParse({ projectId: parseInt(req.params.projectId, 10), documentId: parseInt(req.params.documentId, 10) });
  if (!params.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [doc] = await db.delete(projectDocumentsTable).where(eq(projectDocumentsTable.id, params.data.documentId)).returning();
  if (!doc) { res.status(404).json({ error: "Document not found" }); return; }
  res.sendStatus(204);
});

export default router;
