import React from 'react';
import type { Term, Section } from '../types';

interface NotePanelProps {
  activeSection: Section | undefined;
  terms: Term[];
  note: string;
  onNoteChange: (value: string) => void;
  hasNotes: boolean;
  onExport: () => void;
}

export const NotePanel: React.FC<NotePanelProps> = ({
  activeSection,
  terms,
  note,
  onNoteChange,
  hasNotes,
  onExport,
}) => {
  if (!activeSection) {
    return (
      <aside className="note-panel">
        <div className="note-panel__section note-panel__section--grow">
          <div className="note-panel__label">阅读笔记</div>
          <div className="note-area__hint">请选择页面以开始记录笔记</div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="note-panel">
      {terms.length > 0 && (
        <div className="note-panel__section">
          <div className="note-panel__label">术语解释 — {activeSection.title}</div>
          {terms.map((t) => (
            <div key={t.term} className="term-card">
              <div className="term-card__name">{t.term}</div>
              <div className="term-card__def">{t.definition}</div>
            </div>
          ))}
        </div>
      )}
      <div className="note-panel__section note-panel__section--grow">
        <div className="note-panel__label">阅读笔记 — {activeSection.title}</div>
        <textarea
          className="note-area"
          placeholder={`在此记录「${activeSection.title}」的阅读笔记…`}
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
        />
        <div className="note-area__hint">笔记自动关联当前页面，切换页面后可查看对应笔记</div>
        <button
          className={`export-btn ${hasNotes ? '' : 'export-btn--disabled'}`}
          onClick={onExport}
          disabled={!hasNotes}
        >
          导出全部笔记为 Markdown
        </button>
      </div>
    </aside>
  );
};
