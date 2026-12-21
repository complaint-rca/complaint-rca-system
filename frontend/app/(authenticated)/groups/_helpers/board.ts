import type { CollisionDetection } from '@dnd-kit/core';
import { closestCorners, pointerWithin } from '@dnd-kit/core';

import type { Complaint, Group } from '@/services/complaint/types/complaint.type';

import type { Phase } from '@/constants/phases';
import { phases } from '@/constants/phases';

export function casePhase(c: Complaint, g: Group): Phase {
    return c.work_phase ?? g.phase;
}
export function canWork(user: { role: string; email: string }, g: Group) {
    return user.role === 'AGENT' || user.email === g.owner;
}
export function homeMembers(group: Group, cases: Complaint[]) {
    return cases.filter((c) => c.group_id === group.id);
}
export function workMembers(group: Group, phase: Phase, cases: Complaint[]) {
    return cases.filter((c) => c.group_id === group.id && casePhase(c, group) === phase);
}
export function showHome(group: Group, cases: Complaint[]) {
    return cases.some((c) => c.group_id === group.id) || !!group.id;
}
export function hasCard(group: Group, phase: Phase, cases: Complaint[]) {
    return phase === group.phase ? showHome(group, cases) : workMembers(group, phase, cases).length > 0;
}
export function itemKey(item: { kind: 'home' | 'work'; group: Group; phase: Phase }) {
    return item.kind === 'home' ? 'group:' + item.group.id : 'work:' + item.group.id + ':' + item.phase;
}
export const boardCollision: CollisionDetection = (args) => {
    const targets = args.droppableContainers.filter((item) => {
        const id = String(item.id);
        return id.startsWith('lane:') || id.startsWith('group:') || id.startsWith('work:');
    });
    const hits = pointerWithin({ ...args, droppableContainers: targets });
    return hits.length ? hits : closestCorners({ ...args, droppableContainers: targets });
};
export function buildLane(phase: Phase, source: Group[], cases: Complaint[]) {
    const home = source
        .filter((g) => g.phase === phase && showHome(g, cases))
        .sort((a, b) => a.board_order - b.board_order || a.id.localeCompare(b.id))
        .map((group) => ({ kind: 'home' as const, group, phase }));
    return home;
}
export function applyOrder<T extends { kind: 'home' | 'work'; group: Group; phase: Phase }>(items: T[], preferred?: string[]) {
    if (!preferred?.length) return items;

    const left = new Map(items.map((item) => [itemKey(item), item]));
    const ordered = preferred.flatMap((key) => {
        const item = left.get(key);
        if (!item) return [];

        left.delete(key);

        return [item];
    });
    return [...ordered, ...left.values()];
}
export function insertKey(keys: string[], key: string, index: number) {
    const next = keys.filter((id) => id !== key);
    next.splice(Math.max(0, Math.min(index, next.length)), 0, key);

    return next;
}
export function placeKey(allKeys: string[], visibleKeys: string[], key: string, index: number) {
    const without = allKeys.filter((id) => id !== key);
    const shown = visibleKeys.filter((id) => id !== key);
    if (!shown.length) return [...without, key];

    if (index <= 0) {
        const at = without.indexOf(shown[0]);
        without.splice(at < 0 ? 0 : at, 0, key);

        return without;
    }

    if (index >= shown.length) {
        const at = without.indexOf(shown[shown.length - 1]);
        without.splice(at < 0 ? without.length : at + 1, 0, key);

        return without;
    }

    const at = without.indexOf(shown[index]);
    without.splice(at < 0 ? without.length : at, 0, key);

    return without;
}
export function pointerPoint(event: { activatorEvent: Event; delta: { x: number; y: number } }) {
    const start = event.activatorEvent;
    const x = 'clientX' in start ? Number(start.clientX) : 0;
    const y = 'clientY' in start ? Number(start.clientY) : 0;
    return { x: x + event.delta.x, y: y + event.delta.y };
}
export function laneAt(x: number, y: number): Phase | null {
    for (const lane of document.querySelectorAll<HTMLElement>('.lane')) {
        const box = lane.getBoundingClientRect();
        if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return ([...lane.classList].find((name) => name in phases) as Phase) ?? null;
    }

    return null;
}
export function dropAt(x: number, y: number, groupId: string, from: Phase, occupied: boolean) {
    const phase = laneAt(x, y);
    if (!phase) return null;

    const cards = [...document.querySelectorAll<HTMLElement>('.lane.' + phase + ' .issue')];
    const hit = cards.find((card) => {
        const box = card.getBoundingClientRect();
        return x >= box.left - 8 && x <= box.right + 8 && y >= box.top && y <= box.bottom;
    });
    if (hit) {
        const box = hit.getBoundingClientRect();
        const edge = Math.min(36, Math.max(22, box.height * 0.2));
        const targetId = hit.dataset.group ?? '';
        const before = y < box.top + edge;
        const after = y > box.bottom - edge;
        if (from === phase) return targetId && targetId !== groupId ? { phase, index: 0, into: targetId } : null;

        if (!before && !after) return { phase, index: 0, into: targetId || null };

        if (occupied) return { phase, index: 0, into: groupId };

        const index = cards.indexOf(hit) + (before ? 0 : 1);
        return { phase, index, into: null };
    }

    if (from === phase) return null;

    if (occupied) return { phase, index: 0, into: groupId };

    let index = cards.length;
    for (let i = 0; i < cards.length; i++) {
        const box = cards[i].getBoundingClientRect();
        if (y < box.top + box.height / 2) {
            index = i;
            break;
        }
    }

    return { phase, index, into: null };
}
