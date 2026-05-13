import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const closuresTable = pgTable("closures", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().unique(),
  closureType: text("closure_type").notNull(),
  haltTrigger: text("halt_trigger"),
  status: text("status").notNull().default("initiated"),
  pcrText: text("pcr_text"),
  haltNoticeText: text("halt_notice_text"),
  lessonsLearned: text("lessons_learned"),
  aiDraftPcr: text("ai_draft_pcr"),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertClosureSchema = createInsertSchema(closuresTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertClosure = z.infer<typeof insertClosureSchema>;
export type Closure = typeof closuresTable.$inferSelect;
