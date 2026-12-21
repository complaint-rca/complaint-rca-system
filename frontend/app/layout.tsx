import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/500.css';
import '@fontsource/ibm-plex-sans-thai/600.css';
import './globals.css';

import type { Metadata } from 'next';

import { ScrollArea } from '@/components/ui/scroll-area';
import { TooltipProvider } from '@/components/ui/tooltip';

import { Providers } from './providers';

export const metadata: Metadata = { title: 'Resolve · ศูนย์จัดการข้อร้องเรียน', description: 'รับเรื่อง ตรวจสอบสาเหตุ และติดตามผลการแก้ไข' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="th">
            <body>
                <Providers>
                    <TooltipProvider>
                        <ScrollArea className="page-scroll">{children}</ScrollArea>
                    </TooltipProvider>
                </Providers>
            </body>
        </html>
    );
}
