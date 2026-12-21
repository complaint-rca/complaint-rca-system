import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import pino from 'pino';
import { z } from 'zod';
import { pagination, validRange } from '../common/query';
import type { ClientRequest, User } from '../common/request';
import { requirePermission } from '../common/rules';
import { Database } from '../database/database.service';
import { RealtimeService } from '../realtime/realtime.service';

export const logSearch = z
  .strictObject({
    ...pagination,
    department: z.coerce.number().int().positive().optional(),
    group: z.string().min(1).max(64).optional(),
    actor: z.string().max(150).optional(),
    entity: z.string().max(80).optional(),
    kind: z.enum(['AUDIT', 'ERROR', 'EVENT']),
    q: z.string().max(150).default(''),
  })
  .refine(validRange, 'ช่วงวันที่ไม่ถูกต้อง');

const PAGE_SIZE = 30;

@Injectable()
export class LogsService {
  private readonly logger = pino();

  constructor(
    private readonly db: Database,
    private readonly realtime: RealtimeService,
  ) {}

  search(filter: z.infer<typeof logSearch>, user: User) {
    requirePermission(filter.kind === 'AUDIT' || user.role === 'ADMIN');
    // Return one extra row so the UI can tell whether a next page exists.
    return this.db.query<unknown[]>(
      `
   SELECT * FROM logs
   WHERE kind=$1 AND ($7::text IS NULL OR actor=$7) AND ($8::text IS NULL OR entity=$8)
     AND ($9::int IS NULL OR EXISTS (SELECT 1 FROM users u WHERE u.email=logs.actor AND u.department=$9))
     AND ($10::text IS NULL OR request_id IN (
       SELECT request_id FROM logs related WHERE related.entity='groups' AND related.record=$10
     ) OR old_data->>'group_id'=$10 OR new_data->>'group_id'=$10)
     AND ($2::date IS NULL OR at >= $2::date::timestamp AT TIME ZONE 'Asia/Bangkok')
     AND ($3::date IS NULL OR at < ($3::date+1)::timestamp AT TIME ZONE 'Asia/Bangkok')
     AND strpos(lower(concat_ws(' ',actor,entity,record,reason,request_id,old_data::text,new_data::text)),lower($4))>0
   ORDER BY id DESC LIMIT $5 OFFSET $6`,
      [
        filter.kind,
        filter.from,
        filter.to,
        filter.q.trim(),
        PAGE_SIZE + 1,
        PAGE_SIZE * (filter.page - 1),
        filter.actor,
        filter.entity,
        filter.department,
        filter.group,
      ],
    );
  }

  async record(req: ClientRequest, kind: 'EVENT' | 'ERROR', message: string) {
    const actor = req.session?.user?.email ?? 'anonymous';
    const id = req.requestId ?? randomUUID();
    const endpoint = req.route
      ? String((req.route as { path: string }).path)
      : 'http';
    this.logger[kind === 'EVENT' ? 'info' : 'error'](
      { id, endpoint, actor },
      message,
    );
    try {
      await this.db.query(
        'INSERT INTO logs(kind,actor,entity,record,reason,request_id) VALUES($1,$2,$3,$4,$5,$6)',
        [kind, actor, endpoint, req.method, message, id],
      );
      if (endpoint !== '/api/logs') this.realtime.logsChanged();
    } catch {
      this.logger.error({ id }, 'Cannot persist log');
    }
  }
}
