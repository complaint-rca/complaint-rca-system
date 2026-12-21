import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { User } from '../../common/request';
import {
  requirePermission,
  requireCondition,
  checkVersion,
} from '../../common/rules';
import { requiredRow } from '../../database/transaction';
import type { CommandOf } from '../command.schema';
import { lockGroup, touchMembership } from '../groups.repository';
import { type ComplaintState, validateReview } from './review';

@Injectable()
export class ComplaintsService {
  async save(tx: EntityManager, user: User, c: CommandOf<'edit' | 'create'>) {
    const current =
      c.type === 'edit'
        ? await requiredRow<ComplaintState>(
            tx,
            'SELECT status,group_id,version FROM complaints WHERE id=$1 FOR UPDATE',
            [c.id],
          )
        : null;
    requireCondition(current?.status !== 'CLOSED', 'กรุณาเปิดเรื่องก่อนแก้ไข');
    requireCondition(
      !(c.group && c.missing),
      'กรุณาเลือกกลุ่มหรือพักรอข้อมูลอย่างใดอย่างหนึ่ง',
    );
    const group = c.group ?? null;
    for (const id of new Set([current?.group_id, group])) {
      if (id) {
        const g = await lockGroup(tx, id);
        requirePermission(user.role === 'AGENT' || g.owner === user.email);
      }
    }
    const status = group ? 'GROUPED' : c.missing ? 'NEEDS_INFO' : 'NEW';
    const values = [
      c.received_at,
      c.channel,
      c.description,
      c.symptom,
      c.ordered,
      c.invoice,
      c.delivery_note,
      c.received,
      c.order_no,
      c.sku,
      status,
      group,
      c.missing,
    ];
    if (c.type === 'edit' && current) {
      checkVersion(current.version, c.version);
      if (current.status !== status || current.group_id !== group)
        validateReview(current, {
          type: 'review',
          id: c.id,
          status,
          group,
          version: c.version,
          reason: c.reason,
        });
      await tx.query(
        `UPDATE complaints
         SET (received_at,channel,description,symptom,ordered,invoice,delivery_note,received,order_no,sku,status,group_id,missing)=($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13),
             work_phase=CASE WHEN $15 THEN (SELECT phase FROM issue_board WHERE id=$12) ELSE work_phase END,
             version=version+1
         WHERE id=$14`,
        [...values, c.id, current.group_id !== group],
      );
      await touchMembership(tx, current.group_id, group, c.id);
      return { id: c.id };
    }
    const { number } = await requiredRow<{ number: string }>(
      tx,
      "SELECT nextval('complaint_number')::text AS number",
    );
    const id = 'C-' + number.padStart(3, '0');
    await tx.query(
      `INSERT INTO complaints(received_at,channel,description,symptom,ordered,invoice,delivery_note,received,order_no,sku,status,group_id,missing,work_phase,id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,(SELECT phase FROM issue_board WHERE id=$12),$14)`,
      [...values, id],
    );
    if (group) await touchMembership(tx, null, group, id);
    return { id };
  }
  async setProcess(tx: EntityManager, user: User, input: CommandOf<'process'>) {
    const current = await requiredRow<
      ComplaintState & { work_phase: string | null }
    >(
      tx,
      'SELECT status, group_id, version, work_phase FROM complaints WHERE id=$1 FOR UPDATE',
      [input.id],
    );
    requireCondition(!!current.group_id, 'จัดเข้ากลุ่มก่อนเปลี่ยนโพรเซส');
    const group = await lockGroup(tx, current.group_id);
    requirePermission(user.role === 'AGENT' || user.email === group.owner);
    checkVersion(current.version, input.version);
    requireCondition(
      current.status === 'GROUPED' ||
        current.status === 'CLOSED' ||
        current.status === 'NEEDS_INFO',
      'เปลี่ยนโพรเซสได้เฉพาะเรื่องในกลุ่ม',
    );
    if (current.work_phase === input.phase) return { id: input.id };
    await tx.query(
      'UPDATE complaints SET work_phase=$2, version=version+1 WHERE id=$1',
      [input.id, input.phase],
    );
    return { id: input.id };
  }
  async update(
    tx: EntityManager,
    user: User,
    input: CommandOf<'facts' | 'review'>,
  ) {
    const current = await requiredRow<ComplaintState>(
      tx,
      'SELECT status, group_id, version FROM complaints WHERE id=$1 FOR UPDATE',
      [input.id],
    );
    const before = current.group_id;
    const after = input.type === 'review' ? input.group : before;
    for (const id of new Set([before, after])) {
      if (!id) continue;
      const group = await lockGroup(tx, id);
      requirePermission(user.role === 'AGENT' || user.email === group.owner);
    }
    checkVersion(current.version, input.version);
    if (input.type === 'facts') {
      requireCondition(current.status !== 'CLOSED', 'เปิดเคสก่อนแก้ไข');
      await tx.query(
        `UPDATE complaints
      SET ordered=$2, invoice=$3, delivery_note=$4, received=$5, version=version+1
      WHERE id=$1`,
        [
          input.id,
          input.ordered,
          input.invoice,
          input.delivery_note,
          input.received,
        ],
      );
    } else {
      validateReview(current, input);
      const missing = input.status === 'NEEDS_INFO' ? input.reason : null;
      const resolution = input.status === 'CLOSED' ? input.reason : null;
      await tx.query(
        `UPDATE complaints
         SET group_id=$2, status=$3, missing=$4, resolution=$5,
             work_phase=CASE WHEN $6 THEN (SELECT phase FROM issue_board WHERE id=$2) ELSE work_phase END,
             version=version+1
         WHERE id=$1`,
        [input.id, after, input.status, missing, resolution, before !== after],
      );
    }
    if (input.type === 'facts' || before !== after)
      await touchMembership(tx, before, after, input.id);
    return { id: input.id };
  }
}
