'use client';

import { usePathname } from 'next/navigation';
import "./globals.css";
import React from 'react';
import Link from 'next/link';
import { Layout, Kanban, FileText, Settings, Zap } from 'lucide-react';

import { ProjectProvider } from './context/ProjectContext';
import { LogProvider } from './context/LogContext';

import { ProjectSelector } from './components/ProjectSelector';
import { CreateProjectModal } from './components/CreateProjectModal';
import { useState } from 'react';

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const pathname = usePathname();
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

    const navItems = [
        { href: '/', label: 'Dashboard', icon: Layout },
        { href: '/kanban', label: 'Agent Hub', icon: Kanban },
        { href: '/reports', label: 'Reports', icon: FileText },
        { href: '/settings', label: 'Settings', icon: Settings },
    ];

    return (
        <html lang="en">
            <body className="antialiased">
                <ProjectProvider>
                    <LogProvider>
                        <div className="layout-root">
                            <aside className="sidebar">
                                <div className="logo">
                                    <div className="logo-icon">
                                        <Zap size={18} fill="currentColor" />
                                    </div>
                                    <span className="logo-text">AI Auto Tool</span>
                                </div>

                                <ProjectSelector onCreateClick={() => setIsCreateModalOpen(true)} />

                                <nav>
                                    {navItems.map((item) => {
                                        const Icon = item.icon;
                                        const isActive = pathname === item.href;
                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                className={`nav-item ${isActive ? 'active' : ''}`}
                                            >
                                                <Icon size={18} />
                                                <span>{item.label}</span>
                                            </Link>
                                        );
                                    })}
                                </nav>
                            </aside>

                            <CreateProjectModal
                                isOpen={isCreateModalOpen}
                                onClose={() => setIsCreateModalOpen(false)}
                            />

                            <main className="content">
                                {children}
                            </main>
                        </div>
                    </LogProvider>
                </ProjectProvider>
            </body>
        </html>
    );
}