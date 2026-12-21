'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { RotateCcw, Search, X } from 'lucide-react';

import { DateField } from '@/components/shared/date-field';

import { complaintService } from '@/services/complaint/complaint.service';
import type { Change } from '@/services/complaint/types/complaint.type';

import { shortStamp, stamp } from '@/utils/date.utils';

import { errorText } from '@/lib/axios';

import { actorName, Avatar, Pager, PageTitle, reasons, Select } from '../_components/shared';
import { useDesk } from '../Shell';

import type { AuditLookups } from './audit-view';
import { actionTitle, changeNote, fieldLabel, formatValue, isLongChange, noteLabel, recordLabel, visibleFields } from './audit-view';

const tabs = { AUDIT: 'การเปลี่ยนแปลงข้อมูล', EVENT: 'เหตุการณ์และข้อผิดพลาด', ERROR: 'ข้อผิดพลาด' };

function ChangeDetail({ log, lookups, onClose }: { log: Change; lookups: AuditLookups; onClose: () => void }) {
    const { people } = lookups;
    const note = changeNote(log);
    const fields = log.kind === 'AUDIT' ? visibleFields(log) : [];
    const created = log.kind === 'AUDIT' && !log.old_data;
    return (
        <section className="panel audit-detail">
            <button className="icon detail-close" aria-label="ปิดรายละเอียด" onClick={onClose}>
                <X size={18} />
            </button>
            <p className="audit-kicker">{log.kind === 'AUDIT' ? 'รายละเอียดการเปลี่ยนแปลง' : log.kind === 'ERROR' ? 'ข้อผิดพลาด' : 'เหตุการณ์ระบบ'}</p>
            <h2>{actionTitle(log)}</h2>
            <div className="audit-record">
                <strong>{recordLabel(log, lookups)}</strong>
                {log.entity === 'complaints' && (
                    <Link className="link" href={'/complaints?case=' + log.record}>
                        เปิดข้อร้องเรียน →
                    </Link>
                )}
                {log.entity === 'groups' && (
                    <Link className="link" href={'/groups?id=' + log.record}>
                        เปิดกลุ่ม →
                    </Link>
                )}
            </div>
            <p className="audit-meta">
                {actorName(log.actor, people)}
                <span>{stamp(log.at)}</span>
            </p>
            {log.kind === 'AUDIT' && (
                <div className="audit-changes">
                    <h3>{created ? 'ข้อมูลที่บันทึก' : 'สิ่งที่เปลี่ยน'}</h3>
                    {!fields.length ? (
                        <p className="muted">ไม่มีรายการ</p>
                    ) : (
                        fields.map((key) => {
                            const before = formatValue(key, log.old_data?.[key], log.entity, lookups);
                            const after = formatValue(key, log.new_data?.[key], log.entity, lookups);
                            const stacked = created || isLongChange(key, before, after);
                            return (
                                <div key={key} className={'audit-change' + (stacked ? ' stacked' : '')}>
                                    <b>{fieldLabel(key)}</b>
                                    {created ? (
                                        <div className="audit-to">{after}</div>
                                    ) : stacked ? (
                                        <>
                                            <div className="audit-pair">
                                                <small>เดิม</small>
                                                <span className="audit-from">{before}</span>
                                            </div>
                                            <div className="audit-pair">
                                                <small>ใหม่</small>
                                                <span className="audit-to">{after}</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="audit-flow">
                                            <span className="audit-from">{before}</span>
                                            <span className="audit-arrow" aria-hidden="true">
                                                →
                                            </span>
                                            <span className="audit-to">{after}</span>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            )}
            {note && (
                <div className="audit-note">
                    <small>{noteLabel(note)}</small>
                    <p>{note}</p>
                </div>
            )}
            <small className="audit-tech">รหัสเหตุการณ์ · {log.request_id}</small>
        </section>
    );
}

export function Activity() {
    const { user, people, groups, departments } = useDesk(),
        params = useSearchParams();
    const lookups = { groups, people, departments };
    const [f, set] = useState({ group: params.get('group') || '', q: params.get('q') || '', kind: 'AUDIT', page: 1, from: '', to: '', actor: '', entity: '' });
    const values = { ...f, from: f.from || undefined, to: f.to || undefined };
    const logs = useQuery({
        queryKey: ['logs', values],
        queryFn: ({ signal }) => complaintService.logs(Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')), signal),
    });
    const [selected, pick] = useState<number>();
    const [detail, setDetail] = useState(true);
    const rows = logs.data?.slice(0, 30) ?? [];
    const l = detail ? (rows.find((x) => x.id === selected) ?? rows[0]) : undefined;
    return (
        <>
            <PageTitle title="ประวัติการเปลี่ยนแปลง" />
            <section className="panel">
                <div className="tabs">
                    {Object.entries(tabs)
                        .filter(([k]) => k !== 'ERROR' && (k === 'AUDIT' || user.role === 'ADMIN'))
                        .map(([k, v]) => (
                            <button
                                key={k}
                                aria-pressed={k === f.kind || (k === 'EVENT' && f.kind === 'ERROR')}
                                onClick={() => set({ ...f, kind: k === 'EVENT' ? 'EVENT' : k, group: '', entity: '', page: 1 })}
                            >
                                {v}
                            </button>
                        ))}
                    {user.role === 'ADMIN' && f.kind !== 'AUDIT' && (
                        <>
                            <button aria-pressed={f.kind === 'EVENT'} onClick={() => set({ ...f, kind: 'EVENT', page: 1 })}>
                                เหตุการณ์ระบบ
                            </button>
                            <button aria-pressed={f.kind === 'ERROR'} onClick={() => set({ ...f, kind: 'ERROR', page: 1 })}>
                                ข้อผิดพลาด
                            </button>
                        </>
                    )}
                </div>
                <div className="filters">
                    {f.group && <button onClick={() => set({ ...f, group: '', page: 1 })}>กลุ่ม {f.group} ×</button>}
                    <label className="search">
                        <Search size={17} />
                        <input
                            aria-label="ค้นหาประวัติ"
                            type="search"
                            value={f.q}
                            placeholder="ค้นหาเลขที่รายการหรือรายละเอียด"
                            onChange={(e) => set({ ...f, q: e.target.value, page: 1 })}
                        />
                    </label>
                    <Select
                        label="ผู้ดำเนินการ"
                        value={f.actor}
                        onChange={(actor) => set({ ...f, page: 1, actor })}
                        options={[{ value: '', label: 'ทุกผู้ใช้' }, ...people.map((p) => ({ value: p.email, label: p.name }))]}
                    />
                    {f.kind === 'AUDIT' && (
                        <Select
                            label="ประเภท"
                            value={f.entity}
                            onChange={(entity) => set({ ...f, page: 1, entity })}
                            options={[
                                { value: '', label: 'ทุกประเภท' },
                                ...['groups', 'complaints', 'actions', 'users', 'departments', 'tasks', 'hypotheses', 'revisions', 'evidence'].map((k) => ({
                                    value: k,
                                    label: reasons[k],
                                })),
                            ]}
                        />
                    )}
                    <div className="dates">
                        <DateField label="จากวันที่" max={f.to} value={f.from} onChange={(from) => set({ ...f, from, page: 1 })} />
                        <DateField label="ถึงวันที่" value={f.to} min={f.from || undefined} onChange={(to) => set({ ...f, to, page: 1 })} />
                    </div>
                    <button className="link" onClick={() => set({ group: '', q: '', kind: f.kind, page: 1, from: '', to: '', actor: '', entity: '' })}>
                        <RotateCcw size={15} />
                        รีเซ็ต
                    </button>
                </div>
                {logs.isError ? (
                    <p role="alert">{errorText(logs.error)}</p>
                ) : !rows.length ? (
                    <div className="blank">{logs.isLoading ? 'กำลังโหลด…' : 'ไม่พบประวัติ'}</div>
                ) : (
                    <div className="master logs">
                        <div>
                            <div className="record head log-head">
                                <b>วันเวลา</b>
                                <b>ผู้ดำเนินการ</b>
                                <b>การเปลี่ยนแปลง</b>
                                <b>รายการอ้างอิง</b>
                                <b />
                            </div>
                            {rows.map((x) => (
                                <button
                                    className="log record"
                                    key={x.id}
                                    aria-pressed={l?.id === x.id}
                                    onClick={() => {
                                        pick(x.id);
                                        setDetail(true);
                                    }}
                                >
                                    <span>{shortStamp(x.at)}</span>
                                    <span className="person">
                                        <Avatar name={actorName(x.actor, people)} size={28} />
                                        <span>
                                            {actorName(x.actor, people)}
                                            <small>{x.actor}</small>
                                        </span>
                                    </span>
                                    <span>{actionTitle(x)}</span>
                                    <b>{x.record}</b>
                                    <span className="chev">›</span>
                                </button>
                            ))}
                        </div>
                        {l && <ChangeDetail log={l} lookups={lookups} onClose={() => setDetail(false)} />}
                    </div>
                )}
                <footer className="row">
                    <span>
                        แสดง 1–{rows.length} จาก {rows.length}
                        {(logs.data?.length ?? 0) > 30 ? '+' : ''} รายการ
                    </span>
                    <Pager page={f.page} more={(logs.data?.length ?? 0) > 30} onChange={(page) => set({ ...f, page })} />
                </footer>
            </section>
        </>
    );
}
