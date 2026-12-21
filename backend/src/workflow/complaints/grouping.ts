import type { CommandOf } from '../command.schema';

type GroupingInput = Pick<
  CommandOf<'create'>,
  'symptom' | 'ordered' | 'invoice' | 'delivery_note' | 'received'
>;

export type GroupSuggestion = {
  group: string | null;
  reason: string;
  kind: 'suggest' | 'missing' | 'manual';
};

export function suggestGroup(input: GroupingInput): GroupSuggestion {
  const { ordered, invoice, delivery_note: deliveryNote, received } = input;
  if (input.symptom === 'DAMAGED')
    return {
      group: 'C',
      reason: 'ตรวจสภาพสินค้าและภาพถ่ายขณะรับของ',
      kind: 'suggest',
    };
  if (input.symptom === 'LATE')
    return {
      group: 'D',
      reason: 'ตรวจเวลานัดส่งเทียบเวลารับจริง',
      kind: 'suggest',
    };
  if (input.symptom !== 'SHORTAGE')
    return {
      group: null,
      reason: 'อ่านข้อความแล้วเลือกกลุ่มที่ตรงกับปัญหา',
      kind: 'manual',
    };

  if (deliveryNote !== null && invoice !== null && deliveryNote !== invoice) {
    return {
      group: null,
      reason: 'บิลและใบส่งของระบุยอดต่างกัน ตรวจรอบส่งก่อนจัดกลุ่ม',
      kind: 'missing',
    };
  }
  if (received === null)
    return { group: null, reason: 'ขอจำนวนที่ร้านนับได้จริง', kind: 'missing' };
  const documented = deliveryNote ?? invoice;
  if (documented === null)
    return {
      group: null,
      reason: 'ขอจำนวนในใบส่งของหรือใบแจ้งหนี้จากร้าน',
      kind: 'missing',
    };
  if (received < documented) {
    const source = deliveryNote === null ? 'บิล' : 'ใบส่งของ';
    const next =
      deliveryNote === null ? 'ควรขอใบส่งของเพิ่ม' : 'ตรวจการโหลดและตรวจรับ';
    return {
      group: 'A',
      reason: `${source}ระบุ ${documented} กล่อง รับจริง ${received} กล่อง ขาด ${documented - received} กล่อง ${next}`,
      kind: 'suggest',
    };
  }
  if (ordered !== null && received === deliveryNote && ordered > deliveryNote) {
    return {
      group: 'B',
      reason: `รับครบ ${received} ตามใบส่งของ แต่สั่งไว้ ${ordered} กล่อง ตรวจว่ามีการแบ่งส่งหรือไม่`,
      kind: 'suggest',
    };
  }
  return {
    group: null,
    reason: 'ตรวจความเกี่ยวข้องและหน่วยสินค้าก่อนเลือกกลุ่ม',
    kind: 'missing',
  };
}
