'use client';
import { useState } from 'react';

import { Building2, CheckCircle2, Folder, MoreHorizontal, Pencil, Plus, Power, Search, Users } from 'lucide-react';

import { ScrollArea } from '@/components/ui/scroll-area';

import type { Department, Person } from '@/services/complaint/types/complaint.type';

import { errorText } from '@/lib/axios';

import { useSave } from '@/hooks/use-save';

import { Avatar, Dialog, Feedback, Field, fields, PageTitle, roles, Select } from '../_components/shared';
import { useDesk } from '../Shell';

type Editor = { type: 'employee'; row?: Person } | { type: 'department'; row?: Department };
const PAGE = 8;
export function Organization() {
    const { people, departments, user, notify } = useDesk(),
        save = useSave();
    const [form, open] = useState<Editor | null>(null),
        [dep, set] = useState(0),
        [q, search] = useState(''),
        [d, find] = useState(''),
        [role, choose] = useState(''),
        [active, filter] = useState(''),
        [menu, setMenu] = useState(''),
        [page, setPage] = useState(1);
    if (user.role !== 'ADMIN')
        return (
            <>
                <PageTitle title="จัดการองค์กร" />
                <section className="panel pad stack">
                    <p role="alert">เฉพาะผู้ดูแลระบบเท่านั้น</p>
                </section>
            </>
        );

    const rows = people.filter(
        (p) =>
            (!dep || p.department === dep) && (!role || role === p.role) && (!active || String(p.active) === active) && (p.name + p.email).toLowerCase().includes(q.toLowerCase()),
    );
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    const current = Math.min(page, pages);
    const shown = rows.slice((current - 1) * PAGE, current * PAGE);
    const person = form?.type === 'employee' ? form.row : undefined;
    const listed = departments
        .filter((x) => x.name.includes(d))
        .slice()
        .sort((a, b) => people.filter((p) => p.department === b.id).length - people.filter((p) => p.department === a.id).length || a.id - b.id);
    function close() {
        open(null);
        save.reset();
        setMenu('');
    }
    function toggle(p: Person) {
        setMenu('');
        save.mutate(
            {
                type: 'employee',
                email: p.email,
                name: p.name,
                department: p.department,
                role: p.role,
                active: !p.active,
                version: p.version,
            },
            { onSuccess: () => notify(p.active ? 'ปิดใช้งานแล้ว' : 'เปิดใช้งานแล้ว') },
        );
    }

    return (
        <>
            <PageTitle title="จัดการองค์กร">
                <button className="primary" onClick={() => open({ type: 'employee' })}>
                    <Plus size={18} />
                    เพิ่มพนักงาน
                </button>
            </PageTitle>
            <div className="metrics">
                <div>
                    <span className="metric-card">
                        <i>
                            <Users size={18} />
                        </i>
                        <span>
                            พนักงาน
                            <strong>{people.length} คน</strong>
                        </span>
                    </span>
                </div>
                <div>
                    <span className="metric-card">
                        <i>
                            <Building2 size={18} />
                        </i>
                        <span>
                            แผนก
                            <strong>{departments.length} แผนก</strong>
                        </span>
                    </span>
                </div>
                <div>
                    <span className="metric-card">
                        <i>
                            <CheckCircle2 size={18} />
                        </i>
                        <span>
                            เปิดใช้งาน
                            <strong>{people.filter((p) => p.active).length} คน</strong>
                        </span>
                    </span>
                </div>
            </div>
            <div className="master org">
                <section className="panel pad stack">
                    <div className="row">
                        <h2>แผนก</h2>
                        <button className="link" onClick={() => open({ type: 'department' })}>
                            ＋ เพิ่มแผนก
                        </button>
                    </div>
                    <label className="search">
                        <Search size={17} />
                        <input aria-label="ค้นหาแผนก" placeholder="ค้นหาแผนก" value={d} onChange={(e) => find(e.target.value)} />
                    </label>
                    <ScrollArea className="org-depts">
                        <div className="org-depts-list">
                            <button className="org-dept" aria-pressed={!dep} onClick={() => set(0)}>
                                <span className="person">
                                    <i>
                                        <Folder size={16} />
                                    </i>
                                    ทุกแผนก
                                </span>
                                <small>{people.length}</small>
                            </button>
                            {listed.map((x) => (
                                <div className="row" key={x.id}>
                                    <button
                                        className="org-dept"
                                        aria-pressed={dep === x.id}
                                        onClick={() => {
                                            set(x.id);
                                            setPage(1);
                                        }}
                                    >
                                        <span className="person">
                                            <i>
                                                <Folder size={16} />
                                            </i>
                                            {x.name}
                                        </span>
                                        <small>{people.filter((p) => p.department === x.id).length}</small>
                                    </button>
                                    <span className="menu-pop">
                                        <button className="icon" aria-label={'แก้ไข' + x.name} onClick={() => setMenu(menu === 'd' + x.id ? '' : 'd' + x.id)}>
                                            <MoreHorizontal size={16} />
                                        </button>
                                        {menu === 'd' + x.id && (
                                            <div className="pop">
                                                <button
                                                    onClick={() => {
                                                        open({ type: 'department', row: x });
                                                        setMenu('');
                                                    }}
                                                >
                                                    <Pencil size={14} />
                                                    แก้ไขแผนก
                                                </button>
                                            </div>
                                        )}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </section>
                <section className="panel pad">
                    <h2>พนักงานทั้งหมด · {rows.length} คน</h2>
                    <div className="filters">
                        <label className="search">
                            <Search size={17} />
                            <input
                                aria-label="ค้นหาพนักงาน"
                                placeholder="ค้นหาชื่อหรืออีเมล"
                                value={q}
                                onChange={(e) => {
                                    search(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </label>
                        <Select
                            label="บทบาท"
                            value={role}
                            onChange={(v) => {
                                choose(v);
                                setPage(1);
                            }}
                            options={[{ value: '', label: 'ทุกบทบาท' }, ...Object.entries(roles).map(([value, label]) => ({ value, label }))]}
                        />
                        <Select
                            label="สถานะ"
                            value={active}
                            onChange={(v) => {
                                filter(v);
                                setPage(1);
                            }}
                            options={[
                                { value: '', label: 'ทุกสถานะ' },
                                { value: 'true', label: 'เปิดใช้งาน' },
                                { value: 'false', label: 'ปิดใช้งาน' },
                            ]}
                        />
                    </div>
                    <div className="record head">
                        <b>พนักงาน</b>
                        <b>แผนก</b>
                        <b>บทบาท</b>
                        <b>สถานะ</b>
                    </div>
                    {shown.map((p) => (
                        <div key={p.email} className="record">
                            <span className="person">
                                <Avatar name={p.name} size={32} />
                                <span>
                                    <strong>{p.name}</strong>
                                    <small>{p.email}</small>
                                </span>
                            </span>
                            <span>{departments.find((x) => x.id === p.department)?.name}</span>
                            <span>{roles[p.role]}</span>
                            <span className={'pill ' + (p.active ? 'REVIEWED' : '')}>{p.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}</span>
                            <span className="menu-pop">
                                <button className="icon" aria-label={'จัดการ' + p.name} onClick={() => setMenu(menu === p.email ? '' : p.email)}>
                                    <MoreHorizontal size={16} />
                                </button>
                                {menu === p.email && (
                                    <div className="pop">
                                        <button
                                            onClick={() => {
                                                open({ type: 'employee', row: p });
                                                setMenu('');
                                            }}
                                        >
                                            <Pencil size={14} />
                                            แก้ไขข้อมูล
                                        </button>
                                        {p.email !== user.email && (
                                            <button onClick={() => toggle(p)}>
                                                <Power size={14} />
                                                {p.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </span>
                        </div>
                    ))}
                    {!rows.length && <p className="blank">ไม่พบพนักงาน</p>}
                    {!!rows.length && (
                        <div className="org-pager">
                            <small>
                                แสดง {(current - 1) * PAGE + 1}-{Math.min(current * PAGE, rows.length)} จาก {rows.length} คน
                            </small>
                            <div className="actions">
                                <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                                    ก่อนหน้า
                                </button>
                                <button type="button" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                                    ถัดไป
                                </button>
                            </div>
                        </div>
                    )}
                    {!!save.error && !form && <p role="alert">{errorText(save.error)}</p>}
                </section>
            </div>
            {form && (
                <Dialog title={(form.row ? 'แก้ไข' : 'เพิ่ม') + (form.type === 'employee' ? 'พนักงาน' : 'แผนก')} onClose={close}>
                    <form
                        className="stack"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const f = fields(e.currentTarget);
                            save.mutate(
                                form.type === 'employee'
                                    ? {
                                          type: 'employee',
                                          name: f.name,
                                          email: f.email,
                                          role: f.role as Person['role'],
                                          version: form.row?.version,
                                          password: f.password || undefined,
                                          department: Number(f.department),
                                          active: f.active === 'on',
                                      }
                                    : { type: 'department', name: f.name, version: form.row?.version, department: form.row?.id },
                                {
                                    onSuccess: () => {
                                        close();
                                        notify('บันทึกแล้ว');
                                    },
                                },
                            );
                        }}
                    >
                        <Field label="ชื่อ" required>
                            <input name="name" defaultValue={form.row?.name} maxLength={100} required />
                        </Field>
                        {form.type === 'employee' && (
                            <>
                                <Field label="อีเมล" required>
                                    <input type="email" name="email" required readOnly={!!person} defaultValue={person?.email} />
                                </Field>
                                {!person && (
                                    <Field label="รหัสผ่านอย่างน้อย 10 ตัวอักษร" required>
                                        <input type="password" name="password" required minLength={10} autoComplete="new-password" />
                                    </Field>
                                )}
                                <Field label="แผนก" required>
                                    <Select
                                        name="department"
                                        defaultValue={person?.department || dep || departments[0]?.id}
                                        options={departments.map((x) => ({ value: String(x.id), label: x.name }))}
                                    />
                                </Field>
                                <Field label="บทบาท" required>
                                    <Select name="role" defaultValue={person?.role || 'AGENT'} options={Object.entries(roles).map(([value, label]) => ({ value, label }))} />
                                </Field>
                                <label className="check">
                                    <input type="checkbox" name="active" defaultChecked={person?.active ?? true} />
                                    เปิดใช้งานบัญชี
                                </label>
                            </>
                        )}
                        <Feedback label="บันทึก" pending={save.isPending} error={save.error} cancel={close} />
                    </form>
                </Dialog>
            )}
        </>
    );
}
