import { manage, plan } from './management';
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { User } from '../common/request';
import { checkVersion, requirePermission } from '../common/rules';
import { Database } from '../database/database.service';
import { setAuditContext } from '../database/transaction';
import { RealtimeService } from '../realtime/realtime.service';
import { ActionsService } from './actions/actions.service';
import { command, type Command } from './command.schema';
import { ComplaintsService } from './complaints/complaints.service';
import {
  createGroup,
  lockGroup,
  reorderBoard,
  saveGroupState,
} from './groups.repository';
import { InvestigationsService } from './investigations/investigations.service';

@Injectable()
export class CommandsService {
  constructor(
    private readonly db: Database,
    private readonly complaints: ComplaintsService,
    private readonly investigations: InvestigationsService,
    private readonly actions: ActionsService,
    private readonly realtime: RealtimeService,
  ) {}

  async execute(actor: User, body: unknown, requestId: string) {
    const input = command.parse(body);
    requirePermission(
      (input.type === 'employee' || input.type === 'department') ===
        (actor.role === 'ADMIN'),
    );
    const reason = 'reason' in input ? input.reason : input.type;

    const result = await this.db.transaction(async (tx) => {
      // A membership change and a confirmation must see the same evidence set.
      await tx.query('SELECT pg_advisory_xact_lock(451238)');
      await setAuditContext(tx, actor.email, reason, requestId);
      return this.dispatch(tx, actor, input);
    });
    if (input.type === 'employee' && result.id !== actor.email)
      this.realtime.revoke(result.id);
    this.realtime.changed(input.type, result.id);
    return { id: result.id, type: input.type };
  }

  private async dispatch(
    tx: EntityManager,
    actor: User,
    input: Command,
  ): Promise<{ id: string }> {
    switch (input.type) {
      case 'department':
      case 'employee':
        return manage(tx, input, actor.email);
      case 'edit':
      case 'create':
        return this.complaints.save(tx, actor, input);
      case 'review':
      case 'facts':
        return this.complaints.update(tx, actor, input);
      case 'process':
        return this.complaints.setProcess(tx, actor, input);
      case 'reorder':
        return reorderBoard(tx, actor, input);
      case 'group':
        return createGroup(tx, input);
    }

    const group = await lockGroup(tx, input.id);
    const isOwner = actor.role === 'OWNER' && group.owner === actor.email;
    const canContribute =
      actor.role === 'AGENT' &&
      (input.type === 'hypothesis' || input.type === 'evidence');
    let allowed = isOwner || canContribute;
    if (input.type === 'toggle' && !allowed)
      allowed = !!(
        await tx.query<unknown[]>(
          'SELECT id FROM tasks WHERE group_id=$1 AND id=$2 AND owner=$3',
          [group.id, input.task, actor.email],
        )
      ).length;
    if (input.type === 'progress' && !allowed)
      allowed =
        actor.role === 'OWNER' &&
        !!(
          await tx.query<unknown[]>(
            'SELECT id FROM actions WHERE id=$1 AND owner=$2',
            [input.action, actor.email],
          )
        ).length;
    requirePermission(allowed);
    checkVersion(group.version, input.version);

    let state = group.state;
    if (
      input.type === 'plan' ||
      input.type === 'task' ||
      input.type === 'toggle'
    ) {
      await plan(tx, input);
    } else if (input.type === 'action' || input.type === 'progress') {
      await this.actions.apply(tx, group, input);
    } else {
      state = await this.investigations.apply(tx, group, actor.email, input);
    }
    await saveGroupState(tx, group.id, state);
    return { id: group.id };
  }
}
