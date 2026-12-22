import { jsPDF } from 'jspdf';
import type { ProjectDomain } from '../config/domains';
import type { ApprovalState } from '../types';

export interface FinalBriefExportData {
  projectName: string;
  domain: ProjectDomain | string;
  websiteCategoryLabel: string;
  scopeVersion: number;
  isFinalApproved: boolean;
  originalRequest: string;
  confirmedRequirements: string[];
  featuresAndFunctionality: string[];
  designPreferences: string;
  contentAndResources: string;
  deadline: string;
  unresolvedItems: string[];
  excludedFeatures: string;
  clientName: string;
  clientApproval: ApprovalState;
  clientApprovedAt: string;
  freelancerName: string;
  freelancerApproval: ApprovalState;
  freelancerApprovedAt: string;
}

export function buildFinalBriefText(data: FinalBriefExportData): string {
  const statusLabel = data.isFinalApproved
    ? `FINAL SCOPE APPROVED (v${data.scopeVersion})`
    : `DRAFT — PENDING MUTUAL APPROVAL (v${data.scopeVersion})`;

  const lines: string[] = [
    `BRIEFREADY — ${statusLabel}`,
    '='.repeat(54),
    `Project Name: ${data.projectName}`,
    `Domain: ${data.domain} (${data.websiteCategoryLabel})`,
    `Deadline: ${data.deadline || 'To be confirmed'}`,
    '',
    '1. ORIGINAL CLIENT REQUEST',
    data.originalRequest.trim() || 'No original request recorded.',
    '',
    '2. CONFIRMED REQUIREMENTS',
    ...(data.confirmedRequirements.length > 0
      ? data.confirmedRequirements.map((item) => `- ${item}`)
      : ['- None confirmed yet.']),
    '',
    '3. FEATURES & FUNCTIONALITY',
    ...(data.featuresAndFunctionality.length > 0
      ? data.featuresAndFunctionality.map((item) => `- ${item}`)
      : ['- Not specified yet.']),
    '',
    '4. DESIGN PREFERENCES',
    data.designPreferences.trim() || 'Not specified yet.',
    '',
    '5. CONTENT & RESOURCES',
    data.contentAndResources.trim() || 'Not specified yet.',
    '',
    '6. EXCLUDED / OUT OF SCOPE',
    data.excludedFeatures.trim() || 'None specified.',
    '',
    '7. UNRESOLVED ITEMS & OPEN CONFLICTS',
    ...(data.unresolvedItems.length > 0
      ? data.unresolvedItems.map((item) => `- ${item}`)
      : ['- None. All items resolved.']),
    '',
    '8. APPROVAL STATUS',
    `Client (${data.clientName || 'Pending'}): ${data.clientApproval.toUpperCase()}${
      data.clientApprovedAt ? ` — ${data.clientApprovedAt}` : ''
    }`,
    `Freelancer (${data.freelancerName || 'Pending'}): ${data.freelancerApproval.toUpperCase()}${
      data.freelancerApprovedAt ? ` — ${data.freelancerApprovedAt}` : ''
    }`,
  ];

  return lines.join('\n');
}

export function downloadFinalBriefPdf(data: FinalBriefExportData): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const maxTextWidth = pageWidth - marginX * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 50;
    }
  };

  // Header band
  doc.setFillColor(data.isFinalApproved ? 22 : 91, data.isFinalApproved ? 121 : 61, data.isFinalApproved ? 75 : 245);
  doc.roundedRect(marginX, y - 16, maxTextWidth, 74, 10, 10, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    data.isFinalApproved
      ? `BRIEFREADY  •  FINAL SCOPE APPROVED  •  VERSION v${data.scopeVersion}`
      : `BRIEFREADY  •  DRAFT BRIEF  •  VERSION v${data.scopeVersion}`,
    marginX + 18,
    y + 4
  );

  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(data.projectName, maxTextWidth - 36);
  doc.text(titleLines[0] || data.projectName, marginX + 18, y + 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Domain: ${data.domain} (${data.websiteCategoryLabel})   •   Deadline: ${data.deadline || 'To be confirmed'}`,
    marginX + 18,
    y + 46
  );

  y += 80;

  const addSection = (title: string, bodyLines: string[], accentRgb: [number, number, number] = [75, 46, 138]) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.text(title.toUpperCase(), marginX, y);
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(29, 27, 42);

    const safeLines = bodyLines.length > 0 ? bodyLines : ['Not specified.'];
    for (const rawLine of safeLines) {
      const wrapped = doc.splitTextToSize(rawLine, maxTextWidth);
      for (const line of wrapped) {
        ensureSpace(15);
        doc.text(line, marginX, y);
        y += 13.5;
      }
      y += 2;
    }
    y += 12;
  };

  addSection('Original Client Request', [data.originalRequest.trim() || 'No original request saved yet.']);

  addSection(
    'Confirmed Requirements',
    data.confirmedRequirements.length > 0
      ? data.confirmedRequirements.map((r) => `• ${r}`)
      : ['• No requirements confirmed yet.'],
    [22, 90, 56]
  );

  addSection(
    'Features & Functionality',
    data.featuresAndFunctionality.length > 0
      ? data.featuresAndFunctionality.map((f) => `• ${f}`)
      : ['• Not specified yet.'],
    [18, 79, 122]
  );

  addSection('Design Preferences', [data.designPreferences.trim() || 'Not specified yet.']);
  addSection('Content & Resources', [data.contentAndResources.trim() || 'Not specified yet.']);
  addSection(
    'Excluded / Out of Scope',
    [data.excludedFeatures.trim() || 'None specified.'],
    [143, 53, 32]
  );

  addSection(
    'Unresolved Items & Open Conflicts',
    data.unresolvedItems.length > 0
      ? data.unresolvedItems.map((u) => `• ${u}`)
      : ['• None — all items clarified and resolved.'],
    data.unresolvedItems.length > 0 ? [180, 83, 9] : [22, 90, 56]
  );

  // Mutual Approval Sign-off Box
  ensureSpace(92);
  doc.setFillColor(255, 249, 242);
  doc.setDrawColor(207, 192, 248);
  doc.roundedRect(marginX, y, maxTextWidth, 72, 8, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(75, 46, 138);
  doc.text('MUTUAL APPROVAL SIGN-OFF', marginX + 14, y + 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(29, 27, 42);
  doc.text(
    `Client (${data.clientName || 'Not joined'}): ${data.clientApproval.toUpperCase()}${
      data.clientApprovedAt ? `  •  ${data.clientApprovedAt}` : ''
    }`,
    marginX + 14,
    y + 40
  );
  doc.text(
    `Freelancer (${data.freelancerName || 'Not joined'}): ${data.freelancerApproval.toUpperCase()}${
      data.freelancerApprovedAt ? `  •  ${data.freelancerApprovedAt}` : ''
    }`,
    marginX + 14,
    y + 57
  );

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 140);
    doc.text(
      `Generated by BriefReady on ${new Date().toLocaleDateString()}   •   Page ${i} of ${totalPages}`,
      marginX,
      pageHeight - 24
    );
  }

  const slug = data.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  doc.save(`${slug || 'briefready'}-scope-v${data.scopeVersion}.pdf`);
}
