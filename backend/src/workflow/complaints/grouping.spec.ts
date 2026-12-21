import { command } from '../command.schema';
import { suggestGroup } from './grouping';

const c: Parameters<typeof suggestGroup>[0] = {
  symptom: 'SHORTAGE',
  received: 8,
  ordered: 10,
  invoice: null,
  delivery_note: null,
};
it.each([
  [null, null, null],
  [10, null, 'A'],
  [null, 10, 'A'],
  [null, 8, 'B'],
  [10, 8, null],
])('invoice %s delivery %s', (invoice, delivery_note, group) => {
  expect(suggestGroup({ ...c, invoice, delivery_note }).group).toBe(group);
});
it('distinguishes zero from missing', () => {
  expect(suggestGroup({ ...c, received: 0, invoice: 10 }).group).toBe('A');
  expect(suggestGroup({ ...c, received: null, invoice: 10 }).group).toBeNull();
});
it('leaves general complaints for staff to group', () => {
  expect(
    suggestGroup({
      symptom: 'OTHER',
      ordered: null,
      invoice: null,
      delivery_note: null,
      received: null,
    }),
  ).toMatchObject({ group: null, kind: 'manual' });
});
it('accepts a complaint without order quantities', () => {
  expect(
    command.safeParse({
      type: 'create',
      description: 'พนักงานตอบห้วนและวางสาย',
      received_at: '2026-06-11T10:00:00+07:00',
      channel: 'PHONE',
    }).success,
  ).toBe(true);
});
it('rejects negative quantities and actor injection', () => {
  const facts = {
    type: 'facts',
    id: 'C-001',
    version: 1,
    ordered: 5,
    invoice: null,
    delivery_note: null,
    received: 0,
    reason: 'ร้านตรวจนับ',
  };
  expect(command.safeParse(facts).success).toBe(true);
  expect(command.safeParse({ ...facts, received: -1 }).success).toBe(false);
  expect(command.safeParse({ ...facts, actor: 'owner' }).success).toBe(false);
});
