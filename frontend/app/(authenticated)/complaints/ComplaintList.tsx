'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { CalendarDays, CheckCircle2, Clock3, FolderKanban, MoreHorizontal, PauseCircle, Plus, RotateCcw, Search } from 'lucide-react';

import { DateField } from '@/components/shared/date-field';

import { localDay, stamp } from '@/utils/date.utils';

import { errorText } from '@/lib/axios';

import { useComplaintList } from '@/hooks/use-complaint-list';

import { ComplaintDetail, CreateComplaint } from '../_components/complaint-detail';
import { channel, Channel, Pager, PageTitle, Select, status } from '../_components/shared';
import { useDesk } from '../Shell';

export function ComplaintList({ review = false }: { review?: boolean }) {
    const { cases, user, groups } = useDesk(),
        params = useSearchParams(),
        path = usePathname(),
        router = useRouter();
    const [create, setCreate] = useState(false),
        [query, setQuery] = useState(''),
        [menu, setMenu] = useState(''),
        [customRange, setCustomRange] = useState(false);
    const chosen = params.get('case'),
        selected = cases.find((c) => c.id === chosen);
    const [debounced, setDebounced] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(query.trim()), 300);
        return () => clearTimeout(timer);
    }, [query]);
    const rawPage = Number(params.get('page'));
    const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 100000 ? rawPage : 1;
    const filters = Object.fromEntries(['from', 'to', 'channel', 'group', 'status'].filter((k) => params.get(k)).map((k) => [k, params.get(k)!]));
    for (const key of ['from', 'to']) {
        const date = filters[key];
        if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) delete filters[key];
    }
    if (!['PHONE', 'EMAIL', 'LINE', 'WEB'].includes(filters.channel)) delete filters.channel;

    if (!['NEW', 'NEEDS_INFO', 'CLOSED', 'GROUPED'].includes(filters.status)) delete filters.status;

    if (!filters.group?.trim() || filters.group.length > 64) delete filters.group;

    if (filters.from && filters.to && filters.from > filters.to) {
        delete filters.from;
        delete filters.to;
    }

    const active = filters.status ?? (review && !params.has('status') ? 'NEEDS_INFO' : '');
    const queue = useComplaintList({ ...filters, status: active || undefined, page, q: (query.trim() && debounced) || undefined });
    function update(k: string, v: string) {
        const p = new URLSearchParams(params);
        if (v || (k === 'status' && review)) p.set(k, v);
        else p.delete(k);

        if (!['page', 'case'].includes(k)) p.delete('page');

        const url = path + '?' + p;
        if (k === 'case' && v) router.push(url, { scroll: false });
        else router.replace(url, { scroll: false });
    }

    const rows = queue.data?.items ?? [];
    const count = (k: string) => queue.data?.counts.reduce((n, x) => n + (!k || x.status === k ? x.n : 0), 0);
    const today = localDay().slice(0, 10);
    const weekStart = localDay(Date.parse(today) - 6 * 86400000).slice(0, 10);
    const range =
        !filters.from && !filters.to ? '' : filters.from === today && filters.to === today ? 'today' : filters.from === weekStart && filters.to === today ? 'week' : 'custom';
    const showDates = customRange || range === 'custom';
    const clear = () => {
        setQuery('');
        setCustomRange(false);
        router.replace(path + (review ? '?status=' : ''), { scroll: false });
    };
    function setRange(v: string) {
        const p = new URLSearchParams(params);
        p.delete('from');
        p.delete('to');
        p.delete('page');
        if (v === 'today') {
            p.set('from', today);
            p.set('to', today);
            setCustomRange(false);
        } else if (v === 'week') {
            p.set('from', weekStart);
            p.set('to', today);
            setCustomRange(false);
        } else if (v === 'custom') setCustomRange(true);
        else setCustomRange(false);

        router.replace(path + '?' + p, { scroll: false });
    }

    const cards = [
        ['NEEDS_INFO', 'พักรอข้อมูล', PauseCircle],
        ['NEW', 'รอจัดกลุ่ม', Clock3],
        ['GROUPED', 'จัดกลุ่มแล้ว', FolderKanban],
        ['CLOSED', 'ดำเนินการแล้ว', CheckCircle2],
    ] as const;
    const tabs = ['', 'NEW', 'NEEDS_INFO', 'GROUPED', 'CLOSED'] as const;
    return (
        <>
            <PageTitle title={review ? 'ตรวจและจัดกลุ่ม' : 'ข้อร้องเรียน'}>
                {user.role !== 'ADMIN' && (
                    <div className="heading-actions">
                        <Link className="closed-btn" href="/groups">
                            <FolderKanban size={18} />
                            สร้างกลุ่ม
                        </Link>
                        <button className="primary" onClick={() => setCreate(true)}>
                            <Plus size={18} />
                            เพิ่มข้อร้องเรียน
                        </button>
                    </div>
                )}
            </PageTitle>
            <div className="metrics">
                {cards.map(([k, t, Icon]) => (
                    <button key={k} onClick={() => update('status', k)}>
                        <span className="metric-card">
                            <i>
                                <Icon size={18} />
                            </i>
                            <span>
                                {t}
                                <strong>{count(k) ?? '…'}</strong>
                            </span>
                        </span>
                    </button>
                ))}
            </div>
            <section className="panel queue">
                <div className="tabs">
                    {tabs.map((k) => (
                        <button aria-pressed={active === k} key={k || 'all'} onClick={() => update('status', k)}>
                            {k ? status[k] : 'ทั้งหมด'}
                            <span>{count(k) ?? '…'}</span>
                        </button>
                    ))}
                </div>
                <div className="filters">
                    <label className="search">
                        <Search size={17} />
                        <input
                            aria-label="ค้นหาข้อร้องเรียน"
                            placeholder="ค้นหาเลขที่หรือรายละเอียดข้อร้องเรียน"
                            type="search"
                            maxLength={200}
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                if (page !== 1) update('page', '1');
                            }}
                        />
                    </label>
                    <Select
                        label="ช่องทาง"
                        value={filters.channel || ''}
                        onChange={(v) => update('channel', v)}
                        options={[{ value: '', label: 'ทุกช่องทาง' }, ...Object.entries(channel).map(([value, label]) => ({ value, label }))]}
                    />
                    <div className="dates" title="ช่วงเวลา">
                        {!showDates && <CalendarDays size={16} />}
                        {showDates ? (
                            <>
                                <DateField label="จากวันที่" max={filters.to} value={filters.from || ''} onChange={(v) => update('from', v)} />
                                <DateField label="ถึงวันที่" value={filters.to || ''} min={filters.from || undefined} onChange={(v) => update('to', v)} />
                            </>
                        ) : (
                            <Select
                                label="ช่วงเวลา"
                                value={range}
                                onChange={setRange}
                                options={[
                                    { value: '', label: 'ช่วงเวลา' },
                                    { value: 'today', label: 'วันนี้' },
                                    { value: 'week', label: '7 วันล่าสุด' },
                                    { value: 'custom', label: 'กำหนดเอง' },
                                ]}
                            />
                        )}
                    </div>
                    <Select
                        label="สถานะ"
                        value={active}
                        onChange={(v) => update('status', v)}
                        options={[{ value: '', label: 'ทุกสถานะ' }, ...Object.entries(status).map(([value, label]) => ({ value, label }))]}
                    />
                    {review && (
                        <Select
                            label="กลุ่ม"
                            value={filters.group || ''}
                            onChange={(v) => update('group', v)}
                            options={[{ value: '', label: 'ทุกกลุ่ม' }, ...groups.map((g) => ({ value: g.id, label: g.id + ' · ' + g.name }))]}
                        />
                    )}
                    <button className="link" onClick={clear}>
                        <RotateCcw size={15} />
                        รีเซ็ตตัวกรอง
                    </button>
                </div>
                {queue.error ? (
                    <div className="blank">
                        <p role="alert">{errorText(queue.error)}</p>
                        <button onClick={() => queue.refetch()}>ลองอีกครั้ง</button>
                    </div>
                ) : !rows.length ? (
                    <div className="blank">
                        {queue.isLoading ? (
                            'กำลังโหลด…'
                        ) : (
                            <>
                                ไม่พบข้อร้องเรียน<button onClick={clear}>ล้างตัวกรอง</button>
                                {page > 1 && <button onClick={() => update('page', '1')}>กลับหน้าแรก</button>}
                            </>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="case-grid labels">
                            <span className="pick" />
                            <span>เลขที่</span>
                            <span>เวลารับเรื่อง</span>
                            <span>รายละเอียดข้อร้องเรียน</span>
                            <span>ช่องทาง</span>
                            <span>{review ? 'กลุ่มแนะนำ' : 'กลุ่มปัญหา'}</span>
                            <span>สถานะ</span>
                            <span />
                        </div>
                        {rows.map((c) => {
                            const g = groups.find((g) => g.id === (review ? c.suggestion.group : c.group_id));
                            return (
                                <div
                                    key={c.id}
                                    className="case-grid item"
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => update('case', c.id)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            update('case', c.id);
                                        }
                                    }}
                                >
                                    <span className="pick" onClick={(e) => e.stopPropagation()}>
                                        <input type="checkbox" aria-label={'เลือก ' + c.id} />
                                    </span>
                                    <span className="code">{c.id}</span>
                                    <span className="received">{stamp(c.received_at)}</span>
                                    <span className="copy">
                                        <strong>{c.description}</strong>
                                        {c.missing && <em>{c.missing}</em>}
                                    </span>
                                    <Channel value={c.channel} />
                                    <span className="grp">
                                        {g ? g.name : <span className="muted">{review ? (c.suggestion.kind === 'manual' ? 'เลือกกลุ่ม' : 'ตรวจเพิ่ม') : '—'}</span>}
                                    </span>
                                    <span className={'pill ' + c.status}>{status[c.status]}</span>
                                    <span className="row-menu" onClick={(e) => e.stopPropagation()}>
                                        <button type="button" className="icon" aria-label={'จัดการ ' + c.id} onClick={() => setMenu(menu === c.id ? '' : c.id)}>
                                            <MoreHorizontal size={16} />
                                        </button>
                                        {menu === c.id && (
                                            <div className="menu-pop">
                                                <div className="pop">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenu('');
                                                            update('case', c.id);
                                                        }}
                                                    >
                                                        เปิดรายละเอียด
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </span>
                                </div>
                            );
                        })}
                    </>
                )}
                <footer className="row">
                    <span aria-live="polite">
                        แสดง {(page - 1) * 12 + (rows.length ? 1 : 0)}–{(page - 1) * 12 + rows.length} จาก {queue.data?.total ?? '…'} รายการ
                    </span>
                    <Pager page={page} more={page * 12 < (queue.data?.total ?? 0)} total={queue.data?.total} onChange={(n) => update('page', String(n))} />
                </footer>
            </section>
            {create && <CreateComplaint close={() => setCreate(false)} />}
            {selected && <ComplaintDetail key={selected.id} item={selected} close={() => update('case', '')} />}
        </>
    );
}
