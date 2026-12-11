import type {z} from 'zod';
import type {State,CompileResult,Published,Answer} from './schemas';
// Compiler-to-server boundary (never imported into UI). Implement in lib/compiler/index.ts.
export type EvidenceMatch = {start:number;end:number;quote:string;mode:'exact'|'normalized'};
export interface CompilerPort {
 matchEvidence(sourceText:string,claimedQuote:string):EvidenceMatch[];
 deriveTests(jobId:string,state:State):State;
 compile(jobId:string,state:State):CompileResult;
 applyReviewedResponse(jobId:string,state:State,questions:Published[],answers:z.infer<typeof Answer>[],responseId:string,recorderId:string,recordedAt:string,newSourceIds:Record<string,string>):{state:State;applicationResults:{questionId:string;outcome:'applied'|'unresolved_unknown'|'needs_manual_review'}[]};
}
// newSourceIds keyed by questionId. Server assigns one UUID for each reviewed Q/A source.
// When previewing, use transient IDs/timestamps; never commit preview outputs as accepted data.
