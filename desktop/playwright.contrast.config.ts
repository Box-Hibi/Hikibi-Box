import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base,testMatch:'contrast.spec.ts',outputDir:'test-results/contrast',
 use:{...base.use,baseURL:'http://127.0.0.1:1423'},
 webServer:{command:'npm run dev -- --port 1423',url:'http://127.0.0.1:1423',reuseExistingServer:false}});
