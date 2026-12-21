'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { Building2, CalendarDays, ChevronRight, Flag, FlaskConical, MessageSquare, Plus, Target, UserRound, Wrench } from 'lucide-react';

import { DateField } from '@/components/shared/date-field';

import type { Command } from '@/services/complaint/types/command.type';
import type { Group } from '@/services/complaint/types/complaint.type';

import { shortDay, stamp } from '@/utils/date.utils';

import { phases } from '@/constants/phases';
import { useSave } from '@/hooks/use-save';

import { ComplaintDetail } from '../_components/complaint-detail';
import { careSplit, careText, Dialog, Feedback, Field, fields, Select, status } from '../_components/shared';
import { FollowUp } from '../follow-up/FollowUp';
import { useDesk } from '../Shell';

import { Tasks } from './_components/tasks';
import { Board } from './Board';
import { GroupList } from './GroupList';

const titles = { group: 'สร้างกลุ่ม', hypothesis: 'เพิ่มสาเหตุ', evidence: 'เพิ่มหลักฐาน', confirm: 'ยืนยันสาเหตุ', reopen: 'เปิดสอบใหม่', action: 'เพิ่มมาตรการ' };
type Mode = keyof typeof titles;
function canConfirmCause(
    groupId: string,
    hypotheses: { id: number; group_id: string }[],
    evidence: { hypothesis_id: number; complaint_id: string; stance: string }[],
    cases: { id: string; group_id: string | null }[],
) {
    const guesses = hypotheses.filter((h) => h.group_id === groupId);
    const members = cases.filter((c) => c.group_id === groupId);

    return evidence.some((e) => e.stance === 'FOR' && guesses.some((h) => h.id === e.hypothesis_id) && members.some((c) => c.id === e.complaint_id));
}
function nextWork(group: Group, guesses: number, proofs: number, members: number) {
    if (group.state === 'REVIEW_REQUIRED') return 'ตรวจสาเหตุอีกครั้ง';

    if (!group.owner) return 'มอบหมายเจ้าของกลุ่ม';

    if (!members) return 'จัดข้อร้องเรียนเข้ากลุ่ม';

    if (group.phase === 'WAIT' || !guesses) return 'เพิ่มสาเหตุ';

    if (group.phase === 'ANALYZE') return proofs ? 'ยืนยันสาเหตุ' : 'เพิ่มหลักฐาน';

    if (group.phase === 'FIX') return 'เริ่มใช้มาตรการให้ครบ';

    return 'เทียบผลก่อนและหลังแก้ไข';
}
export function Investigation() {
    const { groups, cases, user, owners, people, departments, hypotheses, evidence } = useDesk(),
        params = useSearchParams();
    const [form, setForm] = useState<{ mode: Mode; group: Group; hypothesis?: number } | null>(null);
    const group = groups.find((g) => g.id === params.get('id')) ?? (params.get('id') ? undefined : groups[0]);
    const [selected, setSelected] = useState('');
    const [planOpen, setPlanOpen] = useState(false);
    const item = cases.find((c) => c.id === selected);
    const open = (mode: Mode, hypothesis?: number) => {
        if (!group) return;

        if (mode === 'confirm' && !canConfirmCause(group.id, hypotheses, evidence, cases)) return;

        setForm({ mode, group, hypothesis });
    };
    if (!params.get('id')) return params.get('view') === 'board' ? <Board /> : <GroupList />;

    if (!group) return <Link href="/groups">ไม่พบกลุ่ม · กลับกลุ่มปัญหา</Link>;

    const members = cases.filter((c) => c.group_id === group.id).sort((a, b) => Number(a.status === 'CLOSED') - Number(b.status === 'CLOSED') || a.id.localeCompare(b.id));
    const care = careSplit(members);
    const guesses = hypotheses.filter((h) => h.group_id === group.id);
    const proofs = evidence.filter((e) => guesses.some((h) => h.id === e.hypothesis_id));
    const ownerName = owners.find((o) => o.email === group.owner)?.name;
    const departmentName = departments.find((d) => d.id === people.find((p) => p.email === group.owner)?.department)?.name || 'ไม่ระบุแผนก';
    const canPlan = user.email === group.owner;
    const canAddCause = (user.role === 'AGENT' || canPlan) && group.state !== 'CONFIRMED';
    const step = !members.length ? 1 : group.state !== 'CONFIRMED' ? 2 : group.phase === 'FOLLOW' ? 4 : 3;
    return (
        <>
            <Link className="back-link" href="/groups">
                ← กลับไปกลุ่มปัญหา
            </Link>
            <div className="issue-hero">
                <div className="heading">
                    <div>
                        <p className="issue-kicker">กลุ่ม {group.id}</p>
                        <h1>{group.name}</h1>
                        <div className="meta-row">
                            <span className="meta-owner" title="เจ้าของกลุ่ม">
                                <UserRound size={14} />
                                <b>{ownerName || 'ยังไม่มอบหมาย'}</b>
                            </span>
                            <span className="meta-dept" title="แผนก">
                                <Building2 size={14} />
                                <b>{departmentName}</b>
                            </span>
                            <span className={'priority-meta ' + (group.priority === 'สูง' ? 'high' : group.priority === 'ต่ำ' ? 'low' : 'mid')} title="ความสำคัญ">
                                <Flag size={14} />
                                <b>{group.priority}</b>
                            </span>
                            <span className={'meta-due' + (group.due_day ? '' : ' none')} title="กำหนดส่ง">
                                <CalendarDays size={14} />
                                <b>{group.due_day ? shortDay(group.due_day) : 'ไม่มีกำหนด'}</b>
                            </span>
                        </div>
                    </div>
                    <div className="actions">
                        <span className="pill GROUPED">{phases[group.phase]}</span>
                        {canPlan && (
                            <button className="primary" onClick={() => setPlanOpen(true)}>
                                บันทึกการเปลี่ยนแปลง
                            </button>
                        )}
                    </div>
                </div>
                <div className="next-banner">
                    <b>ขั้นถัดไป</b>
                    <span>{nextWork(group, guesses.length, proofs.length, members.length)}</span>
                </div>
            </div>
            <div className="master" key={group.id}>
                <div className="stack">
                    <details className={'panel issue-section' + (step === 1 ? ' now' : '')} open>
                        <summary>
                            <Link
                                className="acc-title"
                                href="/complaints"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <span className="step-no">1</span>
                                <MessageSquare size={16} />
                                <h2>ข้อร้องเรียน</h2>
                                <span className={'pill count ' + (care.open ? 'GROUPED' : 'CLOSED')}>{careText(members).replace(' ข้อร้องเรียน', '')}</span>
                            </Link>
                        </summary>
                        <div className="inside-acc stack">
                            {members.map((c) => (
                                <button className="member" key={c.id} onClick={() => setSelected(c.id)}>
                                    <b>{c.id}</b>
                                    <span className="copy">{c.description}</span>
                                    {c.status !== 'GROUPED' && <span className={'pill ' + c.status}>{status[c.status]}</span>}
                                    <span className="pill GROUPED">{phases[c.work_phase ?? group.phase]}</span>
                                    <ChevronRight size={16} />
                                </button>
                            ))}
                            {!members.length && (
                                <div className="cause-empty">
                                    <p className="muted">ยังไม่มีข้อร้องเรียน</p>
                                    <Link className="primary" href="/complaints">
                                        ไปหน้าข้อร้องเรียน
                                    </Link>
                                </div>
                            )}
                        </div>
                    </details>
                    <details className={'panel issue-section analyze' + (step === 2 ? ' now' : '')} open>
                        <summary>
                            <span className="acc-title">
                                <span className="step-no">2</span>
                                <FlaskConical size={16} />
                                <h2>วิเคราะห์สาเหตุ</h2>
                                <span className="pill GROUPED">{group.state === 'CONFIRMED' ? 'ยืนยันแล้ว' : phases[group.phase]}</span>
                            </span>
                            {canAddCause && (
                                <button
                                    type="button"
                                    className="quiet"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        open('hypothesis');
                                    }}
                                >
                                    <Plus size={15} />
                                    เพิ่มสาเหตุ
                                </button>
                            )}
                        </summary>
                        <div className="inside-acc">
                            <InvestigationBody group={group} open={open} show={setSelected} />
                        </div>
                    </details>
                    <details className={'panel issue-section' + (step === 3 ? ' now' : '')} open>
                        <summary>
                            <span className="acc-title">
                                <span className="step-no">3</span>
                                <Wrench size={16} />
                                <h2>มาตรการแก้ไข</h2>
                                <span className={'pill ' + (group.state === 'CONFIRMED' ? 'GROUPED' : 'NEW')}>
                                    {group.state === 'CONFIRMED' ? (group.phase === 'FIX' ? 'กำลังแก้ไข' : 'ยืนยันต้นเหตุแล้ว') : 'ยังไม่ยืนยันต้นเหตุ'}
                                </span>
                            </span>
                        </summary>
                        <div className="inside-acc stack">
                            {group.state !== 'CONFIRMED' ? (
                                <p className="muted">ยืนยันสาเหตุก่อน</p>
                            ) : (
                                <>
                                    {canPlan && (
                                        <button className="primary" onClick={() => open('action')}>
                                            เพิ่มมาตรการ
                                        </button>
                                    )}
                                    <FollowUp groupId={group.id} view="measure" />
                                </>
                            )}
                        </div>
                    </details>
                    <details className={'panel issue-section' + (step === 4 ? ' now' : '')} open>
                        <summary>
                            <span className="acc-title">
                                <span className="step-no">4</span>
                                <Target size={16} />
                                <h2>ติดตามผล</h2>
                                <span className={'pill ' + (group.phase === 'FOLLOW' ? 'GROUPED' : 'NEW')}>{group.phase === 'FOLLOW' ? 'กำลังติดตาม' : 'รอดำเนินการแก้ไข'}</span>
                            </span>
                        </summary>
                        <div className="inside-acc">
                            {group.phase !== 'FOLLOW' ? <p className="muted">เริ่มหลังมาตรการ</p> : <FollowUp groupId={group.id} stage="follow" view="result" />}
                        </div>
                    </details>
                </div>
                <Tasks group={group} planOpen={planOpen} />
            </div>
            {item && <ComplaintDetail item={item} close={() => setSelected('')} />}
            {form && <InvestigationForm mode={form.mode} group={form.group} hypothesis={form.hypothesis} close={() => setForm(null)} />}
        </>
    );
}
function causeGuide(group: Group, guesses: number, support: number, against: boolean) {
    if (group.state === 'CONFIRMED') return against ? 'มีหลักฐานใหม่ที่ไม่ตรงกับสาเหตุที่ยืนยันไว้' : '';

    if (!guesses || group.state === 'REVIEW_REQUIRED') return '';

    if (!support) return 'ยังไม่มีหลักฐาน';

    if (against) return 'มีหลักฐานที่ไม่ตรงกัน';

    return '';
}
function InvestigationBody({ group, open, show }: { group: Group; open: (m: Mode, hypothesis?: number) => void; show: (id: string) => void }) {
    const { user, hypotheses, evidence, revisions, cases } = useDesk();
    const members = cases.filter((c) => c.group_id === group.id);
    const options = hypotheses.filter((h) => h.group_id === group.id),
        history = revisions.filter((r) => r.group_id === group.id);
    const owner = user.role === 'OWNER' && group.owner === user.email;
    const write = owner || user.role === 'AGENT';
    const related = evidence.filter((e) => options.some((h) => h.id === e.hypothesis_id) && members.some((c) => c.id === e.complaint_id));
    const supporting = related.filter((e) => e.stance === 'FOR');
    const against = related.some((e) => e.stance === 'AGAINST');
    const canConfirm = supporting.length > 0;
    const guide = causeGuide(group, options.length, supporting.length, against);
    return (
        <div className="stack">
            {guide && <p className="muted">{guide}</p>}
            {!options.length && <p className="cause-empty">ยังไม่มีสาเหตุ</p>}
            <div className="cause-list">
                {options.map((h) => {
                    const items = evidence.filter((e) => e.hypothesis_id === h.id);
                    const conflict = items.some((e) => e.stance === 'AGAINST');
                    const support = items.some((e) => e.stance === 'FOR');
                    return (
                        <article key={h.id} className="cause-card">
                            <div className="cause-head">
                                <b>{h.statement}</b>
                                <span className={'pill ' + (conflict ? 'NEEDS_INFO' : support ? 'GROUPED' : 'NEW')}>
                                    {conflict ? 'มีหลักฐานที่ไม่ตรง' : support ? 'มีหลักฐานแล้ว' : 'ยังไม่มีหลักฐาน'}
                                </span>
                            </div>
                            {!!items.length && (
                                <div className="evidence-list">
                                    {items.map((e) => (
                                        <div key={e.id} className="evidence-row">
                                            <span className={'stance ' + (e.stance === 'FOR' ? 'ok' : 'bad')}>{e.stance === 'FOR' ? 'ตรง' : 'ไม่ตรง'}</span>
                                            <div>
                                                <div className="evidence-meta">
                                                    <strong>{e.ref}</strong>
                                                    <button className="link" onClick={() => show(e.complaint_id)}>
                                                        {e.complaint_id}
                                                    </button>
                                                </div>
                                                <p>{e.observation}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {write && members.length > 0 && (
                                <div className="cause-actions">
                                    <button type="button" className="quiet" onClick={() => open('evidence', h.id)}>
                                        <Plus size={15} />
                                        เพิ่มหลักฐาน
                                    </button>
                                </div>
                            )}
                        </article>
                    );
                })}
            </div>
            {owner && group.state !== 'CONFIRMED' && !!options.length && (
                <button className="primary" disabled={!canConfirm} onClick={() => open('confirm')}>
                    ยืนยันสาเหตุ
                </button>
            )}
            {group.state === 'REVIEW_REQUIRED' && <p className="warning">สาเหตุเดิมต้องตรวจใหม่ ก่อนบันทึกอีกครั้ง</p>}
            {history.map((r, index) => {
                const current = !index && group.state === 'CONFIRMED';
                return (
                    <section key={r.id} className="cause-result">
                        <div className="row">
                            <h2>{current ? 'สรุปสาเหตุ' : 'สรุปครั้งก่อน'}</h2>
                            <small>{stamp(r.created_at)}</small>
                        </div>
                        <dl className="cause-summary">
                            <div>
                                <dt>จุดที่เกิด</dt>
                                <dd>{r.stage}</dd>
                            </div>
                            <div>
                                <dt>สาเหตุ</dt>
                                <dd>{r.cause}</dd>
                            </div>
                            <div>
                                <dt>เหตุผล</dt>
                                <dd>{r.rationale}</dd>
                            </div>
                        </dl>
                        {current && (
                            <div className="actions">
                                {owner && (
                                    <>
                                        <Link href="/actions" className="link">
                                            ไปทำมาตรการแก้ไข
                                        </Link>
                                        <button onClick={() => open('reopen')}>เปิดสอบใหม่</button>
                                    </>
                                )}
                                <Link className="link" href="/follow-up">
                                    ติดตามผล →
                                </Link>
                            </div>
                        )}
                    </section>
                );
            })}
        </div>
    );
}

export function InvestigationForm({ mode, group, close, hypothesis }: { mode: Mode; group: Group; close: () => void; hypothesis?: number }) {
    const { owners, hypotheses, evidence, cases, notify, groups } = useDesk(),
        save = useSave();
    const hs = hypotheses.filter((h) => h.group_id === group.id),
        members = cases.filter((c) => c.group_id === group.id);
    const proofs = evidence.filter((e) => hs.some((h) => h.id === e.hypothesis_id) && members.some((c) => c.id === e.complaint_id));
    const confirmable = hs.filter((h) => proofs.some((e) => e.hypothesis_id === h.id && e.stance === 'FOR'));
    const stale = mode !== 'group' && groups.find((g) => g.id === group.id)?.version !== group.version;
    const [version, setVersion] = useState(group.version);
    const [missingProof, setMissingProof] = useState(false);
    return (
        <Dialog title={titles[mode]} onClose={close}>
            <form
                className="stack"
                onSubmit={(e) => {
                    e.preventDefault();
                    const f = fields(e.currentTarget);
                    const ref = { id: group.id, version };
                    const hypothesis = Number(f.hypothesis);
                    if (mode === 'confirm' && !new FormData(e.currentTarget).getAll('citations').length) {
                        setMissingProof(true);
                        return;
                    }
                    setMissingProof(false);
                    let data: Command;
                    switch (mode) {
                        case 'group':
                            data = { type: mode, name: f.name, criteria: f.criteria, owner: f.owner };
                            break;
                        case 'hypothesis':
                            data = { type: mode, ...ref, statement: f.statement };
                            break;
                        case 'evidence':
                            data = {
                                type: mode,
                                ...ref,
                                hypothesis,
                                complaint: f.complaint,
                                ref: f.ref,
                                observation: f.observation,
                                stance: f.stance === 'FOR' ? 'FOR' : 'AGAINST',
                            };
                            break;
                        case 'confirm':
                            data = {
                                type: mode,
                                ...ref,
                                hypothesis,
                                citations: new FormData(e.currentTarget).getAll('citations').map(Number),
                                cause: f.cause,
                                stage: f.stage,
                                rationale: f.rationale,
                            };
                            break;
                        case 'reopen':
                            data = { type: mode, ...ref, reason: f.reason };
                            break;
                        case 'action':
                            data = { type: mode, ...ref, measure: f.measure, category: f.category === 'แก้ไข' ? 'แก้ไข' : 'ป้องกัน', owner: f.owner, due: f.due };
                            break;
                    }
                    save.mutate(data, {
                        onSuccess: () => {
                            notify(titles[mode] + 'แล้ว');
                            close();
                        },
                    });
                }}
            >
                {mode === 'group' && (
                    <>
                        <Field label="ชื่อกลุ่ม" required>
                            <input name="name" required maxLength={100} />
                        </Field>
                        <Field label="เกณฑ์รับเข้ากลุ่ม" required>
                            <textarea name="criteria" required />
                        </Field>
                    </>
                )}
                {mode === 'hypothesis' && (
                    <Field label="สาเหตุ" required>
                        <textarea name="statement" required placeholder="เช่น ระบบปิดงานทั้งที่ของยังไม่ครบ" />
                    </Field>
                )}
                {mode === 'confirm' && !confirmable.length && <p className="muted">ยังไม่มีหลักฐาน</p>}
                {mode === 'confirm' && !!confirmable.length && (
                    <Field label="สาเหตุ" required>
                        <Select
                            name="hypothesis"
                            required
                            defaultValue={confirmable.some((h) => h.id === hypothesis) ? hypothesis : confirmable[0]?.id}
                            options={confirmable.map((h) => ({ value: String(h.id), label: h.statement }))}
                        />
                    </Field>
                )}
                {mode === 'evidence' && (
                    <>
                        <Field label="สาเหตุ">
                            <input className="cause-locked" readOnly value={hs.find((h) => h.id === hypothesis)?.statement ?? ''} />
                        </Field>
                        <input type="hidden" name="hypothesis" value={hypothesis ?? ''} />
                        <Field label="ข้อร้องเรียน" required>
                            <Select name="complaint" required defaultValue={members[0]?.id} options={members.map((c) => ({ value: c.id, label: c.id + ' · ' + c.description }))} />
                        </Field>
                        <Field label="เลขเอกสาร" required>
                            <input name="ref" required placeholder="เช่น ใบส่งของ หรือเลขเที่ยว" />
                        </Field>
                        <Field label="รายละเอียด" required>
                            <textarea name="observation" required placeholder="พบอะไรจากข้อร้องเรียนนี้" />
                        </Field>
                        <Field label="หลักฐานนี้" required>
                            <Select
                                name="stance"
                                defaultValue="FOR"
                                options={[
                                    { value: 'FOR', label: 'ตรงกับสาเหตุ' },
                                    { value: 'AGAINST', label: 'ไม่ตรงกับสาเหตุ' },
                                ]}
                            />
                        </Field>
                    </>
                )}
                {mode === 'confirm' && !!confirmable.length && (
                    <>
                        <fieldset className="stack">
                            <legend>
                                เลือกหลักฐาน <span className="req-mark">*</span>
                            </legend>
                            {proofs.map((e) => (
                                <label className="check" key={e.id}>
                                    <input type="checkbox" name="citations" value={e.id} />
                                    <span>
                                        {e.complaint_id} · {e.ref} · {e.stance === 'FOR' ? 'ตรงกับสาเหตุ' : 'ไม่ตรงกับสาเหตุ'}
                                        <small>{e.observation}</small>
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                        {missingProof && <p role="alert">เลือกหลักฐานก่อนยืนยัน</p>}
                        <Field label="จุดที่เกิด" required>
                            <input name="stage" required placeholder="เช่น ตอนโหลดสินค้า" />
                        </Field>
                        <Field label="สาเหตุ" required>
                            <textarea name="cause" required placeholder="สรุปสาเหตุที่ยืนยันได้" />
                        </Field>
                        <Field label="เหตุผล" required>
                            <textarea name="rationale" required placeholder="หลักฐานชิ้นไหนทำให้สรุปแบบนี้" />
                        </Field>
                    </>
                )}
                {mode === 'reopen' && (
                    <Field label="เหตุผล" required>
                        <textarea name="reason" required placeholder="ทำไมต้องตรวจสาเหตุนี้อีกครั้ง" />
                    </Field>
                )}
                {mode === 'action' && (
                    <>
                        <Field label="ประเภท" required>
                            <Select
                                name="category"
                                defaultValue="ป้องกัน"
                                options={[
                                    { value: 'ป้องกัน', label: 'ป้องกัน' },
                                    { value: 'แก้ไข', label: 'แก้ไข' },
                                ]}
                            />
                        </Field>
                        <Field label="รายละเอียดมาตรการ" required>
                            <textarea name="measure" required />
                        </Field>
                        <Field label="กำหนดส่ง" required>
                            <DateField label="กำหนดส่ง" name="due" required placeholder="เลือกวันที่" />
                        </Field>
                    </>
                )}
                {(mode === 'group' || mode === 'action') && (
                    <Field label="ผู้รับผิดชอบ" required>
                        <Select name="owner" defaultValue={owners[0]?.email} options={owners.map((o) => ({ value: o.email, label: o.name }))} />
                    </Field>
                )}
                {mode === 'confirm' && !confirmable.length ? null : stale && version !== groups.find((g) => g.id === group.id)?.version ? (
                    <p className="warning">
                        ข้อมูลกลุ่มเปลี่ยน กรุณาตรวจรายการก่อนส่งอีกครั้ง
                        <button type="button" onClick={() => setVersion(groups.find((g) => g.id === group.id)!.version)}>
                            ทบทวนแล้ว
                        </button>
                    </p>
                ) : (
                    <Feedback label={titles[mode]} error={save.error} pending={save.isPending} />
                )}
            </form>
        </Dialog>
    );
}
