'use client';
import Link from 'next/link';
import { useState } from 'react';

import { AlertTriangle, ArrowLeftRight, MessageSquare, Repeat } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { DateField } from '@/components/shared/date-field';
import { DateRangeField } from '@/components/shared/date-range-field';

import type { Complaint } from '@/services/complaint/types/complaint.type';

import { atBangkok, dayMs, localDay, stamp } from '@/utils/date.utils';

import { useSave } from '@/hooks/use-save';

import { ComplaintDetail } from '../_components/complaint-detail';
import { Dialog, Feedback, Field, fields, PageTitle, state, status } from '../_components/shared';
import { useDesk } from '../Shell';

const phases = { PLANNED: 'วางแผนแล้ว', IN_PROGRESS: 'กำลังดำเนินการ', IMPLEMENTED: 'เริ่มใช้แล้ว', REVIEWED: 'ติดตามแล้ว' };
const nextStep = { PLANNED: 'IN_PROGRESS', IN_PROGRESS: 'IMPLEMENTED', IMPLEMENTED: 'REVIEWED', REVIEWED: null } as const;
function period(cases: Complaint[], start: number, end = start + 7 * dayMs) {
    return cases.filter((c) => Date.parse(c.received_at) >= start && Date.parse(c.received_at) < end);
}
function day(ms: number) {
    return localDay(ms).slice(0, 10);
}
function latestWindow(now: number) {
    return day(now - 6 * dayMs);
}
function addDays(value: string, n: number) {
    return day(Date.parse(value + 'T00:00:00+07:00') + n * dayMs);
}
function reportDay(date: string) {
    return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(
        new Date(date.includes('T') ? date : date + 'T00:00:00+07:00'),
    );
}
function changeText(prev: number, current: number) {
    if (!prev && !current) return '—';

    const diff = current - prev;
    if (!diff) return 'เท่าเดิม';

    return (diff > 0 ? '+' : '') + diff + ' เรื่อง';
}
function changeTone(prev: number, current: number) {
    if (current > prev) return 'up';

    if (current < prev) return 'down';

    return '';
}
function groupLabel(id: string, name: string) {
    return /^[A-Z]$/.test(id) ? id : name.length > 10 ? name.slice(0, 10) + '…' : name;
}
export function FollowUp({ groupId, stage, actionId, view }: { groupId?: string; stage?: string; actionId?: number; view?: 'measure' | 'result' } = {}) {
    const [now] = useState(Date.now);
    const { actions, revisions, groups, cases, people, user, notify } = useDesk(),
        save = useSave();
    const [from, setFrom] = useState(() => latestWindow(now)),
        [to, setTo] = useState(() => day(now)),
        [selected, setSelected] = useState(''),
        [show, setShow] = useState<{ id: string; start: number; end: number } | null>(null);
    const start = Date.parse((from || latestWindow(now)) + 'T00:00:00+07:00');
    const end = Date.parse((to || day(now)) + 'T00:00:00+07:00') + dayMs;
    const span = Math.max(dayMs, end - start);
    function setRange(nextFrom: string, nextTo: string) {
        setFrom(nextFrom);
        setTo(nextTo);
    }

    const ordered = [...groups].sort((a, b) => {
        const rank = (id: string) => (/^[A-Z]$/.test(id) ? id : 'Z' + id);
        return rank(a.id).localeCompare(rank(b.id), 'th');
    });
    const series = ordered.map((g) => {
        const members = cases.filter((c) => c.group_id === g.id);
        return {
            ...g,
            prev: period(members, start - span, start).length,
            current: period(members, start, end).length,
            label: groupLabel(g.id, g.name),
        };
    });
    const prevTotal = period(cases, start - span, start).length;
    const currentTotal = period(cases, start, end).length;
    const groupedCurrent = series.reduce((n, g) => n + g.current, 0);
    const groupedPrev = series.reduce((n, g) => n + g.prev, 0);
    const ungroupedCurrent = currentTotal - groupedCurrent;
    const ungroupedPrev = prevTotal - groupedPrev;
    const listed = series.filter((g) => cases.some((c) => c.group_id === g.id) || g.prev || g.current);
    const repeatCount = listed.filter((g) => g.prev && g.current).length;
    const urgent = listed.filter((g) => g.priority === 'สูง' || g.blocker);
    const urgentCount = urgent.length;
    const visible = actions.filter(
        (a) =>
            !groupId ||
            (revisions.find((r) => r.id === a.revision_id)?.group_id === groupId && (!actionId || a.id === actionId) && (!stage || (stage === 'follow') === !!a.implemented_at)),
    );
    const item = cases.find((c) => c.id === selected);
    const implemented = actions.find((a) => a.implemented_at)?.implemented_at;
    function count(id: string, at: number, until: number, n: number) {
        return (
            <button className="link report-count" onClick={() => setShow({ id, start: at, end: until })}>
                {n} เรื่อง
            </button>
        );
    }

    return (
        <>
            {!groupId && (
                <PageTitle title="รายงาน" sub="เทียบจำนวนข้อร้องเรียนรายกลุ่มในช่วงที่เลือก กับช่วงก่อนหน้าที่ยาวเท่ากัน">
                    <button
                        onClick={() => {
                            const latest = Date.now();
                            setRange(latestWindow(latest), day(latest));
                        }}
                    >
                        7 วันล่าสุด
                    </button>
                </PageTitle>
            )}
            <div className={'stack' + (!groupId ? ' report-page' : '')}>
                {!groupId && (
                    <div className="metrics report-metrics">
                        <div>
                            <span className="metric-card">
                                <i>
                                    <MessageSquare size={22} />
                                </i>
                                <span>
                                    <b>รับเรื่อง</b>
                                    <small>
                                        {reportDay(day(start))} – {reportDay(day(end - dayMs))}
                                    </small>
                                    <small>
                                        ในกลุ่ม {groupedCurrent} · ยังไม่จัดกลุ่ม {ungroupedCurrent}
                                    </small>
                                </span>
                                <strong>{currentTotal}</strong>
                            </span>
                        </div>
                        <div>
                            <span className="metric-card">
                                <i>
                                    <ArrowLeftRight size={22} />
                                </i>
                                <span>
                                    <b>ช่วงก่อนหน้า</b>
                                    <small>
                                        {reportDay(day(start - span))} – {reportDay(day(start - dayMs))}
                                    </small>
                                    <small>
                                        ในกลุ่ม {groupedPrev} · ยังไม่จัดกลุ่ม {ungroupedPrev}
                                    </small>
                                </span>
                                <strong>{prevTotal}</strong>
                            </span>
                        </div>
                        <div>
                            <span className="metric-card">
                                <i>
                                    <Repeat size={22} />
                                </i>
                                <span>
                                    <b>พบซ้ำ</b>
                                    <small>มีเรื่องทั้งสองช่วง</small>
                                </span>
                                <strong>{repeatCount}</strong>
                            </span>
                        </div>
                        <div>
                            <span className="metric-card">
                                <i>
                                    <AlertTriangle size={22} />
                                </i>
                                <span>
                                    <b>เร่งด่วน</b>
                                    <small>ความสำคัญสูงหรืองานติดขัด</small>
                                </span>
                                <strong>{urgentCount}</strong>
                            </span>
                        </div>
                    </div>
                )}
                {!groupId && (
                    <section className="panel pad stack">
                        <div className="row">
                            <div>
                                <h2>ข้อร้องเรียนรายกลุ่ม</h2>
                                <small>กดจำนวนเรื่องเพื่อเปิดรายชื่อในช่วงนั้น</small>
                            </div>
                            <div className="actions">
                                <button
                                    onClick={() => {
                                        const measureStart = implemented ? day(Date.parse(implemented)) : latestWindow(now);
                                        setRange(measureStart, implemented ? addDays(measureStart, 6) : day(now));
                                    }}
                                >
                                    ช่วงเริ่มใช้มาตรการ
                                </button>
                                <div className="dates">
                                    <DateRangeField label="ช่วงวันที่เปรียบเทียบ" from={from} to={to} onChange={setRange} />
                                </div>
                            </div>
                        </div>
                        <div className="actions report-legend">
                            <span className="key prev">
                                {reportDay(day(start - span))} – {reportDay(day(start - dayMs))}
                            </span>
                            <span className="key">
                                {reportDay(day(start))} – {reportDay(day(end - dayMs))}
                            </span>
                        </div>
                        {prevTotal || currentTotal ? (
                            listed.some((g) => g.prev || g.current) ? (
                                <div className="chart report-chart">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={listed.filter((g) => g.prev || g.current)} barGap={4}>
                                            <CartesianGrid vertical={false} stroke="#e2e8f4" />
                                            <XAxis dataKey="label" interval={0} tick={{ fontSize: 12 }} />
                                            <YAxis allowDecimals={false} width={30} />
                                            <Tooltip
                                                formatter={(value, name) => [value + ' เรื่อง', name]}
                                                labelFormatter={(_, payload) => {
                                                    const row = payload?.[0]?.payload as { id?: string; name?: string } | undefined;
                                                    return row?.id && row?.name ? row.id + ' · ' + row.name : '';
                                                }}
                                            />
                                            <Bar dataKey="prev" name="ช่วงก่อน" fill="#c5d4f0" radius={[5, 5, 0, 0]} maxBarSize={42} />
                                            <Bar dataKey="current" name="ช่วงที่เลือก" fill="#1564fb" radius={[5, 5, 0, 0]} maxBarSize={42} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <p className="muted report-empty">ช่วงนี้มีแต่เรื่องที่ยังไม่จัดกลุ่ม</p>
                            )
                        ) : (
                            <p className="muted report-empty">ไม่มีข้อร้องเรียนในช่วงนี้</p>
                        )}
                        <div className="report-table">
                            <div className="report-table-head">
                                <span>กลุ่ม</span>
                                <span>ช่วงก่อน</span>
                                <span>ช่วงที่เลือก</span>
                                <span>เปลี่ยน</span>
                            </div>
                            {listed.map((g) => (
                                <div key={g.id} className="compare report-row">
                                    <Link href={'/groups?id=' + g.id}>
                                        <span className="report-group">
                                            {g.id} · {g.name}
                                        </span>
                                        <small>
                                            {state[g.state]} · {people.find((p) => p.email === g.owner)?.name || g.owner}
                                            {g.priority === 'สูง' ? ' · เร่งด่วน' : ''}
                                            {g.prev && g.current ? ' · พบซ้ำ' : ''}
                                        </small>
                                    </Link>
                                    {count(g.id, start - span, start, g.prev)}
                                    {count(g.id, start, end, g.current)}
                                    <strong className={'report-delta ' + changeTone(g.prev, g.current)}>{changeText(g.prev, g.current)}</strong>
                                </div>
                            ))}
                        </div>
                        <small className="report-foot">
                            ในกลุ่ม {groupedCurrent} เรื่อง · ยังไม่จัดกลุ่ม {ungroupedCurrent} เรื่อง · รวม {currentTotal} เรื่อง
                        </small>
                    </section>
                )}
                {!groupId && (
                    <div className="master report-split">
                        <section className="panel pad stack">
                            <h2>ปัญหาที่เกิดซ้ำ</h2>
                            {listed
                                .filter((g) => g.prev && g.current)
                                .map((g) => (
                                    <Link key={g.id} className="report-watch" href={'/groups?id=' + g.id}>
                                        <span>
                                            <b>
                                                {g.id} · {g.name}
                                            </b>
                                            <small>
                                                {g.prev} เรื่อง → {g.current} เรื่อง
                                            </small>
                                        </span>
                                        <strong className={'report-delta ' + changeTone(g.prev, g.current)}>{changeText(g.prev, g.current)}</strong>
                                    </Link>
                                ))}
                            {!listed.some((g) => g.prev && g.current) && <p className="muted">ไม่มีกลุ่มที่มีเรื่องทั้งสองช่วง</p>}
                        </section>
                        <section className="panel pad stack">
                            <h2>ประเด็นเร่งด่วน</h2>
                            {urgent.map((g) => (
                                <Link key={g.id} className="report-watch" href={'/groups?id=' + g.id}>
                                    <span>
                                        <b>
                                            {g.id} · {g.name}
                                        </b>
                                        <small>{g.blocker || 'ความสำคัญสูง'}</small>
                                    </span>
                                </Link>
                            ))}
                            {!urgent.length && <p className="muted">ไม่มีกลุ่มเร่งด่วน</p>}
                        </section>
                    </div>
                )}
                {!groupId && <h2>ผลก่อนและหลังเริ่มใช้มาตรการ</h2>}
                {!visible.length && <p className="muted">ยังไม่มีรายการในขั้นนี้</p>}
                {visible.map((a) => {
                    const rev = revisions.find((r) => r.id === a.revision_id)!,
                        g = groups.find((g) => g.id === rev.group_id)!;
                    const current = g.state === 'CONFIRMED' && revisions.find((r) => r.group_id === g.id)?.id === rev.id;
                    const next = nextStep[a.status],
                        t = a.implemented_at ? Date.parse(a.implemented_at) : 0,
                        members = cases.filter((c) => c.group_id === g.id),
                        after = period(members, t).length,
                        before = period(members, t - 7 * dayMs).length;
                    const showFollow = view !== 'measure';
                    const showMeasure = view !== 'result';
                    const showForm =
                        next &&
                        current &&
                        (user.email === g.owner || user.email === a.owner) &&
                        (view === 'result' ? next === 'REVIEWED' : view === 'measure' ? next !== 'REVIEWED' : true);
                    return (
                        <section key={a.id} className="panel pad stack report-action">
                            {showMeasure && (
                                <>
                                    <div className="row">
                                        <Link className="link" href={'/groups?id=' + g.id}>
                                            กลุ่ม {g.id} · ข้อสรุปรุ่น {rev.revision}
                                        </Link>
                                        <span className="pill">{current ? phases[a.status] : 'ทบทวนข้อสรุปเดิม'}</span>
                                    </div>
                                    <div>
                                        <h3>{a.measure}</h3>
                                        <p className="muted">
                                            {people.find((p) => p.email === a.owner)?.name || a.owner} · กำหนดส่ง {reportDay(a.due_day)}
                                        </p>
                                    </div>
                                </>
                            )}
                            {view === 'result' && <h3>{a.measure}</h3>}
                            {showFollow && a.implemented_at && (
                                <div className="report-follow">
                                    <small>เริ่มใช้ {stamp(a.implemented_at)} น.</small>
                                    <div className="report-follow-nums">
                                        <div>
                                            <small>7 วันก่อนใช้</small>
                                            {count(g.id, t - 7 * dayMs, t, before)}
                                        </div>
                                        <div>
                                            <small>7 วันหลังใช้</small>
                                            {count(g.id, t, t + 7 * dayMs, after)}
                                        </div>
                                        <div>
                                            <small>เปลี่ยน</small>
                                            <strong className={'report-delta ' + changeTone(before, after)}>{changeText(before, after)}</strong>
                                        </div>
                                    </div>
                                    {after > 0 && <p>ยังพบข้อร้องเรียนหลังเริ่มใช้</p>}
                                    {now < t + 7 * dayMs && <small>ยังไม่ครบ 7 วัน</small>}
                                </div>
                            )}
                            {showFollow && a.outcome && (
                                <p>
                                    ผลการติดตาม · {a.outcome} {a.reviewed_at && stamp(a.reviewed_at)}
                                </p>
                            )}
                            {showForm && (
                                <form
                                    className="stack"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        const f = fields(e.currentTarget);
                                        save.mutate(
                                            {
                                                type: 'progress',
                                                id: g.id,
                                                version: g.version,
                                                action: a.id,
                                                status: next,
                                                implemented_at: f.when ? atBangkok(f.when) : undefined,
                                                outcome: f.outcome,
                                            },
                                            { onSuccess: () => notify('อัปเดตมาตรการแล้ว') },
                                        );
                                    }}
                                >
                                    {next === 'IMPLEMENTED' && (
                                        <Field label="วันเวลาเริ่มใช้จริง" required>
                                            <DateField label="วันเวลาเริ่มใช้จริง" name="when" withTime defaultValue={localDay()} required />
                                        </Field>
                                    )}
                                    {next === 'REVIEWED' && (
                                        <Field label="ผลการติดตาม" required>
                                            <textarea name="outcome" required />
                                        </Field>
                                    )}
                                    <Feedback
                                        label={{ IN_PROGRESS: 'เริ่มดำเนินการ', IMPLEMENTED: 'บันทึกวันเริ่มใช้', REVIEWED: 'บันทึกผลการติดตาม' }[next]}
                                        pending={save.isPending}
                                        error={save.error}
                                    />
                                </form>
                            )}
                        </section>
                    );
                })}
            </div>
            {show && (
                <Dialog title={'กลุ่ม ' + show.id + ' · ' + reportDay(day(show.start)) + ' – ' + reportDay(day(show.end - dayMs))} onClose={() => setShow(null)}>
                    {period(
                        cases.filter((c) => c.group_id === show.id),
                        show.start,
                        show.end,
                    ).length === 0
                        ? 'ไม่มีเรื่องในช่วงนี้'
                        : period(
                              cases.filter((c) => c.group_id === show.id),
                              show.start,
                              show.end,
                          ).map((c) => (
                              <button className="member" key={c.id} onClick={() => setSelected(c.id)}>
                                  <b>{c.id}</b>
                                  <span className="copy">{c.description}</span>
                                  <span className={'pill ' + c.status}>{status[c.status]}</span>
                              </button>
                          ))}
                </Dialog>
            )}
            {item && <ComplaintDetail item={item} close={() => setSelected('')} />}
        </>
    );
}
