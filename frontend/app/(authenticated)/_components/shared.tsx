import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { ChevronDown, Globe, Mail, MessageCircle, Phone, X } from 'lucide-react';
import { createPortal } from 'react-dom';

import { ScrollArea } from '@/components/ui/scroll-area';

import type { Complaint } from '@/services/complaint/types/complaint.type';

import { errorText } from '@/lib/axios';

export const status = { NEW: 'รอจัดกลุ่ม', NEEDS_INFO: 'พักรอข้อมูล', GROUPED: 'จัดกลุ่มแล้ว', CLOSED: 'ดำเนินการแล้ว' };
export function careSplit(members: { status: string }[]) {
    const closed = members.filter((c) => c.status === 'CLOSED').length;
    return { total: members.length, closed, open: members.length - closed };
}
export function careText(members: { status: string }[]) {
    const { total, closed, open } = careSplit(members);
    if (!total) return '0 ข้อร้องเรียน';

    if (!closed) return total + ' ข้อร้องเรียน';

    if (!open) return total + ' ข้อร้องเรียน · ดำเนินการแล้วทั้งหมด';

    return total + ' ข้อร้องเรียน · เปิด ' + open + ' · ดำเนินการแล้ว ' + closed;
}
export const symptom = { SHORTAGE: 'สินค้าไม่ครบ', DAMAGED: 'สินค้าเสียหาย', LATE: 'ส่งล่าช้า', OTHER: 'อื่น ๆ' };
export function hasProductFacts(item: {
    symptom: string;
    order_no?: string | null;
    sku?: string | null;
    ordered: number | null;
    invoice: number | null;
    delivery_note: number | null;
    received: number | null;
}) {
    return item.symptom !== 'OTHER' || !!item.order_no || !!item.sku || item.ordered != null || item.invoice != null || item.delivery_note != null || item.received != null;
}
export function suggestionTitle(suggestion: { group: string | null; kind?: string }) {
    if (suggestion.group) return 'แนะนำกลุ่ม ' + suggestion.group;

    if (suggestion.kind === 'manual') return 'เลือกกลุ่มจากข้อความ';

    return 'ตรวจข้อมูลเพิ่ม';
}
export const channel = { WEB: 'เว็บไซต์', PHONE: 'โทรศัพท์', LINE: 'LINE', EMAIL: 'อีเมล' };
export const state = { INVESTIGATING: 'กำลังสอบสวน', CONFIRMED: 'ยืนยันแล้ว', REVIEW_REQUIRED: 'ต้องทบทวน' };
export const qty = { ordered: 'สั่ง', invoice: 'ใบแจ้งหนี้', delivery_note: 'ใบส่งของ', received: 'รับจริง' };
export const roles = { ADMIN: 'ผู้ดูแลระบบ', OWNER: 'ผู้รับผิดชอบปัญหา', AGENT: 'เจ้าหน้าที่รับเรื่อง' };
export const reasons: Record<string, string> = {
    users: 'พนักงาน',
    departments: 'แผนก',
    tasks: 'งานย่อย',
    priority: 'ความสำคัญ',
    active: 'เปิดใช้งาน',
    owner: 'ผู้รับผิดชอบ',
    complaints: 'ข้อร้องเรียน',
    groups: 'กลุ่มปัญหา',
    hypotheses: 'สาเหตุที่สงสัย',
    evidence: 'หลักฐาน',
    revisions: 'ยืนยันสาเหตุ',
    actions: 'มาตรการ',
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
    work_phase: 'โพรเซส',
    board_order: 'ลำดับกระดาน',
    plan: 'ปรับแผนกลุ่ม',
    task: 'เพิ่มงาน',
    toggle: 'อัปเดตงานย่อย',
    reopen: 'เปิดสอบใหม่',
    employee: 'บันทึกพนักงาน',
    group_id: 'กลุ่ม',
    status: 'สถานะ',
    delivery_note: 'ใบส่งของ',
    invoice: 'ใบแจ้งหนี้',
    received: 'รับจริง',
    ordered: 'สั่ง',
    state: 'ผลสอบสวน',
    description: 'ข้อความจากลูกค้า',
    missing: 'ข้อมูลที่ต้องขอเพิ่ม',
    resolution: 'ผลการดูแล',
    measure: 'มาตรการ',
    due: 'กำหนดส่ง',
    blocker: 'งานติดขัด',
    title: 'งาน',
    done: 'เสร็จสิ้น',
    statement: 'สาเหตุที่สงสัย',
    cause: 'สาเหตุ',
    rationale: 'เหตุผลข้อสรุป',
    observation: 'สิ่งที่ตรวจพบ',
    name: 'ชื่อ',
    role: 'บทบาท',
    department: 'แผนก',
    version: 'รุ่นข้อมูล',
    order_no: 'เลขที่คำสั่งซื้อ',
    sku: 'SKU',
    channel: 'ช่องทาง',
    symptom: 'อาการ',
    received_at: 'เวลารับเรื่อง',
    criteria: 'เกณฑ์',
    category: 'ประเภทมาตรการ',
    implemented_at: 'วันเริ่มใช้',
    outcome: 'ผลการติดตาม',
    reviewed_at: 'วันตรวจผล',
    citations: 'หลักฐานที่อ้าง',
    hypothesis_id: 'สาเหตุที่สงสัย',
    complaint_id: 'ข้อร้องเรียน',
    stance: 'จุดยืน',
    ref: 'เอกสารอ้างอิง',
    stage: 'ขั้น',
    author: 'ผู้บันทึก',
    created_at: 'เวลาบันทึก',
    revision: 'รุ่น',
    revision_id: 'ข้อสรุป',
    email: 'อีเมล',
    id: 'รหัส',
};
export function actorName(email: string, people: { email: string; name: string }[]) {
    if (email === 'SYSTEM') return 'ระบบ';

    return people.find((p) => p.email === email)?.name || email;
}
export function initials(name: string) {
    return name.trim().slice(0, 1) || '?';
}
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
    return (
        <span className="avatar" style={{ width: size, height: size, fontSize: size < 30 ? 12 : 14 }} aria-hidden="true">
            {initials(name)}
        </span>
    );
}
export function Channel({ value }: { value: Complaint['channel'] }) {
    const Icon = { WEB: Globe, PHONE: Phone, LINE: MessageCircle, EMAIL: Mail }[value];
    return (
        <span className={'channel ' + value}>
            <i>
                <Icon size={14} />
            </i>
            {channel[value]}
        </span>
    );
}
export function Select({
    name,
    value,
    defaultValue,
    onChange,
    options,
    required,
    disabled,
    label,
    className,
}: {
    name?: string;
    value?: string;
    defaultValue?: string | number;
    onChange?: (value: string) => void;
    options: { value: string; label: string }[];
    required?: boolean;
    disabled?: boolean;
    label?: string;
    className?: string;
}) {
    const wrap = useRef<HTMLDivElement>(null),
        button = useRef<HTMLButtonElement>(null),
        menu = useRef<HTMLDivElement>(null);
    const [inner, setInner] = useState(String(value ?? defaultValue ?? options[0]?.value ?? '')),
        [open, setOpen] = useState(false),
        [box, setBox] = useState({ top: 0, left: 0, width: 0 }),
        [host, setHost] = useState<HTMLElement | null>(null);
    const current = value ?? inner;
    const picked = options.find((o) => o.value === current);
    function choose(next: string) {
        setInner(next);
        onChange?.(next);
        setOpen(false);
        button.current?.focus();
    }
    useEffect(() => {
        const form = wrap.current?.closest('form');
        if (!form || value !== undefined) return;

        const reset = () => setInner(String(defaultValue ?? options[0]?.value ?? ''));
        form.addEventListener('reset', reset);

        return () => form.removeEventListener('reset', reset);
    }, [defaultValue, options, value]);
    useEffect(() => {
        if (!open) return;

        const place = () => {
            const r = button.current?.getBoundingClientRect();
            if (!r) return;

            setHost(button.current?.closest('dialog') ?? document.body);
            const height = Math.min(280, 12 + options.length * 38);
            const below = r.bottom + 6;
            const top = below + height > window.innerHeight - 8 ? Math.max(8, r.top - height - 6) : below;
            const width = Math.min(Math.max(r.width, 220), window.innerWidth - 16);
            setBox({ top, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width });
        };
        place();
        const hide = (e: MouseEvent) => {
            if (!wrap.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) setOpen(false);
        };

        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        document.addEventListener('mousedown', hide);
        document.addEventListener('keydown', key);

        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
            document.removeEventListener('mousedown', hide);
            document.removeEventListener('keydown', key);
        };
    }, [open, options.length]);

    return (
        <div className={'select' + (className ? ' ' + className : '')} ref={wrap}>
            {name && (
                <select
                    className="select-native"
                    name={name}
                    value={current}
                    required={required}
                    aria-hidden="true"
                    tabIndex={-1}
                    onChange={() => undefined}
                    onInvalid={(e) => {
                        e.preventDefault();
                        button.current?.focus();
                    }}
                >
                    {(!current || !options.some((o) => o.value === current)) && <option value="" />}
                    {options.map((o) => (
                        <option key={o.value || o.label} value={o.value}>
                            {o.label}
                        </option>
                    ))}
                </select>
            )}
            <button
                type="button"
                ref={button}
                className="select-btn"
                aria-label={label}
                aria-haspopup="listbox"
                aria-expanded={open}
                disabled={disabled}
                onClick={() => {
                    setHost(button.current?.closest('dialog') ?? document.body);
                    setOpen((v) => !v);
                }}
            >
                <span>{picked?.label || options[0]?.label || ''}</span>
                <ChevronDown size={16} />
            </button>
            {open &&
                host &&
                createPortal(
                    <div className="select-menu" role="listbox" ref={menu} style={{ top: box.top, left: box.left, width: box.width }}>
                        <ScrollArea className="select-scroll">
                            {options.map((o) => (
                                <button type="button" role="option" aria-selected={o.value === current} key={o.value || o.label} onClick={() => choose(o.value)}>
                                    {o.label}
                                </button>
                            ))}
                        </ScrollArea>
                    </div>,
                    host,
                )}
        </div>
    );
}
export function Field({ label, required, optional, children }: { label: string; required?: boolean; optional?: boolean; children: React.ReactNode }) {
    return (
        <label className={required ? 'req' : undefined}>
            <span>
                {label}
                {required ? (
                    <>
                        {' '}
                        <span className="req-mark">*</span>
                    </>
                ) : null}
                {optional ? (
                    <>
                        {' '}
                        <span className="field-hint">ไม่บังคับ</span>
                    </>
                ) : null}
            </span>
            {children}
        </label>
    );
}
export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
    return (
        <div className="heading">
            <h1>{title}</h1>
            {children ? <div className="heading-side">{children}</div> : null}
            {sub ? <p className="muted">{sub}</p> : null}
        </div>
    );
}
export function Dialog({
    title,
    sub,
    badge,
    actions,
    onClose,
    children,
}: {
    title: string;
    sub?: string;
    badge?: React.ReactNode;
    actions?: React.ReactNode;
    onClose: () => void;
    children: React.ReactNode;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const backdropDown = useRef(false);
    useLayoutEffect(() => {
        const el = ref.current!;
        const root = (document.querySelector('.page-scroll [data-slot="scroll-area-viewport"]') as HTMLElement | null) ?? document.scrollingElement ?? document.documentElement;
        const top = root.scrollTop;
        const inside = (target: EventTarget | null) => target instanceof Node && el.contains(target);
        const canScrollInside = (target: EventTarget | null) => {
            if (!(target instanceof Node) || !el.contains(target) || target === el) return false;

            let node: Node | null = target;
            while (node && node !== el) {
                if (node instanceof HTMLElement) {
                    const overflow = getComputedStyle(node).overflowY;
                    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight) return true;
                }

                node = node.parentNode;
            }

            return false;
        };

        const blockScroll = (event: Event) => {
            if (canScrollInside(event.target)) return;

            event.preventDefault();
        };

        const blockKeys = (event: KeyboardEvent) => {
            if (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key) || inside(event.target)) return;

            event.preventDefault();
        };

        const hold = () => {
            if (root.scrollTop !== top) root.scrollTop = top;
        };
        el.showModal();
        el.focus({ preventScroll: true });
        document.addEventListener('wheel', blockScroll, { passive: false });
        document.addEventListener('touchmove', blockScroll, { passive: false });
        document.addEventListener('keydown', blockKeys);
        root.addEventListener('scroll', hold);

        return () => {
            document.removeEventListener('wheel', blockScroll);
            document.removeEventListener('touchmove', blockScroll);
            document.removeEventListener('keydown', blockKeys);
            root.removeEventListener('scroll', hold);
            el.close();
        };
    }, []);

    return (
        <dialog
            ref={ref}
            tabIndex={-1}
            aria-label={title}
            onCancel={(e) => {
                e.preventDefault();
                onClose();
            }}
            onPointerDown={(e) => {
                backdropDown.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
                if (backdropDown.current && e.target === e.currentTarget) onClose();

                backdropDown.current = false;
            }}
        >
            <header className="row dialog-head">
                <div>
                    <div className="dialog-title">
                        <h2>{title}</h2>
                        {badge}
                    </div>
                    {sub && <p className="muted">{sub}</p>}
                </div>
                <div className="dialog-actions">
                    {actions}
                    <button className="icon" onClick={onClose} aria-label="ปิด">
                        <X size={20} />
                    </button>
                </div>
            </header>
            <ScrollArea className="inside">
                <div className="stack inside-body">{children}</div>
            </ScrollArea>
        </dialog>
    );
}
export function Feedback({ error, pending, label, cancel }: { error: unknown; pending: boolean; label: string; cancel?: () => void }) {
    return (
        <>
            {!!error && <p role="alert">{errorText(error)}</p>}
            <div className="dialog-foot">
                {cancel && (
                    <button type="button" onClick={cancel}>
                        ยกเลิก
                    </button>
                )}
                <button type="submit" className="primary" disabled={pending}>
                    {pending ? 'กำลังบันทึก…' : label}
                </button>
            </div>
        </>
    );
}
export function fields(form: HTMLFormElement) {
    return Object.fromEntries(new FormData(form)) as Record<string, string>;
}
export function Pager({ page, more, total, size = 12, onChange }: { page: number; more: boolean; total?: number; size?: number; onChange: (n: number) => void }) {
    const pages = total ? Math.max(1, Math.ceil(total / size)) : more ? page + 1 : page;
    const start = Math.max(1, Math.min(page - 2, pages - 4));
    const list = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i).filter((n) => n >= 1 && n <= pages);
    return (
        <div className="pager">
            <button disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="ก่อนหน้า">
                ‹
            </button>
            {list.map((n) => (
                <button key={n} aria-current={n === page ? 'page' : undefined} aria-pressed={n === page} onClick={() => onChange(n)}>
                    {n}
                </button>
            ))}
            <button disabled={!more && page >= pages} onClick={() => onChange(page + 1)} aria-label="ถัดไป">
                ›
            </button>
        </div>
    );
}
