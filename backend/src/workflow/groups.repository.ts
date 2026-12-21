import type { EntityManager } from 'typeorm';
import { requireCondition, requirePermission } from '../common/rules';
import type { User } from '../common/request';
import { requiredRow } from '../database/transaction';
import type { CommandOf } from './command.schema';

export type GroupState = 'INVESTIGATING' | 'REVIEW_REQUIRED' | 'CONFIRMED';
export type Group = {
  id: string;
  owner: string;
  state: GroupState;
  version: number;
};

export function lockGroup(tx: EntityManager, id: string) {
  return requiredRow<Group>(
    tx,
    'SELECT id, owner, state, version FROM groups WHERE id=$1 FOR UPDATE',
    [id],
  );
}

export async function requireOwner(tx: EntityManager, email: string) {
  await requiredRow(
    tx,
    "SELECT email FROM users WHERE email=$1 AND role='OWNER' AND active",
    [email],
  );
}

export async function reorderBoard(
  tx: EntityManager,
  actor: User,
  input: CommandOf<'reorder'>,
) {
  requirePermission(actor.role !== 'ADMIN');
  const rows = await tx.query<{ id: string }[]>(
    'SELECT id FROM issue_board WHERE phase=$1 ORDER BY board_order, id',
    [input.phase],
  );
  const known = new Set(rows.map((row) => row.id));
  requireCondition(
    input.ids.every((id) => known.has(id)) &&
      new Set(input.ids).size === input.ids.length,
    'จัดลำดับได้เฉพาะกลุ่มในขั้นนี้',
  );
  const next = [
    ...input.ids,
    ...rows.map((row) => row.id).filter((id) => !input.ids.includes(id)),
  ];
  for (const [index, id] of next.entries())
    await tx.query('UPDATE groups SET board_order=$2 WHERE id=$1', [
      id,
      index + 1,
    ]);
  if (input.cards) {
    requireCondition(
      new Set(input.cards).size === input.cards.length,
      'จัดลำดับการ์ดซ้ำไม่ได้',
    );
    const previous = await tx.query<{ card_key: string; position: number }[]>(
      'SELECT card_key, position FROM board_layout WHERE phase=$1 ORDER BY position',
      [input.phase],
    );
    await tx.query('DELETE FROM board_layout WHERE phase=$1', [input.phase]);
    for (const [index, key] of input.cards.entries())
      await tx.query(
        'INSERT INTO board_layout(phase, card_key, position) VALUES ($1,$2,$3)',
        [input.phase, key, index + 1],
      );
    const updated = input.cards.map((card_key, index) => ({
      card_key,
      position: index + 1,
    }));
    if (JSON.stringify(previous) !== JSON.stringify(updated)) {
      await tx.query(
        `INSERT INTO logs(kind,actor,entity,record,reason,request_id,old_data,new_data)
         VALUES('AUDIT',current_setting('rca.actor'),'board_layout',$1,
                current_setting('rca.reason'),current_setting('rca.request'),$2::jsonb,$3::jsonb)`,
        [input.phase, JSON.stringify(previous), JSON.stringify(updated)],
      );
    }
  }
  return { id: input.ids[0] ?? input.cards?.[0] ?? input.phase };
}

export async function createGroup(
  tx: EntityManager,
  input: CommandOf<'group'>,
) {
  await requireOwner(tx, input.owner);
  return requiredRow<{ id: string }>(
    tx,
    `
   INSERT INTO groups(id,name,criteria,owner,board_order)
   VALUES ('G-'||substr(gen_random_uuid()::text,1,8),$1,$2,$3,(SELECT COALESCE(MAX(board_order),0)+1 FROM groups))
   RETURNING id`,
    [input.name, input.criteria, input.owner],
  );
}

export async function latestRevision(tx: EntityManager, groupId: string) {
  const [latest] = await tx.query<{ revision: number; id: number }[]>(
    'SELECT id, revision FROM revisions WHERE group_id=$1 ORDER BY revision DESC LIMIT 1',
    [groupId],
  );
  return latest;
}

export async function saveGroupState(
  tx: EntityManager,
  id: string,
  state: GroupState,
) {
  await tx.query('UPDATE groups SET version=version+1, state=$2 WHERE id=$1', [
    id,
    state,
  ]);
}

// A change to a cited complaint invalidates only the current conclusion in its original group.
export async function touchMembership(
  tx: EntityManager,
  before: string | null,
  after: string | null,
  complaintId: string,
) {
  await tx.query(
    `
   UPDATE groups AS g
   SET version=version+1,
       state=CASE WHEN g.id=$1 AND state='CONFIRMED'
         AND (SELECT citations FROM revisions
              WHERE group_id=g.id ORDER BY revision DESC LIMIT 1)
             @> jsonb_build_array(jsonb_build_object('complaint_id',$3::text))
         THEN 'REVIEW_REQUIRED'
         ELSE state END
   WHERE g.id IN ($1,$2)`,
    [before, after, complaintId],
  );
}
