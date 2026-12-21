import { Suspense } from 'react';

import { Shell } from './Shell';

export default function Layout({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={<p>กำลังเปิดคิวงาน…</p>}>
            <Shell>{children}</Shell>
        </Suspense>
    );
}
