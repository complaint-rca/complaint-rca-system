import { UnprocessableEntityException } from '@nestjs/common';
import type { CommandOf } from '../command.schema';
import { validateReview } from './review';

const grouped = { status: 'GROUPED', group_id: 'A', version: 1 } as const;
const move: CommandOf<'review'> = {
  type: 'review',
  id: 'C-003',
  status: 'GROUPED',
  group: 'B',
  version: 1,
  reason: 'updated delivery note',
};

it('allows reassignment and releasing a case to the pending queue', () => {
  expect(() => validateReview(grouped, move)).not.toThrow();
  expect(() =>
    validateReview(grouped, { ...move, status: 'NEEDS_INFO', group: null }),
  ).not.toThrow();
});
it('keeps a paused case in its group and can still release it', () => {
  expect(() =>
    validateReview(grouped, { ...move, status: 'NEEDS_INFO', group: 'A' }),
  ).not.toThrow();
  expect(() =>
    validateReview(grouped, { ...move, status: 'NEEDS_INFO', group: null }),
  ).not.toThrow();
  expect(() =>
    validateReview(grouped, { ...move, status: 'NEEDS_INFO', group: 'B' }),
  ).toThrow(UnprocessableEntityException);
});
it('keeps the original group when closing or reopening', () => {
  expect(() => validateReview(grouped, { ...move, status: 'CLOSED' })).toThrow(
    UnprocessableEntityException,
  );
  expect(() => validateReview({ ...grouped, status: 'CLOSED' }, move)).toThrow(
    UnprocessableEntityException,
  );
  expect(() =>
    validateReview(grouped, { ...move, status: 'CLOSED', group: 'A' }),
  ).not.toThrow();
});
it('rejects a move to the same group', () => {
  expect(() => validateReview(grouped, { ...move, group: 'A' })).toThrow(
    UnprocessableEntityException,
  );
});
it('closes and reopens a case that has no group', () => {
  const pending = { status: 'NEW', group_id: null, version: 1 } as const;
  const paused = { status: 'NEEDS_INFO', group_id: null, version: 1 } as const;
  const closed = { status: 'CLOSED', group_id: null, version: 1 } as const;
  expect(() =>
    validateReview(pending, { ...move, status: 'CLOSED', group: null }),
  ).not.toThrow();
  expect(() =>
    validateReview(paused, { ...move, status: 'CLOSED', group: null }),
  ).not.toThrow();
  expect(() =>
    validateReview(closed, { ...move, status: 'NEW', group: null }),
  ).not.toThrow();
  expect(() =>
    validateReview(closed, { ...move, status: 'GROUPED', group: null }),
  ).toThrow(UnprocessableEntityException);
  expect(() =>
    validateReview(pending, { ...move, status: 'CLOSED', group: 'A' }),
  ).toThrow(UnprocessableEntityException);
});
