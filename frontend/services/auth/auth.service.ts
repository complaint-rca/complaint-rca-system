import type { User } from '@/services/complaint/types/complaint.type';

import { api, origin } from '@/lib/axios';

export const authService = {
    async me(signal: AbortSignal) {
        return (await api.get<User>('/me', { signal })).data;
    },
    async health(signal: AbortSignal) {
        return (await api.get<{ demo: boolean }>(origin + '/health', { signal })).data;
    },
    async login(email: string, password: string) {
        return (await api.post<User>('/login', { email, password })).data;
    },
    async logout() {
        await api.post('/logout');
    },
};
