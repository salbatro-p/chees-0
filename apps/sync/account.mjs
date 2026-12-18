import {openStore} from './store.mjs';
const store=openStore(process.env.ATELIER_SYNC_DB??'.local-sync/atelier.sqlite');
try{const {code}=store.create();process.stdout.write(code+'\n');process.stderr.write('Save the pairing code securely. It is not stored by the server and is required to decrypt your sync data.\n')}finally{store.close()}
