const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const { PDFDocument, PDFName } = require('pdf-lib');
const {
  BUNDLED_TEMPLATE_KEY,
  MAX_TEMPLATE_BYTES,
  createCertificatePdf,
} = require('../lib/academy-certificates');

async function loadTemplate() {
  return fs.readFile(path.join(__dirname, '..', ...BUNDLED_TEMPLATE_KEY.split('/')));
}

test('generates a flattened certificate with transparent text and an elevated QR image', async () => {
  const template = await loadTemplate();
  const completed = await createCertificatePdf(template, {
    studentName: 'Ada Student',
    programName: 'Network Engineering',
    issueDate: '2026-03-20',
    completedCourses: ['Network Fundamentals', 'Routing and Switching'],
    verificationUrl: 'https://academy.menositconsult.com/academy/certificate/verify/opaque-token',
  });
  const document = await PDFDocument.load(completed);
  assert.equal(document.getPageCount(), 1);
  assert.equal(document.getForm().getFields().length, 0);

  const page = document.getPage(0);
  const contents = document.context.lookup(page.node.Contents()).asArray();
  const overlayContents = contents
    .map((reference) => zlib.inflateSync(document.context.lookup(reference).contents).toString('latin1'))
    .filter((content) => !content.includes('/x0 Do'));
  assert.doesNotMatch(overlayContents.join('\n'), /1 1 1 (?:rg|scn)/);
  const qrContent = overlayContents.find((content) => /\/Image-\d+ Do/.test(content));
  assert.ok(qrContent);
  const qrPosition = qrContent.match(/1 0 0 1 [\d.]+ ([\d.]+) cm/);
  assert.ok(Number(qrPosition[1]) >= page.getHeight() * 0.3);

  const xObjects = page.node.Resources().lookup(PDFName.of('XObject'));
  const images = xObjects.dict.entries()
    .map(([, reference]) => document.context.lookup(reference))
    .filter((object) => object.dict.lookup(PDFName.of('Subtype')).toString() === '/Image');
  assert.ok(images.some((image) => image.dict.lookup(PDFName.of('Width')).asNumber() === 320));
});

test('rejects missing certificate values and invalid template data', async () => {
  const template = await loadTemplate();
  await assert.rejects(
    () => createCertificatePdf(template, {
      studentName: 'Ada Student',
      programName: 'Network Engineering',
      issueDate: '',
      completedCourses: ['Network Fundamentals'],
      verificationUrl: 'https://academy.menositconsult.com/verify/token',
    }),
    /issueDate/
  );
  await assert.rejects(
    () => createCertificatePdf(Buffer.from('not a PDF'), {
      studentName: 'Ada Student',
      programName: 'Network Engineering',
      issueDate: '2026-03-20',
      completedCourses: ['Network Fundamentals'],
      verificationUrl: 'https://academy.menositconsult.com/verify/token',
    }),
    /not a valid PDF/
  );
  await assert.rejects(
    () => createCertificatePdf(template, {
      studentName: 'Ada Student',
      programName: 'Network Engineering',
      issueDate: '2026-03-20',
      completedCourses: [],
      verificationUrl: 'https://academy.menositconsult.com/verify/token',
    }),
    /At least one completed course/
  );
  await assert.rejects(
    () => createCertificatePdf(Buffer.alloc(MAX_TEMPLATE_BYTES + 1), {
      studentName: 'Ada Student',
      programName: 'Network Engineering',
      issueDate: '2026-03-20',
      verificationUrl: 'https://academy.menositconsult.com/verify/token',
    }),
    /no larger than 10 MB/
  );
});

test('rejects a completed-course list that cannot fit on the certificate', async () => {
  const template = await loadTemplate();
  await assert.rejects(
    () => createCertificatePdf(template, {
      studentName: 'Ada Student',
      programName: 'Network Engineering',
      issueDate: '20 March 2026',
      completedCourses: Array.from({ length: 300 }, (_, index) => `Course ${index + 1}`),
      verificationUrl: 'https://academy.menositconsult.com/verify/token',
    }),
    /course list is too long/
  );
});

test('renders each completed course on its own line', async () => {
  const template = await loadTemplate();
  const render = async (completedCourses) => {
    const pdf = await createCertificatePdf(template, {
      studentName: 'Ada Student',
      programName: 'Network Engineering',
      issueDate: '20 March 2026',
      completedCourses,
      verificationUrl: 'https://academy.menositconsult.com/verify/token',
    });
    const document = await PDFDocument.load(pdf);
    const contents = document.context.lookup(document.getPage(0).node.Contents()).asArray();
    return contents
      .map((reference) => zlib.inflateSync(document.context.lookup(reference).contents).toString('latin1'))
      .filter((content) => !content.includes('/x0 Do'))
      .join('\n')
      .match(/\sTj\b/g).length;
  };

  const oneCourseTextOperations = await render(['Network Fundamentals']);
  const threeCourseTextOperations = await render([
    'Network Fundamentals',
    'Routing and Switching',
    'Cybersecurity Essentials',
  ]);
  assert.equal(threeCourseTextOperations, oneCourseTextOperations + 2);
});
