'use client';
import Link from 'next/link';
import { useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock3, FolderKanban, Inbox, MessageSquare, PauseCircle } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { DateField } from '@/components/shared/date-field';

import { complaintService } from '@/services/complaint/complaint.service';
import type { Action, Complaint, Group } from '@/services/complaint/types/complaint.type';

import { dayMs, localDay, shortDay, stamp } from '@/utils/date.utils';

import { phases } from '@/constants/phases';

import { actorName, Avatar, careText, channel, Channel, PageTitle, reasons, Select, state, status, symptom } from '../_components/shared';
import { useDesk } from '../Shell';

const ranges = ['ทั้งหมด', 'วันนี้', 'สัปดาห์นี้', 'เดือนนี้', 'กำหนดเอง'] as const;
const statusColor = { NEW: '#2563eb', NEEDS_INFO: '#d97706', GROUPED: '#7c3aed', CLOSED: '#059669' };
const channelColor = { WEB: '#4f46e5', PHONE: '#0f766e', LINE: '#16a34a', EMAIL: '#2563eb' };
const symptomColor = { SHORTAGE: '#1564fb', DAMAGED: '#dc2626', LATE: '#d97706', OTHER: '#64748b' };
const phaseColor = { WAIT: '#94a3b8', ANALYZE: '#1564fb', FIX: '#10b981', FOLLOW: '#8b5cf6' };
const actionLabel = { PLANNED: 'รอดำเนินการ', IN_PROGRESS: 'กำลังดำเนินการ', IMPLEMENTED: 'รอตรวจสอบผล', REVIEWED: 'ยืนยันผลแล้ว' };
const actionColor = { PLANNED: '#94a3b8', IN_PROGRESS: '#1564fb', IMPLEMENTED: '#d97706', REVIEWED: '#059669' };

function dayOf(value: string) {
    return localDay(Date.parse(value)).slice(0, 10);
}
function addDays(day: string, n: number) {
    return localDay(Date.parse(day + 'T00:00:00+07:00') + n * dayMs).slice(0, 10);
}
function mondayOf(day: string) {
    return addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
}
function pct(n: number, d: number) {
    return d ? Math.round((n / d) * 100) : 0;
}
function monthLabel(day: string) {
    return new Intl.DateTimeFormat('th-TH', { month: 'short', year: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(day + 'T00:00:00+07:00'));
}
function countBy<T extends string>(keys: T[], pick: (key: T) => number) {
    return keys.map((key) => ({ key, n: pick(key) }));
}

function trendOf(rows: Complaint[], first: string, last: string, today: string) {
    if (!rows.length && !first) return [];

    const days = rows.map((c) => dayOf(c.received_at)).sort();
    const start = first || days[0] || today;
    const end = last || days.at(-1) || today;
    if (start > end) return [];

    if (start === end) {
        return Array.from({ length: 24 }, (_, hour) => {
            const hit = rows.filter((c) => Number(localDay(Date.parse(c.received_at)).slice(11, 13)) === hour);
            return { label: String(hour).padStart(2, '0') + ':00', รับเรื่อง: hit.length, ดำเนินการแล้ว: hit.filter((c) => c.status === 'CLOSED').length };
        });
    }

    const span = Math.round((Date.parse(end) - Date.parse(start)) / dayMs) + 1;
    const step = span > 92 ? 'month' : span > 31 ? 'week' : 'day';
    const points: { label: string; รับเรื่อง: number; ดำเนินการแล้ว: number }[] = [];
    for (let cursor = start; cursor <= end;) {
        const next = step === 'month' ? addDays(cursor.slice(0, 8) + '01', 32).slice(0, 8) + '01' : step === 'week' ? addDays(mondayOf(cursor), 7) : addDays(cursor, 1);
        const from = cursor;
        const to = next > end ? addDays(end, 1) : next;
        const hit = rows.filter((c) => {
            const day = dayOf(c.received_at);
            return day >= from && day < to;
        });
        points.push({
            label: step === 'month' ? monthLabel(from) : shortDay(from),
            รับเรื่อง: hit.length,
            ดำเนินการแล้ว: hit.filter((c) => c.status === 'CLOSED').length,
        });
        cursor = next;
        if (points.length > 48) break;
    }

    return points;
}

function Donut({ data, total, caption, stacked }: { data: { name: string; value: number; color: string }[]; total: number; caption: string; stacked?: boolean }) {
    const shown = data.filter((d) => d.value);
    return (
        <div className={'overview-donut' + (stacked ? ' stacked' : '')}>
            <div className="overview-donut-chart">
                {shown.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={shown} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke="none">
                                {shown.map((d) => (
                                    <Cell key={d.name} fill={d.color} />
                                ))}
                            </Pie>
                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                ) : (
                    <p className="muted">ยังไม่มีข้อมูล</p>
                )}
                <div className="overview-donut-center">
                    <strong>{total}</strong>
                    <small>{caption}</small>
                </div>
            </div>
            <ul>
                {data.map((d) => (
                    <li key={d.name}>
                        <i style={{ background: d.color }} />
                        <span>{d.name}</span>
                        <b>{d.value}</b>
                        <small>{pct(d.value, total)}%</small>
                        <em>
                            <u style={{ width: pct(d.value, total) + '%', background: d.color }} />
                        </em>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function StackBar({ items }: { items: { name: string; n: number; color: string }[] }) {
    const total = items.reduce((sum, item) => sum + item.n, 0);
    return (
        <div className="overview-stack">
            <div className="overview-stackbar" aria-hidden="true">
                {items.map((item) => (item.n ? <i key={item.name} style={{ width: pct(item.n, total) + '%', background: item.color }} title={item.name} /> : null))}
                {!total && <i style={{ width: '100%', background: '#e8eef8' }} />}
            </div>
            <ul>
                {items.map((item) => (
                    <li key={item.name}>
                        <i style={{ background: item.color }} />
                        <span>{item.name}</span>
                        <b>{item.n}</b>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function Overview() {
    const { groups, people, departments, cases, actions, revisions, owners, tasks } = useDesk();
    const [range, set] = useState<(typeof ranges)[number]>('ทั้งหมด'),
        [dep, choose] = useState(''),
        [from, start] = useState(''),
        [to, end] = useState('');
    const today = localDay().slice(0, 10);
    const first = range === 'วันนี้' ? today : range === 'สัปดาห์นี้' ? mondayOf(today) : range === 'เดือนนี้' ? today.slice(0, 8) + '01' : range === 'กำหนดเอง' ? from : '';
    const last = range === 'กำหนดเอง' ? to : range === 'ทั้งหมด' ? '' : today;
    const ids = groups.filter((g) => !dep || people.find((p) => p.email === g.owner)?.department === Number(dep)).map((g) => g.id);
    const rows = cases.filter((c) => {
        const day = dayOf(c.received_at);
        return (!dep || ids.includes(c.group_id || '')) && day >= first && (!last || day <= last);
    });
    const grouped = groups.filter((g) => rows.some((c) => c.group_id === g.id));
    const load = groups.filter((g) => !dep || people.find((p) => p.email === g.owner)?.department === Number(dep));
    const team = [
        ...owners.filter((o) => !dep || people.find((p) => p.email === o.email)?.department === Number(dep)),
        ...(load.some((g) => !g.owner) ? [{ email: '', name: 'ยังไม่มอบหมาย' }] : []),
    ];
    const currentRevision = (g: Group) => revisions.find((r) => r.group_id === g.id)?.id;
    const work = actions.filter((a) => grouped.some((g) => g.state === 'CONFIRMED' && currentRevision(g) === a.revision_id));
    const liveActions = actions.filter((a) => load.some((g) => g.state === 'CONFIRMED' && currentRevision(g) === a.revision_id));
    const groupTasks = tasks.filter((t) => load.some((g) => g.id === t.group_id));
    const openCases = rows.filter((c) => c.status !== 'CLOSED');
    const closedCases = rows.filter((c) => c.status === 'CLOSED');
    const waiting = rows.filter((c) => !c.group_id && c.status === 'NEW');
    const parked = rows.filter((c) => c.status === 'NEEDS_INFO');
    const overdueGroups = load.filter((g) => g.due_day && g.due_day < today);
    const blockedGroups = load.filter((g) => g.blocker);
    const urgentGroups = load.filter((g) => g.priority === 'สูง');
    const lateActions = liveActions.filter((a) => a.due_day < today && ['PLANNED', 'IN_PROGRESS'].includes(a.status));
    const openTasks = groupTasks.filter((t) => !t.done);
    const lateTasks = openTasks.filter((t) => t.due_day && t.due_day < today);
    const reviewed = work.filter((a) => a.status === 'REVIEWED').length;
    const trend = trendOf(rows, first, last, today);
    const statusSlices = countBy(Object.keys(status) as Complaint['status'][], (key) => rows.filter((c) => c.status === key).length).map((item) => ({
        name: status[item.key],
        value: item.n,
        color: statusColor[item.key],
    }));
    const channelSlices = countBy(Object.keys(channel) as Complaint['channel'][], (key) => rows.filter((c) => c.channel === key).length).map((item) => ({
        name: channel[item.key],
        value: item.n,
        color: channelColor[item.key],
    }));
    const symptomBars = countBy(Object.keys(symptom) as Complaint['symptom'][], (key) => rows.filter((c) => c.symptom === key).length).map((item) => ({
        name: symptom[item.key],
        จำนวน: item.n,
        fill: symptomColor[item.key],
    }));
    const phaseItems = countBy(Object.keys(phases) as Group['phase'][], (key) => load.filter((g) => g.phase === key).length).map((item) => ({
        name: phases[item.key],
        n: item.n,
        color: phaseColor[item.key],
    }));
    const stateItems = countBy(Object.keys(state) as Group['state'][], (key) => load.filter((g) => g.state === key).length).map((item) => ({
        name: state[item.key],
        n: item.n,
        color: item.key === 'CONFIRMED' ? '#059669' : item.key === 'REVIEW_REQUIRED' ? '#d97706' : '#2563eb',
    }));
    const actionItems = countBy(Object.keys(actionLabel) as Action['status'][], (key) => liveActions.filter((a) => a.status === key).length).map((item) => ({
        name: actionLabel[item.key],
        n: item.n,
        color: actionColor[item.key],
    }));
    const deptAll = [
        ...departments
            .filter((d) => !dep || d.id === Number(dep))
            .map((d) => ({
                name: d.name,
                n: rows.filter((c) => people.find((p) => p.email === groups.find((g) => g.id === c.group_id)?.owner)?.department === d.id).length,
            })),
        ...(!dep ? [{ name: 'ยังไม่จัดกลุ่ม', n: rows.filter((c) => !c.group_id).length }] : []),
    ]
        .filter((d) => dep || d.n || ['บริการลูกค้า', 'คลังสินค้า', 'โลจิสติกส์', 'บัญชี', 'ยังไม่จัดกลุ่ม'].includes(d.name))
        .sort((a, b) => b.n - a.n);
    const deptBars = deptAll.length > 6 ? [...deptAll.slice(0, 5), { name: 'อื่น ๆ', n: deptAll.slice(5).reduce((sum, d) => sum + d.n, 0) }] : deptAll;
    const deptMax = Math.max(...deptBars.map((d) => d.n), 1);
    const ranked = grouped
        .map((g) => ({ g, n: rows.filter((c) => c.group_id === g.id).length, open: rows.filter((c) => c.group_id === g.id && c.status !== 'CLOSED').length }))
        .sort((a, b) => b.n - a.n)
        .slice(0, 6);
    const attention = [
        ...waiting.slice(0, 3).map((c) => ({ href: '/complaints?case=' + c.id, title: c.id + ' · รอจัดกลุ่ม', meta: c.description, tone: 'info' as const })),
        ...parked.slice(0, 3).map((c) => ({ href: '/complaints?status=NEEDS_INFO', title: c.id + ' · พักรอข้อมูล', meta: c.missing || c.description, tone: 'warn' as const })),
        ...overdueGroups.slice(0, 3).map((g) => ({ href: '/groups?id=' + g.id, title: g.id + ' · ' + g.name, meta: 'เกินกำหนด ' + shortDay(g.due_day!), tone: 'danger' as const })),
        ...blockedGroups.slice(0, 3).map((g) => ({ href: '/groups?id=' + g.id, title: g.id + ' · ' + g.name, meta: g.blocker || 'งานติดขัด', tone: 'warn' as const })),
        ...lateActions.slice(0, 3).map((a) => {
            const g = groups.find((g) => g.id === revisions.find((r) => r.id === a.revision_id)?.group_id);
            return { href: '/actions', title: a.measure, meta: (g ? g.id + ' · ' : '') + 'มาตรการเกินกำหนด ' + shortDay(a.due_day), tone: 'danger' as const };
        }),
    ].slice(0, 8);
    const recentCases = [...rows].sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at)).slice(0, 6);
    const params = { kind: 'AUDIT', page: 1, ...(dep && { department: dep }), ...(first && { from: first }), ...(last && { to: last }) };
    const logs = useQuery({ queryKey: ['logs', params], queryFn: ({ signal }) => complaintService.logs(params, signal) });
    const recent = (logs.data ?? []).filter((l) => l.actor !== 'SYSTEM').slice(0, 6);
    const fallback = logs.data?.slice(0, 6);
    const activity = recent.length ? recent : fallback;
    const alerts = [
        { href: '/complaints?status=NEW', label: 'รอจัดกลุ่ม', n: waiting.length, Icon: Inbox },
        { href: '/complaints?status=NEEDS_INFO', label: 'พักรอข้อมูล', n: parked.length, Icon: PauseCircle },
        { href: '/groups', label: 'กลุ่มเกินกำหนด', n: overdueGroups.length, Icon: Clock3 },
        { href: '/groups', label: 'งานติดขัด', n: blockedGroups.length, Icon: AlertTriangle },
        { href: '/actions', label: 'มาตรการเกินกำหนด', n: lateActions.length, Icon: ClipboardCheck },
        { href: '/groups', label: 'งานย่อยค้าง', n: openTasks.length, Icon: FolderKanban },
    ];

    return (
        <div className="overview-page">
            <PageTitle title="ภาพรวม" />
            <div className="chip-filters">
                {ranges.map((t) => (
                    <button key={t} aria-pressed={range === t} onClick={() => set(t)}>
                        {t}
                    </button>
                ))}
                <Select label="ช่วงเวลา" value={range} onChange={(value) => set(value as (typeof ranges)[number])} options={ranges.map((t) => ({ value: t, label: t }))} />
                {range === 'กำหนดเอง' && (
                    <div className="dates">
                        <DateField label="เริ่ม" max={to} value={from} onChange={start} />
                        <DateField label="สิ้นสุด" value={to} min={from} onChange={end} />
                    </div>
                )}
                <Select
                    label="แผนก"
                    value={dep}
                    onChange={choose}
                    options={[{ value: '', label: 'ทุกแผนก' }, ...departments.map((d) => ({ value: String(d.id), label: d.name }))]}
                />
            </div>
            {last && first > last && <p role="alert">วันเริ่มต้นต้องไม่เกินวันสิ้นสุด</p>}
            <div className="overview-alerts">
                {alerts.map(({ href, label, n, Icon }) => (
                    <Link key={label} href={href} className={'overview-alert' + (n ? ' hot' : '')}>
                        <Icon size={16} />
                        <span>{label}</span>
                        <b>{n}</b>
                    </Link>
                ))}
            </div>
            <div className="metrics overview-metrics">
                {(
                    [
                        ['ข้อร้องเรียน', rows.length, '', MessageSquare, '/complaints'],
                        ['ยังเปิดอยู่', openCases.length, pct(openCases.length, rows.length) + '%', Clock3, '/complaints'],
                        ['ดำเนินการแล้ว', closedCases.length, pct(closedCases.length, rows.length) + '%', CheckCircle2, '/complaints?status=CLOSED'],
                        ['กลุ่มปัญหา', grouped.length, urgentGroups.length ? 'เร่งด่วน ' + urgentGroups.length : '', FolderKanban, '/groups'],
                        ['ตรวจสอบผลแล้ว', reviewed + '/' + work.length, liveActions.length + ' มาตรการ', ClipboardCheck, '/actions'],
                        [
                            'งานย่อยเสร็จ',
                            groupTasks.filter((t) => t.done).length + '/' + groupTasks.length,
                            lateTasks.length ? 'เกินกำหนด ' + lateTasks.length : '',
                            FolderKanban,
                            '/groups',
                        ],
                    ] as const
                ).map(([t, n, hint, Icon, href]) => (
                    <Link key={t} href={href}>
                        <span className="metric-card">
                            <i>
                                <Icon size={26} />
                            </i>
                            <span>
                                <b>{t}</b>
                                {hint ? <small>{hint}</small> : null}
                            </span>
                            <strong>{n}</strong>
                        </span>
                    </Link>
                ))}
            </div>
            <div className="overview-grid overview-hero">
                <section className="panel pad overview-fill">
                    <div className="row">
                        <h2>แนวโน้มการรับเรื่อง</h2>
                        {range === 'วันนี้' ? <small>รายชั่วโมง</small> : null}
                    </div>
                    <div className="chart overview-trend">
                        {trend.length ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={trend}>
                                    <CartesianGrid vertical={false} stroke="#e4eaf4" />
                                    <XAxis dataKey="label" minTickGap={28} tick={{ fontSize: 11 }} />
                                    <YAxis allowDecimals={false} width={32} />
                                    <Tooltip />
                                    <Area type="monotone" dataKey="รับเรื่อง" stroke="#1564fb" fill="#dbe7ff" strokeWidth={2} />
                                    <Area type="monotone" dataKey="ดำเนินการแล้ว" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <p className="muted">ไม่มีข้อร้องเรียนในช่วงนี้</p>
                        )}
                    </div>
                </section>
                <section className="panel pad overview-fill">
                    <h2>สถานะข้อร้องเรียน</h2>
                    <Donut data={statusSlices} total={rows.length} caption="เรื่อง" />
                </section>
            </div>
            <div className="overview-grid overview-thirds">
                <section className="panel pad overview-fill">
                    <h2>ประเภทปัญหา</h2>
                    <div className="chart overview-bars">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={symptomBars} layout="vertical" margin={{ left: 8, right: 12 }}>
                                <XAxis type="number" allowDecimals={false} />
                                <YAxis type="category" dataKey="name" width={92} />
                                <Tooltip />
                                <Bar dataKey="จำนวน" radius={[0, 8, 8, 0]} maxBarSize={36}>
                                    {symptomBars.map((item) => (
                                        <Cell key={item.name} fill={item.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </section>
                <section className="panel pad overview-fill">
                    <h2>ช่องทางรับเรื่อง</h2>
                    <Donut data={channelSlices} total={rows.length} caption="เรื่อง" stacked />
                </section>
                <section className="panel pad stack overview-fill">
                    <h2>ความคืบหน้ากลุ่มปัญหา</h2>
                    <StackBar items={phaseItems} />
                    <h3>ผลสอบสวน</h3>
                    <StackBar items={stateItems} />
                </section>
            </div>
            <div className="overview-grid overview-split">
                <section className="panel pad stack">
                    <div className="row">
                        <h2>มาตรการแก้ไข</h2>
                        <Link className="link" href="/actions">
                            เปิดการแก้ไข →
                        </Link>
                    </div>
                    <StackBar items={actionItems} />
                    <div className="overview-rate">
                        <span>
                            ตรวจผลแล้ว
                            <b>
                                {reviewed}/{work.length || 0}
                            </b>
                        </span>
                        <div className="progress">
                            <i style={{ width: pct(reviewed, work.length) + '%' }} />
                        </div>
                        {lateActions.length ? <small>เกินกำหนด {lateActions.length} รายการ</small> : null}
                    </div>
                </section>
                <section className="panel pad stack">
                    <h2>ข้อร้องเรียนตามแผนก</h2>
                    {deptBars.map((d) => (
                        <div className="overview-hbar" key={d.name}>
                            <span title={d.name}>{d.name}</span>
                            <div className="progress">
                                <i style={{ width: pct(d.n, deptMax) + '%' }} />
                            </div>
                            <b>{d.n}</b>
                        </div>
                    ))}
                    {!deptBars.length && <p className="muted">ยังไม่มีข้อมูล</p>}
                </section>
            </div>
            <div className="overview-grid overview-split">
                <section className="panel pad stack">
                    <div className="row">
                        <h2>กลุ่มที่มีเรื่องมาก</h2>
                        <Link className="link" href="/groups?view=board">
                            เปิดกระดานปัญหา →
                        </Link>
                    </div>
                    {ranked.map(({ g, n, open }) => (
                        <Link className="overview-rank" key={g.id} href={'/groups?id=' + g.id}>
                            <span>
                                <b>
                                    {g.id} · {g.name}
                                </b>
                                <small>
                                    {phases[g.phase]} · {state[g.state]} · เปิด {open}
                                </small>
                            </span>
                            <strong>{n}</strong>
                            <div className="progress">
                                <i style={{ width: pct(n, ranked[0]?.n || 1) + '%' }} />
                            </div>
                        </Link>
                    ))}
                    {!ranked.length && <p className="muted">ยังไม่มีกลุ่มในช่วงนี้</p>}
                </section>
                <section className="panel pad stack">
                    <div className="row">
                        <h2>ต้องติดตาม</h2>
                        <small>{attention.length ? attention.length + ' รายการ' : 'ไม่มีรายการค้าง'}</small>
                    </div>
                    {attention.map((item) => (
                        <Link className={'overview-watch ' + item.tone} key={item.title + item.meta} href={item.href}>
                            <b>{item.title}</b>
                            <small>{item.meta}</small>
                        </Link>
                    ))}
                </section>
            </div>
            <div className="master">
                <section className="panel pad stack">
                    <div className="row">
                        <h2>ภาระงานทีม</h2>
                        <Link className="link" href="/groups?view=board">
                            เปิดกระดานปัญหา →
                        </Link>
                    </div>
                    {team.map((o) => {
                        const mine = load.filter((g) => (o.email ? g.owner === o.email : !g.owner));
                        const late = mine.filter((g) => g.due_day && g.due_day < today).length;
                        const blocked = mine.filter((g) => g.blocker).length;
                        const open = mine.reduce((sum, g) => sum + cases.filter((c) => c.group_id === g.id && c.status !== 'CLOSED').length, 0);
                        return (
                            <div className="workload" key={o.email || 'none'}>
                                <div className="row">
                                    <span className="person">
                                        <Avatar name={o.name} size={28} />
                                        <b>{o.name}</b>
                                    </span>
                                    <small>
                                        {mine.length} กลุ่ม · เปิด {open} เรื่อง
                                        {late ? ' · เกินกำหนด ' + late : ''}
                                        {blocked ? ' · ติดขัด ' + blocked : ''}
                                    </small>
                                </div>
                                <div className="progress">
                                    <i
                                        style={{
                                            width: pct(mine.length, Math.max(...team.map((t) => load.filter((g) => (t.email ? g.owner === t.email : !g.owner)).length), 1)) + '%',
                                        }}
                                    />
                                </div>
                                {mine.map((g) => (
                                    <Link className="row" key={g.id} href={'/groups?id=' + g.id}>
                                        <span className="link">
                                            {g.id} · {g.name}
                                        </span>
                                        <small>
                                            {phases[g.phase]} · {careText(cases.filter((c) => c.group_id === g.id))}
                                        </small>
                                    </Link>
                                ))}
                                {!mine.length && <p className="muted">ยังไม่มีกลุ่มในความรับผิดชอบ</p>}
                            </div>
                        );
                    })}
                    {!team.length && <p className="muted">ไม่พบผู้รับผิดชอบในแผนกนี้</p>}
                </section>
                <section className="panel pad stack">
                    <div className="row">
                        <h2>เรื่องล่าสุด</h2>
                        <Link className="link" href="/complaints">
                            ดูข้อร้องเรียนทั้งหมด →
                        </Link>
                    </div>
                    {recentCases.map((c) => (
                        <Link className="overview-case" key={c.id} href={'/complaints?case=' + c.id}>
                            <span>
                                <b>{c.id}</b>
                                <small>{c.description}</small>
                            </span>
                            <Channel value={c.channel} />
                            <em className={'pill ' + c.status}>{status[c.status]}</em>
                        </Link>
                    ))}
                    {!recentCases.length && <p className="muted">ไม่มีข้อร้องเรียนในช่วงนี้</p>}
                </section>
            </div>
            <section className="panel pad stack">
                <div className="row">
                    <h2>กิจกรรมล่าสุดตามผู้ดำเนินการ</h2>
                    <Link className="link" href="/logs">
                        ดูประวัติทั้งหมด →
                    </Link>
                </div>
                <div className="overview-activity">
                    {activity?.map((l) => (
                        <div className="activity-item" key={l.id}>
                            <Avatar name={actorName(l.actor, people)} size={32} />
                            <div>
                                <strong>{actorName(l.actor, people)}</strong>
                                <div>
                                    {reasons[l.reason] || l.reason} · {reasons[l.entity] || l.entity} {l.record}
                                </div>
                                <small>{stamp(l.at)}</small>
                            </div>
                        </div>
                    ))}
                </div>
                {!activity?.length && (logs.isLoading ? 'กำลังโหลด…' : logs.error ? 'โหลดประวัติไม่ได้' : 'ไม่พบกิจกรรม')}
            </section>
        </div>
    );
}
