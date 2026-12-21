'use client';
import { useState } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

export function Providers({ children }: { children: React.ReactNode }) {
    const [client] = useState(
        () => new QueryClient({ defaultOptions: { queries: { staleTime: 15000, retry: (n, e) => n < 1 && (!isAxiosError(e) || !e.response || e.response.status >= 500) } } }),
    );
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
