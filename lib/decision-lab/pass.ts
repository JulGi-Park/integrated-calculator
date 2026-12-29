import { validInt } from "./whole";
function invalid(v:number,min?:number,max?:number){try{validInt(v,min,max);return false;}catch{return true;}}
type Pass={price:number;visits:number[];start:number;end:number;capacity:number;dropFee:number;horizon:number};
export function comparePass({price,visits,start,end,capacity,dropFee,horizon}:Pass){
 if(invalid(price)||invalid(dropFee)||invalid(horizon,1,366)||invalid(start,1,horizon)||invalid(end,start,horizon)||invalid(capacity,1,366)||!Array.isArray(visits)||visits.length>366||new Set(visits).size!==visits.length||visits.some(v=>invalid(v,1,horizon)))throw new Error("INVALID_INPUT");
 const covered:number[]=[],outsideOrExtra:number[]=[];
 for(const date of [...visits].sort((a,b)=>a-b)){if(date>=start&&date<=end&&covered.length<capacity)covered.push(date);else outsideOrExtra.push(date);}
 const passTotal=price+outsideOrExtra.length*dropFee,payEach=visits.length*dropFee;
 return {covered,outsideOrExtra,unused:capacity-covered.length,passTotal,payEach,delta:passTotal-payEach};
}