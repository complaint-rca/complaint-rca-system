'use client';

import { useEffect, useRef, useState } from 'react';

import { Popover } from '@base-ui/react/popover';
import { CalendarDays, Clock3 } from 'lucide-react';
import { DayPicker } from 'react-day-picker/buddhist';

import { localDay } from '@/utils/date.utils';

import styles from './date-field.module.css';

type DateFieldProps = {
    label: string;
    name?: string;
    value?: string;
    defaultValue?: string;
    min?: string;
    max?: string;
    required?: boolean;
    placeholder?: string;
    withTime?: boolean;
    onChange?: (value: string) => void;
};

const shortDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat('th-TH', { dateStyle: 'full' });
const pad = (n: number) => String(n).padStart(2, '0');

// Keep a calendar day independent of the browser's UTC offset.
function calendarDay(day: string) {
    return new Date(day.slice(0, 10) + 'T12:00:00');
}
function dateKey(day: Date) {
    return [day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join('-');
}

export function DateField({ label, name, value, defaultValue = '', min, max, required, placeholder, withTime = false, onChange }: DateFieldProps) {
    const trigger = useRef<HTMLButtonElement>(null);
    const [host, setHost] = useState<HTMLDialogElement | null>(null);
    const [open, setOpen] = useState(false);
    const [inner, setInner] = useState(defaultValue);
    const [draft, setDraft] = useState('');
    const [month, setMonth] = useState<Date>();
    const [invalid, setInvalid] = useState(false);
    const current = value ?? inner;
    const today = localDay().slice(0, 10);
    const day = draft.slice(0, 10);
    const time = draft.slice(11, 16) || '00:00';
    const within = (key: string) => Boolean(key && (!min || key >= min) && (!max || key <= max));
    const hint = placeholder ?? label;

    useEffect(() => {
        const form = trigger.current?.form;
        if (!form) return;

        function reset() {
            setInner(defaultValue);
            setInvalid(false);
            setOpen(false);
        }
        form.addEventListener('reset', reset);

        return () => form.removeEventListener('reset', reset);
    }, [defaultValue]);

    function toggle(next: boolean) {
        if (next) {
            const base = current.slice(0, 10) || today;
            const start = min && base < min ? min : max && base > max ? max : base;
            setHost(trigger.current?.closest('dialog') ?? null);
            setDraft(current || (withTime ? start + 'T' + localDay().slice(11, 16) : ''));
            setMonth(calendarDay(start));
        }

        setOpen(next);
    }
    function commit(next: string) {
        if (value === undefined) setInner(next);

        setInvalid(false);
        setOpen(false);
        if (next !== current) onChange?.(next);
    }
    function select(key: string) {
        if (!within(key)) return;

        if (withTime) {
            setDraft(key + 'T' + time);
            setMonth(calendarDay(key));
        } else commit(key);
    }

    const display = current ? shortDate.format(calendarDay(current)) + (withTime ? ' · ' + current.slice(11, 16) + ' น.' : '') : hint;
    return (
        <span className={styles.field}>
            <Popover.Root open={open} onOpenChange={toggle}>
                <Popover.Trigger
                    type="button"
                    ref={trigger}
                    className={styles.trigger}
                    aria-label={label}
                    aria-description={display}
                    aria-invalid={invalid}
                    data-empty={!current || undefined}
                >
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
                                    mode="single"
                                    required
                                    numerals="latn"
                                    showOutsideDays
                                    fixedWeeks
                                    weekStartsOn={0}
                                    autoFocus
                                    today={calendarDay(today)}
                                    month={month}
                                    onMonthChange={setMonth}
                                    selected={day ? calendarDay(day) : undefined}
                                    onSelect={(date) => select(dateKey(date))}
                                    disabled={(date) => !within(dateKey(date))}
                                    startMonth={min ? calendarDay(min) : undefined}
                                    endMonth={max ? calendarDay(max) : undefined}
                                    labels={{
                                        labelPrevious: () => 'เดือนก่อนหน้า',
                                        labelNext: () => 'เดือนถัดไป',
                                        labelNav: () => 'เปลี่ยนเดือน',
                                        labelDayButton: (date, flags) => fullDate.format(date) + (flags.today ? ' วันนี้' : '') + (flags.selected ? ' เลือกแล้ว' : ''),
                                    }}
                                />
                                {withTime && (
                                    <div className={styles.time}>
                                        <Clock3 size={16} />
                                        เวลาไทย
                                        <select aria-label="ชั่วโมง" value={time.slice(0, 2)} onChange={(e) => setDraft(day + 'T' + e.target.value + time.slice(2))}>
                                            {Array.from({ length: 24 }, (_, i) => (
                                                <option key={i}>{pad(i)}</option>
                                            ))}
                                        </select>
                                        <span>:</span>
                                        <select aria-label="นาที" value={time.slice(3)} onChange={(e) => setDraft(day + 'T' + time.slice(0, 3) + e.target.value)}>
                                            {Array.from({ length: 60 }, (_, i) => (
                                                <option key={i}>{pad(i)}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                <div className={styles.footer}>
                                    <button type="button" disabled={!within(today)} onClick={() => select(today)}>
                                        วันนี้
                                    </button>
                                    {!required && current && (
                                        <button type="button" className={styles.clear} onClick={() => commit('')}>
                                            ล้างวันที่
                                        </button>
                                    )}
                                    {withTime && (
                                        <button type="button" className={styles.apply} disabled={!within(day)} onClick={() => commit(draft)}>
                                            ตกลง
                                        </button>
                                    )}
                                </div>
                            </Popover.Popup>
                        </Popover.Positioner>
                    </Popover.Portal>
                )}
            </Popover.Root>
            {name && (
                <input
                    className={styles.formValue}
                    type={withTime ? 'datetime-local' : 'date'}
                    tabIndex={-1}
                    aria-hidden="true"
                    name={name}
                    value={current}
                    required={required}
                    min={min}
                    max={max}
                    onChange={(event) => commit(event.target.value)}
                    onInvalid={(event) => {
                        event.preventDefault();
                        setInvalid(true);
                        trigger.current?.focus();
                        toggle(true);
                    }}
                />
            )}
            {invalid && (
                <span role="alert" className={styles.error}>
                    กรุณาเลือกวันที่
                </span>
            )}
        </span>
    );
}
