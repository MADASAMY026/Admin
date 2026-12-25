import { Platform } from 'react-native';
import { DomainHeadStats, UnifiedTask } from '../types';
import { formatFullTime } from './formatters';

export interface OverviewDepartmentSummary {
  id: string;
  name: string;
  staffName: string;
  tasks: UnifiedTask[];
  stats: DomainHeadStats;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDomainHeadReportHtml(
  globalStats: DomainHeadStats,
  departments: OverviewDepartmentSummary[],
): string {
  const generatedAt = new Date().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const deptRows = departments
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.name)}</strong></td>
        <td>${escapeHtml(d.staffName)}</td>
        <td>${d.stats.total}</td>
        <td style="color:#0a8754;font-weight:700;">${d.stats.verified}</td>
        <td style="color:#c26a0a;font-weight:700;">${d.stats.notVerified}</td>
        <td><strong>${d.stats.pct}%</strong></td>
      </tr>
    `,
    )
    .join('');

  const allSubmitted = departments.flatMap((d) => d.tasks);
  const taskRows =
    allSubmitted.length === 0
      ? `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:16px;">No completed tasks submitted for verification yet.</td></tr>`
      : allSubmitted
          .map(
            (t) => `
          <tr>
            <td>${escapeHtml(t.departmentName)}</td>
            <td>${escapeHtml(t.staffName)}</td>
            <td><strong>${escapeHtml(t.title)}</strong><div style="font-size:11px;color:#64748b;">${escapeHtml(t.sectionTitle)}</div></td>
            <td>${escapeHtml(formatFullTime(t.completedAt))}</td>
            <td>
              <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;${
                t.verified
                  ? 'background:#e8f8f0;color:#0a8754;border:1px solid #a7e3c6;'
                  : 'background:#fff5e6;color:#c26a0a;border:1px solid #f7d9a8;'
              }">
                ${t.verified ? 'Verified' : 'Pending Verification'}
              </span>
            </td>
            <td>${t.verified ? escapeHtml(formatFullTime(t.verifiedAt)) : '—'}</td>
          </tr>
        `,
          )
          .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Domain Head Verification Report</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 28px;
      font-size: 13px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 3px solid #7b0323;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .title { font-size: 22px; font-weight: 800; color: #7b0323; margin: 0; }
    .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 22px;
    }
    .kpi {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px;
      background: #f8fafc;
    }
    .kpi-label { font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; }
    .kpi-val { font-size: 22px; font-weight: 800; margin-top: 4px; color: #0f172a; }
    h2 { font-size: 15px; font-weight: 800; margin: 20px 0 8px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th, td {
      border: 1px solid #e2e8f0;
      padding: 8px 10px;
      text-align: left;
      vertical-align: top;
    }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #475569; }
    @media print {
      body { margin: 12px; }
      .kpi { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">Domain Head — Verification Overview Report</h1>
      <div class="sub">Admin Verification Portal &bull; Generated ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Total Verifications</div>
      <div class="kpi-val">${globalStats.total}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Verified</div>
      <div class="kpi-val" style="color:#0a8754;">${globalStats.verified}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Not Verified</div>
      <div class="kpi-val" style="color:#c26a0a;">${globalStats.notVerified}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Completion Rate</div>
      <div class="kpi-val" style="color:#7b0323;">${globalStats.pct}%</div>
    </div>
  </div>

  <h2>Department Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Department</th>
        <th>Staff Member</th>
        <th>Submitted</th>
        <th>Verified</th>
        <th>Pending</th>
        <th>Progress</th>
      </tr>
    </thead>
    <tbody>${deptRows}</tbody>
  </table>

  <h2>Submitted Tasks (${allSubmitted.length})</h2>
  <table>
    <thead>
      <tr>
        <th>Department</th>
        <th>Staff</th>
        <th>Task</th>
        <th>Completed At</th>
        <th>Status</th>
        <th>Verified At</th>
      </tr>
    </thead>
    <tbody>${taskRows}</tbody>
  </table>
</body>
</html>`;
}

export function exportDomainHeadOverviewPdf(
  globalStats: DomainHeadStats,
  departments: OverviewDepartmentSummary[],
): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return false;
  }

  const html = buildDomainHeadReportHtml(globalStats, departments);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    }
  }, 150);

  return true;
}
