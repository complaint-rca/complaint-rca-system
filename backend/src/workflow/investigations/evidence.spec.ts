import { UnprocessableEntityException } from '@nestjs/common';
import { type Evidence, selectCitations } from './evidence';

const support: Evidence = {
  id: 10,
  hypothesis_id: 1,
  complaint_id: 'C-003',
  stance: 'FOR',
};
const contradiction: Evidence = {
  ...support,
  id: 11,
  hypothesis_id: 2,
  stance: 'AGAINST',
};

it('preserves the full evidence snapshots for the revision', () => {
  const snapshot = { ...support, source: { received: 8 } };
  expect(selectCitations([snapshot, contradiction], [10, 11], 1)).toEqual([
    snapshot,
    contradiction,
  ]);
});
it('requires contradictory evidence even if it was not submitted', () => {
  expect(() => selectCitations([support, contradiction], [10], 1)).toThrow(
    UnprocessableEntityException,
  );
});
it('requires support for the selected hypothesis', () => {
  expect(() => selectCitations([support, contradiction], [10, 11], 2)).toThrow(
    UnprocessableEntityException,
  );
});
it.each([
  [10, 10],
  [10, 99],
])('rejects duplicate or unrelated evidence %i, %i', (a, b) => {
  expect(() => selectCitations([support], [a, b], 1)).toThrow(
    UnprocessableEntityException,
  );
});
