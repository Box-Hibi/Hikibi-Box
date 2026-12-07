import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'production.spec.ts',outputDir:'test-results/production',
 use:{...base.use,baseURL:'http://127.0.0.1:1422'},
 webServer:{command:'npm run build && npm run preview -- --host 127.0.0.1 --port 1422',url:'http://127.0.0.1:1422',reuseExistingServer:false,timeout:120000}});
