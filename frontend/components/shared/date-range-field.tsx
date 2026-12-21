'use client';

import { useRef, useState } from 'react';

import { Popover } from '@base-ui/react/popover';
import { CalendarDays } from 'lucide-react';
import { DayPicker } from 'react-day-picker/buddhist';

import { dayMs, localDay } from '@/utils/date.utils';

import styles from './date-field.module.css';

type DateRangeFieldProps = {
    label: string;
    from: string;
    to: string;
    onChange: (from: string, to: string) => void;
};

const shortDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat('th-TH', { dateStyle: 'full' });
const pad = (n: number) => String(n).padStart(2, '0');

function calendarDay(day: string) {
    return new Date(day.slice(0, 10) + 'T12:00:00');
}
function dateKey(day: Date) {
    return [day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join('-');
}
function addDays(day: string, n: number) {
    return localDay(Date.parse(day + 'T00:00:00+07:00') + n * dayMs).slice(0, 10);
}
function ordered(from: string, to: string) {
    return from <= to ? [from, to] : [to, from];
}

export function DateRangeField({ label, from, to, onChange }: DateRangeFieldProps) {
    const trigger = useRef<HTMLButtonElement>(null);
    const [host, setHost] = useState<HTMLDialogElement | null>(null);
    const [open, setOpen] = useState(false);
    const [draftFrom, setDraftFrom] = useState(from);
    const [draftTo, setDraftTo] = useState(to);
    const [choosing, setChoosing] = useState(false);
    const [month, setMonth] = useState<Date>();
    const today = localDay().slice(0, 10);
    const display = shortDate.format(calendarDay(from)) + ' – ' + shortDate.format(calendarDay(to));

    function toggle(next: boolean) {
        if (next) {
            setHost(trigger.current?.closest('dialog') ?? null);
            setDraftFrom(from);
            setDraftTo(to);
            setChoosing(false);
            setMonth(calendarDay(from || today));
        }
        setOpen(next);
    }
    function commit(nextFrom: string, nextTo: string) {
        const [start, end] = ordered(nextFrom, nextTo);
        setOpen(false);
        if (start !== from || end !== to) onChange(start, end);
    }
    function select(date: Date) {
        const key = dateKey(date);
        setMonth(calendarDay(key));
        if (!choosing) {
            setDraftFrom(key);
            setDraftTo('');
            setChoosing(true);
            return;
        }
        const [start, end] = ordered(draftFrom, key);
        setDraftFrom(start);
        setDraftTo(end);
        setChoosing(false);
    }

    return (
        <span className={styles.field + ' ' + styles.range}>
            <Popover.Root open={open} onOpenChange={toggle}>
                <Popover.Trigger type="button" ref={trigger} className={styles.trigger} aria-label={label} aria-description={display}>
                    <CalendarDays size={16} aria-hidden="true" />
                    <span>{display}</span>
                </Popover.Trigger>
                {open && (
                    <Popover.Portal container={host ?? undefined}>
                        <Popover.Positioner sideOffset={7} align="start" collisionPadding={8} positionMethod="fixed" className={styles.position}>
                            <Popover.Popup
                                aria-label={label}
                                className={styles.panel}
                                initialFocus={false}
                                onChange={(event) => event.stopPropagation()}
                                onKeyDown={(event) => {
                                    if (event.key === 'Escape') {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        setOpen(false);
                                        trigger.current?.focus();
                                    }
                                }}
                            >
                                <DayPicker
                                    mode="range"
                                    numerals="latn"
                                    showOutsideDays
                                    fixedWeeks
                                    weekStartsOn={0}
                                    autoFocus
                                    today={calendarDay(today)}
                                    month={month}
                                    onMonthChange={setMonth}
                                    selected={draftFrom ? { from: calendarDay(draftFrom), to: draftTo ? calendarDay(draftTo) : undefined } : undefined}
                                    onSelect={(_, date) => select(date)}
                                    labels={{
                                        labelPrevious: () => 'เดือนก่อนหน้า',
                                        labelNext: () => 'เดือนถัดไป',
                                        labelNav: () => 'เปลี่ยนเดือน',
                                        labelDayButton: (date, flags) =>
                                            fullDate.format(date) + (flags.today ? ' วันนี้' : '') + (flags.selected ? ' เลือกแล้ว' : ''),
                                    }}
                                />
                                <div className={styles.footer}>
                                    <button type="button" onClick={() => commit(addDays(today, -6), today)}>
                                        7 วันล่าสุด
                                    </button>
                                    <button type="button" className={styles.apply} disabled={!draftFrom} onClick={() => commit(draftFrom, draftTo || draftFrom)}>
                                        ตกลง
                                    </button>
                                </div>
                            </Popover.Popup>
                        </Popover.Positioner>
                    </Popover.Portal>
                )}
            </Popover.Root>
        </span>
    );
}
