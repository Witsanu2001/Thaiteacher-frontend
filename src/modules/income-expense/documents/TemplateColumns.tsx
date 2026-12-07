import {Children,Fragment,isValidElement,cloneElement,type ReactNode} from "react";
function flatten(children:ReactNode,prefix="root"):ReactNode[]{return Children.toArray(children).flatMap((child,index)=>{
 const key=`${prefix}:${isValidElement(child)?child.key??index:index}`;
 return isValidElement<{children?:ReactNode}>(child)&&child.type===Fragment?flatten(child.props.children,key):[isValidElement(child)?cloneElement(child,{key}):child];
});}
export default function TemplateColumns({active,children}:{active:boolean;children:ReactNode}){
 if(!active)return <div className="space-y-3 p-4">{children}</div>;
 const items=flatten(children),isCanvas=(node:ReactNode)=>isValidElement<{className?:string}>(node)&&node.props.className?.includes("cashbook-template-canvas");
 return <div className="cashbook-template-layout p-2 sm:p-3">{items.filter(isCanvas)}<aside aria-label="เมนูจัดการเทมเพลต" className="cashbook-template-controls space-y-3">{items.filter(node=>!isCanvas(node))}</aside></div>;
}
