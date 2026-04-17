# 论文阅读助手 | Paper Reading Assistant

一个用于解析中英文论文 PDF 的轻量级前端应用。支持上传论文、提取文本结构、按章节阅读和导出笔记。

A lightweight frontend app for parsing Chinese and English academic PDFs. It supports uploads, text structure extraction, chapter navigation, and note export.

## 功能 / Features

- 中文 / English PDF 解析
- 章节结构识别与侧边栏导航
- 论文摘要、作者与正文展示
- 按章节记录阅读笔记
- 一键导出 Markdown 笔记

- Chinese / English PDF parsing
- Section structure extraction with sidebar navigation
- Title, authors, abstract, and body display
- Section-based reading notes
- One-click Markdown export

## 本地开发 / Local Development

```bash
npm install
npm run dev
```

## 构建 / Build

```bash
npm run build
```

## 预览 / Preview

```bash
npm run preview
```

## 部署到 GitHub Pages / Deploy to GitHub Pages

```bash
npm run build
npm run deploy
```

当前项目使用 `base: '/paper-reader/'` 作为 GitHub Pages 基路径。

The project currently uses `base: '/paper-reader/'` for GitHub Pages.

## 项目结构 / Project Structure

```text
src/
  components/   UI components
  hooks/        React hooks
  styles/       Stylesheets
  types/        TypeScript types
  utils/        PDF parsing utilities
```

## 技术栈 / Tech Stack

- Vite
- React
- TypeScript
- pdfjs-dist

## 说明 / Notes

- 目前应用侧重于论文正文文本结构解析，不是完整的原始 PDF 阅读器。
- 如果 PDF 是扫描件或纯图片版，解析效果会受限。

- The app focuses on text-structure parsing rather than rendering the raw PDF itself.
- Scan-only or image-only PDFs will have limited parsing quality.
