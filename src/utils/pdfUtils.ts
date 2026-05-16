import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export interface PageData {
  pageNumber: number;
  text: string;
  name: string;
}

export async function loadPDF(file: File): Promise<pdfjsLib.PDFDocumentProxy> {
  const arrayBuffer = await file.arrayBuffer();
  return pdfjsLib.getDocument({ data: arrayBuffer }).promise;
}

export async function extractTextFromPage(pdf: pdfjsLib.PDFDocumentProxy, pageNumber: number): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  const textContent = await page.getTextContent();
  return textContent.items
    .map((item) => (item as { str: string }).str)
    .join('');
}

export function extractNameFromText(text: string): string {
  const match = text.match(/评估对象[\s：:]*([^\n\r]+)/);
  if (match && match[1]) {
    return match[1].trim();
  }
  return '';
}

export async function splitPDF(pdf: pdfjsLib.PDFDocumentProxy): Promise<PageData[]> {
  const numPages = pdf.numPages;
  const pages: PageData[] = [];

  for (let i = 1; i <= numPages; i++) {
    const text = await extractTextFromPage(pdf, i);
    const name = extractNameFromText(text);
    pages.push({
      pageNumber: i,
      text,
      name: name || `页面_${i}`,
    });
  }

  return pages;
}

export async function generateSinglePagePDF(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number
): Promise<Uint8Array> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1.0 });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  
  if (!context) {
    throw new Error('无法创建Canvas上下文');
  }

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvasContext: context,
    viewport,
  }).promise;

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const reader = new FileReader();
        reader.onloadend = () => {
          resolve(new Uint8Array(reader.result as ArrayBuffer));
        };
        reader.readAsArrayBuffer(blob);
      }
    }, 'image/png');
  });
}

export async function downloadSinglePage(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  fileName: string
): Promise<void> {
  const data = await generateSinglePagePDF(pdf, pageNumber);
  const blob = new Blob([data], { type: 'image/png' });
  saveAs(blob, `${fileName}.png`);
}

export async function downloadAllPagesAsZip(
  pdf: pdfjsLib.PDFDocumentProxy,
  pages: PageData[]
): Promise<void> {
  const zip = new JSZip();

  for (const page of pages) {
    const data = await generateSinglePagePDF(pdf, page.pageNumber);
    const safeName = page.name.replace(/[\/:*?"<>|]/g, '_');
    zip.file(`${safeName}.png`, data);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, 'pdf_pages.zip');
}
