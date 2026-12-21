'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { DragEndEvent, DragMoveEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { AlertTriangle, CalendarDays, CheckCircle2, FolderKanban, Inbox, Search, UserRound } from 'lucide-react';

import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

import type { Group } from '@/services/complaint/types/complaint.type';

import { localDay } from '@/utils/date.utils';

import { errorText } from '@/lib/axios';

import type { Phase } from '@/constants/phases';
import { phases } from '@/constants/phases';
import { useSave } from '@/hooks/use-save';

import { ComplaintDetail } from '../_components/complaint-detail';
import { PageTitle, Select } from '../_components/shared';
import { useDesk } from '../Shell';

import { IssueCard, Lane } from './_components/board-cards';
import { applyOrder, boardCollision, buildLane, canWork, casePhase, dropAt, hasCard, homeMembers, itemKey, laneAt, placeKey, pointerPoint, workMembers } from './_helpers/board';

export function Board() {
    const { groups, cases, people, departments, owners, user, notify, layout } = useDesk();
    const save = useSave();
    const [q, search] = useState(''),
        [owner, assign] = useState(''),
        [dep, department] = useState(''),
        [priority, rank] = useState(''),
        [late, toggle] = useState(false);
    const [laneOrder, setLaneOrder] = useState<Partial<Record<Phase, string[]>>>({});
    const [active, setActive] = useState<string | null>(null);
    const [slot, setSlot] = useState<{ phase: Phase; index: number; into: string | null } | null>(null);
    const slotRef = useRef(slot);
    const pointerRef = useRef({ x: 0, y: 0 });
    const [undo, setUndo] = useState<{ label: string; run: () => Promise<void> } | null>(null);
    const [opened, setOpened] = useState('');
    const openedCase = cases.find((c) => c.id === opened);
    const [now] = useState(Date.now);
    const today = localDay().slice(0, 10);
    const overdue = (g: Group) => g.due_day && g.due_day < today;
    const closed = cases.filter((c) => c.status === 'CLOSED').length;
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
    const rows = groups.filter(
        (g) =>
            (g.id + ' ' + g.name).toLowerCase().includes(q.toLowerCase()) &&
            (!owner || owner === g.owner) &&
            (!dep || people.find((p) => p.email === g.owner)?.department === Number(dep)) &&
            (!priority || g.priority === priority) &&
            (!late || overdue(g)),
    );
    const savedOrder = useMemo(() => {
        const next = {} as Record<Phase, string[]>;
        for (const phase of Object.keys(phases) as Phase[])
            next[phase] = (layout ?? [])
                .filter((row) => row.phase === phase)
                .sort((a, b) => a.position - b.position)
                .map((row) => row.card_key);
        return next;
    }, [layout]);
    const allLane = useMemo(() => {
        const next = {} as Record<Phase, { kind: 'home' | 'work'; group: Group; phase: Phase }[]>;
        for (const phase of Object.keys(phases) as Phase[]) next[phase] = applyOrder(buildLane(phase, groups, cases), laneOrder[phase] ?? savedOrder[phase]);
        return next;
    }, [groups, cases, laneOrder, savedOrder]);
    const laneItems = useMemo(() => {
        const next = {} as Record<Phase, { kind: 'home' | 'work'; group: Group; phase: Phase }[]>;
        const visible = new Set(rows.map((g) => g.id));
        for (const phase of Object.keys(phases) as Phase[]) next[phase] = allLane[phase].filter((item) => visible.has(item.group.id));
        return next;
    }, [allLane, rows]);
    useEffect(() => {
        if (!undo) return;

        const timer = setTimeout(() => setUndo(null), 10000);
        return () => clearTimeout(timer);
    }, [undo]);
    useEffect(() => {
        if (!active) return;

        const move = (event: PointerEvent) => {
            pointerRef.current = { x: event.clientX, y: event.clientY };
        };
        window.addEventListener('pointermove', move);

        return () => window.removeEventListener('pointermove', move);
    }, [active]);
    function fail(e: unknown) {
        notify(errorText(e));
    }
    function offerUndo(label: string, run: () => Promise<void>) {
        setUndo({ label, run });
    }
    function homeIds(keys: string[]) {
        return keys.filter((id) => id.startsWith('group:')).map((id) => id.slice(6));
    }
    async function persistLayout(phase: Phase, cards: string[]) {
        setLaneOrder((state) => ({ ...state, [phase]: cards }));
        await save.mutateAsync({ type: 'reorder', phase, ids: homeIds(cards), cards });
        setLaneOrder((state) => {
            const next = { ...state };
            delete next[phase];

            return next;
        });
    }
    async function restoreLayouts(snapshot: Record<Phase, string[]>) {
        for (const phase of Object.keys(phases) as Phase[]) await persistLayout(phase, snapshot[phase]);
    }
    function layoutSnapshot() {
        const next = {} as Record<Phase, string[]>;
        for (const phase of Object.keys(phases) as Phase[]) next[phase] = allLane[phase].map(itemKey);
        return next;
    }
    function onDragStart(event: DragStartEvent) {
        const id = String(event.active.id);
        const start = event.activatorEvent;
        pointerRef.current = {
            x: 'clientX' in start ? Number(start.clientX) : 0,
            y: 'clientY' in start ? Number(start.clientY) : 0,
        };
        if (id.startsWith('case:')) setActive(id.slice(5));
    }
    function trackSlot(event: DragMoveEvent | DragOverEvent) {
        const activeId = String(event.active.id);
        if (!activeId.startsWith('case:')) return;

        const item = cases.find((c) => c.id === activeId.slice(5));
        const group = groups.find((g) => g.id === item?.group_id);
        if (!item || !group) {
            slotRef.current = null;
            setSlot(null);

            return;
        }

        const point = pointerRef.current.x || pointerRef.current.y ? pointerRef.current : pointerPoint(event);
        const lane = laneAt(point.x, point.y);
        const next = dropAt(point.x, point.y, group.id, casePhase(item, group), !!lane && hasCard(group, lane, cases));
        if (!next) {
            slotRef.current = null;
            setSlot(null);

            return;
        }

        slotRef.current = next;
        setSlot((prev) => (prev && prev.phase === next.phase && prev.index === next.index && prev.into === next.into ? prev : next));
    }
    async function onDragEnd(event: DragEndEvent) {
        const activeId = String(event.active.id);
        const item = activeId.startsWith('case:') ? cases.find((c) => c.id === activeId.slice(5)) : null;
        const group = groups.find((g) => g.id === item?.group_id);
        const point = pointerRef.current.x || pointerRef.current.y ? pointerRef.current : pointerPoint(event);
        const lane = item && group ? laneAt(point.x, point.y) : null;
        const drop = item && group ? (dropAt(point.x, point.y, group.id, casePhase(item, group), !!lane && hasCard(group, lane, cases)) ?? slotRef.current) : slotRef.current;
        slotRef.current = null;
        setActive(null);
        setSlot(null);
        if (!drop || user.role === 'ADMIN') return;

        if (activeId.startsWith('case:')) {
            const phase = drop.phase;
            const target = drop.into ? (groups.find((g) => g.id === drop.into) ?? null) : null;
            if (!item || !group || !canWork(user, group)) return;

            const layouts = layoutSnapshot();
            if (target && target.id !== group.id) {
                if (item.status === 'CLOSED') {
                    notify('เคสที่ปิดแล้วเปลี่ยนกลุ่มไม่ได้');

                    return;
                }

                if (!canWork(user, target)) {
                    notify('ไม่มีสิทธิ์ย้ายไปกลุ่มนี้');

                    return;
                }

                const previous = { group: group.id, status: item.status, phase: casePhase(item, group) };

                try {
                    await save.mutateAsync({
                        type: 'review',
                        id: item.id,
                        version: item.version,
                        group: target.id,
                        status: 'GROUPED',
                        reason: 'ย้ายกลุ่มจากการลาก',
                    });
                    let version = item.version + 1;
                    if (phase !== target.phase) {
                        await save.mutateAsync({ type: 'process', id: item.id, version, phase });
                        version += 1;
                    }

                    if (!hasCard(target, phase, cases)) {
                        const key = phase === target.phase ? 'group:' + target.id : 'work:' + target.id + ':' + phase;
                        await persistLayout(phase, placeKey(allLane[phase].map(itemKey), laneItems[phase].map(itemKey), key, drop.index || allLane[phase].length));
                    }

                    offerUndo(item.id + ' ย้ายไปกลุ่ม ' + target.name, async () => {
                        await save.mutateAsync({
                            type: 'review',
                            id: item.id,
                            version,
                            group: previous.group,
                            status: previous.status === 'NEEDS_INFO' ? 'GROUPED' : previous.status,
                            reason: 'เลิกทำย้ายกลุ่ม',
                        });
                        version += 1;
                        if (previous.phase !== group.phase) await save.mutateAsync({ type: 'process', id: item.id, version, phase: previous.phase });

                        await restoreLayouts(layouts);
                    });
                } catch (e) {
                    fail(e);
                }

                return;
            }

            const from = casePhase(item, group);
            if (from === phase) return;

            try {
                if (!hasCard(group, phase, cases)) {
                    const key = phase === group.phase ? 'group:' + group.id : 'work:' + group.id + ':' + phase;
                    const next = placeKey(allLane[phase].map(itemKey), laneItems[phase].map(itemKey), key, drop.index);
                    await persistLayout(phase, next);
                }

                await save.mutateAsync({ type: 'process', id: item.id, version: item.version, phase });
                offerUndo(item.id + ' ย้ายไป' + phases[phase], async () => {
                    await save.mutateAsync({ type: 'process', id: item.id, version: item.version + 1, phase: from });
                    await restoreLayouts(layouts);
                });
            } catch (e) {
                fail(e);
            }
        }
    }
    function card(item: { kind: 'home' | 'work'; group: Group; phase: Phase }, dropInto = false) {
        const key = itemKey(item);
        const members = item.kind === 'home' ? homeMembers(item.group, cases) : workMembers(item.group, item.phase, cases);
        return (
            <IssueCard
                key={key}
                group={item.group}
                members={members}
                workPhase={item.kind === 'work' ? item.phase : null}
                dropInto={dropInto}
                overdue={!!overdue(item.group)}
                today={today}
                now={now}
                onOpen={setOpened}
            />
        );
    }

    const overlayCase = active ? cases.find((c) => c.id === active) : null;
    return (
        <>
            <PageTitle title="กระดานปัญหา">
                <div className="heading-actions">
                    <Link className="closed-btn" href="/groups">
                        <FolderKanban size={16} />
                        กลุ่มทั้งหมด
                        <span>{groups.length}</span>
                    </Link>
                    <Link className="closed-btn" href="/complaints?status=CLOSED">
                        <CheckCircle2 size={16} />
                        ปัญหาที่ปิดแล้ว
                        <span>{closed}</span>
                    </Link>
                </div>
            </PageTitle>
            <div className="metrics board-metrics">
                {(
                    [
                        ['เปิดอยู่', groups.length, FolderKanban],
                        ['เกินกำหนด', groups.filter(overdue).length, CalendarDays],
                        ['ติดขัด', groups.filter((g) => g.blocker).length, AlertTriangle],
                        ['ยังไม่มอบหมาย', groups.filter((g) => !g.owner).length, UserRound],
                    ] as const
                ).map(([label, count, Icon]) => (
                    <div key={label}>
                        <span className="metric-card">
                            <i>
                                <Icon size={18} />
                            </i>
                            <span>
                                {label}
                                <strong>{count}</strong>
                            </span>
                        </span>
                    </div>
                ))}
                <Link className="board-metric-link" href="/complaints?status=NEW">
                    <span className="metric-card">
                        <i>
                            <Inbox size={18} />
                        </i>
                        <span>
                            รอจัดกลุ่ม
                            <strong>{cases.filter((c) => c.status === 'NEW').length}</strong>
                        </span>
                    </span>
                </Link>
            </div>
            <div className="filters board-filters">
                <label className="search">
                    <Search size={17} />
                    <input placeholder="ค้นหาปัญหา" aria-label="ค้นหาปัญหา" value={q} onChange={(e) => search(e.target.value)} />
                </label>
                <Select label="ผู้รับผิดชอบ" value={owner} onChange={assign} options={[{ value: '', label: 'ผู้รับผิดชอบ' }, ...owners.map((o) => ({ value: o.email, label: o.name }))]} />
                <Select
                    label="แผนก"
                    value={dep}
                    onChange={department}
                    options={[
                        { value: '', label: 'ทุกแผนก' },
                        ...departments.filter((d) => people.some((p) => p.department === d.id)).map((d) => ({ value: String(d.id), label: d.name })),
                    ]}
                />
                <Select
                    label="ความสำคัญ"
                    value={priority}
                    onChange={rank}
                    options={[
                        { value: '', label: 'ความสำคัญ' },
                        { value: 'สูง', label: 'สูง' },
                        { value: 'กลาง', label: 'กลาง' },
                        { value: 'ต่ำ', label: 'ต่ำ' },
                    ]}
                />
                {user.role !== 'ADMIN' && (
                    <button className="chip" aria-pressed={owner === user.email} onClick={() => assign(owner === user.email ? '' : user.email)}>
                        งานของฉัน
                    </button>
                )}
                <button className="chip" aria-pressed={late} onClick={() => toggle(!late)}>
                    เกินกำหนด
                </button>
            </div>
            {!rows.length ? (
                <div className="blank">ไม่พบกลุ่มปัญหา</div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={boardCollision}
                    onDragStart={onDragStart}
                    onDragMove={trackSlot}
                    onDragOver={trackSlot}
                    onDragEnd={onDragEnd}
                    onDragCancel={() => {
                        slotRef.current = null;
                        setActive(null);
                        setSlot(null);
                    }}
                >
                    <ScrollArea className="lanes">
                        <div className={'lanes-row' + (active ? ' case-drag' : '')}>
                            {(Object.entries(phases) as [Phase, string][]).map(([k, v]) => {
                                const visible = laneItems[k];
                                const insertAt = slot?.phase === k && !slot.into ? slot.index : null;
                                return (
                                    <Lane key={k} phase={k} title={v} count={visible.length} empty={!visible.length} active={!!active} slot={insertAt}>
                                        {visible.map((item, index) => (
                                            <div key={itemKey(item)} className="lane-slot">
                                                {insertAt === index && <div className="insert-line" aria-hidden="true" />}
                                                {card(item, slot?.phase === k && slot.into === item.group.id)}
                                            </div>
                                        ))}
                                        {insertAt != null && insertAt >= visible.length && <div className="insert-line" aria-hidden="true" />}
                                    </Lane>
                                );
                            })}
                        </div>
                        <ScrollBar orientation="horizontal" />
                    </ScrollArea>
                    {undo && (
                        <div className="undo-bar" role="status">
                            <span>{undo.label}</span>
                            <button
                                type="button"
                                onClick={() => {
                                    const run = undo.run;
                                    setUndo(null);
                                    void run().catch(fail);
                                }}
                            >
                                เลิกทำ
                            </button>
                        </div>
                    )}
                    <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
                        {overlayCase && (
                            <div className="drag-chip">
                                <b>{overlayCase.id}</b>
                                <span>{overlayCase.description}</span>
                            </div>
                        )}
                    </DragOverlay>
                </DndContext>
            )}
            {openedCase && <ComplaintDetail key={openedCase.id} item={openedCase} close={() => setOpened('')} />}
        </>
    );
}
