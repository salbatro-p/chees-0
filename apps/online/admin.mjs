import { ArenaStore } from './store.mjs';
process.umask(0o077);
const [action,...args]=process.argv.slice(2),store=new ArenaStore(process.env.ARENA_DB??'.local-online/arena.sqlite');
try{
 if(action==='account'&&args.length===1)console.log(JSON.stringify(store.createAccount(args[0]),null,2));
 else if(action==='reports'&&!args.length)console.log(JSON.stringify(store.all('SELECT * FROM reports ORDER BY created DESC'),null,2));
 else if(action==='review'&&args.length===2)console.log(JSON.stringify(store.review(args[0],args[1])));
 else if(action==='void'&&args.length===2)console.log(JSON.stringify(store.voidAdjudication(args[0],args[1])));
 else{console.error('Usage: account "name" | reports | review REPORT_ID "resolution" | void MATCH_ID "reason"');process.exitCode=1}
}finally{store.close()}
