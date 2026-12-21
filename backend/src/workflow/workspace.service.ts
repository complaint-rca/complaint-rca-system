import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { pagination, validRange } from '../common/query';
import { Database } from '../database/database.service';
import {
  channel,
  status,
  type CommandOf,
  type ComplaintStatus,
} from './command.schema';
import { suggestGroup } from './complaints/grouping';
import type { ComplaintState } from './complaints/review';

export const complaintSearch = z
  .strictObject({
    ...pagination,
    q: z.string().max(200).optional(),
    status: status.optional(),
    channel: channel.optional(),
    group: z.string().trim().min(1).max(64).optional(),
  })
  .refine(validRange, 'ช่วงวันที่ไม่ถูกต้อง');

type ComplaintRow = Omit<CommandOf<'create'>, 'type' | 'received_at'> &
  ComplaintState & {
    id: string;
    received_at: Date;
    missing: string | null;
    resolution: string | null;
  };
type StatusCount = { status: ComplaintStatus; n: number };
const PAGE_SIZE = 12;

function withSuggestion(complaint: ComplaintRow) {
  return { ...complaint, suggestion: suggestGroup(complaint) };
}

@Injectable()
export class WorkspaceService {
  constructor(private readonly db: Database) {}

  queue(filter: z.infer<typeof complaintSearch>) {
    const where = `FROM complaints
   WHERE ($1::date IS NULL OR received_at >= $1::date::timestamp AT TIME ZONE 'Asia/Bangkok')
     AND ($2::date IS NULL OR received_at < ($2::date+1)::timestamp AT TIME ZONE 'Asia/Bangkok')
     AND ($3::text IS NULL OR channel=$3)
     AND ($4::text IS NULL OR group_id=$4)
     AND (strpos(lower(description),lower($5))>0 OR strpos(lower(id),lower($5))>0 OR strpos(lower(concat_ws(' ',order_no,sku)),lower($5))>0)`;
    const params = [
      filter.from,
      filter.to,
      filter.channel,
      filter.group,
      filter.q?.trim() ?? '',
    ];
    return this.db.transaction('REPEATABLE READ', async (tx) => {
      // Tab counts use every filter except the active status.
      const counts = await tx.query<StatusCount[]>(
        `SELECT status, count(*)::int n ${where} GROUP BY status`,
        params,
      );
      const items = await tx.query<ComplaintRow[]>(
        `SELECT * ${where}
       AND ($6::text IS NULL OR status=$6)
     ORDER BY received_at DESC,id DESC LIMIT $7 OFFSET $8`,
        [...params, filter.status, PAGE_SIZE, PAGE_SIZE * (filter.page - 1)],
      );
      const total = counts
        .filter((row) => !filter.status || row.status === filter.status)
        .reduce((sum, row) => sum + row.n, 0);
      return { counts, total, items: items.map(withSuggestion) };
    });
  }

  snapshot() {
    return this.db.transaction('REPEATABLE READ', async (tx) => {
      const list = (sql: string) => tx.query<unknown[]>(sql);
      const cases = await tx.query<ComplaintRow[]>(
        'SELECT * FROM complaints ORDER BY received_at DESC,id DESC',
      );
      return {
        cases: cases.map(withSuggestion),
        groups: await list(
          'SELECT * FROM issue_board ORDER BY board_order, id',
        ),
        departments: await list('SELECT * FROM departments ORDER BY id'),
        people: await list(
          'SELECT email,name,role,department,active,version FROM users ORDER BY name',
        ),
        tasks: await list(
          "SELECT *,to_char(due,'YYYY-MM-DD') due_day FROM tasks ORDER BY id",
        ),
        owners: await list(
          "SELECT email,name FROM users WHERE role='OWNER' AND active",
        ),
        hypotheses: await list('SELECT * FROM hypotheses ORDER BY id DESC'),
        evidence: await list('SELECT * FROM evidence ORDER BY id DESC'),
        revisions: await list('SELECT * FROM revisions ORDER BY id DESC'),
        actions: await list(
          "SELECT *,to_char(due,'YYYY-MM-DD') AS due_day FROM actions ORDER BY id DESC",
        ),
        layout: await list(
          'SELECT phase, card_key, position FROM board_layout ORDER BY phase, position',
        ),
      };
    });
  }
}
