'use client';
import Link from 'next/link';
import { useState } from 'react';

import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock3, Play, Plus, Search } from 'lucide-react';

import { localDay, shortDay } from '@/utils/date.utils';

import { Avatar, Dialog, Pager, PageTitle, Select } from '../_components/shared';
import { FollowUp } from '../follow-up/FollowUp';
import { InvestigationForm } from '../groups/Investigation';
import { useDesk } from '../Shell';

const labels = { PLANNED: 'รอดำเนินการ', IN_PROGRESS: 'กำลังดำเนินการ', IMPLEMENTED: 'รอตรวจสอบผล', REVIEWED: 'ยืนยันผลแล้ว' };
const icons = { PLANNED: Clock3, IN_PROGRESS: Play, IMPLEMENTED: ClipboardCheck, REVIEWED: CheckCircle2, late: AlertTriangle };
export function Actions() {
    const { user, groups, people, actions, revisions, departments } = useDesk();
    const [q, search] = useState(''),
        [dep, department] = useState(''),
        [owner, assign] = useState(''),
        [status, filter] = useState(''),
        [category, kind] = useState(''),
        [group, add] = useState(''),
        [selected, show] = useState(0),
        [page, setPage] = useState(1);
    const eligible = groups.filter((g) => g.owner === user.email && g.state === 'CONFIRMED');
    const current = eligible.find((g) => g.id === group);
    const rows = actions.map((a) => {
        const g = groups.find((g) => g.id === revisions.find((r) => r.id === a.revision_id)?.group_id)!;
        return {
            ...a,
            g,
            p: people.find((p) => p.email === a.owner),
            valid: g.state === 'CONFIRMED' && revisions.find((r) => r.group_id === g.id)?.id === a.revision_id,
            late: a.due_day < localDay().slice(0, 10) && ['PLANNED', 'IN_PROGRESS'].includes(a.status),
        };
    });
    const list = rows.filter(
        (a) =>
            a.valid &&
            (!dep || a.p?.department === Number(dep)) &&
            (!owner || owner === a.owner) &&
            (!category || category === a.category) &&
            (a.measure + a.g.name).toLowerCase().includes(q.toLowerCase()),
    );
    const visible = list.filter((a) => !status || (status === 'late' ? a.late : a.status === status));
    const size = 12;
    const pages = Math.max(1, Math.ceil(visible.length / size));
    const currentPage = Math.min(page, pages);
    const paged = visible.slice((currentPage - 1) * size, currentPage * size);
    const choose = (apply: () => void) => {
        apply();
        setPage(1);
    };

    const item = rows.find((a) => a.id === selected);
    const canAct = (a: (typeof rows)[number]) => user.email === a.g.owner || user.email === a.owner;
    const actionLabel = { PLANNED: 'เริ่มงาน', IN_PROGRESS: 'บันทึกผล', IMPLEMENTED: 'ตรวจสอบผล', REVIEWED: 'ดูผล' };
    return (
        <>
            <PageTitle title="มาตรการแก้ไขและป้องกัน">
                {user.role === 'OWNER' && (
                    <button className="primary" onClick={() => add('choose')}>
                        <Plus size={18} />
                        เพิ่มมาตรการ
                    </button>
                )}
            </PageTitle>
            <div className="metrics action-metrics">
                {Object.entries({ ...labels, late: 'เกินกำหนด' }).map(([k, t]) => {
                    const Icon = icons[k as keyof typeof icons];
                    return (
                        <button key={k} aria-pressed={status === k} onClick={() => choose(() => filter(k === status ? '' : k))}>
                            <span className="metric-card">
                                <i>
                                    <Icon size={18} />
                                </i>
                                <span>
                                    {t}
                                    <strong>{list.filter((a) => (k === 'late' ? a.late : a.status === k)).length}</strong>
                                </span>
                            </span>
                        </button>
                    );
                })}
            </div>
            <div className="filters action-filters">
                <label className="search">
                    <Search size={17} />
                    <input aria-label="ค้นหามาตรการ" placeholder="ค้นหามาตรการ" value={q} onChange={(e) => choose(() => search(e.target.value))} />
                </label>
                <Select
                    label="แผนก"
                    defaultValue=""
                    onChange={(value) => choose(() => department(value))}
                    options={[{ value: '', label: 'ทุกแผนก' }, ...departments.map((d) => ({ value: String(d.id), label: d.name }))]}
                />
                <Select
                    label="ผู้รับผิดชอบ"
                    value={owner}
                    onChange={(value) => choose(() => assign(value))}
                    options={[{ value: '', label: 'ผู้รับผิดชอบ' }, ...people.filter((p) => p.role === 'OWNER').map((p) => ({ value: p.email, label: p.name }))]}
                />
                <Select
                    label="สถานะ"
                    value={status === 'late' ? '' : status}
                    onChange={(value) => choose(() => filter(value))}
                    options={[{ value: '', label: 'ทุกสถานะ' }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))]}
                />
                <Select
                    label="ประเภท"
                    defaultValue=""
                    onChange={(value) => choose(() => kind(value))}
                    options={[
                        { value: '', label: 'ทุกประเภท' },
                        { value: 'แก้ไข', label: 'แก้ไข' },
                        { value: 'ป้องกัน', label: 'ป้องกัน' },
                    ]}
                />
                <button aria-pressed={owner === user.email} onClick={() => choose(() => assign(owner === user.email ? '' : user.email))}>
                    งานของฉัน
                </button>
            </div>
            <section className="panel data action-table">
                <div className="record head action-row">
                    <b>มาตรการ</b>
                    <b>กลุ่มปัญหา</b>
                    <b>ผู้รับผิดชอบ</b>
                    <b>กำหนดเสร็จ</b>
                    <b>สถานะ</b>
                    <b>งาน</b>
                </div>
                {paged.map((a) => {
                    const Icon = icons[a.late ? 'late' : a.status];
                    const overdueDays = a.late ? Math.max(1, Math.round((Date.parse(localDay().slice(0, 10)) - Date.parse(a.due_day)) / 86400000)) : 0;
                    return (
                        <div className="record action-row" key={a.id} onClick={() => show(a.id)}>
                            <strong>
                                {a.measure}
                                <small className="action-kind">{a.category}</small>
                            </strong>
                            <Link className="link" href={'/groups?id=' + a.g.id} title={a.g.id + ' · ' + a.g.name} onClick={(e) => e.stopPropagation()}>
                                {a.g.id} · {a.g.name}
                            </Link>
                            <span className="person">
                                <Avatar name={a.p?.name || a.owner} size={28} />
                                {a.p?.name}
                            </span>
                            <span className={'action-due' + (a.late ? ' danger' : '')}>{a.late ? 'เกิน ' + overdueDays + ' วัน' : shortDay(a.due_day)}</span>
                            <button
                                className={'pill action-status ' + (a.late ? 'NEEDS_INFO' : a.status)}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    show(a.id);
                                }}
                            >
                                <Icon size={14} />
                                {a.late ? 'เกินกำหนด' : labels[a.status]}
                            </button>
                            {canAct(a) && a.status !== 'REVIEWED' ? (
                                <button
                                    className="action-btn"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        show(a.id);
                                    }}
                                >
                                    {actionLabel[a.status]}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="icon chev"
                                    aria-label={'เปิด ' + a.measure}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        show(a.id);
                                    }}
                                >
                                    ›
                                </button>
                            )}
                        </div>
                    );
                })}
                {!visible.length && <p className="blank">ไม่พบมาตรการ</p>}
                <footer className="row">
                    <span>
                        แสดง {visible.length ? (currentPage - 1) * size + 1 : 0}–{Math.min(currentPage * size, visible.length)} จาก {visible.length} รายการ
                    </span>
                    <Pager page={currentPage} more={currentPage * size < visible.length} total={visible.length} size={size} onChange={setPage} />
                </footer>
            </section>
            {item && (
                <Dialog title={labels[item.status]} onClose={() => show(0)}>
                    <FollowUp groupId={item.g.id} actionId={item.id} />
                </Dialog>
            )}
            {group && !current && (
                <Dialog title="เลือกกลุ่มที่ยืนยันต้นเหตุแล้ว" onClose={() => add('')}>
                    <div className="action-pick">
                        {eligible.length ? (
                            eligible.map((g) => (
                                <button key={g.id} onClick={() => add(g.id)}>
                                    <b>{g.id}</b>
                                    <span>{g.name}</span>
                                </button>
                            ))
                        ) : (
                            <p className="blank">ยังไม่มีกลุ่มที่ยืนยันต้นเหตุ</p>
                        )}
                    </div>
                </Dialog>
            )}
            {current && <InvestigationForm group={current} mode="action" close={() => add('')} />}
        </>
    );
}
