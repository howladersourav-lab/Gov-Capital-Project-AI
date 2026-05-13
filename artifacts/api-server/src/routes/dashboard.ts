import { Router, type IRouter } from "express";
import { eq, count, sum, desc } from "drizzle-orm";
import { db, projectsTable, approvalsTable, tendersTable, reviewsTable, auditLogsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetPipelineByStageResponse,
  GetRecentActivityResponse,
  GetRiskHeatmapResponse,
  GetFundingBreakdownResponse,
  GetRecentActivityQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const projects = await db.select().from(projectsTable);
  const totalProjects = projects.length;
  const activeProjects = projects.filter(p => p.status === "active").length;
  const totalPortfolioValue = projects.reduce((sum, p) => sum + Number(p.estimatedCost), 0);
  const pendingApprovals = await db.select({ c: count() }).from(approvalsTable).where(eq(approvalsTable.status, "pending"));
  const openTenders = await db.select({ c: count() }).from(tendersTable).where(eq(tendersTable.status, "published"));
  const activeReviews = await db.select({ c: count() }).from(reviewsTable).where(eq(reviewsTable.status, "submitted"));
  const byStatus: Record<string, number> = {};
  const byFunding: Record<string, number> = {};
  for (const p of projects) {
    byStatus[p.status] = (byStatus[p.status] ?? 0) + 1;
    byFunding[p.fundingSource] = (byFunding[p.fundingSource] ?? 0) + 1;
  }
  const summary = {
    totalProjects,
    activeProjects,
    totalPortfolioValue,
    currency: "USD",
    pendingApprovals: pendingApprovals[0]?.c ?? 0,
    openTenders: openTenders[0]?.c ?? 0,
    activeReviews: activeReviews[0]?.c ?? 0,
    projectsByStatus: byStatus,
    projectsByFundingSource: byFunding,
  };
  res.json(GetDashboardSummaryResponse.parse(summary));
});

router.get("/dashboard/pipeline", async (_req, res): Promise<void> => {
  const projects = await db.select().from(projectsTable);
  const stages = ["intake", "approval", "tendering", "evaluation", "oversight", "closure"];
  const pipeline = stages.map(stage => ({
    stage,
    count: projects.filter(p => p.stage === stage).length,
    totalValue: projects.filter(p => p.stage === stage).reduce((sum, p) => sum + Number(p.estimatedCost), 0),
  }));
  res.json(GetPipelineByStageResponse.parse(pipeline));
});

router.get("/dashboard/recent-activity", async (req, res): Promise<void> => {
  const query = GetRecentActivityQueryParams.safeParse(req.query);
  const limit = query.success && query.data.limit ? query.data.limit : 20;
  const logs = await db.select({
    id: auditLogsTable.id,
    action: auditLogsTable.action,
    entity: auditLogsTable.entity,
    detail: auditLogsTable.detail,
    actor: auditLogsTable.actor,
    projectId: auditLogsTable.projectId,
    createdAt: auditLogsTable.createdAt,
    projectTitle: projectsTable.title,
  })
    .from(auditLogsTable)
    .leftJoin(projectsTable, eq(auditLogsTable.projectId, projectsTable.id))
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(limit);
  const activity = logs.map(l => ({
    id: l.id,
    type: l.entity,
    description: l.detail ?? `${l.action} on ${l.entity}`,
    projectId: l.projectId ?? 0,
    projectTitle: l.projectTitle ?? "Unknown Project",
    actor: l.actor,
    createdAt: l.createdAt.toISOString(),
  }));
  res.json(GetRecentActivityResponse.parse(activity));
});

router.get("/dashboard/risk-heatmap", async (_req, res): Promise<void> => {
  const projects = await db.select().from(projectsTable).where(eq(projectsTable.status, "active"));
  const riskItems = projects.map(p => ({
    projectId: p.id,
    projectTitle: p.title,
    riskLevel: p.riskLevel ?? "medium",
    stage: p.stage,
    completionPercent: Number(p.completionPercent ?? 0),
  }));
  res.json(GetRiskHeatmapResponse.parse(riskItems));
});

router.get("/dashboard/funding-breakdown", async (_req, res): Promise<void> => {
  const projects = await db.select().from(projectsTable);
  const fundingSources = ["government_own", "development_fund", "world_bank", "mdb", "donor"];
  const breakdown = fundingSources.map(fs => ({
    fundingSource: fs,
    count: projects.filter(p => p.fundingSource === fs).length,
    totalValue: projects.filter(p => p.fundingSource === fs).reduce((sum, p) => sum + Number(p.estimatedCost), 0),
  }));
  res.json(GetFundingBreakdownResponse.parse(breakdown));
});

export default router;
