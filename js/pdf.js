/* Minimal PDF writer: embeds canvas-rendered plates as JPEG pages.
   No dependencies — just enough PDF 1.4 to make a printable field guide. */
(function () {
  'use strict';
  const IB = window.IB;

  function dataUrlToBytes(dataUrl) {
    const b64 = dataUrl.split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  /* pages: [{canvas, widthPt, heightPt}] -> Blob (application/pdf) */
  function buildPdf(pages, title) {
    const enc = new TextEncoder();
    const chunks = [];
    const offsets = [];
    let length = 0;
    const push = (data) => {
      const bytes = typeof data === 'string' ? enc.encode(data) : data;
      chunks.push(bytes);
      length += bytes.length;
    };
    const obj = (num, body) => {
      offsets[num] = length;
      push(`${num} 0 obj\n`);
      if (typeof body === 'function') body(); else push(body);
      push('\nendobj\n');
    };

    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const n = pages.length;
    // object layout: 1 catalog, 2 pages, 3 info, then per page: page, content, image
    const pageObj = i => 4 + i * 3;
    const contentObj = i => 5 + i * 3;
    const imageObj = i => 6 + i * 3;
    const total = 3 + n * 3;

    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => pageObj(i) + ' 0 R').join(' ')}] /Count ${n} >>`);
    const safeTitle = String(title || 'A Field Guide to Imaginary Birds').replace(/[()\\]/g, '');
    obj(3, `<< /Title (${safeTitle}) /Author (A Field Guide to Imaginary Birds) >>`);

    pages.forEach((page, i) => {
      const w = page.widthPt || 595, h = page.heightPt || 842; // A4
      obj(pageObj(i),
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] ` +
        `/Resources << /XObject << /Plate ${imageObj(i)} 0 R >> >> /Contents ${contentObj(i)} 0 R >>`);
      const content = `q ${w} 0 0 ${h} 0 0 cm /Plate Do Q`;
      obj(contentObj(i), `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      const jpeg = dataUrlToBytes(page.canvas.toDataURL('image/jpeg', 0.88));
      offsets[imageObj(i)] = length;
      push(`${imageObj(i)} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.canvas.width} ` +
        `/Height ${page.canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ` +
        `/Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
      push(jpeg);
      push('\nendstream\nendobj\n');
    });

    const xrefAt = length;
    push(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= total; i++) {
      push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefAt}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  IB.buildPdf = buildPdf;
})();
