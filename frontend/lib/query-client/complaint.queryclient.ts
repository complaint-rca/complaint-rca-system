import type { QueryClient } from '@tanstack/react-query';

import type { Command } from '@/services/complaint/types/command.type';

export function refreshLogs(client: QueryClient) {
    return client.invalidateQueries({ queryKey: ['logs'] });
}
export function refreshWorkspace(client: QueryClient, type?: Command['type']) {
    // Socket events carry a command type but no updated rows. A reconnect also needs the latest suggestions.
    const keys = ['workspace'];
    if (!type || ['create', 'edit', 'review', 'process', 'group', 'confirm', 'reopen', 'facts', 'progress'].includes(type)) keys.push('queue');

    if (!type || ['group', 'plan', 'confirm', 'reopen'].includes(type)) keys.push('suggest');

    return Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: ['data', key] })));
}
