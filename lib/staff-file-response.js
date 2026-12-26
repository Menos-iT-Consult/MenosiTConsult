const { NextResponse } = require('next/server');

function staffFileResponse(file) {
  const fileName = String(file.file_name || 'download').replace(/[\r\n"]/g, '_');
  return new NextResponse(file.file_bytes, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      'Content-Length': String(file.byte_size),
      'Content-Type': 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

module.exports = { staffFileResponse };
