import { useQuery } from '@tanstack/react-query';

import { complaintService } from '@/services/complaint/complaint.service';
import type { Filters } from '@/services/complaint/types/complaint.type';

export function useComplaintList(filters: Filters) {
    return useQuery({ queryKey: ['data', 'queue', filters], queryFn: ({ signal }) => complaintService.list(filters, signal) });
}
