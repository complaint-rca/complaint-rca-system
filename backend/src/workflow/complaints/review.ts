import { requireCondition } from '../../common/rules';
import type { CommandOf, ComplaintStatus } from '../command.schema';

export type ComplaintState = {
  status: ComplaintStatus;
  group_id: string | null;
  version: number;
};

const transitions: Record<ComplaintStatus, ComplaintStatus[]> = {
  NEW: ['GROUPED', 'NEEDS_INFO', 'CLOSED'],
  GROUPED: ['GROUPED', 'CLOSED', 'NEEDS_INFO'],
  NEEDS_INFO: ['NEW', 'GROUPED', 'CLOSED'],
  CLOSED: ['GROUPED', 'NEW'],
};

export function validateReview(
  current: ComplaintState,
  review: CommandOf<'review'>,
) {
  const { status, group } = review;
  requireCondition(
    transitions[current.status].includes(status),
    'เปลี่ยนสถานะข้ามขั้นไม่ได้',
  );
  if (status === 'NEW')
    requireCondition(group === null, 'ตรวจกลุ่มและสถานะอีกครั้ง');
  if (status === 'GROUPED')
    requireCondition(group !== null, 'ตรวจกลุ่มและสถานะอีกครั้ง');
  if (status === 'NEEDS_INFO' && group !== null)
    requireCondition(group === current.group_id, 'พักรอข้อมูลโดยไม่ย้ายกลุ่ม');
  if (status === 'CLOSED' || current.status === 'CLOSED') {
    requireCondition(
      current.group_id === group,
      'กรุณาแยกการย้ายกลุ่มออกจากการปิดหรือเปิดเคส',
    );
  }
  if (current.status === 'CLOSED' && status === 'NEW')
    requireCondition(group === null, 'ตรวจกลุ่มและสถานะอีกครั้ง');
  if (current.status === 'CLOSED' && status === 'GROUPED')
    requireCondition(group !== null, 'ตรวจกลุ่มและสถานะอีกครั้ง');
  if (status === current.status)
    requireCondition(current.group_id !== group, 'เลือกกลุ่มใหม่');
}
