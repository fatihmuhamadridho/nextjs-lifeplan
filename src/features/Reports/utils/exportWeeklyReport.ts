import type { WeeklyReport } from '@core/Report/domain/report.interface';

export async function exportWeeklyReport(weeks: WeeklyReport, period: string) {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Weekly Task Report', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = [
    { header: 'Year', key: 'year', width: 12 },
    { header: 'Month / Year', key: 'month', width: 20 },
    { header: 'Start Date', key: 'start', width: 16 },
    { header: 'End Date', key: 'end', width: 16 },
    { header: 'Success', key: 'success', width: 14 },
    { header: 'Failed', key: 'failed', width: 14 },
    { header: 'Total', key: 'total', width: 14 },
    { header: 'Success Rate', key: 'rate', width: 17 },
  ];
  const groups = new Map<string, WeeklyReport>();
  for (const week of [...weeks].filter((item) => item.totalCount > 0).sort((a, b) => b.start.localeCompare(a.start))) {
    const month = week.start.slice(0, 7);
    const group = groups.get(month) ?? [];
    group.push(week);
    groups.set(month, group);
  }
  const yearRanges = new Map<string, { first: number; last: number }>();
  for (const [month, entries] of groups) {
    const year = month.slice(0, 4);
    const first = sheet.rowCount + 1;
    for (const week of entries) {
      const row = sheet.addRow({
        start: new Date(`${week.start}T00:00:00Z`),
        end: new Date(`${week.end}T00:00:00Z`),
        success: week.successCount,
        failed: week.failedCount,
        total: week.totalCount,
        rate: week.totalCount ? week.successCount / week.totalCount : 0,
      });
      row.getCell(3).numFmt = row.getCell(4).numFmt = 'dd-mm-yyyy';
      row.getCell(8).numFmt = '0.00%';
      row.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2F0D9' } }; });
    }
    const lastData = sheet.rowCount;
    sheet.getCell(first, 2).value = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
    if (lastData > first) sheet.mergeCells(first, 2, lastData, 2);
    for (const [label, formula] of [['Total', 'SUM'], ['Average', 'AVERAGE'], ['Min', 'MIN'], ['Max', 'MAX']] as const) {
      const row = sheet.addRow([null, label]);
      sheet.mergeCells(row.number, 2, row.number, 4);
      for (let col = 5; col <= 8; col++) {
        const letter = sheet.getColumn(col).letter;
        const values = entries.map((entry) => col === 5 ? entry.successCount : col === 6 ? entry.failedCount : col === 7 ? entry.totalCount : entry.successCount / entry.totalCount);
        const result = label === 'Total' && col === 8
          ? entries.reduce((sum, entry) => sum + entry.successCount, 0) / entries.reduce((sum, entry) => sum + entry.totalCount, 0)
          : label === 'Total' ? values.reduce((sum, value) => sum + value, 0)
          : label === 'Average' ? values.reduce((sum, value) => sum + value, 0) / values.length
          : label === 'Min' ? Math.min(...values) : Math.max(...values);
        row.getCell(col).value = { formula: label === 'Total' && col === 8 ? `IFERROR(E${row.number}/G${row.number},0)` : `${formula}(${letter}${first}:${letter}${lastData})`, result };
        row.getCell(col).numFmt = col === 8 ? '0.00%' : '0.##';
      }
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD2E3E7' } };
        cell.font = { bold: true };
      });
    }
    const range = yearRanges.get(year);
    yearRanges.set(year, { first: range?.first ?? first, last: sheet.rowCount });
  }
  for (const [year, range] of yearRanges) {
    sheet.getCell(range.first, 1).value = Number(year);
    if (range.first < range.last) sheet.mergeCells(range.first, 1, range.last, 1);
  }
  sheet.getRow(1).font = { bold: true };
  sheet.eachRow((row) => row.eachCell({ includeEmpty: true }, (cell) => {
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  }));
  workbook.calcProperties.fullCalcOnLoad = true;
  const bytes = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `weekly-task-report-${period.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
