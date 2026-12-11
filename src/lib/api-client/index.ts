import { ROUTES, CONTRACT_VERSION, ERROR_STATUS, SUCCESS_STATUS, type Operation } from '../contracts/protocol';
import { RequestSchemas, ResultSchemas, envelope, type RequestFor, type ResultFor } from '../contracts/schemas';
export class ApiError extends Error {
  constructor(public code:string, message:string, public status:number, public details:unknown = null) {super(message);}
}
// Single frontend transport. Backend returns precisely the same envelope. No direct DB reads/writes.
export async function request<K extends Operation>(operation:K, params:{id?:string;token?:string}, body:RequestFor<K>):Promise<ResultFor<K>> {
  const [method, pattern] = ROUTES[operation];
  const path = pattern.replace(/\{(id|token)\}/g,(_,name:'id'|'token')=>{
    const value=params[name]; if(!value) throw new Error(`Missing ${name}`); return encodeURIComponent(value);
  });
  const input=RequestSchemas[operation].parse(body);
  const res=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:{'X-BriefReady-Contract':CONTRACT_VERSION,...(method==='GET'?{}:{'Content-Type':'application/json'})},...(method==='GET'?{}:{body:JSON.stringify(input)})});
  let raw:unknown;
  try {raw=await res.json();} catch {
    // HTML 404 pages, proxies and crashed routes land here. This is not evidence of a contract mismatch.
    throw new ApiError('ROUTE_UNAVAILABLE',`The server did not return JSON (HTTP ${res.status}). The API route may be missing or temporarily unavailable.`,res.status);
  }
  const parsed=envelope(ResultSchemas[operation]).safeParse(raw);
  if(!parsed.success) {
    const obj=(raw!==null&&typeof raw==='object')?(raw as Record<string,unknown>):null;
    if(!obj||typeof obj.ok!=='boolean') throw new ApiError('ROUTE_UNAVAILABLE',`The server replied with something that is not a BriefReady response (HTTP ${res.status}). The API route may be missing or unavailable.`,res.status);
    if(typeof obj.contractVersion==='string'&&obj.contractVersion!==CONTRACT_VERSION) throw new ApiError('PROTOCOL_ERROR',`Contract version mismatch: server ${obj.contractVersion}, client ${CONTRACT_VERSION}.`,res.status);
    throw new ApiError('PROTOCOL_ERROR','Response does not match the frozen contract',res.status,parsed.error.issues);
  }
  if(!parsed.data.ok){const e=parsed.data.error;if(ERROR_STATUS[e.code]!==res.status) throw new ApiError('PROTOCOL_ERROR','HTTP status mismatch',res.status);throw new ApiError(e.code,e.message,res.status,e);}
  if(!res.ok||res.status!==SUCCESS_STATUS[operation]) throw new ApiError('PROTOCOL_ERROR','Unexpected HTTP error',res.status);
  return parsed.data.data as ResultFor<K>;
}
