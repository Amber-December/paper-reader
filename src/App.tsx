import React, { useState, useRef, useCallback, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

import { Header } from './components/Header';
import { UploadArea } from './components/UploadArea';
import { Sidebar } from './components/Sidebar';
import { PdfViewer } from './components/PdfViewer';
import { NotePanel } from './components/NotePanel';
import { usePdfParser } from './hooks/usePdfParser';
import './styles/App.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/paper-reader/pdf.worker.mjs';

const App: React.FC = () => {
  const { status, fileName, paper, parseError, handleFile, reset } = usePdfParser();
  const [activeSection, setActiveSection] = useState<number>(0);
  const [notes, setNotes] = useState<Record<number, string>>({});

  const sectionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const currentTerms = paper && status === 'ready'
    ? paper.sections[activeSection]?.terms ?? []
    : [];

  const scrollToSection = useCallback((id: number) => {
    setActiveSection(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const updateNote = useCallback(
    (value: string) => setNotes((prev) => ({ ...prev, [activeSection]: value })),
    [activeSection],
  );

  const exportNotes = useCallback(() => {
    if (!paper) return;
    const entries = Object.entries(notes).filter(([, v]) => v.trim());
    if (entries.length === 0) {
      alert('暂无笔记可导出');
      return;
    }
    const timestamp = new Date().toLocaleString('zh-CN');
    const md = entries
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([id, text]) => {
        const sec = paper.sections[Number(id)];
        return `## ${sec?.title ?? `Section ${id}`}\n\n${text}`;
      })
      .join('\n\n---\n\n');
    const meta = [
      `# 阅读笔记 — ${paper.title}`,
      paper.authors ? `- 作者：${paper.authors}` : '',
      fileName ? `- 来源文件：${fileName}` : '',
      `- 导出时间：${timestamp}`,
      paper.abstract ? `\n## 摘要\n\n${paper.abstract}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const fullMd = `${meta}\n\n${md}\n`;
    const blob = new Blob([fullMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notes-${fileName.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [notes, paper, fileName]);

  useEffect(() => {
    if (!paper || status !== 'ready') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idAttr = entry.target.getAttribute('data-section-id');
            if (idAttr) {
              setActiveSection(Number(idAttr));
            }
          }
        });
      },
      {
        root: document.querySelector('.pdf-viewer'),
        threshold: 0.5,
      },
    );

    paper.sections.forEach((sec) => {
      const el = sectionRefs.current[sec.id];
      if (el) {
        el.setAttribute('data-section-id', String(sec.id));
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [paper, status]);

  if (status === 'idle') {
    return (
      <div className="app-root">
        <Header />
        <UploadArea onFileSelect={handleFile} />
      </div>
    );
  }

  if (status === 'parsing') {
    return (
      <div className="app-root">
        <Header fileName={fileName} />
        <div className="parsing-wrap">
          <div className="spinner" />
          <div className="parsing-text">正在解析 PDF…</div>
          <div className="parsing-file">{fileName}</div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="app-root">
        <Header fileName={fileName} />
        <div className="error-wrap">
          <div className="error-box">
            <div className="error-icon">⚠️</div>
            <div className="error-title">PDF 解析失败</div>
            <div className="error-msg">{parseError}</div>
            <button className="retry-btn" onClick={reset}>重新选择文件</button>
          </div>
        </div>
      </div>
    );
  }

  if (!paper) return null;

  const hasNotes = Object.values(notes).some((v) => v.trim());
  const activeSec = paper.sections[activeSection];

  return (
    <div className="app-root">
      <Header fileName={fileName} onReupload={reset} />
      <div className="app-body">
        <Sidebar
          sections={paper.sections}
          activeSection={activeSection}
          onSelect={scrollToSection}
        />
        <PdfViewer
          paper={paper}
          activeSection={activeSection}
          sectionRefs={sectionRefs}
        />
        {activeSec && (
          <NotePanel
            activeSection={activeSec}
            terms={currentTerms}
            note={notes[activeSection] ?? ''}
            onNoteChange={updateNote}
            hasNotes={hasNotes}
            onExport={exportNotes}
          />
        )}
      </div>
    </div>
  );
};

export default App;
