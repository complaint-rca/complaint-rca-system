'use client';
import { useState } from 'react';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, ClipboardCheck, Headset, ShieldCheck } from 'lucide-react';

import { Brand } from '@/components/shared/brand';

import { authService } from '@/services/auth/auth.service';

import { errorText } from '@/lib/axios';

export function Login() {
    const [email, setEmail] = useState(''),
        [password, setPassword] = useState('');
    const health = useQuery({ queryKey: ['health'], queryFn: ({ signal }) => authService.health(signal) });
    const login = useMutation({ mutationFn: () => authService.login(email, password), onSuccess: () => location.replace('/complaints') });
    return (
        <main className="login">
            <div className="login-art">
                <div className="art-label">RESOLVE &nbsp; / &nbsp; SERVICE OPERATIONS</div>
                <svg viewBox="0 0 500 400" aria-hidden="true">
                    <g fill="none" stroke="#abdcd3" strokeWidth="1.6">
                        <path
                            d="M0 224H82Q110 224 110 196V115Q110 85 140 85H400Q435 85 435 121V230Q435 260 405 260H319M55 390V320Q55 293 82 293H183M265 0V159M310 360H500"
                            strokeDasharray="6 7"
                        />
                        <path d="M65 174L176 110L287 174V302L176 366L65 302Z" fill="#18448c" />
                        <path d="M65 174L176 238L287 174M176 238V366M120 142L231 206V247" />
                        <path fill="#8acbff" d="M220 150L313 96L406 150V258L313 312L220 258Z" />
                        <path fill="#1768e5" d="M313 204L406 150V258L313 312Z" />
                        <path fill="#daeaff" d="M220 150L313 204L406 150L313 96Z" />
                        <path stroke="#106555" strokeWidth="2" d="M265 124L358 178V219M244 213L278 233M244 224L266 237" />
                        <circle cx="407" cy="104" r="39" fill="#f7cd76" stroke="none" />
                        <path d="M391 105L402 116L424 93" stroke="#103d39" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="55" cy="352" r="6" fill="#fff" />
                        <circle cx="265" cy="34" r="6" fill="#fff" />
                    </g>
                </svg>
                <h2>
                    ทุกข้อร้องเรียน
                    <br />
                    ติดตามได้ถึงต้นเหตุ
                </h2>
            </div>
            <section>
                <div className="login-form">
                    <Brand />
                    <h1>เข้าสู่ระบบ</h1>
                    <form
                        className="stack"
                        onSubmit={(e) => {
                            e.preventDefault();
                            login.mutate();
                        }}
                    >
                        <label>
                            <span>อีเมล</span>
                            <input type="email" value={email} autoComplete="username" required onChange={(e) => setEmail(e.target.value)} />
                        </label>
                        <label>
                            <span>รหัสผ่าน</span>
                            <input type="password" autoComplete="current-password" value={password} required onChange={(e) => setPassword(e.target.value)} />
                        </label>
                        {login.error && <p role="alert">{errorText(login.error)}</p>}
                        <button className="primary" disabled={login.isPending}>
                            เข้าสู่ระบบ <ArrowRight size={17} />
                        </button>
                    </form>
                    {health.isError && <button onClick={() => health.refetch()}>ลองเชื่อมต่ออีกครั้ง</button>}
                    {health.data?.demo && (
                        <div className="demo">
                            <p>บัญชีสาธิต · เลือกเพื่อกรอกข้อมูล</p>
                            <div className="flex gap-2">
                                {(
                                    [
                                        ['Agent', 'รับเรื่อง', Headset],
                                        ['Owner', 'เจ้าของงาน', ClipboardCheck],
                                        ['Admin', 'ผู้ดูแล', ShieldCheck],
                                    ] as const
                                ).map(([key, label, Icon]) => (
                                    <button
                                        key={key}
                                        onClick={() => {
                                            setEmail(key.toLowerCase() + '@demo.local');
                                            setPassword('Demo' + key + '!26');
                                        }}
                                    >
                                        <Icon size={17} />
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}
