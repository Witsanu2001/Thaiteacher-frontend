import {scopedStorage} from "./scopedStorage";
export type ReportPreviewFormat="layout"|"word";
const key=(school:string)=>`school-report-preview-format:${school}`;
export function loadReportPreviewFormat(school:string):ReportPreviewFormat {
 return scopedStorage.getItem(key(school))==="word"?"word":"layout";
}
export function saveReportPreviewFormat(school:string,format:ReportPreviewFormat){
 scopedStorage.setItem(key(school),format);
}
