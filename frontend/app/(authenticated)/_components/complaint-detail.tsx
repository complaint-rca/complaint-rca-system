import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, CircleCheck, Folder, FolderKanban, FolderMinus, History, PauseCircle, Search } from 'lucide-react';
import { createPortal } from 'react-dom';

import { DateField } from '@/components/shared/date-field';
import { ScrollArea } from '@/components/ui/scroll-area';

import { complaintService } from '@/services/complaint/complaint.service';
import type { SuggestionInput } from '@/services/complaint/types/command.type';
import type { Complaint } from '@/services/complaint/types/complaint.type';

import { atBangkok, localDay, stamp } from '@/utils/date.utils';

import { errorText } from '@/lib/axios';

import type { Phase } from '@/constants/phases';
import { phases } from '@/constants/phases';
import { useSave } from '@/hooks/use-save';

import { useDesk } from '../Shell';

import { channel, Dialog, Feedback, Field, fields, hasProductFacts, qty, Select, status, suggestionTitle, symptom } from './shared';

function Amounts({ item, compact = false }: { item?: Complaint; compact?: boolean }) {
    const fields = (Object.keys(qty) as (keyof typeof qty)[]).map((k) => (
        <Field key={k} label={qty[k]} optional>
            <input name={k} type="number" min="0" max="10000000" defaultValue={item?.[k] ?? ''} />
        </Field>
    ));
    if (compact) return <>{fields}</>;

    return (
        <fieldset>
            <legend>จำนวนสินค้า (กล่อง)</legend>
            <div className="amounts">{fields}</div>
        </fieldset>
    );
}
function initialAmounts(c?: Complaint) {
    return { ordered: c?.ordered ?? null, invoice: c?.invoice ?? null, delivery_note: c?.delivery_note ?? null, received: c?.received ?? null };
}
function amounts(f: Record<string, string>) {
    const value = (key: keyof typeof qty) => (f[key] ? Number(f[key]) : null);
    return { ordered: value('ordered'), invoice: value('invoice'), delivery_note: value('delivery_note'), received: value('received') };
}
function dash(value: string | number | null | undefined) {
    return value === null || value === undefined || value === '' ? '-' : String(value);
}
export function CreateComplaint({ close, item }: { close: () => void; item?: Complaint }) {
    const { groups, user, notify, cases, revisions } = useDesk(),
        save = useSave(),
        review = useSave(),
        processSave = useSave();
    const [base, setBase] = useState(item),
        [editing, setEditing] = useState(!item),
        [target, setTarget] = useState(item?.group_id || ''),
        [missing, setMissing] = useState(item?.status === 'NEEDS_INFO'),
        [search, setSearch] = useState(''),
        [query, setQuery] = useState(''),
        [openList, setOpenList] = useState(false),
        [adding, setAdding] = useState(false),
        [product, setProduct] = useState(!!item && hasProductFacts(item)),
        [host, setHost] = useState<HTMLElement | null>(null),
        [box, setBox] = useState({ top: 0, left: 0, width: 0, maxHeight: 320 });
    const [action, setAction] = useState(item?.status === 'CLOSED' ? 'open' : '');
    const panel = useRef<HTMLDivElement>(null),
        combo = useRef<HTMLInputElement>(null),
        wrap = useRef<HTMLDivElement>(null);
    const [facts, setFacts] = useState<SuggestionInput>(() => ({
        symptom: item && hasProductFacts(item) ? item.symptom : 'OTHER',
        ...initialAmounts(item),
    }));
    const locked = !!item && !editing;
    const productOn = locked ? hasProductFacts(item) : product;
    const missingOn = locked ? item.status === 'NEEDS_INFO' : missing;
    const targetOn = locked ? item.group_id || '' : target;
    const actionOn = item?.status === 'CLOSED' ? 'open' : action;
    const suggestion = useQuery({ queryKey: ['data', 'suggest', facts], queryFn: ({ signal }) => complaintService.suggest(facts, signal), enabled: productOn && !locked });
    const options = groups.filter((g) => user.role === 'AGENT' || g.owner === user.email);
    const listOpen = openList && !locked;
    const needle = (search || query).toLowerCase();
    const shown = options
        .filter((g) => (g.id + ' ' + g.name).toLowerCase().includes(needle))
        .sort((a, b) => Number(product && b.id === suggestion.data?.group) - Number(product && a.id === suggestion.data?.group));
    const current = groups.find((g) => g.id === item?.group_id);
    const canWrite = !item || user.role === 'AGENT' || (user.role === 'OWNER' && (!current || current.owner === user.email));
    const canEdit = !!item && canWrite && item.status !== 'CLOSED';
    const cited = current?.state === 'CONFIRMED' && revisions.find((r) => r.group_id === current.id)?.citations.some((e) => e.complaint_id === item?.id);
    const phase = item && current ? (item.work_phase ?? current.phase) : null;
    const process = phase ? phases[phase] : null;
    const canProcess = !!item && !!current && (user.role === 'AGENT' || current.owner === user.email);
    const stale = !!item && !!base && item.version !== base.version;
    const formItem = locked ? item : base;
    const showSuggest = !!item && item.suggestion.kind !== 'manual' && (!current || !item.suggestion.group || item.suggestion.group !== current.id);
    const startEdit = (group = false) => {
        if (!item) return;

        setBase(item);
        setTarget(item.group_id || '');
        setMissing(!group && item.status === 'NEEDS_INFO');
        setProduct(hasProductFacts(item));
        save.reset();
        setEditing(true);
    };

    const reviewActions =
        !item || item.status === 'CLOSED'
            ? []
            : item.status === 'NEEDS_INFO'
              ? [
                    { value: current ? 'resume' : 'NEW', label: 'ได้ข้อมูลแล้ว', tone: 'resume', Icon: CircleCheck },
                    ...(!current && canEdit ? [{ value: 'group', label: 'จัดกลุ่ม', tone: 'group', Icon: FolderKanban }] : []),
                    ...(current ? [{ value: 'NEW', label: 'นำออกจากกลุ่ม', tone: 'leave', Icon: FolderMinus }] : []),
                    { value: 'CLOSED', label: 'ดำเนินการแล้ว', tone: 'done', Icon: CheckCircle2 },
                ]
              : [
                    ...(!current && canEdit ? [{ value: 'group', label: 'จัดกลุ่ม', tone: 'group', Icon: FolderKanban }] : []),
                    { value: 'NEEDS_INFO', label: 'พักรอข้อมูล', tone: 'pause', Icon: PauseCircle },
                    { value: 'CLOSED', label: 'ดำเนินการแล้ว', tone: 'done', Icon: CheckCircle2 },
                ];
    const actionCopy =
        actionOn === 'NEEDS_INFO'
            ? { field: 'ข้อมูลที่ต้องขอเพิ่ม', save: 'พักรอข้อมูล' }
            : actionOn === 'CLOSED'
              ? { field: 'ผลการดูแลลูกค้า', save: 'ดำเนินการแล้ว' }
              : actionOn === 'open'
                ? { field: 'เหตุผลที่เปิดใหม่', save: 'เปิดเรื่องอีกครั้ง' }
                : actionOn === 'NEW' && current
                  ? { field: 'เหตุผล', save: 'นำออกจากกลุ่ม' }
                  : { field: 'ข้อมูลที่ได้รับเพิ่ม', save: 'ได้ข้อมูลแล้ว' };
    useEffect(() => {
        if (!listOpen) return;

        const place = () => {
            const r = combo.current?.getBoundingClientRect();
            if (!r) return;

            setHost(combo.current?.closest('dialog') ?? document.body);
            const spaceBelow = window.innerHeight - r.bottom - 12;
            const spaceAbove = r.top - 12;
            const below = spaceBelow >= 240 || spaceBelow >= spaceAbove;
            const maxHeight = Math.max(180, Math.min(340, below ? spaceBelow : spaceAbove));
            setBox({
                top: below ? r.bottom + 6 : Math.max(8, r.top - maxHeight - 6),
                left: r.left,
                width: r.width,
                maxHeight,
            });
        };
        place();
        const hide = (e: MouseEvent) => {
            if (!wrap.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node)) setOpenList(false);
        };

        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setOpenList(false);
                setSearch('');
            }
        };
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        document.addEventListener('mousedown', hide);
        document.addEventListener('keydown', key, true);

        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
            document.removeEventListener('mousedown', hide);
            document.removeEventListener('keydown', key, true);
        };
    }, [listOpen]);
    const stopEdit = () => {
        setEditing(false);
        setTarget(item?.group_id || '');
        setMissing(item?.status === 'NEEDS_INFO');
        setProduct(!!item && hasProductFacts(item));
        setSearch('');
        setQuery('');
        setOpenList(false);
        save.reset();
    };

    return (
        <Dialog
            title={!item ? 'เพิ่มข้อร้องเรียน' : item.id}
            sub={item && editing ? 'กำลังแก้ไข' : undefined}
            badge={
                item && !editing ? (
                    <>
                        {item.status !== 'GROUPED' && <span className={'pill ' + item.status}>{status[item.status]}</span>}
                        {process && <span className="pill">{process}</span>}
                    </>
                ) : undefined
            }
            actions={
                item ? (
                    <>
                        <Link className="link case-history" href={'/logs?q=' + item.id}>
                            <History size={16} /> ดูประวัติเรื่องนี้
                        </Link>
                        {canEdit &&
                            (locked ? (
                                <button type="button" onClick={() => startEdit()}>
                                    แก้ไขข้อร้องเรียน
                                </button>
                            ) : (
                                <button type="button" onClick={stopEdit}>
                                    ยกเลิกการแก้ไข
                                </button>
                            ))}
                    </>
                ) : undefined
            }
            onClose={close}
        >
            <form
                key={locked ? item?.version : 'edit'}
                className={'stack' + (locked ? ' case-form-locked' : '')}
                onChange={(e) => {
                    if (locked) return;

                    const f = fields(e.currentTarget);
                    setFacts(
                        product
                            ? { symptom: (f.symptom || 'SHORTAGE') as Complaint['symptom'], ...amounts(f) }
                            : { symptom: 'OTHER', ordered: null, invoice: null, delivery_note: null, received: null },
                    );
                }}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (locked || stale || save.isPending) return;

                    const f = fields(e.currentTarget);
                    save.mutate(
                        {
                            ...(base
                                ? { type: 'edit' as const, id: base.id, version: base.version, reason: f.reason, group: (!missing && target) || null }
                                : { type: 'create' as const, group: (!missing && target) || undefined }),
                            channel: f.channel as Complaint['channel'],
                            description: f.description,
                            received_at: atBangkok(f.when),
                            order_no: product ? f.order_no : '',
                            sku: product ? f.sku : '',
                            symptom: product ? (f.symptom as Complaint['symptom']) : 'OTHER',
                            ...(product ? amounts(f) : { ordered: null, invoice: null, delivery_note: null, received: null }),

                            missing: missing ? f.missing : undefined,
                        },
                        {
                            onSuccess: ({ id }) => {
                                notify('บันทึก ' + id + ' แล้ว');
                                close();
                            },
                        },
                    );
                }}
            >
                {locked && item ? (
                    <div className="case-view">
                        <div className="pair">
                            <div className="case-fact">
                                <small>ช่องทางรับเรื่อง</small>
                                <strong>{channel[item.channel]}</strong>
                            </div>
                            <div className="case-fact">
                                <small>เวลารับเรื่อง</small>
                                <strong>{stamp(item.received_at)}</strong>
                            </div>
                        </div>
                        <div className="case-fact">
                            <small>รายละเอียดข้อร้องเรียน</small>
                            <p>{dash(item.description)}</p>
                        </div>
                        {hasProductFacts(item) ? (
                            <div className="case-facts">
                                <div className="pair">
                                    <div className="case-fact">
                                        <small>เลขที่คำสั่งซื้อ</small>
                                        <strong>{dash(item.order_no)}</strong>
                                    </div>
                                    <div className="case-fact">
                                        <small>รหัสสินค้า</small>
                                        <strong>{dash(item.sku)}</strong>
                                    </div>
                                </div>
                                <div className="case-fact">
                                    <small>อาการที่แจ้ง</small>
                                    <strong>{symptom[item.symptom]}</strong>
                                </div>
                                <div className="amounts">
                                    {(Object.keys(qty) as (keyof typeof qty)[]).map((k) => (
                                        <div className="case-fact" key={k}>
                                            <small>{qty[k]}</small>
                                            <strong>{dash(item[k])}</strong>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="case-fact">
                                <small>ข้อมูลคำสั่งซื้อหรือสินค้า</small>
                                <strong>-</strong>
                            </div>
                        )}
                        <div className="case-fact">
                            <small>กลุ่มปัญหา</small>
                            <strong>{item.group_id ? item.group_id + ' · ' + (groups.find((g) => g.id === item.group_id)?.name || '') : '-'}</strong>
                        </div>
                        {phase && (
                            <div className="case-fact">
                                <small>ขั้นงาน</small>
                                {canProcess ? (
                                    <div className="case-phase-row">
                                        {(Object.entries(phases) as [Phase, string][]).map(([value, label]) => (
                                            <button
                                                key={value}
                                                type="button"
                                                aria-pressed={phase === value}
                                                disabled={processSave.isPending}
                                                onClick={() => {
                                                    if (phase === value || processSave.isPending) return;

                                                    processSave.mutate(
                                                        { type: 'process', id: item.id, version: item.version, phase: value },
                                                        {
                                                            onSuccess: () => notify(item.id + ' อยู่' + label),
                                                            onError: (error) => notify(errorText(error)),
                                                        },
                                                    );
                                                }}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <strong>{process}</strong>
                                )}
                            </div>
                        )}
                        <div className="case-fact">
                            <small>ข้อมูลไม่เพียงพอ</small>
                            <strong>{item.status === 'NEEDS_INFO' ? dash(item.missing) : '-'}</strong>
                        </div>
                    </div>
                ) : (
                    <fieldset className="case-fields">
                        <section className="case-block">
                            <h3>ข้อมูลการรับเรื่อง</h3>
                            <div className="pair">
                                <Field label="ช่องทางรับเรื่อง" required>
                                    <Select
                                        name="channel"
                                        defaultValue={formItem?.channel || 'PHONE'}
                                        options={Object.entries(channel).map(([value, label]) => ({ value, label }))}
                                    />
                                </Field>
                                <Field label="เวลารับเรื่อง" required>
                                    <DateField label="เวลารับเรื่อง" name="when" withTime required defaultValue={localDay(formItem ? Date.parse(formItem.received_at) : undefined)} />
                                </Field>
                            </div>
                            <Field label="รายละเอียดข้อร้องเรียน" required>
                                <textarea name="description" aria-label="ข้อความจากลูกค้า" rows={3} defaultValue={formItem?.description} required maxLength={2000} />
                            </Field>
                        </section>
                        <section className="case-block">
                            <label className="check">
                                <input
                                    type="checkbox"
                                    checked={productOn}
                                    onChange={(e) => {
                                        const next = e.target.checked;
                                        setProduct(next);
                                        setFacts(
                                            next
                                                ? {
                                                      symptom: base && hasProductFacts(base) ? base.symptom : 'SHORTAGE',
                                                      ...initialAmounts(base),
                                                  }
                                                : { symptom: 'OTHER', ordered: null, invoice: null, delivery_note: null, received: null },
                                        );
                                    }}
                                />
                                มีข้อมูลคำสั่งซื้อหรือสินค้า
                            </label>
                            {productOn && (
                                <fieldset className="facts-mini">
                                    <legend>คำสั่งซื้อและจำนวนสินค้า</legend>
                                    <div className="pair">
                                        <Field label="เลขที่คำสั่งซื้อ" optional>
                                            <input name="order_no" maxLength={80} defaultValue={formItem?.order_no || ''} />
                                        </Field>
                                        <Field label="รหัสสินค้า" optional>
                                            <input name="sku" maxLength={80} defaultValue={formItem?.sku || ''} />
                                        </Field>
                                    </div>
                                    <Field label="อาการที่แจ้ง" optional>
                                        <Select
                                            name="symptom"
                                            defaultValue={formItem && hasProductFacts(formItem) ? formItem.symptom : 'SHORTAGE'}
                                            options={Object.entries(symptom).map(([value, label]) => ({ value, label }))}
                                        />
                                    </Field>
                                    <Amounts item={formItem} compact />
                                    <small className="facts-note">นับเป็นกล่อง</small>
                                </fieldset>
                            )}
                        </section>
                        {!missingOn && (
                            <section className="case-block">
                                <div className="combo combo-wrap" ref={wrap}>
                                    <label>
                                        <span>
                                            กลุ่มปัญหา <span className="field-hint">ไม่บังคับ</span>
                                        </span>
                                        <span className="combo-field">
                                            <Folder size={16} />
                                            <input
                                                ref={combo}
                                                role="combobox"
                                                aria-label="กลุ่มปัญหา"
                                                aria-expanded={listOpen}
                                                aria-controls="matches"
                                                placeholder="เลือกกลุ่มปัญหา"
                                                value={search || (targetOn ? groups.find((g) => g.id === targetOn)?.id + ' · ' + groups.find((g) => g.id === targetOn)?.name : '')}
                                                onFocus={() => {
                                                    if (locked) return;

                                                    setHost(combo.current?.closest('dialog') ?? document.body);
                                                    setOpenList(true);
                                                }}
                                                onClick={() => {
                                                    if (locked) return;

                                                    setHost(combo.current?.closest('dialog') ?? document.body);
                                                    setOpenList(true);
                                                }}
                                                onChange={(e) => {
                                                    setSearch(e.target.value);
                                                    setOpenList(true);
                                                }}
                                            />
                                        </span>
                                    </label>
                                    {listOpen &&
                                        host &&
                                        createPortal(
                                            <div
                                                id="matches"
                                                className="combo-panel matches"
                                                role="listbox"
                                                ref={panel}
                                                style={{ top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }}
                                            >
                                                <label className="combo-search">
                                                    <Search size={15} />
                                                    <input value={query} placeholder="ค้นหาชื่อหรือเลขที่กลุ่ม" onChange={(e) => setQuery(e.target.value)} />
                                                </label>
                                                <ScrollArea className="combo-list">
                                                    {product && suggestion.data?.group && shown.some((g) => g.id === suggestion.data?.group) && (
                                                        <small className="muted">กลุ่มที่แนะนำ</small>
                                                    )}
                                                    {shown.map((g) => (
                                                        <button
                                                            role="option"
                                                            type="button"
                                                            aria-selected={targetOn === g.id}
                                                            key={g.id}
                                                            onClick={() => {
                                                                setTarget(g.id);
                                                                setSearch('');
                                                                setQuery('');
                                                                setOpenList(false);
                                                            }}
                                                        >
                                                            <span>
                                                                {g.id} · {g.name}
                                                                {product && suggestion.data?.group === g.id ? <b>แนะนำ</b> : null}
                                                                {product && suggestion.data?.group === g.id && suggestion.data.reason ? (
                                                                    <small>{suggestion.data.reason}</small>
                                                                ) : null}
                                                            </span>
                                                            <em>{cases.filter((c) => c.group_id === g.id).length} รายการ</em>
                                                        </button>
                                                    ))}
                                                </ScrollArea>
                                                <div className="combo-foot">
                                                    <button
                                                        type="button"
                                                        className="link"
                                                        onClick={() => {
                                                            setAdding(true);
                                                            setOpenList(false);
                                                        }}
                                                    >
                                                        ＋ สร้างกลุ่มใหม่
                                                    </button>
                                                    {!base?.group_id && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setTarget('');
                                                                setSearch('');
                                                                setQuery('');
                                                                setOpenList(false);
                                                            }}
                                                        >
                                                            จัดกลุ่มภายหลัง
                                                        </button>
                                                    )}
                                                </div>
                                            </div>,
                                            host,
                                        )}
                                </div>
                                {!locked && product && suggestion.data?.group && suggestion.data.group !== target && !openList && (
                                    <div className="suggest-card">
                                        <small>กลุ่มที่แนะนำ</small>
                                        <strong>
                                            {suggestion.data.group} · {groups.find((g) => g.id === suggestion.data?.group)?.name}
                                        </strong>
                                        <p>{suggestion.data.reason}</p>
                                        <button type="button" className="link" onClick={() => setTarget(suggestion.data!.group!)}>
                                            ใช้กลุ่มนี้
                                        </button>
                                    </div>
                                )}
                                {product && !locked && !suggestion.data?.group && suggestion.data?.kind !== 'manual' && suggestion.data?.reason && (
                                    <small>{suggestion.data.reason}</small>
                                )}
                            </section>
                        )}
                        <section className="case-block">
                            <label className="check">
                                <input type="checkbox" checked={missingOn} onChange={(e) => setMissing(e.target.checked)} />
                                ข้อมูลไม่เพียงพอ ต้องตรวจสอบเพิ่ม
                            </label>
                            {missingOn && (
                                <Field label="ข้อมูลที่ต้องขอเพิ่ม" required>
                                    <input required name="missing" defaultValue={formItem?.missing || ''} />
                                </Field>
                            )}
                        </section>
                    </fieldset>
                )}
                {item?.resolution && <p>ผลการดูแล · {item.resolution}</p>}
                {locked && showSuggest && item && (
                    <div className="suggest">
                        <strong>{suggestionTitle(item.suggestion)}</strong>
                        {item.suggestion.kind !== 'manual' && <p>{item.suggestion.reason}</p>}
                    </div>
                )}
                {stale && editing && (
                    <div className="warning">
                        มีผู้แก้ไขข้อมูล ร่างของคุณยังอยู่ กรุณาตรวจข้อมูลล่าสุดก่อนบันทึก
                        <p>
                            {item.description} · {channel[item.channel]} · {stamp(item.received_at)}
                        </p>
                        <p>
                            {item.order_no || 'ไม่มีเลขที่คำสั่งซื้อ'} · {item.sku || 'ไม่มีรหัสสินค้า'} · {symptom[item.symptom]} · {item.group_id || 'ยังไม่จัดกลุ่ม'}
                        </p>
                        <p>{(Object.keys(qty) as (keyof typeof qty)[]).map((k) => qty[k] + ' ' + dash(item[k])).join(' · ')}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setBase(item);
                                save.reset();
                            }}
                        >
                            ตรวจแล้ว ใช้ข้อมูลรุ่นล่าสุด
                        </button>
                    </div>
                )}
                {!locked && base && (
                    <Field label="เหตุผลที่แก้ไข" required>
                        <input name="reason" required />
                    </Field>
                )}
                {!locked && !stale && <Feedback label={base ? 'บันทึกการแก้ไข' : 'บันทึกข้อร้องเรียน'} error={save.error} pending={save.isPending} cancel={base ? stopEdit : close} />}
            </form>
            {locked && item && canWrite && (
                <form
                    className="stack case-actions"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!actionOn) return;

                        const f = fields(e.currentTarget);
                        const next = actionOn === 'open' ? (item.group_id ? 'GROUPED' : 'NEW') : actionOn === 'resume' ? 'GROUPED' : actionOn;
                        review.mutate(
                            {
                                type: 'review',
                                id: item.id,
                                version: item.version,
                                status: next as Complaint['status'],
                                group: next === 'NEW' ? null : item.group_id,
                                reason: f.reason,
                            },
                            {
                                onSuccess: () => {
                                    notify(
                                        next === 'NEEDS_INFO' && item.group_id
                                            ? item.id + ' พักรอข้อมูล และยังอยู่ในการ์ดกลุ่ม'
                                            : next === 'NEEDS_INFO'
                                              ? item.id + ' ไปอยู่คิวพักรอข้อมูลในหน้าข้อร้องเรียน'
                                              : next === 'NEW'
                                                ? item.id + ' กลับไปคิวรอจัดกลุ่ม'
                                                : 'บันทึก ' + item.id + ' แล้ว',
                                    );
                                    close();
                                },
                            },
                        );
                    }}
                >
                    {item.status !== 'CLOSED' && (
                        <div className="case-action-row">
                            {reviewActions.map((choice) => (
                                <button
                                    key={choice.value}
                                    type="button"
                                    className={'tone-' + choice.tone}
                                    aria-pressed={actionOn === choice.value}
                                    onClick={() => {
                                        if (choice.value === 'group') {
                                            startEdit(true);

                                            return;
                                        }

                                        setAction(choice.value);
                                        review.reset();
                                    }}
                                >
                                    <choice.Icon size={16} />
                                    {choice.label}
                                </button>
                            ))}
                        </div>
                    )}
                    {cited && actionOn === 'NEW' && <p className="warning">ย้ายออกจากกลุ่มแล้ว เจ้าของกลุ่มต้องทบทวนข้อสรุป</p>}
                    {!!actionOn && (
                        <>
                            <Field label={actionCopy.field} required>
                                <textarea required name="reason" rows={2} maxLength={2000} />
                            </Field>
                            <Feedback label={actionCopy.save} pending={review.isPending} error={review.error} cancel={item.status === 'CLOSED' ? close : () => setAction('')} />
                        </>
                    )}
                </form>
            )}
            {adding && (
                <CreateGroup
                    close={() => setAdding(false)}
                    onCreated={(id) => {
                        setTarget(id);
                        setSearch('');
                    }}
                />
            )}
        </Dialog>
    );
}
export function CreateGroup({ close, onCreated }: { close: () => void; onCreated?: (id: string) => void }) {
    const { user, owners, notify } = useDesk(),
        create = useSave();
    return (
        <Dialog title="สร้างกลุ่มใหม่" onClose={close}>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    const f = fields(e.currentTarget);
                    create.mutate(
                        { type: 'group', name: f.name, criteria: f.criteria, owner: f.owner },
                        {
                            onSuccess: ({ id }) => {
                                notify('สร้างกลุ่มแล้ว');
                                onCreated?.(id);
                                close();
                            },
                        },
                    );
                }}
            >
                <Field label="ชื่อกลุ่ม" required>
                    <input name="name" required maxLength={100} />
                </Field>
                <Field label="เกณฑ์รับเข้ากลุ่ม" required>
                    <textarea name="criteria" required />
                </Field>
                <Field label="ผู้รับผิดชอบ" required>
                    <Select
                        name="owner"
                        required
                        defaultValue={owners.find((o) => user.role === 'AGENT' || o.email === user.email)?.email}
                        options={owners.filter((o) => user.role === 'AGENT' || o.email === user.email).map((o) => ({ value: o.email, label: o.name }))}
                    />
                </Field>
                <Feedback label="สร้างกลุ่ม" error={create.error} pending={create.isPending} cancel={close} />
            </form>
        </Dialog>
    );
}
export function ComplaintDetail({ item, close }: { item: Complaint; close: () => void }) {
    return <CreateComplaint item={item} close={close} />;
}
