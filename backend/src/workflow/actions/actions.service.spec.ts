import { UnprocessableEntityException } from '@nestjs/common';
import type { CommandOf } from '../command.schema';
import { validateProgress } from './actions.service';

const progress: CommandOf<'progress'> = {
  type: 'progress',
  action: 1,
  id: 'B',
  version: 1,
  status: 'IMPLEMENTED',
};
it('requires the previous step and an actual implementation date', () => {
  const started = { ...progress, implemented_at: '2026-01-31T11:20:00Z' };
  expect(() => validateProgress('PLANNED', started)).toThrow(
    UnprocessableEntityException,
  );
  expect(() => validateProgress('IN_PROGRESS', progress)).toThrow(
    UnprocessableEntityException,
  );
  expect(() =>
    validateProgress('IN_PROGRESS', {
      ...progress,
      implemented_at: '2999-01-31T11:20:00Z',
    }),
  ).toThrow(UnprocessableEntityException);
  expect(() => validateProgress('IN_PROGRESS', started)).not.toThrow();
});
it('requires an outcome to finish the review', () => {
  const review = { ...progress, status: 'REVIEWED' } as const;
  expect(() => validateProgress('IMPLEMENTED', review)).toThrow(
    UnprocessableEntityException,
  );
  expect(() =>
    validateProgress('IMPLEMENTED', { ...review, outcome: '2 cases' }),
  ).not.toThrow();
});
