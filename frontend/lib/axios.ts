import axios from 'axios';

export const origin = process.env.NEXT_PUBLIC_API_ORIGIN || 'http://localhost:4000';

export const api = axios.create({ baseURL: origin + '/api', withCredentials: true, headers: { 'X-RCA': '1' }, timeout: 12000 });

export function errorText(err: unknown) {
    if (!axios.isAxiosError(err)) return 'ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง';

    const info = err.response?.data;
    return info?.message ? info.message + (info.requestId ? ' · ' + info.requestId : '') : 'ติดต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองอีกครั้ง';
}
