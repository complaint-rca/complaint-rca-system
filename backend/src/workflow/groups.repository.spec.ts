import type { EntityManager } from 'typeorm';
import { reorderBoard } from './groups.repository';

it('records both board layouts with the audit context of the transaction', async () => {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FROM issue_board')) return [];
    if (sql.includes('SELECT card_key'))
      return [{ card_key: 'group:B', position: 1 }];
    return [];
  });
  await reorderBoard(
    { query } as unknown as EntityManager,
    { email: 'agent@demo.local', name: 'Agent', role: 'AGENT' },
    { type: 'reorder', phase: 'WAIT', ids: [], cards: ['group:A', 'group:B'] },
  );
  expect(query).toHaveBeenCalledWith(
    expect.stringContaining("current_setting('rca.actor')"),
    [
      'WAIT',
      JSON.stringify([{ card_key: 'group:B', position: 1 }]),
      JSON.stringify([
        { card_key: 'group:A', position: 1 },
        { card_key: 'group:B', position: 2 },
      ]),
    ],
  );
});
