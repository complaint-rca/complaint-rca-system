'use client';
import Link from 'next/link';
import { useEffect } from 'react';

import { useQuery } from '@tanstack/react-query';

import { DateField } from '@/components/shared/date-field';

import { complaintService } from '@/services/complaint/complaint.service';
import type { Group } from '@/services/complaint/types/complaint.type';

import { shortDay, stamp } from '@/utils/date.utils';

import { useSave } from '@/hooks/use-save';

import { Field, fields, reasons, Select } from '../../_components/shared';
import { useDesk } from '../../Shell';

import { GroupPlanForm } from './group-plan-form';

export function Tasks({ group: g, planOpen = false }: { group: Group; planOpen?: boolean }) {
    const { people, tasks, user, cases } = useDesk(),
        save = useSave();
    useEffect(() => {
        if (planOpen) document.getElementById('plan-form')?.scrollIntoView({ block: 'nearest' });
    }, [planOpen]);
    const params = { kind: 'AUDIT', group: g.id };
    const history = useQuery({ queryKey: ['logs', params], queryFn: ({ signal }) => complaintService.logs(params, signal) });
    const members = new Set(cases.filter((c) => c.group_id === g.id).map((c) => c.id));
    const activity = history.data?.filter((l) => l.record === g.id || members.has(l.record)) ?? [];
    const rows = tasks.filter((t) => t.group_id === g.id),
        done = rows.filter((t) => t.done).length,
        can = user.email === g.owner;
    return (
        <div className="stack">
            <section className="panel pad stack">
                <div className="row">
                    <h2>งานที่ต้องทำ</h2>
                    {can && (
                        <button type="button" className="link" onClick={() => document.getElementById('add-task')?.scrollIntoView({ block: 'nearest' })}>
                            ＋ เพิ่มงาน
                        </button>
                    )}
                </div>
                {!rows.length && <p className="muted">ยังไม่มีงาน</p>}
                {!!rows.length && done === rows.length && <p className="muted">ไม่มีงานค้าง</p>}
                {rows
                    .filter((t) => !t.done)
                    .map((t) => (
                        <label key={t.id} className="check task-row">
                            <input
                                key={t.id + '-' + String(t.done)}
                                type="checkbox"
                                disabled={save.isPending || (!can && user.email !== t.owner)}
                                defaultChecked={t.done}
                                onChange={(e) => save.mutate({ type: 'toggle', id: g.id, version: g.version, task: t.id, done: e.target.checked })}
                            />
                            <span>
                                {t.title}
                                <small>
                                    {people.find((p) => p.email === t.owner)?.name?.split(' ')[0]} {t.due_day ? shortDay(t.due_day) : ''}
                                </small>
                            </span>
                        </label>
                    ))}
                {!!done && (
                    <div className="done-tasks">
                        <p className="muted">งานที่เสร็จแล้ว {done} รายการ</p>
                        {rows
                            .filter((t) => t.done)
                            .map((t) => (
                                <label key={t.id} className="check task-row done">
                                    <input
                                        key={t.id + '-' + String(t.done)}
                                        type="checkbox"
                                        disabled={save.isPending || (!can && user.email !== t.owner)}
                                        defaultChecked={t.done}
                                        onChange={(e) => save.mutate({ type: 'toggle', id: g.id, version: g.version, task: t.id, done: e.target.checked })}
                                    />
                                    <span>
                                        {t.title}
                                        <small>
                                            {people.find((p) => p.email === t.owner)?.name?.split(' ')[0]} {t.due_day ? shortDay(t.due_day) : ''}
                                        </small>
                                    </span>
                                </label>
                            ))}
                    </div>
                )}
                {!!rows.length && done < rows.length && (
                    <div className="task-progress">
                        <small>
                            <span>
                                {done}/{rows.length} งานเสร็จสิ้น
                            </span>
                            <b>{Math.round((done / rows.length) * 1000) / 10}%</b>
                        </small>
                        <div className="progress">
                            <i style={{ width: (done / rows.length) * 100 + '%' }} />
                        </div>
                    </div>
                )}
                {can && (
                    <form
                        id="add-task"
                        className="stack"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const form = e.currentTarget,
                                f = fields(form);
                            save.mutate({ type: 'task', id: g.id, version: g.version, title: f.title, owner: f.owner, due: f.due || null }, { onSuccess: () => form.reset() });
                        }}
                    >
                        <Field label="งาน" required>
                            <input name="title" required />
                        </Field>
                        <Field label="ผู้รับผิดชอบ" required>
                            <Select name="owner" options={people.filter((p) => p.active && p.role !== 'ADMIN').map((p) => ({ value: p.email, label: p.name }))} />
                        </Field>
                        <Field label="กำหนดส่ง" optional>
                            <DateField label="กำหนดส่ง" name="due" placeholder="เลือกวันที่" />
                        </Field>
                        <button disabled={save.isPending}>เพิ่มงาน</button>
                    </form>
                )}
                {!!save.error && <p role="alert">บันทึกไม่ได้ กรุณาตรวจข้อมูลและสิทธิ์อีกครั้ง</p>}
            </section>
            {can && <GroupPlanForm key={g.id} group={g} />}
            <section className="panel pad stack">
                <h2>ประวัติกิจกรรม</h2>
                {history.isLoading && <p className="muted">กำลังโหลดกิจกรรม…</p>}
                {activity.slice(0, 5).map((l) => (
                    <p key={l.id}>
                        {l.reason} · {reasons[l.reason] || l.reason} · {l.record}
                        <small>
                            {stamp(l.at)} · {people.find((p) => p.email === l.actor)?.name || l.actor}
                        </small>
                    </p>
                ))}
                {history.isError && <p role="alert">โหลดกิจกรรมไม่ได้</p>}
                {!history.isLoading && !activity.length && <p className="muted">ยังไม่มีกิจกรรม</p>}
                <Link className="link" href={'/logs?group=' + g.id}>
                    ดูกิจกรรมทั้งหมด ({activity.length}) →
                </Link>
            </section>
        </div>
    );
}
