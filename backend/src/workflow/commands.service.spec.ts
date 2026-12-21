import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { User } from '../common/request';
import { Database } from '../database/database.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ActionsService } from './actions/actions.service';
import { CommandsService } from './commands.service';
import { ComplaintsService } from './complaints/complaints.service';
import { InvestigationsService } from './investigations/investigations.service';

const agent: User = { name: 'QA', email: 'agent@demo.local', role: 'AGENT' };
const review = {
  type: 'review',
  id: 'C-001',
  status: 'GROUPED',
  group: 'A',
  version: 1,
  reason: 'verified quantity',
};

async function setup(commit: () => void) {
  const tx = { query: jest.fn() };
  const transaction = jest.fn(
    async (work: (manager: typeof tx) => Promise<unknown>) => {
      const result = await work(tx);
      commit();
      return result;
    },
  );
  const changed = jest.fn();
  const update = jest.fn().mockResolvedValue({ id: review.id });
  const module = await Test.createTestingModule({
    providers: [
      CommandsService,
      ActionsService,
      InvestigationsService,
      { provide: Database, useValue: { transaction } },
      { provide: ComplaintsService, useValue: { update } },
      { provide: RealtimeService, useValue: { changed } },
    ],
  }).compile();
  return {
    service: module.get(CommandsService),
    tx,
    transaction,
    update,
    changed,
  };
}

it('binds audit metadata to the write and publishes only after commit', async () => {
  const commit = jest.fn();
  const { service, tx, update, changed } = await setup(commit);
  await service.execute(agent, review, 'request-1');
  expect(tx.query).toHaveBeenCalledWith(expect.stringContaining('rca.actor'), [
    agent.email,
    review.reason,
    'request-1',
  ]);
  expect(update).toHaveBeenCalledWith(tx, agent, review);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(changed).toHaveBeenCalledWith('review', review.id);
  expect(commit.mock.invocationCallOrder[0]).toBeLessThan(
    changed.mock.invocationCallOrder[0],
  );
});

it('does not publish a change if the transaction fails to commit', async () => {
  const { service, changed } = await setup(() => {
    throw new Error('commit failed');
  });
  await expect(service.execute(agent, review, 'request-2')).rejects.toThrow(
    'commit failed',
  );
  expect(changed).not.toHaveBeenCalled();
});

it('refuses administrator writes before opening a transaction', async () => {
  const { service, transaction } = await setup(jest.fn());
  await expect(
    service.execute({ ...agent, role: 'ADMIN' }, review, 'request-3'),
  ).rejects.toThrow(ForbiddenException);
  expect(transaction).not.toHaveBeenCalled();
});
