export const phases = { WAIT: 'รอวิเคราะห์', ANALYZE: 'กำลังวิเคราะห์', FIX: 'ดำเนินการแก้ไข', FOLLOW: 'ติดตามผล' };
export type Phase = keyof typeof phases;
