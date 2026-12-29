"use client";
import type { ReactNode } from "react";
import {parseWhole} from "@/lib/decision-lab/whole";
import s from "./DecisionLab.module.css";
export function NumericField({id,label,value,onChange,error}:{id:string,label:string,value:string,onChange:(value:string)=>void,error?:string}) {
 return <div className={s.field}><label htmlFor={id}>{label}</label><input id={id} value={value} inputMode="numeric" type="text" autoComplete="off" onChange={(e)=>onChange(e.target.value)} aria-invalid={error===id} aria-describedby={error===id?id+"-error":undefined}/>{error===id&&<p className={s.error} id={id+"-error"}>허용 범위의 정수를 입력하세요.</p>}</div>;
}
export class InputIssue extends Error {constructor(public field:string){super("INVALID_INPUT");}}
export function fieldInt(id:string,value:string,min=0,max?:number){try{return parseWhole(value,min,max)}catch{throw new InputIssue(id);}}
export function focusIssue(e:unknown,show:(id:string)=>void){if(e instanceof InputIssue){show(e.field);document.getElementById(e.field)?.focus();}else{show("internal");}}
export function Panel({id,title,description,sample,children}:{id:string,title:string,description:string,sample:string,children:ReactNode}) {
 return <article className={s.panel} id={id}><h3>{title}</h3><p>{description}</p><p>{sample}</p><details><summary>입력하고 비교하기</summary>{children}</details></article>;
}
