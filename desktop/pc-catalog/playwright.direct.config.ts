import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',testMatch:['direct.spec.ts'],timeout:150000,workers:1,
 use:{channel:'msedge',headless:true,baseURL:'http://127.0.0.1:1422',viewport:{width:1280,height:960},screenshot:'only-on-failure'},
 outputDir:'test-results-direct',
 webServer:{command:'npm run dev -- --port 1422',url:'http://127.0.0.1:1422',reuseExistingServer:false},
});
