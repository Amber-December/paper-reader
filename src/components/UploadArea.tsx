import React, { useRef, useState, DragEvent, ChangeEvent } from 'react';

interface UploadAreaProps {
  onFileSelect: (file: File) => void;
}

export const UploadArea: React.FC<UploadAreaProps> = ({ onFileSelect }) => {
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) onFileSelect(file);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
    e.target.value = '';
  };

  return (
    <div className="upload-wrap">
      <div
        className={`drop-zone ${dragOver ? 'drop-zone--active' : ''}`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <div className="drop-zone__icon">📄</div>
        <div className="drop-zone__title">上传 PDF 论文</div>
        <div className="drop-zone__hint">点击选择文件，或将 PDF 拖拽到此处</div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          className="drop-zone__input"
          onChange={handleChange}
        />
      </div>
    </div>
  );
};
