const {
  PDFDocument,
  StandardFonts,
  rgb,
} = require('pdf-lib');
const QRCode = require('qrcode');

const BUNDLED_TEMPLATE_KEY = 'public/assets/academy/academy-certificate.pdf';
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
  if (!Array.isArray(values.completedCourses) || values.completedCourses.length === 0
      || values.completedCourses.some((course) => typeof course !== 'string' || !course.trim())) {
    throw new Error('At least one completed course is required for the certificate.');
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
    x: width * 0.24,
    y: height * 0.535,
    width: width * 0.52,
    height: height * 0.07,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: width * 0.15,
    y: height * 0.295,
    width: width * 0.70,
    height: height * 0.20,
    color: rgb(1, 1, 1),
  });

  drawCenteredText(page, values.studentName.trim(), italic, {
    centerX,
    y: height * 0.555,
    size: 30,
    minSize: 19,
    maxWidth: width * 0.50,
    color: GOLD,
  });

  const description = `For completing the ${values.programName.trim()} program on ${values.issueDate.trim()}.`;
  const descriptionSize = 11;
  const descriptionLines = wrapText(description, regular, descriptionSize, width * 0.68);
  const descriptionLineHeight = descriptionSize * 1.3;
  const descriptionY = height * 0.455 + ((descriptionLines.length - 1) * descriptionLineHeight) / 2;
  descriptionLines.forEach((line, index) => {
    drawCenteredText(page, line, regular, {
      centerX,
      y: descriptionY - index * descriptionLineHeight,
      size: descriptionSize,
      minSize: descriptionSize,
      maxWidth: width * 0.68,
      color: rgb(0.18, 0.16, 0.13),
    });
  });

  const courseList = `Completed courses: ${values.completedCourses.map((course) => course.trim()).join(', ')}`;
  let courseSize = 10;
  let courseLines = wrapText(courseList, regular, courseSize, width * 0.68);
  while (courseLines.length > 6 && courseSize > 7) {
    courseSize -= 0.5;
    courseLines = wrapText(courseList, regular, courseSize, width * 0.68);
  }
  if (courseLines.length > 6) {
    throw new Error('The completed course list is too long to fit on the certificate.');
  }
  const courseLineHeight = courseSize * 1.3;
  const firstCourseY = height * 0.395 + ((courseLines.length - 1) * courseLineHeight) / 2;
  courseLines.forEach((line, index) => {
    drawCenteredText(page, line, regular, {
      centerX,
      y: firstCourseY - index * courseLineHeight,
      size: courseSize,
      minSize: courseSize,
      maxWidth: width * 0.68,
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
  const qrSize = Math.min(64, width * 0.075, height * 0.09);
  const qrX = width * 0.87 - qrSize / 2;
  const qrY = height * 0.115;
  page.drawRectangle({
    x: qrX - 4,
    y: qrY - 4,
    width: qrSize + 8,
    height: qrSize + 18,
    color: rgb(1, 1, 1),
  });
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
