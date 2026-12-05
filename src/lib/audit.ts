import type { DB } from "./db";
import { auditLogs } from "./db/schema";

export type Actor = { username: string; role: string; viewOnly?: boolean };

export async function writeAudit(
  db: DB, actor: Actor, action: string, entityType: string,
  entityId: string | null, entityLabel: string | null,
  details?: Record<string, unknown>,
): Promise<void> {
  await db.insert(auditLogs).values({
    actorUsername: actor.username, actorRole: actor.role, action,
    entityType, entityId, entityLabel, details: details ?? null,
  });
}
