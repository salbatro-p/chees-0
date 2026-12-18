import type {ActiveSkill} from './graph.ts';
import type {Goal,Proof} from './objectives.ts';
export type Partition='diagnostic'|'practice'|'transfer';
export type Item=Readonly<{id:string;version:1;skill:ActiveSkill;partition:Partition;family:string;fen:string;goal:Goal;proof:Proof;difficulty:'basic'|'applied';reviewStatus:'machine-verified-candidate';provenance:Readonly<{kind:'seeded-legal-game'|'original-composed';seed:number;motif:string;history?:readonly string[]}>}>;
