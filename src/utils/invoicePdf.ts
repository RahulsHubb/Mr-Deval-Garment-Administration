import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Invoice, StoreSettings } from '../types/store';
import { formatDateTime } from './format';

function formatPdfINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
  return `Rs. ${formatted}`;
}

export function downloadInvoicePdf(
  invoice: Invoice,
  settings: StoreSettings,
  isDuplicate = false
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const showGst = invoice.isGstBill;

  // Top Brand Accent Bar (#F5CC18)
  doc.setFillColor(245, 204, 24);
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Brand Monogram Box
  doc.setFillColor(245, 204, 24);
  doc.roundedRect(margin, 11, 13, 13, 2, 2, 'F');
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MD', margin + 6.5, 19.5, { align: 'center' });

  // Shop Details (Left)
  const leftTextX = margin + 17;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(settings.shopName || 'MR. DEVAL GARMENTS', leftTextX, 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  if (settings.tagline) {
    doc.text(settings.tagline, leftTextX, 21);
  }
  doc.text(`${settings.address}, ${settings.cityStatePin}`, leftTextX, 25.5, {
    maxWidth: 105,
  });
  doc.text(`Ph: ${settings.phone}  |  ${settings.email}`, leftTextX, 31.5);

  if (showGst && settings.gstin) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 24, 39);
    doc.text(`GSTIN: ${settings.gstin}`, leftTextX, 36.2);
  }

  // Invoice Title & Meta (Right)
  const badgeText = showGst ? 'TAX INVOICE' : 'RETAIL RECEIPT';
  doc.setFillColor(245, 204, 24);
  doc.roundedRect(pageWidth - margin - 38, 11, 38, 7, 1.5, 1.5, 'F');
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(badgeText, pageWidth - margin - 19, 15.6, { align: 'center' });

  let rightY = 23;
  if (isDuplicate) {
    doc.setTextColor(220, 38, 38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('[ DUPLICATE COPY ]', pageWidth - margin, rightY, { align: 'right' });
    rightY += 4.5;
  }

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(invoice.invoiceNumber, pageWidth - margin, rightY, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 114, 128);
  doc.text(formatDateTime(invoice.date), pageWidth - margin, rightY + 4.8, {
    align: 'right',
  });

  // Strong Divider
  const dividerY = 41;
  doc.setDrawColor(17, 24, 39);
  doc.setLineWidth(0.6);
  doc.line(margin, dividerY, pageWidth - margin, dividerY);

  // Customer & Payment Section
  let infoY = dividerY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text('BILLED TO', margin, infoY);
  doc.text('PAYMENT DETAILS', pageWidth - margin, infoY, { align: 'right' });

  infoY += 4.8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(invoice.customerName || 'Walk-in Customer', margin, infoY);

  doc.setFontSize(9);
  doc.text(
    `Mode: ${invoice.paymentMethod}  |  Status: ${invoice.status}`,
    pageWidth - margin,
    infoY,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  if (invoice.customerMobile) {
    doc.text(`Mobile: ${invoice.customerMobile}`, margin, infoY + 4.5);
  }
  if (invoice.customerAddress) {
    doc.text(invoice.customerAddress, margin, infoY + 9, { maxWidth: 95 });
  }

  const paymentParts: string[] = [];
  if (invoice.paymentBreakdown.cash > 0) {
    paymentParts.push(`Cash: ${formatPdfINR(invoice.paymentBreakdown.cash)}`);
  }
  if (invoice.paymentBreakdown.upi > 0) {
    paymentParts.push(`UPI: ${formatPdfINR(invoice.paymentBreakdown.upi)}`);
  }
  if (invoice.paymentBreakdown.card > 0) {
    paymentParts.push(`Card: ${formatPdfINR(invoice.paymentBreakdown.card)}`);
  }
  if (paymentParts.length > 0) {
    doc.text(paymentParts.join('  |  '), pageWidth - margin, infoY + 4.5, {
      align: 'right',
    });
  }

  let tableStartY = infoY + 16;

  // Return Adjustment Banner (if invoice was adjusted after a return/exchange)
  if (invoice.returnAdjustmentNote) {
    doc.setFillColor(254, 243, 199);
    doc.roundedRect(margin, tableStartY - 3, pageWidth - margin * 2, 8.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    doc.text(
      `Return / Exchange Adjusted: ${invoice.returnAdjustmentNote}`,
      margin + 3,
      tableStartY + 2.4,
      { maxWidth: pageWidth - margin * 2 - 6 }
    );
    tableStartY += 10;
  }

  // Itemized Table
  const headers = showGst
    ? ['#', 'Garment / Variant', 'Qty', 'MRP', 'Rate', 'Disc', 'GST', 'Total']
    : ['#', 'Garment / Variant', 'Qty', 'MRP', 'Rate', 'Disc', 'Total'];

  const bodyRows =
    invoice.items.length === 0
      ? [
          showGst
            ? ['—', 'All items on this invoice were returned (Bill adjusted to Rs. 0)', '0', '—', '—', '—', '—', 'Rs. 0']
            : ['—', 'All items on this invoice were returned (Bill adjusted to Rs. 0)', '0', '—', '—', '—', 'Rs. 0'],
        ]
      : invoice.items.map((item, idx) => {
          const desc = `${item.productName}\nSize: ${item.size} | Colour: ${item.colour} | ${item.sku}`;
          const baseRow = [
            String(idx + 1),
            desc,
            String(item.quantity),
            formatPdfINR(item.mrp),
            formatPdfINR(item.sellingPrice),
            item.discountAmount > 0 ? `-${formatPdfINR(item.discountAmount)}` : '-',
          ];
          if (showGst) {
            baseRow.push(`${item.gstRate}%`);
          }
          baseRow.push(formatPdfINR(item.lineTotal));
          return baseRow;
        });

  autoTable(doc, {
    startY: tableStartY,
    head: [headers],
    body: bodyRows,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [17, 24, 39],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 2.8,
    },
    bodyStyles: {
      fontSize: 8.2,
      textColor: [17, 24, 39],
      cellPadding: 2.8,
      valign: 'middle',
    },
    columnStyles: showGst
      ? {
          0: { halign: 'center', cellWidth: 9 },
          1: { cellWidth: 'auto' },
          2: { halign: 'center', cellWidth: 12 },
          3: { halign: 'right', cellWidth: 21 },
          4: { halign: 'right', cellWidth: 21 },
          5: { halign: 'right', cellWidth: 19 },
          6: { halign: 'right', cellWidth: 14 },
          7: { halign: 'right', fontStyle: 'bold', cellWidth: 24 },
        }
      : {
          0: { halign: 'center', cellWidth: 9 },
          1: { cellWidth: 'auto' },
          2: { halign: 'center', cellWidth: 14 },
          3: { halign: 'right', cellWidth: 23 },
          4: { halign: 'right', cellWidth: 23 },
          5: { halign: 'right', cellWidth: 21 },
          6: { halign: 'right', fontStyle: 'bold', cellWidth: 26 },
        },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? tableStartY + 30;
  const summaryStartY = finalY + 8;

  // Left: GST Tax Breakdown Box (only in GST mode)
  let leftBottomY = summaryStartY;
  if (showGst) {
    doc.setFillColor(249, 250, 251);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(margin, summaryStartY, 84, 24, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(17, 24, 39);
    doc.text('GST Tax Breakdown (Inclusive)', margin + 3.5, summaryStartY + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(75, 85, 99);
    doc.text('Taxable Value:', margin + 3.5, summaryStartY + 11);
    doc.text(formatPdfINR(invoice.taxableTotal, true), margin + 80.5, summaryStartY + 11, {
      align: 'right',
    });
    doc.text('CGST:', margin + 3.5, summaryStartY + 16);
    doc.text(formatPdfINR(invoice.cgstTotal, true), margin + 80.5, summaryStartY + 16, {
      align: 'right',
    });
    doc.text('SGST:', margin + 3.5, summaryStartY + 21);
    doc.text(formatPdfINR(invoice.sgstTotal, true), margin + 80.5, summaryStartY + 21, {
      align: 'right',
    });

    leftBottomY = summaryStartY + 28;
  }

  // Right: Totals Summary
  const totalsX = pageWidth - margin - 72;
  const totalsRightX = pageWidth - margin;
  let ty = summaryStartY + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(75, 85, 99);
  doc.text('Subtotal:', totalsX, ty);
  doc.text(formatPdfINR(invoice.subtotal), totalsRightX, ty, { align: 'right' });
  ty += 5.2;

  if (invoice.itemDiscountTotal > 0) {
    doc.setTextColor(5, 150, 105);
    doc.text('Item Discounts:', totalsX, ty);
    doc.text(`-${formatPdfINR(invoice.itemDiscountTotal)}`, totalsRightX, ty, { align: 'right' });
    ty += 5.2;
  }

  if (invoice.billDiscountAmount > 0) {
    doc.setTextColor(5, 150, 105);
    doc.text('Bill Discount:', totalsX, ty);
    doc.text(`-${formatPdfINR(invoice.billDiscountAmount)}`, totalsRightX, ty, { align: 'right' });
    ty += 5.2;
  }

  if (invoice.returnedAmount && invoice.returnedAmount > 0) {
    doc.setTextColor(180, 83, 9);
    doc.text('Returned Value Adjusted:', totalsX, ty);
    doc.text(formatPdfINR(invoice.returnedAmount), totalsRightX, ty, { align: 'right' });
    ty += 5.2;
  }

  doc.setDrawColor(17, 24, 39);
  doc.setLineWidth(0.5);
  doc.line(totalsX, ty - 1.5, totalsRightX, ty - 1.5);
  ty += 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Grand Total', totalsX, ty);
  doc.text(formatPdfINR(invoice.grandTotal), totalsRightX, ty, { align: 'right' });
  ty += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(55, 65, 81);
  doc.text('Amount Paid:', totalsX, ty);
  doc.setFont('helvetica', 'bold');
  doc.text(formatPdfINR(invoice.amountPaid), totalsRightX, ty, { align: 'right' });
  ty += 5.2;

  if (invoice.balanceDue > 0) {
    doc.setTextColor(220, 38, 38);
    doc.text('Balance Due:', totalsX, ty);
    doc.text(formatPdfINR(invoice.balanceDue), totalsRightX, ty, { align: 'right' });
    ty += 5.2;
  }

  // Footer Notes & Signature
  const footerY = Math.max(leftBottomY, ty) + 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(107, 114, 128);
  if (settings.invoiceFooterNote) {
    doc.text(settings.invoiceFooterNote, margin, footerY, {
      maxWidth: pageWidth - margin * 2,
    });
  }

  const sigY = footerY + 14;
  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(0.3);
  doc.line(margin, sigY - 5, pageWidth - margin, sigY - 5);

  doc.setFontSize(8.2);
  doc.setTextColor(107, 114, 128);
  doc.text(`Thank you for shopping at ${settings.shopName}!`, margin, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text('Authorized Signatory', pageWidth - margin, sigY, { align: 'right' });

  const filename = `${invoice.invoiceNumber}${isDuplicate ? '-DUPLICATE' : ''}.pdf`;
  doc.save(filename);
}
