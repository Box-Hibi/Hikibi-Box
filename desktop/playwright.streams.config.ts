import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({ ...base, testMatch: 'streams.spec.ts', outputDir: 'test-results/streams', timeout: 60000 });
