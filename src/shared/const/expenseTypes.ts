export const expenseTypes=[
 {value:"compensation",label:"ค่าตอบแทน"},
 {value:"services",label:"ค่าใช้สอย"},
 {value:"materials",label:"ค่าวัสดุ"},
] as const;
export type ExpenseType=typeof expenseTypes[number]["value"];
export const expenseTypeLabel=(value?:string)=>expenseTypes.find(item=>item.value===value)?.label||"ยังไม่ระบุ";
