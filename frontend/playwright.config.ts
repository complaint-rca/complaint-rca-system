import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: 'tests',
    workers: 1,
    timeout: 60000,
    expect: { timeout: 8000 },
    use: {
        baseURL: process.env.TEST_URL || 'http://localhost:3000',
        channel: process.env.TEST_BROWSER,
        launchOptions: { args: ['--host-resolver-rules=MAP localhost 127.0.0.1'] },
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
});
