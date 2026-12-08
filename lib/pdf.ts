'use client';

import type { ClinicProfile, LabOrder, Prescription, Visit } from '@/types';
import { age, doctorName, formatDate, formatDateOnly, formatDateTime, fullName } from '@/lib/format';

const DARK_PINK: [number, number, number] = [176, 23, 92];
const PINK: [number, number, number] = [236, 64, 137];
const LIGHT_PINK: [number, number, number] = [255, 241, 246];
const INK: [number, number, number] = [43, 20, 32];
const MUTED: [number, number, number] = [110, 85, 99];

async function load() {
  const [{ jsPDF }, autoTable] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable: autoTable.default };
}

type Doc = InstanceType<Awaited<ReturnType<typeof load>>['jsPDF']>;

function header(doc: Doc, clinic: ClinicProfile, title: string) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...DARK_PINK);
  doc.rect(0, 0, w, 28, 'F');
  doc.setFillColor(...PINK);
  doc.rect(0, 28, w, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(clinic.name, 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(clinic.address, 14, 18);
  doc.text(`${clinic.phone}  ·  ${clinic.email}`, 14, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title.toUpperCase(), w - 14, 15, { align: 'right' });
  doc.setTextColor(...INK);
}

function footer(doc: Doc, note: string) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setDrawColor(...PINK);
  doc.line(14, h - 14, w - 14, h - 14);
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(note, 14, h - 9);
  doc.text(`Generated ${formatDateTime(new Date())} (PST)`, w - 14, h - 9, { align: 'right' });
  doc.setTextColor(...INK);
}

function infoBox(doc: Doc, y: number, rows: [string, string][][]) {
  const w = doc.internal.pageSize.getWidth();
  const height = rows.length * 6.5 + 5;
  doc.setFillColor(...LIGHT_PINK);
  doc.roundedRect(14, y, w - 28, height, 2, 2, 'F');
  rows.forEach((row, i) => {
    row.forEach(([label, value], j) => {
      const x = 18 + j * ((w - 36) / row.length);
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text(label, x, y + 6 + i * 6.5);
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(value || '—', x + doc.getTextWidth(label) * (7.5 / 9.5) + 2, y + 6 + i * 6.5);
    });
  });
  return y + height + 6;
}

function signature(doc: Doc, y: number, name: string, lines: string[], imageData?: string | null) {
  const w = doc.internal.pageSize.getWidth();
  const x = w - 80;
  if (imageData) {
    try {
      doc.addImage(imageData, imageData.includes('image/png') ? 'PNG' : 'JPEG', x + 8, y - 18, 50, 17);
    } catch {
      // ignore an unreadable signature image
    }
  }
  doc.setDrawColor(...INK);
  doc.line(x, y, w - 14, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(name, x + (w - 14 - x) / 2, y + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  lines.forEach((l, i) => doc.text(l, x + (w - 14 - x) / 2, y + 10 + i * 4.2, { align: 'center' }));
}

/** Printable prescription with license number, reference code, and QR code (FR-6.3, FR-6.5). */
export async function prescriptionPdf(rx: Prescription) {
  const { jsPDF, autoTable } = await load();
  const QRCode = (await import('qrcode')).default;
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const clinic = rx.clinic!;
  const w = doc.internal.pageSize.getWidth();
  header(doc, clinic, 'Prescription');

  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(doctorName(rx.doctor), 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(
    [rx.doctor.specialty, `PRC Lic. No. ${rx.doctor.licenseNumber ?? '—'}`, rx.doctor.ptrNumber ? `PTR ${rx.doctor.ptrNumber}` : '']
      .filter(Boolean)
      .join('  ·  '),
    14,
    y + 5,
  );
  doc.setTextColor(...INK);
  y = infoBox(doc, y + 9, [
    [
      ['Patient:', fullName(rx.patient)],
      ['Date:', formatDate(rx.issuedAt)],
    ],
    [
      ['Age/Sex:', `${age(rx.patient.birthDate)} / ${rx.patient.sex === 'FEMALE' ? 'F' : 'M'}`],
      ['Patient ID:', rx.patient.patientCode],
    ],
    [['Address:', rx.patient.address ?? '—']],
  ]);

  doc.setFont('times', 'bolditalic');
  doc.setFontSize(26);
  doc.setTextColor(...DARK_PINK);
  doc.text('Rx', 14, y + 7);
  doc.setTextColor(...INK);

  autoTable(doc, {
    startY: y + 10,
    margin: { left: 14, right: 14 },
    head: [['#', 'Medicine', 'Dosage', 'Sig', 'Qty']],
    body: rx.items.map((it, i) => [
      String(i + 1),
      `${it.genericName}${it.brandName ? `\n(${it.brandName})` : ''}`,
      it.dosage,
      `${it.frequency} for ${it.duration}${it.instructions ? `\n${it.instructions}` : ''}`,
      it.quantity,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2, textColor: INK },
    headStyles: { fillColor: DARK_PINK, textColor: 255 },
    alternateRowStyles: { fillColor: LIGHT_PINK },
    columnStyles: { 0: { cellWidth: 7 }, 4: { cellWidth: 12 } },
  });
  y = (doc as any).lastAutoTable.finalY + 6;
  if (rx.notes) {
    doc.setFontSize(8.5);
    doc.text(doc.splitTextToSize(`Notes: ${rx.notes}`, w - 28), 14, y);
    y += 10;
  }
  if (rx.isControlled) {
    doc.setFontSize(8);
    doc.setTextColor(...DARK_PINK);
    doc.text(`Controlled substance${rx.doctor.s2Number ? ` — S2 License ${rx.doctor.s2Number}` : ''}`, 14, y);
    doc.setTextColor(...INK);
  }

  const h = doc.internal.pageSize.getHeight();
  const verifyUrl = `${window.location.origin}/verify/${rx.referenceCode}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 0, width: 240, color: { dark: '#701240', light: '#ffffff' } });
  doc.addImage(qr, 'PNG', 14, h - 46, 24, 24);
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('Scan to verify', 14, h - 19.5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...DARK_PINK);
  doc.text(rx.referenceCode, 41, h - 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text(doc.splitTextToSize(verifyUrl, 40), 41, h - 35);
  doc.setTextColor(...INK);

  signature(doc, h - 26, doctorName(rx.doctor), [`Lic. No. ${rx.doctor.licenseNumber ?? '—'}`], rx.doctor.signatureData);
  footer(doc, `Ref ${rx.referenceCode} · Status ${rx.status}`);
  doc.save(`Prescription-${rx.referenceCode}.pdf`);
}

/** Lab result with values, units, reference ranges, and remarks (FR-7.6). */
export async function labResultPdf(order: LabOrder, clinic: ClinicProfile) {
  const { jsPDF, autoTable } = await load();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  header(doc, clinic, 'Laboratory Result');
  let y = infoBox(doc, 38, [
    [
      ['Patient:', fullName(order.patient)],
      ['Patient ID:', order.patient.patientCode],
    ],
    [
      ['Age/Sex:', `${age(order.patient.birthDate)} / ${order.patient.sex === 'FEMALE' ? 'F' : 'M'}`],
      ['Order no.:', order.orderNo],
    ],
    [
      ['Requested by:', doctorName(order.doctor)],
      ['Released:', formatDateTime(order.releasedAt)],
    ],
  ]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...DARK_PINK);
  doc.text(order.labTest.name, 14, y + 2);
  doc.setTextColor(...INK);
  doc.setFont('helvetica', 'normal');
  autoTable(doc, {
    startY: y + 6,
    margin: { left: 14, right: 14 },
    head: [['Test', 'Result', 'Flag', 'Unit', 'Reference range']],
    body: order.values.map((v) => [
      v.parameterName,
      v.value,
      v.flag ? (v.flag === 'H' ? 'HIGH' : v.flag === 'L' ? 'LOW' : 'ABNORMAL') : '',
      v.unit ?? '',
      v.refText ?? [v.refLow, v.refHigh].map((x) => (x === null || x === undefined ? '' : x)).join(' – ').replace(/^ – | – $/g, ''),
    ]),
    styles: { fontSize: 9.5, cellPadding: 2.5, textColor: INK },
    headStyles: { fillColor: DARK_PINK, textColor: 255 },
    alternateRowStyles: { fillColor: LIGHT_PINK },
    didParseCell: (data) => {
      if (data.section === 'body' && order.values[data.row.index]?.isAbnormal && (data.column.index === 1 || data.column.index === 2)) {
        data.cell.styles.textColor = DARK_PINK;
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });
  y = (doc as any).lastAutoTable.finalY + 8;
  const w = doc.internal.pageSize.getWidth();
  for (const [label, text] of [
    ['Remarks', order.remarks],
    ["Doctor's note", order.interpretation],
  ] as const) {
    if (!text) continue;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(label, 14, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(text, w - 28);
    doc.text(lines, 14, y + 5);
    y += 9 + lines.length * 4.5;
  }
  if (order.hasFile) {
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(`The full laboratory report (${order.fileName}) is attached in the patient portal.`, 14, y);
    doc.setTextColor(...INK);
  }
  const h = doc.internal.pageSize.getHeight();
  signature(doc, h - 34, order.resultedBy ? `${order.resultedBy.firstName} ${order.resultedBy.lastName}` : 'Medical Technologist', ['Performed by']);
  footer(doc, `Order ${order.orderNo} · Confidential medical information`);
  doc.save(`LabResult-${order.orderNo}.pdf`);
}

function letterBody(doc: Doc, y: number, paragraphs: string[]) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  for (const p of paragraphs) {
    const lines = doc.splitTextToSize(p, w - 36);
    doc.text(lines, 18, y, { lineHeightFactor: 1.5 });
    y += lines.length * 6 + 5;
  }
  return y;
}

/** Medical certificate (FR-5.6). */
export async function medicalCertificatePdf(visit: Visit, clinic: ClinicProfile, opts: { remarks: string; restDays?: number }) {
  const { jsPDF } = await load();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  header(doc, clinic, 'Medical Certificate');
  const p = visit.patient;
  const w = doc.internal.pageSize.getWidth();
  doc.setFontSize(11);
  doc.text(`Date: ${formatDate(new Date())}`, w - 18, 44, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...DARK_PINK);
  doc.text('MEDICAL CERTIFICATE', w / 2, 58, { align: 'center' });
  doc.setTextColor(...INK);
  const y = letterBody(doc, 72, [
    'To whom it may concern:',
    `This is to certify that ${fullName(p)}, ${age(p.birthDate)} years old, ${p.sex === 'FEMALE' ? 'female' : 'male'}, of ${p.address ?? '—'}, was seen and examined at ${clinic.name} on ${formatDate(visit.appointment?.startAt ?? visit.createdAt)}.`,
    `Diagnosis: ${visit.diagnosis ?? '—'}`,
    opts.restDays ? `The patient is advised to rest for ${opts.restDays} day(s).` : '',
    opts.remarks ? `Remarks: ${opts.remarks}` : '',
    'This certificate is issued upon the request of the patient for whatever legal purpose it may serve, except medico-legal.',
  ].filter(Boolean));
  signature(doc, Math.max(y + 30, 200), doctorName(visit.doctor), [visit.doctor.specialty, `PRC Lic. No. ${visit.doctor.licenseNumber}`], visit.doctor.signatureData);
  footer(doc, `Patient ID ${p.patientCode} · Born ${formatDateOnly(p.birthDate)}`);
  doc.save(`MedicalCertificate-${p.patientCode}.pdf`);
}

/** Referral letter (FR-5.6). */
export async function referralLetterPdf(visit: Visit, clinic: ClinicProfile, opts: { referTo: string; reason: string }) {
  const { jsPDF } = await load();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  header(doc, clinic, 'Referral Letter');
  const p = visit.patient;
  const w = doc.internal.pageSize.getWidth();
  doc.setFontSize(11);
  doc.text(`Date: ${formatDate(new Date())}`, w - 18, 44, { align: 'right' });
  const y = letterBody(doc, 58, [
    `To: ${opts.referTo}`,
    'Dear Colleague,',
    `I am referring ${fullName(p)}, ${age(p.birthDate)} years old, ${p.sex === 'FEMALE' ? 'female' : 'male'} (Patient ID ${p.patientCode}), for your expert evaluation and management.`,
    `Reason for referral: ${opts.reason}`,
    `Working diagnosis: ${visit.diagnosis ?? '—'}`,
    visit.treatmentPlan ? `Management so far: ${visit.treatmentPlan}` : '',
    'Thank you for seeing this patient. Please do not hesitate to contact me for further information.',
    'Sincerely,',
  ].filter(Boolean));
  signature(doc, Math.max(y + 25, 200), doctorName(visit.doctor), [visit.doctor.specialty, `PRC Lic. No. ${visit.doctor.licenseNumber}`], visit.doctor.signatureData);
  footer(doc, 'Confidential medical information');
  doc.save(`Referral-${p.patientCode}.pdf`);
}

/** Admin report export (FR-10.4). */
export async function tablePdf(title: string, subtitle: string, sections: { heading: string; head: string[]; rows: (string | number)[][] }[], clinic: ClinicProfile) {
  const { jsPDF, autoTable } = await load();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  header(doc, clinic, title);
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(subtitle, 14, 38);
  doc.setTextColor(...INK);
  let y = 44;
  for (const s of sections) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...DARK_PINK);
    doc.text(s.heading, 14, y);
    doc.setTextColor(...INK);
    doc.setFont('helvetica', 'normal');
    autoTable(doc, {
      startY: y + 3,
      margin: { left: 14, right: 14 },
      head: [s.head],
      body: s.rows.map((r) => r.map(String)),
      styles: { fontSize: 8.5, cellPadding: 1.8 },
      headStyles: { fillColor: DARK_PINK, textColor: 255 },
      alternateRowStyles: { fillColor: LIGHT_PINK },
    });
    y = (doc as any).lastAutoTable.finalY + 10;
  }
  footer(doc, `${clinic.name} · ${title}`);
  doc.save(`${title.replace(/\s+/g, '-')}.pdf`);
}
