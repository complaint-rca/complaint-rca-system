import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { requireCondition } from '../../common/rules';
import { requiredRow } from '../../database/transaction';
import type { CommandOf } from '../command.schema';
import { type Group, latestRevision, requireOwner } from '../groups.repository';

type Progress = CommandOf<'progress'>;
type ActionStatus = 'PLANNED' | Progress['status'];

const previousStatus: Record<Progress['status'], ActionStatus> = {
  IN_PROGRESS: 'PLANNED',
  IMPLEMENTED: 'IN_PROGRESS',
  REVIEWED: 'IMPLEMENTED',
};

export function validateProgress(current: ActionStatus, input: Progress) {
  requireCondition(
    current === previousStatus[input.status],
    'สถานะมาตรการไม่ถูกต้อง',
  );
  if (input.status === 'IMPLEMENTED') {
    requireCondition(
      input.implemented_at && Date.parse(input.implemented_at) <= Date.now(),
      'ระบุเวลาเริ่มใช้จริง',
    );
  }
  if (input.status === 'REVIEWED')
    requireCondition(input.outcome, 'ระบุผลการติดตาม');
}

@Injectable()
export class ActionsService {
  async apply(
    tx: EntityManager,
    group: Group,
    input: CommandOf<'action' | 'progress'>,
  ) {
    const revision = await latestRevision(tx, group.id);
    requireCondition(
      revision && group.state === 'CONFIRMED',
      'ทบทวนสาเหตุก่อนดำเนินมาตรการ',
    );
    if (input.type === 'action') {
      await requireOwner(tx, input.owner);
      await tx.query(
        `INSERT INTO actions(revision_id,measure,owner,due,category)
    VALUES ($1,$2,$3,$4,$5)`,
        [revision.id, input.measure, input.owner, input.due, input.category],
      );
      return;
    }
    const action = await requiredRow<{ status: ActionStatus }>(
      tx,
      'SELECT status FROM actions WHERE revision_id=$1 AND id=$2',
      [revision.id, input.action],
    );
    validateProgress(action.status, input);
    await tx.query(
      `UPDATE actions
    SET status=$2,version=version+1,implemented_at=coalesce($3,implemented_at),outcome=$4,
        reviewed_at=CASE WHEN $2='REVIEWED' THEN now() END
    WHERE id=$1`,
      [
        input.action,
        input.status,
        input.status === 'IMPLEMENTED' ? input.implemented_at : null,
        input.status === 'REVIEWED' ? input.outcome : null,
      ],
    );
  }
}
