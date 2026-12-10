import type JSZip from 'jszip';
import type {SchoolProject} from './projectModel';
export type ActivityPhoto={slot?:number;id:string;src:string;caption:string;width:number;height:number};
export const PHOTO_LIMIT=6;
export type ActivityPhotoLayout={count:number;columns:number};
export const centeredPhotoCell=(index:number,count:number,columns:number,gap:string)=>columns>1&&count%columns===1&&index===count-1?{gridColumn:"1 / -1",justifySelf:"center" as const,width:`calc((100% - ${columns-1} * ${gap}) / ${columns})`}:undefined;
export const photoColumn=(index:number,count:number,columns:number)=>columns>1&&count%columns===1&&index===count-1?(columns-1)/2:index%columns;

export function photoLayout(value?:ActivityPhotoLayout):ActivityPhotoLayout{
 const count=value&&Number.isInteger(value.count)?Math.max(1,Math.min(6,value.count)):6;
 const columns=value&&Number.isInteger(value.columns)?Math.max(1,Math.min(3,count,value.columns)):2;
 return {count,columns};
}
export async function readActivityPhoto(file:File):Promise<ActivityPhoto>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('รองรับรูป JPG, PNG และ WebP');
 if(file.size>20*1024*1024)throw new Error('รูปต้องมีขนาดไม่เกิน 20 MB');
 const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
 try{const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);const ctx=canvas.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);let src=canvas.toDataURL('image/jpeg',.8);for(const quality of [.65,.5,.35]){if(src.length<45000)break;src=canvas.toDataURL('image/jpeg',quality);}while(src.length>45000&&Math.max(canvas.width,canvas.height)>400){const copy=document.createElement('canvas');copy.width=Math.round(canvas.width*.8);copy.height=Math.round(canvas.height*.8);copy.getContext('2d')!.drawImage(canvas,0,0,copy.width,copy.height);canvas.width=copy.width;canvas.height=copy.height;ctx.drawImage(copy,0,0);src=canvas.toDataURL('image/jpeg',.65);}return{id:crypto.randomUUID(),src,caption:'',width:canvas.width,height:canvas.height};}finally{bitmap.close();}
}
async function photoPage(project:SchoolProject,name:string,photos:ActivityPhoto[],layout?:ActivityPhotoLayout){
 await Promise.all([document.fonts.load('16px "TH Sarabun PSK"'),document.fonts.load('bold 16px "TH Sarabun PSK"')]);
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1697;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,1697);
 const write=(value:string,x:number,y:number,size:number,bold=false,color='#102b4b')=>{ctx.fillStyle=color;ctx.font=`${bold?'bold ':''}${size}px "TH Sarabun PSK", sans-serif`;ctx.fillText(value,x,y);};
 const fit=(s:string,max:number,size:number)=>{const lines:string[]=[];let line='';ctx.font=`${size}px "TH Sarabun PSK", sans-serif`;for(const c of s){if(ctx.measureText(line+c).width>max){lines.push(line);line=c;}else line+=c;}if(line)lines.push(line);return lines;};
 ctx.save();ctx.textAlign='center';
 write('ภาพประกอบการรายงานโครงการ',600,166,56,true);
 let projectSize=30;while(fit(project.name,1080,projectSize).length>3&&projectSize>14)projectSize--;fit(project.name,1080,projectSize).forEach((s,i)=>write(s,600,211+i*34,projectSize));
 ctx.restore();
 ctx.fillStyle='#102b4b';ctx.fillRect(60,324,6,76);let nameSize=34;while(fit(name,1040,nameSize).length>2&&nameSize>14)nameSize--;fit(name,1040,nameSize).forEach((s,i)=>write(s,84,352+i*38,nameSize,true));
 const config=photoLayout(layout),cols=config.columns,rows=Math.ceil(config.count/cols),gap=24,cellW=(1080-gap*(cols-1))/cols,cellH=(1160-gap*(rows-1))/rows;
 for(const [i,p] of photos.entries()){
  const img=new Image();img.src=p.src;await img.decode();const slot=i,x=60+photoColumn(slot,config.count,cols)*(cellW+gap),y=430+Math.floor(slot/cols)*(cellH+gap),lines=p.caption.trim()?fit(p.caption.trim(),cellW,26):[],available=cellH-lines.length*30-10,scale=Math.min(cellW/img.width,available/img.height),w=img.width*scale,h=img.height*scale;
  ctx.drawImage(img,x+(cellW-w)/2,y+(available-h)/2,w,h);lines.forEach((s,j)=>write(s,x,y+available+30+j*30,26,false,'#334155'));
 }
 return canvas.toDataURL('image/jpeg',.92).split(',')[1];
}
export async function appendActivityPhotoPages(zip:JSZip,doc:XMLDocument,project:SchoolProject,groups:Record<string,ActivityPhoto[]>,layouts?:Record<string,ActivityPhotoLayout>){
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',serializer=new XMLSerializer(),parser=new DOMParser(),relPath='word/_rels/document.xml.rels';
 const rel=parser.parseFromString(await zip.file(relPath)!.async('string'),'application/xml'),types=parser.parseFromString(await zip.file('[Content_Types].xml')!.async('string'),'application/xml');
 if(!Array.from(types.documentElement.children).some(e=>e.getAttribute('Extension')==='jpg')){const e=types.createElementNS(types.documentElement.namespaceURI,'Default');e.setAttribute('Extension','jpg');e.setAttribute('ContentType','image/jpeg');types.documentElement.append(e);}
 const body=doc.getElementsByTagNameNS(ns,'body')[0],section=Array.from(body.children).find(e=>e.localName==='sectPr');let page=0;
 for(const activity of project.activities){const all=groups[activity.id];if(!all?.length)continue;const config=photoLayout(layouts?.[activity.id]),photos=[...all].sort((a,b)=>(a.slot??all.indexOf(a))-(b.slot??all.indexOf(b))).slice(0,config.count);page++;const id=`rIdActivityPhoto${page}`,file=`activity-photo-${page}.jpg`;zip.file(`word/media/${file}`,await photoPage(project,activity.name,photos,config),{base64:true});const r=rel.createElementNS(rel.documentElement.namespaceURI,'Relationship');r.setAttribute('Id',id);r.setAttribute('Type','http://schemas.openxmlformats.org/officeDocument/2006/relationships/image');r.setAttribute('Target',`media/${file}`);rel.documentElement.append(r);
 const xml=`<w:p xmlns:w="${ns}"><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="5760000" cy="8145600"/><wp:docPr id="${9000+page}" name="ภาพกิจกรรม ${page}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="${file}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="5760000" cy="8145600"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
 body.insertBefore(doc.importNode(parser.parseFromString(xml,'application/xml').documentElement,true),section||null);
 }
 zip.file(relPath,serializer.serializeToString(rel));zip.file('[Content_Types].xml',serializer.serializeToString(types));
}
