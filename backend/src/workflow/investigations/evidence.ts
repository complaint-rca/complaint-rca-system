import { requireCondition } from '../../common/rules';

export type Evidence = {
  id: number;
  hypothesis_id: number;
  complaint_id: string;
  stance: 'FOR' | 'AGAINST';
};

export function selectCitations(
  eligible: Evidence[],
  ids: number[],
  hypothesisId: number,
) {
  const requested = new Set(ids);
  const selected = eligible.filter((row) => requested.has(row.id));
  const supportsHypothesis = selected.some(
    (row) => row.hypothesis_id === hypothesisId && row.stance === 'FOR',
  );
  requireCondition(
    selected.length === ids.length && supportsHypothesis,
    'เลือกหลักฐานสนับสนุนของสาเหตุที่สงสัยและเคสในกลุ่ม',
  );
  requireCondition(
    eligible.every((row) => row.stance !== 'AGAINST' || requested.has(row.id)),
    'รวมหลักฐานโต้แย้งทั้งหมดและอธิบายเหตุผลที่ยืนยัน',
  );
  return selected;
}
