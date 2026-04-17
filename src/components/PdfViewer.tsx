import React from 'react';
import type { PaperData } from '../types';

interface PdfViewerProps {
  paper: PaperData;
  activeSection: number;
  sectionRefs: React.MutableRefObject<Record<number, HTMLDivElement | null>>;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({ paper, sectionRefs }) => {
  return (
    <main className="pdf-viewer">
      <h1 className="pdf-viewer__title">{paper.title}</h1>
      {paper.authors && <div className="pdf-viewer__authors">{paper.authors}</div>}
      {paper.abstract && (
        <div className="pdf-viewer__abstract">
          <div className="pdf-viewer__abstract-label">摘要 / Abstract</div>
          {paper.abstract}
        </div>
      )}
      {paper.sections.map((sec) => (
        <div
          key={sec.id}
          ref={(el) => { sectionRefs.current[sec.id] = el; }}
          className="pdf-viewer__section"
        >
          <h2 className="pdf-viewer__section-title">{sec.title}</h2>
          <div className="pdf-viewer__section-content">{sec.content}</div>
        </div>
      ))}
    </main>
  );
};
