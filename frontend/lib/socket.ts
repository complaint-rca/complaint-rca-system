import type { QueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';

import type { Command } from '@/services/complaint/types/command.type';

import { origin } from '@/lib/axios';
import { refreshLogs, refreshWorkspace } from '@/lib/query-client/complaint.queryclient';

export function connectWorkspace(client: QueryClient, setConnected: (value: boolean) => void) {
    const socket = io(origin, { withCredentials: true, transports: ['websocket'] });
    const refresh = (event?: { type?: Command['type'] }) => void refreshWorkspace(client, event?.type);
    const logs = () => void refreshLogs(client);
    const connect = () => {
        setConnected(true);
        refresh();
        logs();
    };

    const disconnect = () => {
        setConnected(false);
        void client.invalidateQueries({ queryKey: ['me'] });
    };
    socket.on('connect', connect).on('disconnect', disconnect).on('changed', refresh).on('logs', logs);

    return () => {
        socket.off('connect', connect).off('disconnect', disconnect).off('changed', refresh).off('logs', logs).disconnect();
    };
}
