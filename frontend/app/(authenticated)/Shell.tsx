'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Building2, ChartNoAxesCombined, ChevronRight, FolderKanban, History, House, Kanban, LogOut, MessageSquare, Settings, Wrench } from 'lucide-react';

import { Brand } from '@/components/shared/brand';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarTrigger,
    useSidebar,
} from '@/components/ui/sidebar';

import { authService } from '@/services/auth/auth.service';
import { complaintService } from '@/services/complaint/complaint.service';
import type { User, Workspace } from '@/services/complaint/types/complaint.type';

import { errorText } from '@/lib/axios';
import { connectWorkspace } from '@/lib/socket';

import { Avatar, roles } from './_components/shared';

const menu = [
    ['/overview', 'ภาพรวม', House],
    ['/complaints', 'ข้อร้องเรียน', MessageSquare],
    ['/groups', 'กลุ่มปัญหา', FolderKanban],
    ['/groups?view=board', 'กระดานปัญหา', Kanban],
    ['/actions', 'การแก้ไข', Wrench],
    ['/follow-up', 'รายงาน', ChartNoAxesCombined],
    ['/logs', 'ประวัติ', History],
    ['/organization', 'จัดการองค์กร', Building2],
] as const;
const crumbs: Record<string, string[]> = {
    '/overview': ['ภาพรวม'],
    '/complaints': ['จัดการข้อร้องเรียน', 'ข้อร้องเรียนทั้งหมด'],
    '/review': ['จัดการข้อร้องเรียน', 'ตรวจและจัดกลุ่ม'],
    '/groups': ['การจัดการปัญหา', 'กลุ่มปัญหา'],
    '/actions': ['การจัดการปัญหา', 'การแก้ไข'],
    '/follow-up': ['รายงาน'],
    '/logs': ['ประวัติการเปลี่ยนแปลง'],
    '/organization': ['การจัดการระบบ', 'จัดการองค์กร'],
};
const Context = createContext<(Workspace & { user: User; notify: (msg: string) => void }) | null>(null);
// Keep Next's route slot mounted during prerender. Only the page content needs a workspace.
const WorkspaceFallback = createContext<React.ReactNode>(null);

export function WorkspacePage({ children }: { children: React.ReactNode }) {
    const fallback = useContext(WorkspaceFallback);

    return fallback ?? children;
}

export function useDesk() {
    const value = useContext(Context);
    if (!value) throw Error('Missing workspace');

    return value;
}
function sessionExpired(e: unknown) {
    return isAxiosError(e) && e.response?.status === 401;
}
function resetPageScroll() {
    const root = document.querySelector('.page-scroll [data-slot="scroll-area-viewport"]');
    if (!(root instanceof HTMLElement)) return;

    root.scrollTop = 0;
    root.scrollLeft = 0;
}
export function Shell({ children }: { children: React.ReactNode }) {
    const path = usePathname(),
        search = useSearchParams(),
        client = useQueryClient();
    const scrollKey = path + (path === '/groups' ? ':' + (search.get('id') ?? search.get('view') ?? '') : '');
    useLayoutEffect(() => {
        resetPageScroll();
    }, [scrollKey]);
    const [connected, setConnected] = useState(false),
        [notice, notify] = useState('');
    const cleanup = useRef<(() => void) | null>(null);
    const me = useQuery({ queryKey: ['me'], queryFn: ({ signal }) => authService.me(signal) });
    const data = useQuery({ queryKey: ['data', 'workspace'], queryFn: ({ signal }) => complaintService.workspace(signal), enabled: !!me.data, refetchInterval: 60000 });
    const email = me.data?.email;
    useEffect(() => {
        if (sessionExpired(me.error) || sessionExpired(data.error)) location.replace('/auth/login');
    }, [me.error, data.error]);
    useEffect(() => {
        if (!email) return;

        const disconnect = connectWorkspace(client, setConnected);
        cleanup.current = disconnect;

        return () => {
            disconnect();
            cleanup.current = null;
        };
    }, [email, client]);
    useEffect(() => {
        if (!notice) return;

        const t = setTimeout(() => notify(''), 3800);
        return () => clearTimeout(t);
    }, [notice]);
    const failed = me.error || data.error;
    const denied = isAxiosError(failed) && [401, 403].includes(failed.response?.status ?? 0);
    if (!me.data || !data.data || denied) {
        const fallback = failed ? (
            <div className="blank">
                <p role="alert">{errorText(failed)}</p>
                <button onClick={() => location.reload()}>ลองอีกครั้ง</button>
            </div>
        ) : (
            <div className="blank" role="status">
                กำลังเปิดคิวงาน…
            </div>
        );

        return <WorkspaceFallback.Provider value={fallback}>{children}</WorkspaceFallback.Provider>;
    }

    const user = me.data,
        waiting = data.data.cases.filter((c) => !c.group_id && ['NEW', 'NEEDS_INFO'].includes(c.status)).length;
    const trail =
        path === '/groups' && search.get('id')
            ? ['การจัดการปัญหา', 'กลุ่มปัญหา']
            : path === '/groups' && search.get('view') === 'board'
              ? ['การจัดการปัญหา', 'กระดานปัญหา']
              : (crumbs[path] ?? [menu.find(([url]) => url === path)?.[1] || '']);
    const leave = async () => {
        try {
            await authService.logout();
            cleanup.current?.();
            await client.cancelQueries();
            client.clear();
            location.replace('/auth/login');
        } catch (e) {
            notify(errorText(e));
        }
    };

    return (
        <Context.Provider value={{ ...data.data, layout: data.data.layout ?? [], user, notify }}>
            <SidebarProvider style={{ '--sidebar-width': '268px', '--sidebar-width-icon': '72px' } as React.CSSProperties}>
                <ResolveSidebar path={path} board={path === '/groups' && search.get('view') === 'board'} waiting={waiting} user={user} onLogout={leave} />
                <SidebarInset className="work">
                    <header className="bar">
                        <SidebarTrigger aria-label="เปิดเมนู" />
                        {trail.map((item, i) => (
                            <span key={item} className="crumb">
                                {i > 0 && <ChevronRight size={15} />}
                                {i === trail.length - 1 ? <strong>{item}</strong> : item}
                            </span>
                        ))}
                        <div className={'live ' + (connected ? '' : 'offline')}>{connected ? 'เชื่อมต่อแล้ว' : 'รอเชื่อมต่อ'}</div>
                    </header>
                    <div className="content">
                        {failed && (
                            <div className="warning" role="alert">
                                อัปเดตข้อมูลไม่ได้ กำลังแสดงข้อมูลเดิม{' '}
                                <button
                                    type="button"
                                    onClick={() => {
                                        void me.refetch();
                                        void data.refetch();
                                    }}
                                >
                                    ลองอีกครั้ง
                                </button>
                            </div>
                        )}
                        {children}
                    </div>
                    {notice && (
                        <div className="toast" role="status">
                            {notice}
                        </div>
                    )}
                </SidebarInset>
            </SidebarProvider>
        </Context.Provider>
    );
}
function ResolveSidebar({ path, board, waiting, user, onLogout }: { path: string; board: boolean; waiting: number; user: User; onLogout: () => void }) {
    const { isMobile, setOpenMobile } = useSidebar();
    const close = () => {
        if (isMobile) setOpenMobile(false);
    };

    return (
        <Sidebar collapsible="icon">
            <SidebarHeader>
                <Brand />
            </SidebarHeader>
            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {menu.map(([url, title, Icon]) => {
                                const active =
                                    url === '/groups?view=board'
                                        ? board
                                        : url === '/groups'
                                          ? path === '/groups' && !board
                                          : path === url || (path === '/review' && url === '/complaints');
                                return (
                                    <SidebarMenuItem key={url}>
                                        <SidebarMenuButton
                                            render={<Link href={url} aria-current={active ? 'page' : undefined} onClick={close} />}
                                            isActive={active}
                                            tooltip={title}
                                        >
                                            <Icon />
                                            <span>{title}</span>
                                        </SidebarMenuButton>
                                        {url === '/complaints' && !!waiting && <SidebarMenuBadge>{waiting}</SidebarMenuBadge>}
                                    </SidebarMenuItem>
                                );
                            })}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>
            <SidebarFooter>
                <div className="identity">
                    <Avatar name={user.name} />
                    <div>
                        <strong>{user.name}</strong>
                        <div className="muted">{roles[user.role]}</div>
                    </div>
                    {user.role === 'ADMIN' ? (
                        <Link href="/organization" className="icon" aria-label="ตั้งค่าองค์กร" title="ตั้งค่าองค์กร" onClick={close}>
                            <Settings size={18} />
                        </Link>
                    ) : (
                        <button aria-label="ออกจากระบบ" title="ออกจากระบบ" className="icon" onClick={onLogout}>
                            <LogOut size={18} />
                        </button>
                    )}
                </div>
                {user.role === 'ADMIN' && (
                    <button className="logout-row" onClick={onLogout}>
                        <LogOut size={16} />
                        ออกจากระบบ
                    </button>
                )}
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    );
}
