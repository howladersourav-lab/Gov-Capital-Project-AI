import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, masterDataTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/master-data", async (req, res): Promise<void> => {
  const { category } = req.query as { category?: string };
  const rows = category
    ? await db.select().from(masterDataTable).where(and(eq(masterDataTable.category, category), eq(masterDataTable.isActive, true))).orderBy(masterDataTable.sortOrder)
    : await db.select().from(masterDataTable).orderBy(masterDataTable.category, masterDataTable.sortOrder);
  res.json(rows);
});

router.post("/master-data", async (req, res): Promise<void> => {
  const { category, code, label, description, metadata, sortOrder } = req.body as {
    category: string; code: string; label: string; description?: string; metadata?: unknown; sortOrder?: number;
  };
  if (!category || !code || !label) { res.status(400).json({ error: "category, code, label required" }); return; }
  const [row] = await db.insert(masterDataTable).values({
    category, code, label,
    description: description ?? null,
    metadata: metadata ?? null,
    sortOrder: sortOrder ?? 0,
  }).returning();
  res.status(201).json(row);
});

router.patch("/master-data/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { label, description, metadata, isActive, sortOrder } = req.body as {
    label?: string; description?: string; metadata?: unknown; isActive?: boolean; sortOrder?: number;
  };
  const updateData: Record<string, unknown> = {};
  if (label !== undefined) updateData.label = label;
  if (description !== undefined) updateData.description = description;
  if (metadata !== undefined) updateData.metadata = metadata;
  if (isActive !== undefined) updateData.isActive = isActive;
  if (sortOrder !== undefined) updateData.sortOrder = sortOrder;
  const [row] = await db.update(masterDataTable).set(updateData as any).where(eq(masterDataTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/master-data/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.update(masterDataTable).set({ isActive: false } as any).where(eq(masterDataTable.id, id));
  res.json({ ok: true });
});

export default router;
