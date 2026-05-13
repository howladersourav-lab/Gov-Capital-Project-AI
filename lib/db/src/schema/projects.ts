import { pgTable, text, serial, timestamp, numeric, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  stage: text("stage").notNull().default("intake"),
  status: text("status").notNull().default("draft"),
  fundingSource: text("funding_source").notNull(),
  implementingAgency: text("implementing_agency").notNull(),
  sector: text("sector"),
  estimatedCost: numeric("estimated_cost", { precision: 18, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  location: text("location"),
  dprRef: text("dpr_ref"),
  riskLevel: text("risk_level"),
  completionPercent: numeric("completion_percent", { precision: 5, scale: 2 }),
  aiSummary: text("ai_summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertProjectSchema = createInsertSchema(projectsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projectsTable.$inferSelect;
