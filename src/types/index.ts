export interface Term {
  term: string;
  definition: string;
}

export interface Section {
  id: number;
  title: string;
  content: string;
  terms: Term[];
}

export interface PaperData {
  title: string;
  authors: string;
  abstract: string;
  sections: Section[];
}

export type AppStatus = 'idle' | 'parsing' | 'ready' | 'error';
