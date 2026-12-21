export const stamp = (date: string) =>
    new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok' }).format(
        new Date(date),
    );
export const shortStamp = (date: string) =>
    new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok' }).format(new Date(date));
export const shortDay = (date: string) =>
    new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' }).format(new Date(date.includes('T') ? date : date + 'T00:00:00+07:00'));
export const localDay = (ms = Date.now()) => new Date(ms + 7 * 3600000).toISOString().slice(0, 16);
export const atBangkok = (value: string) => value + ':00+07:00';
export const dayMs = 86400000;
