import { Platform, Share } from 'react-native';
import { UnifiedTask } from '../types';
import { formatFullTime } from './formatters';

function csvCell(val: string): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function getCompletionLabel(task: UnifiedTask): string {
  return task.completed ? 'Completed' : 'Not Completed';
}

function getVerificationLabel(task: UnifiedTask): string {
  if (!task.completed) return 'Not Completed';
  return task.verified ? 'Verified' : 'Pending Verification';
}

export async function exportTasksToExcel(tasks: UnifiedTask[]): Promise<boolean> {
  const headers = [
    'Department Name',
    'Staff Member',
    'Section',
    'Task Name',
    'Completion Status',
    'Verification Status',
    'Completion Date',
    'Verification Date',
  ];

  const rows = tasks.map((t) => [
    csvCell(t.departmentName),
    csvCell(t.staffName),
    csvCell(t.sectionTitle),
    csvCell(t.title),
    csvCell(getCompletionLabel(t)),
    csvCell(getVerificationLabel(t)),
    csvCell(t.completedAt ? formatFullTime(t.completedAt) : '—'),
    csvCell(t.verifiedAt ? formatFullTime(t.verifiedAt) : '—'),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join(
    '\n',
  );

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `domain-head-report-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  }

  await Share.share({
    title: 'Domain Head Task Report (CSV)',
    message: csvContent,
  });
  return true;
}

export async function exportTasksToPdf(tasks: UnifiedTask[]): Promise<boolean> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const printWin = window.open('', '_blank', 'width=960,height=720');
    if (!printWin) return false;

    const escapeHtml = (str: string) =>
      String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = tasks
      .map(
        (t) => `
        <tr>
          <td>${escapeHtml(t.departmentName)}</td>
          <td>${escapeHtml(t.staffName)}</td>
          <td>${escapeHtml(t.title)}</td>
          <td>${escapeHtml(getCompletionLabel(t))}</td>
          <td>${escapeHtml(getVerificationLabel(t))}</td>
          <td>${escapeHtml(t.completedAt ? formatFullTime(t.completedAt) : '—')}</td>
          <td>${escapeHtml(t.verifiedAt ? formatFullTime(t.verifiedAt) : '—')}</td>
        </tr>`,
      )
      .join('');

    printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Domain Head Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #0f172a; }
    h1 { color: #7b0323; margin: 0 0 4px; font-size: 20px; }
    p { color: #64748b; margin: 0 0 16px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #fdf0f2; color: #7b0323; font-weight: 700; }
    tr:nth-child(even) { background: #f8fafc; }
  </style>
</head>
<body>
  <h1>Domain Head Overview — Task & Verification Report</h1>
  <p>Generated on ${escapeHtml(new Date().toLocaleString())} • ${tasks.length} tasks</p>
  <table>
    <thead>
      <tr>
        <th>Department</th>
        <th>Staff Member</th>
        <th>Task Name</th>
        <th>Completion Status</th>
        <th>Verification Status</th>
        <th>Completion Date</th>
        <th>Verification Date</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
    printWin.document.close();
    return true;
  }

  const summaryLines = tasks
    .slice(0, 40)
    .map(
      (t) =>
        `• [${t.departmentName} - ${t.staffName}] ${t.title}: ${getVerificationLabel(t)}`,
    )
    .join('\n');

  await Share.share({
    title: 'Domain Head Task Report',
    message: `Domain Head Task Report (${tasks.length} tasks)\n\n${summaryLines}`,
  });
  return true;
}
