import {validInt} from "./whole";
export type Range=[number,number];
export type Price=Range|null;
type Result= {status:"UNRANKED";knownMin:Range;unknown:[boolean,boolean];unknownRows:{row:number;side:"A"|"B"}[]}|{status:"A_ALWAYS_LOWER"|"B_ALWAYS_LOWER"|"TIE"|"OVERLAP";a:Range;b:Range;difference:Range};
export function compareQuotes(rows:[Price,Price][]):Result{
 if(rows.length<1||rows.length>30)throw new RangeError("INVALID_INPUT");
 const a:Range=[0,0], b:Range=[0,0],unknown:[boolean,boolean]=[false,false],unknownRows:{row:number;side:"A"|"B"}[]=[];
 rows.forEach((row,idx)=>{if(row.length!==2)throw new RangeError("INVALID_INPUT");
 for(let i=0;i<2;i++){const p=row[i];if(p===null){unknown[i]=true;unknownRows.push({row:idx,side:i===0?"A":"B"});continue}
 if(!Array.isArray(p)||p.length!==2)throw new RangeError("INVALID_INPUT");validInt(p[0]);validInt(p[1],p[0]);const sum=i===0?a:b;sum[0]+=p[0];sum[1]+=p[1];}
 });
 if(unknown.some(Boolean))return {status:"UNRANKED",knownMin:[a[0],b[0]],unknown,unknownRows};
 return {status:a[1]<b[0]?"A_ALWAYS_LOWER":b[1]<a[0]?"B_ALWAYS_LOWER":a[0]===a[1]&&b[0]===b[1]&&a[0]===b[0]?"TIE":"OVERLAP", a,b,difference:[a[0]-b[1],a[1]-b[0]]};
}
