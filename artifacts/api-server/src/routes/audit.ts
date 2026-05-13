import { Router, type IRouter } from "express";
import { eq, and, desc, ilike, type SQL } from "drizzle-orm";
import { db, auditLogsTable, knowledgeBaseTable } from "@workspace/db";
import {
  ListAuditLogsQueryParams,
  ListAuditLogsResponse,
  SearchKnowledgeBaseQueryParams,
  SearchKnowledgeBaseResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/audit-logs", async (req, res): Promise<void> => {
  const query = ListAuditLogsQueryParams.safeParse(req.query);
  const conditions: SQL[] = [];
  if (query.success) {
    if (query.data.projectId != null) conditions.push(eq(auditLogsTable.projectId, query.data.projectId));
    if (query.data.entity) conditions.push(eq(auditLogsTable.entity, query.data.entity));
    if (query.data.action) conditions.push(eq(auditLogsTable.action, query.data.action));
    if (query.data.userId) conditions.push(eq(auditLogsTable.actor, query.data.userId));
  }
  const logs = await db.select().from(auditLogsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(200);
  res.json(ListAuditLogsResponse.parse(logs));
});

router.get("/knowledge-base", async (req, res): Promise<void> => {
  const query = SearchKnowledgeBaseQueryParams.safeParse(req.query);
  if (!query.success) { res.status(400).json({ error: "q is required" }); return; }
  const q = query.data.q;
  const entries = await db.select().from(knowledgeBaseTable)
    .where(ilike(knowledgeBaseTable.summary, `%${q}%`))
    .orderBy(desc(knowledgeBaseTable.createdAt))
    .limit(20);
  res.json(SearchKnowledgeBaseResponse.parse(entries));
});

export default router;
