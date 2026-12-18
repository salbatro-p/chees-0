import {writeFileSync} from 'node:fs';
import {CATALOG} from '../src/p06-catalog.ts';
import {buildCertificate} from '../src/p06-proof.ts';
const certificates=Object.fromEntries(CATALOG.flatMap(l=>l.mode==='proof'?[[l.id,buildCertificate(l.fen,l.side,l.goal,l.plies)]]:[]));
const result={schema:1,source:'Original manually specified legal compositions, exhaustive finite proof generated from chess.js legal moves',certificates};
writeFileSync(new URL('../data/p06/certificates.json',import.meta.url),JSON.stringify(result)+'\n');
console.log(JSON.stringify(Object.entries(certificates).map(([id,c])=>({id,states:Object.keys(c.nodes).length,visited:c.visited,alternatives:c.nodes[c.root]?.wins.length,defenderBranches:Object.values(c.nodes).filter(n=>n.replies.length>1).length,distance:c.nodes[c.root]?.distance})),null,2));
