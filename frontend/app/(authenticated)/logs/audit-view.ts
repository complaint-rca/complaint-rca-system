import type { Change, Department, Group, Person } from '@/services/complaint/types/complaint.type';

import { shortDay, stamp } from '@/utils/date.utils';

import { phases } from '@/constants/phases';

import { actorName, channel, reasons, roles, state, status, symptom } from '../_components/shared';

const hidden = new Set(['id', 'version', 'password_hash', 'created_at']);
const commandTitle: Record<string, string> = {
    create: 'รับเรื่อง',
    edit: 'แก้ไขข้อร้องเรียน',
    group: 'สร้างกลุ่ม',
    confirm: 'ยืนยันสาเหตุ',
    hypothesis: 'เพิ่มสาเหตุที่สงสัย',
    action: 'เพิ่มมาตรการ',
    progress: 'อัปเดตมาตรการ',
    facts: 'แก้จำนวน',
    review: 'ตรวจและจัดกลุ่ม',
    process: 'เปลี่ยนโพรเซสข้อร้องเรียน',
    reorder: 'จัดลำดับกระดาน',
    layout: 'ตำแหน่งการ์ด',
    plan: 'ปรับแผนกลุ่ม',
    task: 'เพิ่มงาน',
    toggle: 'อัปเดตงานย่อย',
    reopen: 'เปิดสอบใหม่',
    employee: 'บันทึกพนักงาน',
    department: 'บันทึกแผนก',
};
const createTitle: Record<string, string> = {
    complaints: 'รับเรื่อง',
    groups: 'สร้างกลุ่ม',
    hypotheses: 'เพิ่มสาเหตุที่สงสัย',
    evidence: 'เพิ่มหลักฐาน',
    revisions: 'ยืนยันสาเหตุ',
    actions: 'เพิ่มมาตรการ',
    tasks: 'เพิ่มงาน',
    users: 'บันทึกพนักงาน',
    departments: 'เพิ่มแผนก',
};
const actionStatus = { PLANNED: 'รอดำเนินการ', IN_PROGRESS: 'กำลังดำเนินการ', IMPLEMENTED: 'รอตรวจสอบผล', REVIEWED: 'ยืนยันผลแล้ว' };
const longFields = new Set(['description', 'missing', 'resolution', 'observation', 'rationale', 'cause', 'statement', 'measure', 'outcome', 'criteria', 'blocker', 'citations']);

export type AuditLookups = {
    groups: Pick<Group, 'id' | 'name'>[];
    people: Pick<Person, 'email' | 'name'>[];
    departments: Pick<Department, 'id' | 'name'>[];
};

function same(a: unknown, b: unknown) {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
function empty(value: unknown) {
    return value == null || value === '';
}
export function fieldLabel(key: string) {
    return reasons[key] ?? key;
}
export function changedKeys(log: Change) {
    const old = log.old_data ?? {};
    const next = log.new_data ?? {};
    return [...new Set([...Object.keys(old), ...Object.keys(next)])].filter((key) => !hidden.has(key) && !same(old[key], next[key]));
}
export function visibleFields(log: Change) {
    const keys = changedKeys(log);
    if (log.old_data) return keys;

    return keys.filter((key) => !empty(log.new_data?.[key]));
}
export function actionTitle(log: Change) {
    if (log.kind !== 'AUDIT') return commandTitle[log.reason] || log.reason;

    if (commandTitle[log.reason]) return commandTitle[log.reason];

    const created = !log.old_data;
    if (created) return createTitle[log.entity] ?? 'สร้าง' + (reasons[log.entity] || log.entity);

    const changed = changedKeys(log);
    if (log.entity === 'complaints' && changed.includes('group_id')) return log.old_data?.group_id ? 'ย้ายกลุ่ม' : 'จัดเข้ากลุ่ม';

    if (changed.length === 1) {
        const only = changed[0];
        if (only === 'status' && log.entity === 'complaints') return 'เปลี่ยนสถานะ';

        if (only === 'status' && log.entity === 'actions') return 'อัปเดตมาตรการ';

        if (only === 'work_phase') return 'เปลี่ยนโพรเซส';

        if (only === 'board_order') return 'จัดลำดับกระดาน';

        if (only === 'state') return 'เปลี่ยนผลสอบสวน';

        if (only === 'done') return 'อัปเดตงานย่อย';

        if (only === 'department') return 'เปลี่ยนแผนก';
    }

    if (log.entity === 'complaints') return 'แก้ไขข้อร้องเรียน';

    return 'แก้ไข' + (reasons[log.entity] || log.entity);
}
export function changeNote(log: Change) {
    if (log.kind !== 'AUDIT' || commandTitle[log.reason] || log.reason === 'Resolve') return null;

    return log.reason;
}
export function noteLabel(note: string) {
    return note === 'ข้อมูลสาธิต' ? 'ที่มา' : 'เหตุผล';
}
export function recordLabel(log: Change, lookups: AuditLookups) {
    const entity = reasons[log.entity] || log.entity;
    if (log.entity === 'groups') {
        const name = lookups.groups.find((g) => g.id === log.record)?.name;
        return entity + ' ' + log.record + (name ? ' · ' + name : '');
    }

    if (log.entity === 'users') return entity + ' ' + actorName(log.record, lookups.people);

    if (log.entity === 'departments') {
        const name = lookups.departments.find((d) => String(d.id) === log.record)?.name;
        return entity + ' ' + (name || log.record);
    }

    if (log.kind !== 'AUDIT') return log.record + ' ' + log.entity;

    return entity + ' ' + log.record;
}
function groupText(id: unknown, lookups: AuditLookups) {
    if (empty(id)) return 'ยังไม่จัดกลุ่ม';

    const name = lookups.groups.find((g) => g.id === id)?.name;
    return String(id) + (name ? ' · ' + name : '');
}
function citationText(value: unknown) {
    if (!Array.isArray(value) || !value.length) return 'ไม่มี';

    return value
        .map((item) => {
            if (!item || typeof item !== 'object') return String(item);

            const row = item as { complaint_id?: string; ref?: string; stance?: string; observation?: string };
            const stance = row.stance === 'FOR' ? 'สนับสนุน' : row.stance === 'AGAINST' ? 'หักล้าง' : row.stance;
            return [row.complaint_id, row.ref, stance, row.observation].filter(Boolean).join(' · ');
        })
        .join('\n');
}
export function formatValue(key: string, value: unknown, entity: string, lookups: AuditLookups) {
    if (empty(value)) return 'ไม่มี';

    if (key === 'citations') return citationText(value);

    if (typeof value === 'boolean') {
        if (key === 'done') return value ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ';

        if (key === 'active') return value ? 'เปิดใช้งาน' : 'ปิดใช้งาน';

        return value ? 'ใช่' : 'ไม่';
    }

    if (key === 'group_id') return groupText(value, lookups);

    if (key === 'status') {
        const code = String(value);
        if (entity === 'actions') return actionStatus[code as keyof typeof actionStatus] || code;

        return status[code as keyof typeof status] || code;
    }

    if (key === 'work_phase') return phases[value as keyof typeof phases] || String(value);

    if (key === 'channel') return channel[value as keyof typeof channel] || String(value);

    if (key === 'symptom') return symptom[value as keyof typeof symptom] || String(value);

    if (key === 'state') return state[value as keyof typeof state] || String(value);

    if (key === 'role') return roles[value as keyof typeof roles] || String(value);

    if (key === 'stance') return value === 'FOR' ? 'สนับสนุน' : value === 'AGAINST' ? 'หักล้าง' : String(value);

    if (key === 'department') return lookups.departments.find((d) => d.id === value)?.name || String(value);

    if ((key === 'owner' || key === 'author') && typeof value === 'string') return actorName(value, lookups.people);

    if (typeof value === 'string' && (key.endsWith('_at') || key === 'due')) return key === 'due' ? shortDay(value) : stamp(value);

    if (typeof value === 'object') return JSON.stringify(value);

    return String(value);
}
export function isLongChange(key: string, before: string, after: string) {
    return longFields.has(key) || before.length > 42 || after.length > 42 || before.includes('\n') || after.includes('\n');
}
