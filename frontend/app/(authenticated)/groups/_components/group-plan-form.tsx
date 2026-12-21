'use client';
import { useState } from 'react';

import { DateField } from '@/components/shared/date-field';

import type { Group } from '@/services/complaint/types/complaint.type';

import { useSave } from '@/hooks/use-save';

import { Feedback, Field, fields, Select } from '../../_components/shared';
import { useDesk } from '../../Shell';

export function GroupPlanForm({ group }: { group: Group }) {
    const { owners, notify } = useDesk();
    const save = useSave();
    // Keep the original form mounted until the user saves or explicitly discards it.
    const [draft, setDraft] = useState<Group | null>(null);
    const [accepted, setAccepted] = useState<number | null>(null);
    const g = draft ?? group;
    const checkedVersion = accepted ?? g.version;
    const stale = checkedVersion !== group.version;
    return (
        <section className="panel pad stack" id="plan-form">
            <h2>จัดการกลุ่มและกำหนดส่ง</h2>
            <form
                key={g.version}
                onChange={() => setDraft((current) => current ?? group)}
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (stale) return;

                    const f = fields(e.currentTarget);
                    save.mutate(
                        { type: 'plan', id: g.id, version: checkedVersion, owner: f.owner, priority: f.priority as 'สูง' | 'กลาง' | 'ต่ำ', blocker: f.blocker, due: f.due || null },
                        {
                            onSuccess: () => {
                                setDraft(null);
                                setAccepted(null);
                                notify('ปรับแผนแล้ว');
                            },
                        },
                    );
                }}
            >
                <Field label="เจ้าของกลุ่ม" required>
                    <Select
                        onChange={() => setDraft((current) => current ?? group)}
                        name="owner"
                        defaultValue={g.owner}
                        options={owners.map((p) => ({ value: p.email, label: p.name }))}
                    />
                </Field>
                <Field label="ความสำคัญ" required>
                    <Select
                        onChange={() => setDraft((current) => current ?? group)}
                        name="priority"
                        defaultValue={g.priority}
                        options={[
                            { value: 'สูง', label: 'สูง' },
                            { value: 'กลาง', label: 'กลาง' },
                            { value: 'ต่ำ', label: 'ต่ำ' },
                        ]}
                    />
                </Field>
                <Field label="กำหนดส่ง" optional>
                    <DateField label="กำหนดส่ง" name="due" onChange={() => setDraft((current) => current ?? group)} defaultValue={g.due_day || ''} placeholder="เลือกวันที่" />
                </Field>
                <Field label="งานติดขัด" optional>
                    <input name="blocker" defaultValue={g.blocker || ''} />
                </Field>
                <fieldset disabled={save.isPending} className="contents">
                    {stale ? (
                        <div className="warning" role="alert">
                            มีผู้แก้ไขแผน ร่างของคุณยังอยู่
                            <p>
                                ข้อมูลล่าสุด · {group.owner} · {group.priority} · {group.due_day || 'ไม่กำหนดส่ง'} · {group.blocker || 'ไม่มีงานติดขัด'}
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setAccepted(group.version);
                                    save.reset();
                                }}
                            >
                                ตรวจแล้ว ใช้ร่างของฉัน
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setDraft(null);
                                    setAccepted(null);
                                    save.reset();
                                }}
                            >
                                ทิ้งร่างและโหลดข้อมูลล่าสุด
                            </button>
                        </div>
                    ) : (
                        <Feedback label="บันทึกการเปลี่ยนแปลง" pending={save.isPending} error={save.error} />
                    )}
                </fieldset>
            </form>
        </section>
    );
}
