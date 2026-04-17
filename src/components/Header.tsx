import React from 'react';

interface HeaderProps {
  fileName?: string;
  onReupload?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ fileName, onReupload }) => {
  return (
    <header className="app-header">
      <div>
        <div className="app-header__title">论文阅读助手</div>
        <div className="app-header__sub">Paper Reading Assistant</div>
      </div>
      {fileName ? (
        <div className="app-header__actions">
          <div className="app-header__file-name">{fileName}</div>
          {onReupload && (
            <button className="app-header__reupload-btn" onClick={onReupload}>
              重新上传
            </button>
          )}
        </div>
      ) : null}
    </header>
  );
};
