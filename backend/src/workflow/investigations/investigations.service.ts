import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { requireCondition } from '../../common/rules';
import { requiredRow } from '../../database/transaction';
import type { CommandOf } from '../command.schema';
import {
  type Group,
  type GroupState,
  latestRevision,
} from '../groups.repository';
import { type Evidence, selectCitations } from './evidence';

type InvestigationCommand = CommandOf<
  'hypothesis' | 'evidence' | 'reopen' | 'confirm'
>;

@Injectable()
export class InvestigationsService {
  async apply(
    tx: EntityManager,
    group: Group,
    author: string,
    input: InvestigationCommand,
  ): Promise<GroupState> {
    switch (input.type) {
      case 'hypothesis':
        await tx.query(
          'INSERT INTO hypotheses(group_id,statement,author) VALUES($1,$2,$3)',
          [group.id, input.statement, author],
        );
        return group.state;
      case 'reopen':
        requireCondition(group.state === 'CONFIRMED', 'ยังไม่มีข้อสรุปที่ยืนยัน');
        return 'REVIEW_REQUIRED';
      case 'evidence':
      case 'confirm':
        await requiredRow(
          tx,
          'SELECT id FROM hypotheses WHERE id=$1 AND group_id=$2',
          [input.hypothesis, group.id],
        );
        if (input.type === 'evidence') {
          await this.addEvidence(tx, author, input);
          return group.state === 'CONFIRMED' && input.stance === 'AGAINST'
            ? 'REVIEW_REQUIRED'
            : group.state;
        }
        requireCondition(
          group.state !== 'CONFIRMED',
          'กรุณาเปิดสอบใหม่ก่อนเปลี่ยนข้อสรุป',
        );
        await this.confirm(tx, author, input);
        return 'CONFIRMED';
    }
  }

  private async addEvidence(
    tx: EntityManager,
    author: string,
    input: CommandOf<'evidence'>,
  ) {
    await requiredRow(
      tx,
      'SELECT id FROM complaints WHERE id=$1 AND group_id=$2',
      [input.complaint, input.id],
    );
    await tx.query(
      `INSERT INTO evidence(hypothesis_id,complaint_id,ref,observation,stance,author)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        input.hypothesis,
        input.complaint,
        input.ref,
        input.observation,
        input.stance,
        author,
      ],
    );
  }

  private async confirm(
    tx: EntityManager,
    author: string,
    input: CommandOf<'confirm'>,
  ) {
    // Read all applicable evidence, including contradictions omitted by the client.
    const evidence = await tx.query<Evidence[]>(
      `
    SELECT e.*, h.group_id, to_jsonb(c) AS source
    FROM evidence e
    JOIN hypotheses h ON h.id=e.hypothesis_id
    JOIN complaints c ON c.id=e.complaint_id
    WHERE h.group_id=$1 AND c.group_id=$1`,
      [input.id],
    );
    const citations = selectCitations(
      evidence,
      input.citations,
      input.hypothesis,
    );
    const previous = await latestRevision(tx, input.id);
    await tx.query(
      `
    INSERT INTO revisions(group_id,revision,hypothesis_id,cause,stage,rationale,citations,author)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        input.id,
        (previous?.revision ?? 0) + 1,
        input.hypothesis,
        input.cause,
        input.stage,
        input.rationale,
        JSON.stringify(citations),
        author,
      ],
    );
  }
}
