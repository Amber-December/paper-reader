import React from 'react';
import type { Section } from '../types';

interface SidebarProps {
  sections: Section[];
  activeSection: number;
  onSelect: (id: number) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ sections, activeSection, onSelect }) => {
  return (
    <nav className="sidebar">
      <div className="sidebar__label">章节导航</div>
      {sections.map((sec) => (
        <div
          key={sec.id}
          className={`nav-item ${activeSection === sec.id ? 'nav-item--active' : ''}`}
          onClick={() => onSelect(sec.id)}
        >
          {sec.title}
        </div>
      ))}
    </nav>
  );
};
