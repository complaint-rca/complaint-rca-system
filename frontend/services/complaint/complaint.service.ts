import { api } from '@/lib/axios';

import type { Command, SuggestionInput } from './types/command.type';
import type { Change, Filters, Queue, Workspace } from './types/complaint.type';

export const complaintService = {
    async list(params: Filters, signal: AbortSignal) {
        return (await api.get<Queue>('/complaints', { params, signal })).data;
    },
    async workspace(signal: AbortSignal) {
        return (await api.get<Workspace>('/workspace', { signal })).data;
    },
    async logs(params: Record<string, string | number>, signal: AbortSignal) {
        return (await api.get<Change[]>('/logs', { params, signal })).data;
    },
    async suggest(data: SuggestionInput, signal: AbortSignal) {
        return (await api.post<{ group: string | null; reason: string; kind: 'suggest' | 'missing' | 'manual' }>('/suggest', data, { signal })).data;
    },
    async save(command: Command) {
        return (await api.post<{ id: string }>('/commands', command)).data;
    },
};
