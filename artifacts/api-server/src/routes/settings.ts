import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, appSettingsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/settings", async (req, res): Promise<void> => {
  const rows = await db.select().from(appSettingsTable);
  const settings: Record<string, string> = {};
  for (const row of rows) settings[row.key] = row.value;
  res.json(settings);
});

router.put("/settings/:key", async (req, res): Promise<void> => {
  const { key } = req.params as { key: string };
  const { value } = req.body as { value: string };
  if (value === undefined) { res.status(400).json({ error: "value required" }); return; }
  const existing = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
  if (existing.length > 0) {
    const [row] = await db.update(appSettingsTable).set({ value: String(value) }).where(eq(appSettingsTable.key, key)).returning();
    res.json(row);
  } else {
    const [row] = await db.insert(appSettingsTable).values({ key, value: String(value) }).returning();
    res.status(201).json(row);
  }
});

router.put("/settings", async (req, res): Promise<void> => {
  const updates = req.body as Record<string, string>;
  for (const [key, value] of Object.entries(updates)) {
    const existing = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
    if (existing.length > 0) {
      await db.update(appSettingsTable).set({ value: String(value) }).where(eq(appSettingsTable.key, key));
    } else {
      await db.insert(appSettingsTable).values({ key, value: String(value) });
    }
  }
  const rows = await db.select().from(appSettingsTable);
  const settings: Record<string, string> = {};
  for (const row of rows) settings[row.key] = row.value;
  res.json(settings);
});

export default router;
