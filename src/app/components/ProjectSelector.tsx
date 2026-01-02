'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useProject } from '../context/ProjectContext';
import { ChevronDown, Plus, Check, Loader2 } from 'lucide-react';

interface ProjectSelectorProps {
  onCreateClick: () => void;
}

export function ProjectSelector({ onCreateClick }: ProjectSelectorProps) {
  const { currentProjectId, setCurrentProjectId, projects, loading } = useProject();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentProject = projects.find(p => p.id === currentProjectId);

  const handleProjectSelect = (id: string) => {
    setCurrentProjectId(id);
    setIsOpen(false);
  };

  return (
    <div className="project-selector-container" ref={dropdownRef}>
      <button
        className={`project-selector-trigger ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        disabled={loading && projects.length === 0}
      >
        <div className="project-info">
          <span className="project-label">Project</span>
          <span className="project-name">
            {loading && projects.length === 0 ? (
              <Loader2 className="animate-spin" size={14} />
            ) : (
              currentProject?.name || '프로젝트를 생성해주세요'
            )}
          </span>
        </div>
        <ChevronDown size={14} className={`chevron-icon ${isOpen ? 'rotated' : ''}`} />
      </button>

      {isOpen && (
        <div className="project-dropdown">
          <div className="dropdown-header">Select Project</div>
          <div className="project-list">
            {projects.map((project) => (
              <button
                key={project.id}
                className={`project-option ${project.id === currentProjectId ? 'selected' : ''}`}
                onClick={() => handleProjectSelect(project.id)}
              >
                <span className="option-name">{project.name}</span>
                {project.id === currentProjectId && <Check size={14} className="check-icon" />}
              </button>
            ))}
          </div>

          <div className="dropdown-divider" />

          <button
            className="create-project-option"
            onClick={() => {
              setIsOpen(false);
              onCreateClick();
            }}
          >
            <Plus size={14} />
            <span>Create New Project</span>
          </button>
        </div>
      )}

      <style jsx>{`
        .project-selector-container {
          position: relative;
          margin-bottom: 1.5rem;
          padding: 0 0.5rem;
        }

        .project-selector-trigger {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.75rem 1rem;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 12px;
          color: white;
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          text-align: left;
        }

        .project-selector-trigger:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.2);
          transform: translateY(-1px);
        }

        .project-selector-trigger.active {
          background: rgba(255, 255, 255, 0.1);
          border-color: var(--accent-light, #4f46e5);
          box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.2);
        }

        .project-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .project-label {
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          opacity: 0.5;
          font-weight: 600;
        }

        .project-name {
          font-size: 0.9rem;
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 200px;
        }

        .chevron-icon {
          opacity: 0.5;
          transition: transform 0.2s ease;
        }

        .chevron-icon.rotated {
          transform: rotate(180deg);
        }

        .project-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          left: 0.5rem;
          right: 0.5rem;
          background: #1a1b1e;
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 12px;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4);
          z-index: 50;
          overflow: hidden;
          animation: dropdownSlide 0.2s ease-out;
        }

        @keyframes dropdownSlide {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .dropdown-header {
          padding: 0.75rem 1rem;
          font-size: 0.75rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.4);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
        }

        .project-list {
          max-height: 240px;
          overflow-y: auto;
          padding: 4px;
        }

        .project-option {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.75rem 1rem;
          background: transparent;
          border: none;
          border-radius: 8px;
          color: rgba(255, 255, 255, 0.8);
          cursor: pointer;
          transition: all 0.15s ease;
          text-align: left;
        }

        .project-option:hover {
          background: rgba(255, 255, 255, 0.05);
          color: white;
        }

        .project-option.selected {
          background: rgba(79, 70, 229, 0.1);
          color: var(--accent-light, #818cf8);
          font-weight: 500;
        }

        .check-icon {
          color: var(--accent-light, #4f46e5);
        }

        .dropdown-divider {
          height: 1px;
          background: rgba(255, 255, 255, 0.05);
          margin: 4px 0;
        }

        .create-project-option {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0.85rem 1rem;
          background: transparent;
          border: none;
          color: var(--accent-light, #818cf8);
          font-weight: 500;
          font-size: 0.85rem;
          cursor: pointer;
          transition: background 0.2s ease;
        }

        .create-project-option:hover {
          background: rgba(79, 70, 229, 0.1);
        }
      `}</style>
    </div>
  );
}
