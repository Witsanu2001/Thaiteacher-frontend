import type { FinanceFormItem as Item } from './types';
export const copy = (a: readonly Item[]): Item[] => a.map(r=>({...r}));
export function parent(a: readonly Item[], i: number): number { if(!a[i].level)return -1; let j=i-1; while(j>=0 && a[j].level>=a[i].level)j--; return j; }
export function end(a: readonly Item[],i:number){let j=i+1;while(j<a.length&&a[j].level>a[i].level)j++;return j;}
export function validate(a: readonly Item[]): string|undefined { if(!a.length||a.length>300)return "ต้องมีรายการ 1–300 รายการ"; const ids=new Set<string>(); for(let i=0;i<a.length;i++){const r=a[i];if(!r.id||ids.has(r.id))return 'รหัสรายการซ้ำหรือไม่ถูกต้อง';ids.add(r.id);if(r.name.trim().length>250)return 'ชื่อรายการยาวเกิน 250 ตัวอักษร';if(!r.name.trim())return 'กรุณากรอกชื่อทุกรายการ';if(![0,1,2].includes(r.level))return 'รองรับ 3 ระดับเท่านั้น';if(r.level){const p=parent(a,i);if(p<0||a[p].level!==r.level-1||!a[p].isGroup)return `รายการ ${r.name} ต้องอยู่ใต้หัวข้อจัดกลุ่ม`;}} }
export function changeLevel(a:readonly Item[],i:number,level:Item['level']){const b=copy(a),delta=level-a[i].level;for(let j=i;j<end(a,i);j++)b[j].level=(b[j].level+delta) as Item['level'];return b;}
export function siblings(a:readonly Item[],i:number){return a.map((_,j)=>j).filter(j=>a[j].level===a[i].level&&parent(a,j)===parent(a,i));}
export function move(a:readonly Item[],i:number,d:-1|1){const s=siblings(a,i),target=s[s.indexOf(i)+d];if(target===undefined)return copy(a);const b=copy(a),block=b.splice(i,end(a,i)-i);b.splice(d<0?target:end(a,target)-block.length,0,...block);return b;}
