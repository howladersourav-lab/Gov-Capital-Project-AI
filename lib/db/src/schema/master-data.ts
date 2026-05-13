import { pgTable, text, serial, timestamp, boolean, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const masterDataTable = pgTable("master_data", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(),
  code: text("code").notNull(),
  label: text("label").notNull(),
  description: text("description"),
  metadata: jsonb("metadata"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertMasterDataSchema = createInsertSchema(masterDataTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMasterData = z.infer<typeof insertMasterDataSchema>;
export type MasterDataEntry = typeof masterDataTable.$inferSelect;
