'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CalendarDays, GripVertical, ListTodo } from 'lucide-react';

import type { Complaint, Group } from '@/services/complaint/types/complaint.type';

import { dayMs, shortDay } from '@/utils/date.utils';

import type { Phase } from '@/constants/phases';
import { phases } from '@/constants/phases';

import { canWork, casePhase } from '../_helpers/board';
import { Avatar, status } from '../../_components/shared';
import { useDesk } from '../../Shell';

export function Lane({
    phase,
    title,
    count,
    empty,
    active,
    slot,
    children,
}: {
    phase: Phase;
    title: string;
    count: number;
    empty: boolean;
    active: boolean;
    slot: number | null;
    children: React.ReactNode;
}) {
    const { setNodeRef } = useDroppable({ id: 'lane:' + phase, data: { type: 'lane', phase } });
    return (
        <div ref={setNodeRef} className={'lane ' + phase + (slot != null ? ' over' : '') + (active ? ' ready' : '')}>
            <h3>
                {title}
                <span>{count}</span>
            </h3>
            {children}
            {empty && slot == null && <p className="muted lane-empty">ยังไม่มีกลุ่มในขั้นนี้</p>}
        </div>
    );
}

export function IssueCard({
    group: g,
    members,
    workPhase,
    dropInto,
    overdue,
    today,
    now,
    onOpen,
}: {
    group: Group;
    members: Complaint[];
    workPhase: Phase | null;
    dropInto: boolean;
    overdue: boolean;
    today: string;
    now: number;
    onOpen: (id: string) => void;
}) {
    const { cases, people, tasks, revisions, actions, hypotheses } = useDesk();
    const { setNodeRef } = useDroppable({
        id: workPhase ? 'work:' + g.id + ':' + workPhase : 'group:' + g.id,
        data: { type: 'card', group: g, phase: workPhase ?? g.phase },
    });
    const todo = tasks.filter((t) => t.group_id === g.id);
    const measures = actions.filter((a) => a.revision_id === revisions.find((r) => r.group_id === g.id)?.id);
    const fixing = ['FIX', 'FOLLOW'].includes(g.phase),
        total = fixing ? measures.length : todo.length,
        done = fixing ? measures.filter((a) => a.status === 'REVIEWED' || a.status === 'IMPLEMENTED').length : todo.filter((t) => t.done).length;
    const owner = people.find((p) => p.email === g.owner);
    const pct = total ? Math.round((done / total) * 100) : 0;
    const allMembers = cases.filter((c) => c.group_id === g.id);
    const current = allMembers.filter((c) => Date.parse(c.received_at) >= now - 7 * dayMs).length;
    const prev = allMembers.filter((c) => {
        const t = Date.parse(c.received_at);
        return t >= now - 14 * dayMs && t < now - 7 * dayMs;
    }).length;
    const trend = !prev ? null : Math.round(((current - prev) / prev) * 100);
    const guesses = hypotheses.filter((h) => h.group_id === g.id).length;
    const next =
        g.state === 'REVIEW_REQUIRED'
            ? 'ต้องทบทวน'
            : g.phase === 'WAIT'
              ? owner
                  ? 'ยังไม่มีสาเหตุ'
                  : 'ยังไม่มอบหมาย'
              : g.phase === 'ANALYZE'
                ? guesses
                    ? guesses + ' สาเหตุ'
                    : 'ยังไม่มีสาเหตุ'
                : g.phase === 'FIX'
                  ? total
                      ? done + '/' + total + ' มาตรการ'
                      : 'ยังไม่มีมาตรการ'
                  : 'ติดตามผล';
    return (
        <article ref={setNodeRef} data-group={g.id} className={'issue panel' + (workPhase ? ' work-card' : '') + (dropInto ? ' drop-into' : '')}>
            <div className="issue-top">
                <span className="issue-id">กลุ่ม {g.id}</span>
                <span className={'priority-pill ' + (g.priority === 'สูง' ? 'high' : g.priority === 'ต่ำ' ? 'low' : 'mid')}>ความสำคัญ {g.priority}</span>
            </div>
            <Link className="issue-open" href={'/groups?id=' + g.id}>
                <h3>{g.name}</h3>
            </Link>
            {workPhase ? (
                <p className="issue-note">กลุ่มหลักอยู่ขั้น {phases[g.phase]}</p>
            ) : g.phase === 'FOLLOW' ? (
                <div className="follow-mini">
                    <span>
                        <small>7 วันก่อน</small>
                        <b>{prev} เรื่อง</b>
                    </span>
                    <span>
                        <small>7 วันนี้</small>
                        <b>{current} เรื่อง</b>
                    </span>
                    {trend != null && (
                        <span className="follow-trend">
                            <small>แนวโน้ม</small>
                            <em className={trend <= 0 ? 'ok' : 'danger'}>
                                {trend > 0 ? '+' : ''}
                                {trend}%
                            </em>
                        </span>
                    )}
                </div>
            ) : (
                <p className="issue-note">
                    <small>ขั้นถัดไป</small>
                    {next}
                </p>
            )}
            {!workPhase && g.blocker && (
                <div className="issue-fact danger">
                    <small>ติดขัด</small>
                    <b>{g.blocker}</b>
                </div>
            )}
            {!workPhase && g.phase !== 'FOLLOW' && !!total && done < total && (
                <div className="issue-progress">
                    <div className="issue-meta">
                        <span>
                            <ListTodo size={14} /> {fixing ? 'มาตรการเริ่มใช้' : 'งานเสร็จสิ้น'}
                        </span>
                        <b>
                            {done}/{total}
                        </b>
                    </div>
                    <div className="progress">
                        <i style={{ width: pct + '%' }} />
                    </div>
                </div>
            )}
            <div className="issue-nest">
                <div className="nest-toggle">
                    <span>ข้อร้องเรียนในขั้นนี้</span>
                    <b>{members.length}</b>
                </div>
                {dropInto && <div className="inner-drop">วางในกล่องนี้</div>}
                <div className="nest-list">
                    {members.map((c) => (
                        <NestedCase key={c.id} item={c} group={g} onOpen={onOpen} />
                    ))}
                    {!members.length && <p className="muted nest-empty">{allMembers.length ? 'ยังไม่มีรายการในขั้นนี้' : 'ยังไม่มีข้อร้องเรียน'}</p>}
                </div>
            </div>
            <div className="row foot">
                <span className="person">
                    {owner ? (
                        <>
                            <Avatar name={owner.name} size={26} />
                            {owner.name.split(' ')[0]}
                        </>
                    ) : (
                        <span className="muted">ยังไม่มอบหมาย</span>
                    )}
                </span>
                <small className={overdue ? 'issue-meta overdue' : 'issue-meta'}>
                    <CalendarDays size={14} />
                    {overdue && g.due_day
                        ? 'เกินกำหนด ' + Math.max(1, Math.round((Date.parse(today) - Date.parse(g.due_day)) / dayMs)) + ' วัน'
                        : g.due_day
                          ? shortDay(g.due_day)
                          : 'ไม่ระบุ'}
                </small>
            </div>
        </article>
    );
}

export function NestedCase({ item, group, onOpen }: { item: Complaint; group: Group; onOpen: (id: string) => void }) {
    const { user } = useDesk();
    const editable = canWork(user, group);
    const skipOpen = useRef(false);
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
        id: 'case:' + item.id,
        data: { type: 'case', complaint: item, group },
        disabled: !editable,
    });
    const phase = casePhase(item, group);
    useEffect(() => {
        if (isDragging) skipOpen.current = true;
    }, [isDragging]);
    function openCard() {
        if (skipOpen.current) return;

        onOpen(item.id);
    }

    return (
        <div
            ref={setNodeRef}
            className={'nest-row' + (isDragging ? ' dragging' : '') + (phase !== group.phase ? ' shifted' : '')}
            aria-label={'เปิดข้อร้องเรียน ' + item.id}
            {...(editable ? attributes : { role: 'button', tabIndex: 0 })}
            {...(editable ? listeners : {})}
            onPointerDown={(event) => {
                skipOpen.current = false;
                if (editable) listeners?.onPointerDown?.(event);
            }}
            onClick={openCard}
            onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;

                event.preventDefault();
                openCard();
            }}
        >
            <span className="drag-handle" aria-hidden="true">
                <GripVertical size={14} />
            </span>
            <div className="nest-body">
                <div className="nest-head">
                    <div className="nest-copy">
                        <b>
                            {item.id}
                            {item.status !== 'GROUPED' && <span className={'pill ' + item.status}>{status[item.status]}</span>}
                        </b>
                    </div>
                    <span className="pill nest-phase">{phases[phase]}</span>
                </div>
                <p className="nest-desc">{item.description}</p>
            </div>
        </div>
    );
}
