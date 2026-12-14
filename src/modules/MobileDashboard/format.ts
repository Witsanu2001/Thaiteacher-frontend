export const money = (value: number) => new Intl.NumberFormat('en-US', {minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
export function thaiDate(date:string) {const [y,m,d]=date.split('-').map(Number); return y&&m&&d ? `${d}/${m}/${y+543}` : date;}
