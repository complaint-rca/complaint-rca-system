import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { complaintService } from '@/services/complaint/complaint.service';

import { refreshLogs, refreshWorkspace } from '@/lib/query-client/complaint.queryclient';

export function useSave() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: complaintService.save,
        onSuccess: async (_, command) => {
            await Promise.all([refreshWorkspace(client, command.type), refreshLogs(client)]);
        },
        onError: async (error) => {
            if (isAxiosError(error) && error.response?.status === 409) await refreshWorkspace(client);
        },
    });
}
