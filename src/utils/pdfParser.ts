import * as pdfjsLib from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import type { PaperData, Section } from '../types';

export const MAX_PAGES = 10;

// ─── Section heading keywords (English + Chinese) ─────────────────
const SECTION_KEYWORDS = [
  'Abstract',
  'Introduction',
  'Related Work',
  'Background',
  'Methods',
  'Methodology',
  'Experimental Setup',
  'Experiment',
  'Experiments',
  'Results',
  'Evaluation',
  'Discussion',
  'Conclusion',
  'Conclusions',
  'Future Work',
  'Acknowledgement',
  'Acknowledgements',
  'Acknowledgments',
  'Reference',
  'References',
  'Appendix',
  '摘要',
  '引言',
  '前言',
  '相关工作',
  '研究背景',
  '方法',
  '方法论',
  '实验设置',
  '实验',
  '实验结果',
  '结果与分析',
  '讨论',
  '结论',
  '总结与展望',
  '致谢',
  '参考文献',
  '附录',
];

const SECTION_KEYWORDS_RE = SECTION_KEYWORDS.map(
  (kw) => new RegExp('^' + kw.replace(/\s+/g, '\\s+') + '$', 'i'),
);

function containsMathSymbols(text: string): boolean {
  return /[=+\-×÷±∑∫∏√∞∂∆∇∈∉∪∩⊂⊃≤≥\u003c\u003e∧∨¬]/.test(text);
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function isAbstractHeading(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  return /^摘要[：:．.]*$/i.test(compact) || /^abstract[：:．.]*$/i.test(compact);
}

function startsWithAbstractHeading(text: string): boolean {
  return /^摘\s*要[：:．.]/i.test(text) || /^abstract(?:[：:．.]|\s)/i.test(text);
}

function stripAbstractHeading(text: string): string {
  return text
    .replace(/^摘\s*要[：:．.]\s*/i, '')
    .replace(/^摘\s*要\s*/i, '')
    .replace(/^abstract[：:．.]\s*/i, '')
    .replace(/^abstract\s*/i, '')
    .trim();
}

function isKeywordsHeading(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  return /^关键词[：:．.]*$/i.test(compact) || /^keywords?[：:．.]*$/i.test(compact);
}

function startsWithKeywordsHeading(text: string): boolean {
  return /^关\s*键\s*词[：:．.]/i.test(text) || /^keywords?[：:．.]/i.test(text);
}

function stripKeywordsHeading(text: string): string {
  return text
    .replace(/^关\s*键\s*词[：:．.]\s*/i, '')
    .replace(/^关\s*键\s*词\s*/i, '')
    .replace(/^keywords?[：:．.]\s*/i, '')
    .replace(/^keywords?\s*/i, '')
    .trim();
}

function isReferenceHeading(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  return (
    /^参考文献[：:．.]*$/i.test(compact) ||
    /^references?[：:．.]*$/i.test(compact) ||
    /^bibliography[：:．.]*$/i.test(compact) ||
    /^文献[：:．.]*$/i.test(compact)
  );
}

function isFrontMatterNoise(text: string): boolean {
  const t = normalizeText(text);
  if (!t) return true;
  if (looksLikePageHeader(t)) return true;
  if (isAbstractHeading(t) || isKeywordsHeading(t) || isReferenceHeading(t)) return true;
  if (/^(doi|https?:\/\/|www\.)/i.test(t)) return true;
  if (/^©/.test(t) || /copyright/i.test(t)) return true;
  if (/^(received|revised|accepted|published|online|correspondence|conflict of interest)/i.test(t)) {
    return true;
  }
  if (/^funding/i.test(t)) return true;
  if (/^journal\s+of/i.test(t) && t.length < 120) return true;
  if (/^[\d\s:.,;/-]+$/.test(t)) return true;
  return false;
}

function stripTitleDecorations(text: string): string {
  let t = normalizeText(text);
  if (t.includes('*')) {
    const beforeStar = t.split(/\s*\*\s*/)[0].trim();
    if (beforeStar.length >= 8) {
      t = beforeStar;
    }
  }
  return t.replace(/[：:；;。.!?，,]+$/g, '').trim();
}

function scoreTitleCandidate(text: string): number {
  const t = stripTitleDecorations(text);
  if (!t) return -Infinity;
  if (isFrontMatterNoise(t)) return -Infinity;
  if (looksLikeAuthors(t)) return -Infinity;
  if (/^\d+$/.test(t)) return -Infinity;

  let score = 0;
  const words = t.split(/\s+/).filter(Boolean);
  const hasChinese = /[\u4e00-\u9fa5]/.test(t);
  const hasEnglish = /[A-Za-z]/.test(t);

  if (hasChinese) score += 5;
  if (hasEnglish) score += 3;
  if (words.length >= 4) score += Math.min(words.length, 10);
  if (t.length >= 15) score += 2;
  if (t.length >= 30 && t.length <= 180) score += 2;

  if (
    /(研究|分析|探讨|综述|评价|设计|构建|影响|机制|特征|格局|优化|模拟|预测|演化|framework|modeling|analysis|study|evacuation|transport|resilience)/i.test(
      t,
    )
  ) {
    score += 4;
  }
  if (/——|—|:|：/.test(t)) score += 1;

  if (/doi|https?:\/\//i.test(t)) score -= 8;
  if (/copyright|published by|received|revised|accepted|correspondence/i.test(t)) score -= 8;
  if (/\b\d{4}\b/.test(t) && /[,，]\s*\d/.test(t)) score -= 4;
  if (/^[A-Z][A-Z\s\-/]+$/.test(t) && !/[a-z]/.test(t)) score -= 2;
  if (t.length > 220) score -= 4;
  return score;
}

function looksLikePageHeader(text: string): boolean {
  const t = normalizeText(text);
  if (/卷\s*第?\s*\d+\s*期/.test(t)) return true;
  if (/\d+\s*卷/.test(t) && t.length < 50) return true;
  if (/^Vol\.\s*\d+/i.test(t)) return true;
  if (/\d{4}\s*年\s*\d+\s*月/.test(t) && t.length < 50) return true;
  if (/，等[：:]/.test(t)) return true;
  if (/JOURNAL\s+OF/i.test(t) && t.length < 80) return true;
  if (/^Hydrol\./i.test(t) && /,\s*\d/.test(t)) return true;
  if (/^https?:\/\//i.test(t)) return true;
  if (/^doi[:：]/i.test(t)) return true;
  if (/^©/.test(t) || /copyright/i.test(t)) return true;
  if (/creative commons/i.test(t)) return true;
  if (/published by/i.test(t)) return true;
  if (/^(received|revised|accepted|published|online|correspondence)/i.test(t)) return true;
  if (t.length < 15 && /^\d+\s*期?$/.test(t)) return true;
  return false;
}

function looksLikeFigureCaption(text: string): boolean {
  return /^(Fig|Figure|图|表|Table)\.?\s*\d+/i.test(normalizeText(text));
}

function looksLikeNumericBodyLine(text: string): boolean {
  const t = normalizeText(text);
  if (!t) return false;
  if (/^\d{4}\s*[年月日]/.test(t)) return true;
  if (/^\d+(?:\s*\.\s*\d+)?\s*(?:mm|cm|m|km|kg|g|t|℃|°c|%|ha|m2|m3|km2)\b/i.test(t)) {
    return true;
  }
  if (/\d+(?:\s*\.\s*\d+)?\s*(?:mm|cm|m|km|kg|g|t|℃|°c|%|ha|m2|m3|km2)\b/i.test(t)) {
    return true;
  }
  if (/\d+\s*[.,]\s*\d+\s*(?:mm|cm|m|km|kg|g|t|℃|°c|%|ha|m2|m3|km2)\b/i.test(t)) {
    return true;
  }
  return false;
}

function isMetadataMarker(text: string): boolean {
  const t = normalizeText(text);
  return (
    isAbstractHeading(t) ||
    startsWithAbstractHeading(t) ||
    /^摘\s*要[：:．.]/i.test(t) ||
    isKeywordsHeading(t) ||
    startsWithKeywordsHeading(t) ||
    /^中图分类号[：:]/.test(t) ||
    /^文献标志码[：:]/.test(t) ||
    /^文章编号[：:]/.test(t) ||
    /^基金项目[：:]/.test(t)
  );
}

/** Metadata markers that should NOT absorb the next non-boundary line.
 *  Abstract and funding info are allowed to span multiple lines. */
function shouldTerminateBeforeNextLine(buf: string): boolean {
  const t = normalizeText(buf);
  if (isAbstractHeading(t) || startsWithAbstractHeading(t) || /^摘\s*要[：:．.]/i.test(t)) return false;
  if (/^基金项目[：:]/.test(t)) return false;
  return isMetadataMarker(t);
}

function isSectionHeading(text: string): boolean {
  const t = normalizeText(text);
  if (t.length < 2) return false;

  // Metadata markers with content (can be longer than 120 chars)
  if (isMetadataMarker(t)) return true;
  if (looksLikeNumericBodyLine(t)) return false;
  if (/^\d+$/.test(t)) return false;
  if (/[.。,，;；:]$/.test(t)) return false;
  if (containsMathSymbols(t)) return false;
  if (looksLikePageHeader(t)) return false;
  if (looksLikeFigureCaption(t)) return false;

  // Numbered headings: "1 Introduction", "1. Introduction", "1.1 Methods",
  // "1.1. Setup", "1. 1 研究区概况"
  const numberedMatch = t.match(/^(\d+(\.\s*\d+)*\.?)\s+(.+)$/);
  if (numberedMatch) {
    const rest = numberedMatch[3].trim();
    if (startsWithSectionKeyword(rest)) return true;
    if (
      rest.length >= 2 &&
      rest.length <= 100 &&
      !/[.。,，;；:]$/.test(rest) &&
      !looksLikeNumericBodyLine(rest)
    ) {
      if (SECTION_KEYWORDS_RE.some((re) => re.test(rest))) return true;
      if (/^[\u4e00-\u9fa5][\u4e00-\u9fa5·、（）()]{1,24}$/.test(rest)) return true;
      // Nested sections like "1.1 方法"
      if (/^\d+(\.\s*\d+)*\.?\s+/.test(rest)) return true;
      // Short English headings (2-12 words)
      const words = rest.split(/\s+/).filter((w) => w.length > 0).length;
      if (words >= 1 && words <= 12 && /^[A-Za-z][A-Za-z\s\-/]+$/.test(rest)) return true;
    }
  }

  // Roman numbered: "I. Introduction", "II. Methods", "I Introduction"
  const romanMatch = t.match(/^[IVX]+\.?\s+(.+)$/);
  if (romanMatch) {
    const rest = romanMatch[1].trim();
    if (startsWithSectionKeyword(rest)) return true;
    if (
      rest.length >= 2 &&
      rest.length <= 100 &&
      !/[.。,，;；:]$/.test(rest)
    ) {
      if (SECTION_KEYWORDS_RE.some((re) => re.test(rest))) return true;
      if (/[\u4e00-\u9fa5]/.test(rest)) return true;
      const words = rest.split(/\s+/).filter((w) => w.length > 0).length;
      if (words >= 2 && words <= 12) return true;
    }
  }

  if (t.length > 120) return false;

  // Exact keyword match (standalone)
  if (SECTION_KEYWORDS_RE.some((re) => re.test(t))) return true;

  // ALL-CAPS English (2-10 words)
  if (/^[A-Z][A-Z\s\-/]+$/.test(t) && !/[a-z]/.test(t)) {
    const words = t.split(/\s+/).filter((w) => w.length > 0).length;
    if (words >= 2 && words <= 10) return true;
  }

  return false;
}

// ─── Text extraction ─────────────────────────────────────────────
async function extractPageParagraphs(
  page: pdfjsLib.PDFPageProxy,
): Promise<string[]> {
  const content = await page.getTextContent();
  const items = content.items.filter((it): it is TextItem => 'str' in it);
  if (items.length === 0) return [];

  const lines: string[] = [];
  let currentLine = '';
  for (const item of items) {
    currentLine += item.str;
    if (item.hasEOL) {
      lines.push(currentLine.trim());
      currentLine = '';
    }
  }
  if (currentLine.trim()) lines.push(currentLine.trim());

  const paragraphs: string[] = [];
  let buf = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === '') {
      if (buf.trim()) paragraphs.push(buf.trim());
      buf = '';
    } else if (buf.trim() && isSectionHeading(line)) {
      // Next line is a heading/boundary → flush current paragraph
      paragraphs.push(buf.trim());
      buf = line;
    } else if (buf.trim() && shouldTerminateBeforeNextLine(buf)) {
      // Current buf is a short metadata marker that shouldn't absorb body text
      paragraphs.push(buf.trim());
      buf = line;
    } else {
      buf += (buf && !buf.endsWith('-') ? '\n' : '') + line;
    }
  }
  if (buf.trim()) paragraphs.push(buf.trim());

  return paragraphs;
}

// ─── Metadata extraction ─────────────────────────────────────────
function looksLikeAuthors(text: string): boolean {
  return /(@|University|Institute|Department|School|Lab|Laboratory|Center|College|Ltd|Inc|Corporation|学院|大学|研究所|研究院)/i.test(text);
}

function looksLikeAuthorLine(text: string): boolean {
  const t = normalizeText(text);
  if (!t) return false;
  if (looksLikeAuthors(t)) return true;
  if (/^[\u4e00-\u9fa5]{2,}(?:[，、][\u4e00-\u9fa5]{2,})+/.test(t)) return true;
  if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+(?:,\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)+/.test(t)) return true;
  if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\d?(?:,\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\d?)+/.test(t)) return true;
  return false;
}

function startsWithSectionKeyword(text: string): boolean {
  const parts = normalizeText(text).split(/\s+/).filter(Boolean);
  for (let len = 1; len <= Math.min(5, parts.length); len++) {
    const prefix = parts.slice(0, len).join(' ');
    if (SECTION_KEYWORDS_RE.some((re) => re.test(prefix))) return true;
  }
  return false;
}

function extractTitle(paragraphs: string[]): string {
  let bestTitle = '';
  let bestScore = -Infinity;

  for (const p of paragraphs) {
    const lines = p
      .split(/\n+/)
      .map((line) => normalizeText(line))
      .filter(Boolean);

    if (lines.length === 0) continue;
    const hasJournalMasthead = lines.some(
      (line) => /JOURNAL\s+OF/i.test(line) || /^Vol\.\s*\d+/i.test(line),
    );

    let block: string[] = [];
    for (const line of lines) {
      if (
        !line ||
        isFrontMatterNoise(line) ||
        (hasJournalMasthead &&
          /^[\u4e00-\u9fa5\s]{2,12}$/.test(line) &&
          !/[，,。:：]/.test(line)) ||
        looksLikeAuthorLine(line) ||
        isReferenceHeading(line) ||
        isAbstractHeading(line) ||
        startsWithAbstractHeading(line) ||
        isKeywordsHeading(line) ||
        startsWithKeywordsHeading(line)
      ) {
        if (block.length > 0) {
          const candidate = stripTitleDecorations(block.join(' '));
          const score = scoreTitleCandidate(candidate);
          if (score > bestScore) {
            bestScore = score;
            bestTitle = candidate;
          }
          block = [];
        }
        continue;
      }

      block.push(line);
    }

    if (block.length > 0) {
      const candidate = stripTitleDecorations(block.join(' '));
      const score = scoreTitleCandidate(candidate);
      if (score > bestScore) {
        bestScore = score;
        bestTitle = candidate;
      }
    }
  }

  if (bestTitle) return bestTitle;

  const fallback = paragraphs.find((p) => {
    const t = stripTitleDecorations(p);
    return t.length > 5 && !isFrontMatterNoise(t) && !looksLikeAuthors(t);
  });
  return fallback ? stripTitleDecorations(fallback) : '';
}

function extractAuthorsFromParagraphs(
  paragraphs: string[],
  title: string,
): string {
  // Try to find authors in the same paragraph as the title
  const normalizedTitle = normalizeText(title);
  const titlePara = paragraphs.find((p) => normalizeText(p).includes(normalizedTitle));
  if (titlePara) {
    const normalizedPara = normalizeText(titlePara);
    const afterTitle = normalizedPara.substring(
      normalizedPara.indexOf(normalizedTitle) + normalizedTitle.length,
    );
    // Chinese authors pattern: "段怡嫣，翟国方，胡 洋 （南京大学..."
    const zhMatch = afterTitle.match(
      /^[\s*]*([^（(]*?[\u4e00-\u9fa5][^（(]*?(?:，|、)[^（(]*?)[（(]/,
    );
    if (zhMatch) {
      return zhMatch[1]
        .replace(/\*/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }
    // English authors pattern
    const enMatch = afterTitle.match(
      /^[\s*]*([^（(]*?[A-Za-z][^（(]*?(?:,|,)\s*[^（(]*?)[（(]/,
    );
    if (enMatch) {
      return enMatch[1].replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    }
  }

  // Fallback: search nearby paragraphs
  const titleIndex = paragraphs.findIndex((p) => normalizeText(p).includes(normalizedTitle));
  const searchRange =
    titleIndex !== -1
      ? paragraphs.slice(titleIndex + 1, titleIndex + 4)
      : paragraphs.slice(0, 10);

  for (const p of searchRange) {
    const t = p.trim();
    if (normalizeText(t).includes(normalizedTitle)) continue;
    if (looksLikeAuthorLine(t) || looksLikeAuthors(t)) {
      return normalizeText(t);
    }
    // Comma-separated Chinese names without affiliation
    if (/，/.test(t) && t.length < 100 && !/摘\s*要/.test(t)) {
      return normalizeText(t);
    }
  }

  return '';
}

function extractMetadata(paragraphs: string[]) {
  let title = '';
  let authors = '';
  let abstract = '';
  let bodyStart = 0;

  // Find Abstract / 摘要 position
  let abstractIndex = -1;
  for (let i = 0; i < paragraphs.length; i++) {
    if (startsWithAbstractHeading(paragraphs[i]) || isAbstractHeading(paragraphs[i])) {
      abstractIndex = i;
      break;
    }
  }

  if (abstractIndex !== -1) {
    const preAbstract = paragraphs.slice(0, abstractIndex);
    title = extractTitle(preAbstract);
    authors = extractAuthorsFromParagraphs(preAbstract, title);

    // If title looks bad (mixed with journal info), try to extract from the paragraph
    if (!title || /JOURNAL\s+OF/i.test(title) || /^第\s*\d+\s*卷/.test(title)) {
      for (const p of preAbstract) {
        const t = p.trim();
        const afterJournal = t
          .replace(/.*JOURNAL\s+OF\s+[A-Z\s]+/i, '')
          .trim();
        const titleOnly = afterJournal
          .split(/[（(]/)[0]
          ?.replace(/\*.*$/, '')
          .trim();
        if (
          titleOnly &&
          titleOnly.length > 15 &&
          titleOnly.length < 200 &&
          /[\u4e00-\u9fa5]/.test(titleOnly)
        ) {
          title = titleOnly;
          const afterTitle = afterJournal.substring(
            afterJournal.indexOf(titleOnly) + titleOnly.length,
          );
          const zhMatch = afterTitle.match(
            /\*\s*([^（(]*?[，、][^（(]*?)[（(]/,
          );
          if (zhMatch) {
            authors = zhMatch[1]
              .replace(/\*/g, '')
              .replace(/\s+/g, ' ')
              .trim();
          }
          break;
        }
      }
    }

    // Collect abstract paragraphs (abstract may span multiple lines)
    const absParts: string[] = [];
    let i = abstractIndex;
    for (; i < paragraphs.length; i++) {
      const p = paragraphs[i];
      const t = p.trim();
      if (!t) continue;

      // Stop when we hit keywords, a real section heading, or reference section.
      if (i > abstractIndex && (startsWithKeywordsHeading(t) || isKeywordsHeading(t) || isSectionHeading(t) || isReferenceHeading(t))) {
        break;
      }

      // Keep the abstract label only once, and strip it from the text content.
      if (i === abstractIndex) {
        const stripped = stripAbstractHeading(t);
        if (stripped) absParts.push(stripped);
        continue;
      }

      if (isFrontMatterNoise(t)) {
        break;
      }

      absParts.push(t);
    }
    abstract = absParts.join('\n\n').trim();

    bodyStart = i;
    while (bodyStart < paragraphs.length) {
      const t = paragraphs[bodyStart].trim();
      if (!t || isMetadataMarker(t) || isFrontMatterNoise(t)) {
        bodyStart += 1;
        continue;
      }
      break;
    }
  } else {
    // No abstract found
    const firstSectionIndex = paragraphs.findIndex(isSectionHeading);
    const frontMatterEnd =
      firstSectionIndex !== -1
        ? firstSectionIndex
        : Math.min(20, paragraphs.length);
    const frontMatter = paragraphs.slice(0, frontMatterEnd);
    title = extractTitle(frontMatter);
    authors = extractAuthorsFromParagraphs(frontMatter, title);
    bodyStart = firstSectionIndex !== -1 ? firstSectionIndex : 0;
  }

  if (!title) {
    title = paragraphs[0]?.trim() ?? '';
  }

  return { title, authors, abstract, bodyStart };
}

// ─── Split body into sections ────────────────────────────────────
function splitIntoSections(paragraphs: string[]): Section[] {
  const sections: Section[] = [];
  let currentTitle = '正文';
  let currentContent: string[] = [];

  for (const p of paragraphs) {
    const lines = p.split(/\n+/).map((line) => normalizeText(line)).filter(Boolean);
    for (const line of lines) {
      if (isMetadataMarker(line)) {
        continue;
      }
      if (isSectionHeading(line)) {
        if (currentContent.length > 0 || sections.length === 0) {
          sections.push({
            id: sections.length,
            title: currentTitle,
            content: currentContent.join('\n\n'),
            terms: [],
          });
        }
        currentTitle = line.trim();
        currentContent = [];
      } else {
        currentContent.push(line);
      }
    }
  }

  if (currentContent.length > 0 || sections.length === 0) {
    sections.push({
      id: sections.length,
      title: currentTitle,
      content: currentContent.join('\n\n'),
      terms: [],
    });
  }

  return sections;
}

// ─── Public API ──────────────────────────────────────────────────
export async function parsePdf(file: File): Promise<PaperData> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    disableStream: true,
    disableAutoFetch: true,
  }).promise;
  const pageCount = Math.min(pdf.numPages, MAX_PAGES);

  if (pageCount === 0) throw new Error('PDF 文件不包含任何页面');

  const allParagraphs: string[] = [];
  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const paragraphs = await extractPageParagraphs(page);
    allParagraphs.push(...paragraphs);
  }

  if (allParagraphs.length === 0) {
    throw new Error('未能从 PDF 中提取到任何文本内容（可能是扫描件或纯图片 PDF）');
  }

  const { title, authors, abstract, bodyStart } =
    extractMetadata(allParagraphs);
  const bodyParagraphs = allParagraphs.slice(bodyStart);

  // Filter out likely page headers / pure page numbers
  const cleanedBody = bodyParagraphs.filter((p) => {
    const t = p.trim();
    if (/^\d+$/.test(t) && t.length <= 4) return false;
    if (looksLikePageHeader(t)) return false;
    return true;
  });

  let sections = splitIntoSections(cleanedBody);

  // Remove empty leading "正文" section if there are real sections after it
  if (
    sections.length > 1 &&
    sections[0].title === '正文' &&
    sections[0].content.trim().length === 0
  ) {
    sections.shift();
  }

  // Fallback: if no meaningful sections, treat all as one body
  if (sections.length === 0) {
    sections = [
      {
        id: 0,
        title: '正文',
        content: cleanedBody.join('\n\n'),
        terms: [],
      },
    ];
  }

  return {
    title,
    authors,
    abstract,
    sections,
  };
}
