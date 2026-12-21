import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

export async function requiredRow<T>(
  tx: EntityManager,
  sql: string,
  args: unknown[] = [],
): Promise<T> {
  const [row] = await tx.query<T[]>(sql, args);
  if (!row) throw new NotFoundException('ไม่พบข้อมูลที่ระบุ');
  return row;
}

// PostgreSQL audit triggers read these values only for this transaction.
export async function setAuditContext(
  tx: EntityManager,
  actor: string,
  reason: string,
  requestId: string,
) {
  await tx.query(
    `SELECT set_config('rca.actor', $1, true),
                   set_config('rca.reason', $2, true),
                   set_config('rca.request', $3, true)`,
    [actor, reason, requestId],
  );
}
