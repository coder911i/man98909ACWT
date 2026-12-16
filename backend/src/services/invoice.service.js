const PDFDocument = require('pdfkit');

// Invoice layout constants — A4 with a 50pt margin, which leaves 495pt of
// usable width for the item table and the totals block.
const PAGE = { size: 'A4', margin: 50 };
const CONTENT_WIDTH = 595.28 - PAGE.margin * 2;

const BRAND = {
  name: 'Astrological Solutions',
  tagline: 'Rudraksha · Gemstones · Consultations',
  email: 'support@astrologicalsolutions.in',
  website: 'astrologicalsolutions.in',

  // Seller details a GST invoice legally needs, supplied by configuration.
  //
  // The registered office below is the one published on the site's own Terms and
  // Contact pages. The GSTIN and the legal entity name exist nowhere in this
  // repository (docs/WEBSITE_POLICY_AUDIT.md), and a GSTIN cannot be derived —
  // so they stay empty and simply do not print. No placeholder is drawn: an
  // invoice that says "GSTIN: XXXX" is worse than one that omits the line.
  legalName: process.env.INVOICE_SELLER_LEGAL_NAME || '',
  registeredAddress:
    process.env.INVOICE_SELLER_ADDRESS ||
    'Shiva Aangan, Bachan Singh Colony, Lane No 9, Muzaffarnagar, Uttar Pradesh 251001',
  gstin: process.env.INVOICE_SELLER_GSTIN || ''
};

const money = (value) =>
  `Rs ${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDate = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const billingName = (order) =>
  (order.user && order.user.name) || order.guestName || 'Customer';

const billingEmail = (order) =>
  (order.user && order.user.email) || order.guestEmail || '';

const addressLines = (address) => {
  if (!address) return [];
  return [
    address.line1,
    address.line2,
    [address.city, address.state].filter(Boolean).join(', '),
    [address.pincode, address.country].filter(Boolean).join(' '),
    address.phone ? `Phone: ${address.phone}` : ''
  ].filter((line) => line && String(line).trim());
};

/** Draws the seller block and the invoice meta on the right. */
const drawHeader = (doc, order) => {
  doc.font('Helvetica-Bold').fontSize(18).fillColor('#1f3864').text(BRAND.name, PAGE.margin, PAGE.margin);
  doc.font('Helvetica').fontSize(9).fillColor('#595959').text(BRAND.tagline, { continued: false });

  // Only what is actually verified gets printed.
  if (BRAND.legalName) doc.text(BRAND.legalName);
  if (BRAND.registeredAddress) doc.text(BRAND.registeredAddress, { width: CONTENT_WIDTH - 200 });
  if (BRAND.gstin) doc.text(`GSTIN: ${BRAND.gstin}`);

  doc.text(BRAND.email);
  doc.text(BRAND.website);

  const metaX = PAGE.margin + CONTENT_WIDTH - 190;
  doc.font('Helvetica-Bold').fontSize(14).fillColor('#1f3864').text('TAX INVOICE', metaX, PAGE.margin, {
    width: 190,
    align: 'right'
  });
  doc.font('Helvetica').fontSize(9).fillColor('#333333');
  doc.text(`Invoice No: ${order.orderNumber}`, metaX, PAGE.margin + 22, { width: 190, align: 'right' });
  doc.text(`Date: ${formatDate(order.createdAt)}`, { width: 190, align: 'right' });
  doc.text(`Status: ${String(order.status || '').toUpperCase()}`, { width: 190, align: 'right' });

  doc.moveTo(PAGE.margin, PAGE.margin + 78)
    .lineTo(PAGE.margin + CONTENT_WIDTH, PAGE.margin + 78)
    .strokeColor('#d0d7e5')
    .stroke();
};

/** Billed-to block on the left, payment summary on the right. */
const drawParties = (doc, order) => {
  const top = PAGE.margin + 92;

  doc.font('Helvetica-Bold').fontSize(9).fillColor('#1f3864').text('BILLED TO', PAGE.margin, top);
  doc.font('Helvetica').fontSize(9).fillColor('#333333');
  doc.text(billingName(order), PAGE.margin, top + 14);
  if (billingEmail(order)) doc.text(billingEmail(order));

  const lines = addressLines(order.address);
  lines.forEach((line) => doc.text(line));

  const rightX = PAGE.margin + CONTENT_WIDTH - 190;
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#1f3864').text('PAYMENT', rightX, top, { width: 190, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor('#333333');
  doc.text(`Method: ${String(order.paymentMethod || '').toUpperCase()}`, rightX, top + 14, { width: 190, align: 'right' });
  if (order.payuTxnId) doc.text(`Txn: ${order.payuTxnId}`, { width: 190, align: 'right' });

  return Math.max(doc.y, top + 14 + lines.length * 12) + 16;
};

/** Item table. Rows wrap to a new page if the order is long. */
const drawItems = (doc, order, startY) => {
  const cols = {
    name: PAGE.margin,
    qty: PAGE.margin + 290,
    rate: PAGE.margin + 340,
    amount: PAGE.margin + 430
  };

  const drawTableHead = (y) => {
    doc.rect(PAGE.margin, y, CONTENT_WIDTH, 20).fill('#eef2f9');
    doc.fillColor('#1f3864').font('Helvetica-Bold').fontSize(9);
    doc.text('ITEM', cols.name + 6, y + 6, { width: 270 });
    doc.text('QTY', cols.qty, y + 6, { width: 45, align: 'right' });
    doc.text('RATE', cols.rate, y + 6, { width: 80, align: 'right' });
    doc.text('AMOUNT', cols.amount, y + 6, { width: 100, align: 'right' });
    return y + 26;
  };

  let y = drawTableHead(startY);

  const items = order.orderItems || [];
  items.forEach((item, index) => {
    if (y > 720) {
      doc.addPage();
      y = drawTableHead(PAGE.margin);
    }

    doc.fillColor('#333333').font('Helvetica').fontSize(9);
    const label = item.productName || 'Product';
    doc.text(label, cols.name + 6, y, { width: 270 });
    const rowHeight = Math.max(doc.heightOfString(label, { width: 270 }), 12);

    doc.text(String(item.quantity), cols.qty, y, { width: 45, align: 'right' });
    doc.text(money(item.unitPrice), cols.rate, y, { width: 80, align: 'right' });
    doc.text(money(item.lineTotal), cols.amount, y, { width: 100, align: 'right' });

    y += rowHeight + 6;

    if (index < items.length - 1) {
      doc.moveTo(PAGE.margin, y - 3).lineTo(PAGE.margin + CONTENT_WIDTH, y - 3).strokeColor('#eeeeee').stroke();
    }
  });

  return y + 6;
};

/** Totals block, right aligned under the table. */
const drawTotals = (doc, order, startY) => {
  const rows = [
    ['Subtotal', order.subtotal],
    ['Discount', order.discountAmount ? `- ${money(order.discountAmount)}` : money(0)],
    ['Shipping', money(order.shippingFee)],
    ['COD fee', money(order.codFee)]
  ];

  if (Number(order.advanceAmount) > 0) rows.push(['Advance paid', money(order.advanceAmount)]);
  if (Number(order.prepaidDiscount) > 0) rows.push(['Prepaid discount', `- ${money(order.prepaidDiscount)}`]);

  const labelX = PAGE.margin + CONTENT_WIDTH - 240;
  let y = startY;

  doc.font('Helvetica').fontSize(9).fillColor('#333333');
  rows.forEach(([label, value]) => {
    doc.text(label, labelX, y, { width: 130 });
    doc.text(String(value), labelX + 130, y, { width: 110, align: 'right' });
    y += 14;
  });

  y += 4;
  doc.moveTo(labelX, y).lineTo(PAGE.margin + CONTENT_WIDTH, y).strokeColor('#d0d7e5').stroke();
  y += 8;

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#1f3864');
  doc.text('TOTAL', labelX, y, { width: 130 });
  doc.text(money(order.total), labelX + 130, y, { width: 110, align: 'right' });

  return y + 24;
};

const drawFooter = (doc) => {
  const y = 770;
  doc.font('Helvetica').fontSize(8).fillColor('#7a7a7a');
  doc.text(
    'This is a computer-generated invoice and does not require a signature. For any query write to ' +
      BRAND.email + '.',
    PAGE.margin,
    y,
    { width: CONTENT_WIDTH, align: 'center' }
  );
};

/**
 * Renders one order to a PDF buffer.
 *
 * Returns a promise because the caller streams the bytes straight to the
 * response; nothing is written to disk, so a failed download leaves no file
 * behind and concurrent downloads cannot overwrite each other.
 */
const buildInvoicePdf = (order) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ ...PAGE, info: { Title: `Invoice ${order.orderNumber}` } });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      drawHeader(doc, order);
      const afterParties = drawParties(doc, order);
      const afterItems = drawItems(doc, order, afterParties);
      drawTotals(doc, order, afterItems);
      drawFooter(doc);

      doc.end();
    } catch (error) {
      reject(error);
    }
  });

module.exports = { buildInvoicePdf, money, formatDate };
