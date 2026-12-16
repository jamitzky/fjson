import {initSqlJs,sqliteWasmBase64} from './vendor/sqljs.mjs';
import {validateSqlitePolicy,runSqliteQuery,sqliteWorkerMain} from './sqlite-resource.mjs';
sqliteWorkerMain(initSqlJs,sqliteWasmBase64);
