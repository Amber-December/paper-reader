import { useState, useCallback } from 'react';
import { parsePdf } from '../utils/pdfParser';
import type { PaperData, AppStatus } from '../types';

interface UsePdfParserReturn {
  status: AppStatus;
  fileName: string;
  paper: PaperData | null;
  parseError: string;
  handleFile: (file: File) => Promise<void>;
  reset: () => void;
}

export function usePdfParser(): UsePdfParserReturn {
  const [status, setStatus] = useState<AppStatus>('idle');
  const [fileName, setFileName] = useState<string>('');
  const [paper, setPaper] = useState<PaperData | null>(null);
  const [parseError, setParseError] = useState<string>('');

  const reset = useCallback(() => {
    setStatus('idle');
    setFileName('');
    setPaper(null);
    setParseError('');
  }, []);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        alert('请上传 PDF 文件');
        return;
      }
      reset();
      setFileName(file.name);
      setStatus('parsing');

      try {
        const data = await parsePdf(file);
        setPaper(data);
        setStatus('ready');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '未知错误';
        setParseError(msg);
        setStatus('error');
      }
    },
    [reset],
  );

  return {
    status,
    fileName,
    paper,
    parseError,
    handleFile,
    reset,
  };
}
