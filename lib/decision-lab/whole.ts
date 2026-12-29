export const MAX_KRW = 1_000_000_000_000;
export function validInt(value:number, min=0, max=MAX_KRW):number {
  if (!Number.isSafeInteger(value) || value<min || value>max) throw new RangeError("INVALID_INPUT");
  return value;
}
export function parseWhole(value:string,min=0,max=MAX_KRW):number {
  if(!/^(0|[1-9][0-9]*)$/.test(value.trim()))throw new RangeError("INVALID_INPUT");
  return validInt(Number(value.trim()),min,max);
}
export const won = (value:number)=>new Intl.NumberFormat("ko-KR").format(value)+"원";
