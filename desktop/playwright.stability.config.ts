import {defineConfig} from '@playwright/test';
import base from './playwright.config';

// Isolated server and artifacts allow focused checks without overwriting the full suite.
export default defineConfig({...base,
 testMatch:['desktop-small.spec.ts','upgrade.spec.ts','social.spec.ts','polish.spec.ts'],
 grep:/resize and restore|track changes clear|notice categories|optional iTunes art/,
 outputDir:'stability-results',
 reporter:[['list'],['json',{outputFile:'stability-results/report.json'}]],
 use:{...base.use,baseURL:'http://127.0.0.1:1423'},
 webServer:{command:'npm run dev -- --port 1423',url:'http://127.0.0.1:1423',reuseExistingServer:false},
});
