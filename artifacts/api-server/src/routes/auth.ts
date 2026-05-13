import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import crypto from "crypto";

const router: IRouter = Router();

const SESSION_SECRET = process.env["SESSION_SECRET"] ?? "govcap-secret";
const activeSessions = new Map<string, { userId: number; role: string; expiresAt: number }>();

function makeToken(userId: number, role: string): string {
  const raw = `${userId}:${role}:${Date.now()}:${crypto.randomBytes(16).toString("hex")}`;
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(raw).digest("hex");
  const token = Buffer.from(`${raw}||${sig}`).toString("base64");
  activeSessions.set(token, { userId, role, expiresAt: Date.now() + 8 * 60 * 60 * 1000 });
  return token;
}

export function validateToken(token: string): { userId: number; role: string } | null {
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) { activeSessions.delete(token); return null; }
  return { userId: session.userId, role: session.role };
}

router.post("/auth/login", async (req, res): Promise<void> => {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) { res.status(400).json({ error: "username and password required" }); return; }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!user || !user.isActive) { res.status(401).json({ error: "Invalid credentials" }); return; }
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) { res.status(401).json({ error: "Invalid credentials" }); return; }
  const token = makeToken(user.id, user.role);
  const { passwordHash: _ph, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

router.post("/auth/logout", (req, res): void => {
  const auth = req.headers["authorization"];
  if (auth?.startsWith("Bearer ")) activeSessions.delete(auth.slice(7));
  res.json({ ok: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Not authenticated" }); return; }
  const session = validateToken(auth.slice(7));
  if (!session) { res.status(401).json({ error: "Session expired" }); return; }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, session.userId));
  if (!user) { res.status(401).json({ error: "User not found" }); return; }
  const { passwordHash: _ph, ...safeUser } = user;
  res.json(safeUser);
});

export default router;
