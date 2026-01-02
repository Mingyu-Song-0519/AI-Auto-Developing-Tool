'use client';

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Layers,
  FileText,
  Settings,
  Terminal,
  ChevronRight,
  Zap,
  Shield,
  History,
  Loader2
} from 'lucide-react';
import Link from 'next/link';
import { useProject } from './context/ProjectContext';
import {
  calculateActiveTasks,
  calculateSystemHealth,
  calculateWorkflowSuccess
} from '@/utils/dashboard-stats';

interface Stats {
  activeTasks: number;
  totalTasks: number;
  systemHealth: string;
  workflowSuccess: string;
  lastSync: string;
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend: string;
}

interface NavCardProps {
  title: string;
  desc: string;
  icon: React.ReactNode;
  href: string;
}

interface ActivityItemProps {
  text: string;
  time: string;
  status: 'success' | 'info';
}

export default function Dashboard() {
  const { currentProjectId, projects } = useProject();
  const [stats, setStats] = useState<Stats>({
    activeTasks: 0,
    totalTasks: 0,
    systemHealth: 'Optimal',
    workflowSuccess: '0%',
    lastSync: 'Just now'
  });
  const [loading, setLoading] = useState(true);

  const currentProject = projects.find(p => p.id === currentProjectId);

  useEffect(() => {
    fetchDashboardData();
  }, [currentProjectId]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch both tasks and reports summary
      const [tasksRes, reportsRes] = await Promise.all([
        fetch(`/api/tasks?projectId=${currentProjectId}`),
        fetch(`/api/reports?projectId=${currentProjectId}`)
      ]);

      if (tasksRes.ok && reportsRes.ok) {
        const tasks = await tasksRes.json() || [];
        const reportsData = await reportsRes.json();
        const summary = reportsData?.summary || {
          totalTasks: 0,
          completedTasks: 0,
          failedTasks: 0,
          highSeverityCount: 0
        };

        const activeTasks = calculateActiveTasks(tasks);
        const systemHealth = calculateSystemHealth(
          summary.failedTasks || 0,
          summary.highSeverityCount || 0
        );
        const workflowSuccess = calculateWorkflowSuccess(
          summary.completedTasks || 0,
          summary.totalTasks || 0
        );

        setStats({
          activeTasks,
          totalTasks: summary.totalTasks || 0,
          systemHealth,
          workflowSuccess,
          lastSync: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      } else {
        // Handle API failure with default values
        setStats({
          activeTasks: 0,
          totalTasks: 0,
          systemHealth: 'Optimal',
          workflowSuccess: '0%',
          lastSync: 'Sync failed'
        });
      }
    } catch (error) {
      console.error('Dashboard fetch error:', error);
      setStats(prev => ({ ...prev, lastSync: 'Error', systemHealth: 'Warning' }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard-container animate-fade-in">
      <header className="page-header">
        <div className="title-area">
          <h1>{currentProject?.name || '프로젝트를 생성해주세요'} Dashboard</h1>
          <p className="subtitle">{currentProject?.description || '워크플로우를 한눈에 모니터링하고 가속화하세요.'}</p>
        </div>
        <div className="system-badge">
          <Shield size={16} />
          <span>System v2.0 Secured</span>
        </div>
      </header>

      <div className="stats-grid">
        <StatCard
          title="Active Tasks"
          value={stats.activeTasks}
          icon={<Layers size={20} />}
          trend={`전체 ${stats.totalTasks}개 중 ${stats.activeTasks}개 진행 중`}
        />
        <StatCard
          title="System Health"
          value={loading ? '...' : stats.systemHealth}
          icon={<Zap size={20} />}
          trend={
            stats.systemHealth === 'Optimal'
              ? 'All systems operational'
              : stats.systemHealth === 'Critical'
                ? 'Immediate attention required'
                : 'Issues detected'
          }
        />
        <StatCard
          title="Workflow Success"
          value={stats.workflowSuccess}
          icon={<Shield size={20} />}
          trend="Based on all time data"
        />
      </div>

      <div className="dashboard-main-layout">
        <section className="navigation-section">
          <div className="section-header">
            <h2>Quick Navigation</h2>
          </div>
          <div className="nav-cards">
            <NavCard
              title="Agent Hub"
              desc="작업 상태 추적 및 관리"
              icon={<LayoutDashboard />}
              href="/kanban"
            />
            <NavCard
              title="System Reports"
              desc="에이전트 실행 결과 분석"
              icon={<FileText />}
              href="/reports"
            />
            <NavCard
              title="Settings"
              desc="에이전트 스킬 및 환경 설정"
              icon={<Settings />}
              href="/settings"
            />
          </div>
        </section>

        <aside className="activity-section">
          <div className="section-header">
            <h2>Recent Activity</h2>
            <History size={16} className="text-secondary" />
          </div>
          <div className="activity-list">
            <ActivityItem text="시스템 준비 완료" time="방금 전" status="success" />
            <ActivityItem text="격리된 작업 환경 활성화됨" time="방금 전" status="info" />
          </div>
        </aside>
      </div>

      <style jsx>{`
                .dashboard-container { 
                    max-width: 1200px;
                    margin: 0 auto;
                }
                .page-header { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: flex-start; 
                    margin-bottom: 56px; /* Increased margin */
                    padding-top: 20px;
                }
                .title-area h1 {
                    font-size: 32px;
                    font-weight: 700;
                    margin-bottom: 12px;
                    letter-spacing: -0.5px;
                }
                .subtitle {
                    color: var(--text-secondary);
                    font-size: 16px;
                }

                .system-badge {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    background: #e3fcef;
                    color: #006644;
                    padding: 8px 16px;
                    border-radius: 4px; /* Atlassian style square-ish border */
                    font-size: 13px;
                    font-weight: 600;
                }
                
                .stats-grid { 
                    display: grid; 
                    grid-template-columns: repeat(3, 1fr); 
                    gap: 32px; /* Increased gap */
                    margin-bottom: 64px; 
                }
                
                .dashboard-main-layout { 
                    display: grid; 
                    grid-template-columns: 1fr 340px; 
                    gap: 56px; /* Significantly increased gap for breath */
                }
                .section-header { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: center; 
                    margin-bottom: 28px; 
                }
                h2 { 
                    font-size: 20px; 
                    font-weight: 600; 
                    color: var(--text-primary);
                }
                
                .nav-cards { 
                    display: grid; 
                    grid-template-columns: 1fr; 
                    gap: 20px; 
                }
                .activity-list { 
                    display: flex; 
                    flex-direction: column; 
                    gap: 20px; 
                }
            `}</style>
    </div>
  );
}

function StatCard({ title, value, icon, trend }: StatCardProps) {
  return (
    <div className="glass-panel stat-card">
      <div className="stat-header">
        <span className="stat-icon">{icon}</span>
        <span className="stat-label">{title}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-trend">{trend}</div>
      <style jsx>{`
                .stat-card { 
                    padding: 32px; /* Increased padding */
                    border-radius: 4px;
                    border: 1px solid var(--border-color);
                }
                .stat-header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; color: var(--text-secondary); }
                .stat-icon { color: var(--accent-color); }
                .stat-value { font-size: 36px; font-weight: 700; margin-bottom: 8px; color: var(--text-primary); }
                .stat-trend { font-size: 12px; color: var(--text-secondary); }
            `}</style>
    </div>
  );
}

function NavCard({ title, desc, icon, href }: NavCardProps) {
  return (
    <Link href={href} className="nav-card-link">
      <div className="nav-card-content">
        <div className="nav-icon">{icon}</div>
        <div className="nav-info">
          <h3>{title}</h3>
          <p>{desc}</p>
        </div>
        <ChevronRight className="chevron" size={20} />
      </div>
      <style jsx>{`
                .nav-card-link {
                    text-decoration: none;
                    color: inherit;
                    display: block;
                    background: white;
                    border: 1px solid var(--border-color);
                    border-radius: 4px;
                    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
                }
                .nav-card-link:hover {
                    box-shadow: 0 4px 12px rgba(9, 30, 66, 0.15);
                    border-color: var(--accent-color);
                    transform: translateX(4px);
                }
                .nav-card-content { padding: 28px; display: flex; align-items: center; gap: 24px; }
                .nav-icon { 
                    color: var(--accent-color); 
                    padding: 12px; 
                    background: #deebff; 
                    border-radius: 6px; 
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .nav-info h3 { font-size: 18px; font-weight: 600; margin-bottom: 6px; }
                .nav-info p { font-size: 14px; color: var(--text-secondary); }
                .chevron { margin-left: auto; color: #a5adba; }
            `}</style>
    </Link>
  );
}

function ActivityItem({ text, time, status }: ActivityItemProps) {
  return (
    <div className="activity-item">
      <div className={`status-dot ${status}`}></div>
      <div className="activity-content">
        <p>{text}</p>
        <span>{time}</span>
      </div>
      <style jsx>{`
                .activity-item { display: flex; gap: 16px; align-items: flex-start; }
                .status-dot { width: 10px; height: 10px; border-radius: 50%; margin-top: 5px; }
                .status-dot.success { background: #36b37e; }
                .status-dot.info { background: #0052cc; }
                .activity-content p { font-size: 14px; font-weight: 500; margin-bottom: 4px; line-height: 1.4; }
                .activity-content span { font-size: 12px; color: var(--text-secondary); }
            `}</style>
    </div>
  );
}