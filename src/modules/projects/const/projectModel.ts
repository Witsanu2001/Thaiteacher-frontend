export type ProjectAllocation = { id: string; category: string; budget: number; sourceLabel?: string };
export type ProjectActivity = { id: string; name: string; allocations: ProjectAllocation[] };
export type SchoolProject = {
  report?: import("./projectReport").ProjectReportDetails;
  id: string;
  fiscalYear: number;
  name: string;
  department: string;
  owner: string;
  activities: ProjectActivity[];
  version?: string;
};

export const activityBudget = (activity: ProjectActivity) => activity.allocations.reduce((total, allocation) => total + allocation.budget, 0);
export const projectBudget = (project: SchoolProject) => project.activities.reduce((total, activity) => total + activityBudget(activity), 0);
export const projectExpenseId = (projectId: string, activityId: string) => `pexp_${projectId}_${activityId}_`;
export const newId = () => crypto.randomUUID().replaceAll("-", "");

export const MAX_PROJECT_NAME_LENGTH=300;
export function projectNameError(name:string){
 if(!name.trim())return "กรอกชื่อโครงการ";
 return Array.from(name).length>MAX_PROJECT_NAME_LENGTH?`ชื่อโครงการต้องไม่เกิน ${MAX_PROJECT_NAME_LENGTH} ตัวอักษร`:"";
}
export class ProjectInputError extends Error {}
