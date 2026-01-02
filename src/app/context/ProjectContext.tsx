'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface Project {
    id: string;
    name: string;
    description?: string;
    createdAt: Date | string;
    updatedAt: Date | string;
}

interface ProjectContextType {
    currentProjectId: string;
    setCurrentProjectId: (id: string) => void;
    projects: Project[];
    setProjects: (projects: Project[]) => void;
    loading: boolean;
    refreshProjects: () => Promise<void>;
    deleteProject: (projectId: string) => Promise<boolean>;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
    const [currentProjectId, setCurrentProjectIdState] = useState<string>('default');
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    // Initialize from localStorage on mount
    useEffect(() => {
        const stored = localStorage.getItem('currentProject');
        if (stored) {
            setCurrentProjectIdState(stored);
        }
        refreshProjects();
    }, []);

    const refreshProjects = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/projects');
            if (response.ok) {
                const data = await response.json();
                setProjects(data);
            }
        } catch (error) {
            console.error('Failed to fetch projects:', error);
        } finally {
            setLoading(false);
        }
    };

    const setCurrentProjectId = (id: string) => {
        setCurrentProjectIdState(id);
        localStorage.setItem('currentProject', id);
    };

    const deleteProject = async (projectId: string): Promise<boolean> => {
        try {
            const response = await fetch(`/api/projects?id=${projectId}`, {
                method: 'DELETE'
            });
            if (response.ok) {
                // If deleting current project, switch to default
                if (currentProjectId === projectId) {
                    setCurrentProjectId('default');
                }
                await refreshProjects();
                return true;
            }
            return false;
        } catch (error) {
            console.error('Failed to delete project:', error);
            return false;
        }
    };

    return (
        <ProjectContext.Provider
            value={{
                currentProjectId,
                setCurrentProjectId,
                projects,
                setProjects,
                loading,
                refreshProjects,
                deleteProject
            }}
        >
            {children}
        </ProjectContext.Provider>
    );
}

export function useProject() {
    const context = useContext(ProjectContext);
    if (context === undefined) {
        throw new Error('useProject must be used within a ProjectProvider');
    }
    return context;
}
