'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { FolderKanban, Search } from 'lucide-react';

import { shortDay } from '@/utils/date.utils';

import { phases } from '@/constants/phases';

import { CreateGroup } from '../_components/complaint-detail';
import { Avatar, PageTitle } from '../_components/shared';
import { useDesk } from '../Shell';

export function GroupList() {
    const { groups, cases, people, user } = useDesk();
    const [q, search] = useState('');
    const [create, setCreate] = useState(false);
    const rows = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return groups
            .filter((g) => !needle || (g.id + ' ' + g.name).toLowerCase().includes(needle))
            .slice()
            .sort((a, b) => a.id.localeCompare(b.id, 'th'));
    }, [groups, q]);

    return (
        <>
            <PageTitle title="กลุ่มปัญหา">
                <div className="heading-actions">
                    <Link className="closed-btn" href="/groups?view=board">
                        <FolderKanban size={16} />
                        กระดานปัญหา
                    </Link>
                    {user.role !== 'ADMIN' && (
                        <button className="primary" type="button" onClick={() => setCreate(true)}>
                            สร้างกลุ่ม
                        </button>
                    )}
                </div>
            </PageTitle>
            <div className="filters board-filters">
                <label className="search">
                    <Search size={17} />
                    <input placeholder="ค้นหากลุ่ม" aria-label="ค้นหากลุ่ม" value={q} onChange={(e) => search(e.target.value)} />
                </label>
            </div>
            <section className="panel data">
                <div className="group-grid labels">
                    <span>กลุ่ม</span>
                    <span>ชื่อกลุ่ม</span>
                    <span>ข้อร้องเรียน</span>
                    <span>เจ้าของกลุ่ม</span>
                    <span>ขั้นตอน</span>
                    <span className="priority-head">ความสำคัญ</span>
                    <span>กำหนดส่ง</span>
                </div>
                {rows.map((g) => {
                    const owner = people.find((p) => p.email === g.owner);
                    const n = cases.filter((c) => c.group_id === g.id).length;
                    return (
                        <Link key={g.id} className="group-grid group-item" href={'/groups?id=' + g.id}>
                            <span className="code">{g.id}</span>
                            <span className="copy">
                                <strong>{g.name}</strong>
                            </span>
                            <span className={n ? '' : 'muted'}>{n ? n + ' เรื่อง' : 'ยังไม่มีเรื่อง'}</span>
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
                            <span className="pill GROUPED">{phases[g.phase]}</span>
                            <span className={'priority-pill ' + (g.priority === 'สูง' ? 'high' : g.priority === 'ต่ำ' ? 'low' : 'mid')}>{g.priority}</span>
                            <span className="muted">{g.due_day ? shortDay(g.due_day) : 'ไม่ระบุ'}</span>
                        </Link>
                    );
                })}
                {!rows.length && <div className="blank">ไม่พบกลุ่มปัญหา</div>}
            </section>
            {create && <CreateGroup close={() => setCreate(false)} />}
        </>
    );
}
