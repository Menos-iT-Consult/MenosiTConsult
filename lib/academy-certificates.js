const {
  PDFDocument,
  StandardFonts,
  rgb,
} = require('pdf-lib');
const QRCode = require('qrcode');

const BUNDLED_TEMPLATE_KEY = 'public/assets/academy/certificate.pdf';
const MAX_TEMPLATE_BYTES = 10 * 1024 * 1024;
const GOLD = rgb(0.65, 0.53, 0.27);

function drawCenteredText(page, text, font, options) {
  let size = options.size;
  while (size > options.minSize && font.widthOfTextAtSize(text, size) > options.maxWidth) {
    size -= 0.5;
  }
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, {
    x: options.centerX - width / 2,
    y: options.y,
    size,
    font,
    color: options.color,
  });
}

function wrapText(text, font, size, maxWidth) {
  const words = text.split(/\s+/).flatMap((word) => {
    if (font.widthOfTextAtSize(word, size) <= maxWidth) return [word];
    const chunks = [];
    let chunk = '';
    for (const character of word) {
      if (chunk && font.widthOfTextAtSize(chunk + character, size) > maxWidth) {
        chunks.push(chunk);
        chunk = character;
      } else {
        chunk += character;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  });
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function createCertificatePdf(templateBytes, values) {
  if (!Buffer.isBuffer(templateBytes) || templateBytes.length === 0 || templateBytes.length > MAX_TEMPLATE_BYTES) {
    throw new Error('The bundled certificate template must be a non-empty PDF no larger than 10 MB.');
  }
  if (templateBytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('The bundled certificate template is not a valid PDF.');
  }

  for (const [name, value] of Object.entries({
    studentName: values.studentName,
    programName: values.programName,
    issueDate: values.issueDate,
    verificationUrl: values.verificationUrl,
  })) {
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`A value is required for certificate ${name}.`);
    }
  }

  const document = await PDFDocument.load(templateBytes);
  if (document.getPageCount() !== 1) {
    throw new Error('The bundled certificate template must contain exactly one page.');
  }

  const page = document.getPage(0);
  const { width, height } = page.getSize();
  const centerX = width / 2;
  const regular = await document.embedFont(StandardFonts.TimesRoman);
  const italic = await document.embedFont(StandardFonts.TimesRomanItalic);

  page.drawRectangle({
    x: width * 0.22,
    y: height * 0.44,
    width: width * 0.56,
    height: height * 0.09,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: width * 0.17,
    y: height * 0.34,
    width: width * 0.66,
    height: height * 0.09,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: width * 0.42,
    y: height * 0.025,
    width: width * 0.25,
    height: height * 0.055,
    color: rgb(1, 1, 1),
  });

  drawCenteredText(page, values.studentName.trim(), italic, {
    centerX,
    y: height * 0.47,
    size: 31,
    minSize: 20,
    maxWidth: width * 0.53,
    color: GOLD,
  });

  const description = `For successful completion of the ${values.programName.trim()} program. Issued on ${values.issueDate.trim()}.`;
  const bodySize = 12;
  const lines = wrapText(description, regular, bodySize, width * 0.62);
  const lineHeight = bodySize * 1.3;
  const firstLineY = height * 0.38 + ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    drawCenteredText(page, line, regular, {
      centerX,
      y: firstLineY - index * lineHeight,
      size: bodySize,
      minSize: bodySize,
      maxWidth: width * 0.62,
      color: rgb(0.18, 0.16, 0.13),
    });
  });

  const qrBytes = await QRCode.toBuffer(values.verificationUrl.trim(), {
    type: 'png',
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 320,
  });
  const qrImage = await document.embedPng(qrBytes);
  const qrSize = Math.min(78, width * 0.095, height * 0.14);
  const qrX = width * 0.86 - qrSize / 2;
  const qrY = height * 0.33;
  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });
  drawCenteredText(page, 'SCAN TO VERIFY', regular, {
    centerX: qrX + qrSize / 2,
    y: qrY - 12,
    size: 7,
    minSize: 7,
    maxWidth: qrSize + 8,
    color: GOLD,
  });

  return Buffer.from(await document.save());
}

module.exports = {
  BUNDLED_TEMPLATE_KEY,
  MAX_TEMPLATE_BYTES,
  createCertificatePdf,
};
