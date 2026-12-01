export type PrintPageSize = {widthPt: number; heightPt: number};
export const A4_PRINT_PAGE: PrintPageSize = {widthPt: 210 * 72 / 25.4, heightPt: 297 * 72 / 25.4};

// Named pages preserve the PDF's physical page size, including mixed Word
// portrait/landscape pages. Screen viewport size must never set print geometry.
export function reportPrintGeometry(pages: PrintPageSize[]): string {
  return pages.map(({widthPt, heightPt}, index) => {
    if (![widthPt, heightPt].every(value => Number.isFinite(value) && value >= 72 && value <= 2880)) {
      throw new Error("invalid_report_print_size");
    }
    const width = Number(widthPt.toFixed(6)), height = Number(heightPt.toFixed(6));
    return `@page tt-report-${index}{size:${width}pt ${height}pt;margin:0;}
@media print{[data-report-print-root] [data-report-print-sheet="${index}"]{page:tt-report-${index};width:${width}pt!important;height:${height}pt!important;}}`;
  }).join("\n");
}
