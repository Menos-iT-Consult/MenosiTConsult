import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const checklist = require('../../../../lib/it-readiness-checklist');

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;

function wrapText(text, font, fontSize, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, fontSize) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function GET() {
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const pages = [];
  let page;
  let cursor;

  const addPage = () => {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    cursor = PAGE_HEIGHT - MARGIN;
  };

  const drawParagraph = (text, font, fontSize, maxWidth, lineHeight, color) => {
    for (const line of wrapText(text, font, fontSize, maxWidth)) {
      if (cursor - lineHeight < MARGIN + 24) addPage();
      page.drawText(line, { x: MARGIN, y: cursor - fontSize, size: fontSize, font, color });
      cursor -= lineHeight;
    }
  };

  addPage();
  page.drawText('MENOS iT CONSULT', {
    x: MARGIN,
    y: cursor - 10,
    size: 9,
    font: bold,
    color: rgb(0, 0.39, 0.6),
  });
  cursor -= 34;
  drawParagraph(checklist.title, bold, 21, PAGE_WIDTH - MARGIN * 2, 28, rgb(0.06, 0.09, 0.16));
  cursor -= 8;
  drawParagraph(checklist.introduction, regular, 10, PAGE_WIDTH - MARGIN * 2, 15, rgb(0.2, 0.27, 0.36));
  cursor -= 12;

  for (const category of checklist.categories) {
    if (cursor < MARGIN + 76) addPage();
    drawParagraph(category.title, bold, 13, PAGE_WIDTH - MARGIN * 2, 19, rgb(0, 0.39, 0.6));
    cursor -= 4;

    for (const item of category.items) {
      const lines = wrapText(item, regular, 9.5, PAGE_WIDTH - MARGIN * 2 - 24);
      const blockHeight = Math.max(14, lines.length * 13) + 8;
      if (cursor - blockHeight < MARGIN + 24) addPage();

      page.drawRectangle({
        x: MARGIN,
        y: cursor - 9,
        width: 9,
        height: 9,
        borderColor: rgb(0.38, 0.45, 0.55),
        borderWidth: 0.8,
      });
      lines.forEach((line, index) => {
        page.drawText(line, {
          x: MARGIN + 18,
          y: cursor - 9.5 - index * 13,
          size: 9.5,
          font: regular,
          color: rgb(0.2, 0.27, 0.36),
        });
      });
      cursor -= blockHeight;
    }
    cursor -= 8;
  }

  const allPages = document.getPages();
  allPages.forEach((currentPage, index) => {
    currentPage.drawLine({
      start: { x: MARGIN, y: 34 },
      end: { x: PAGE_WIDTH - MARGIN, y: 34 },
      thickness: 0.5,
      color: rgb(0.82, 0.86, 0.9),
    });
    currentPage.drawText(
      `General information only; tailor actions to your business.  ${index + 1} / ${allPages.length}`,
      {
        x: MARGIN,
        y: 20,
        size: 7.5,
        font: regular,
        color: rgb(0.39, 0.45, 0.53),
      }
    );
  });

  const bytes = await document.save();
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="ghana-small-business-it-readiness-checklist.pdf"',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
