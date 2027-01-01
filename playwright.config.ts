import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: { baseURL: 'http://127.0.0.1:4187' },
  projects: [
    { name: 'chromium-mobile', testMatch: ['**/phase3.spec.ts', '**/phase4.spec.ts', '**/lobby.spec.ts', '**/lobby-motion.spec.ts', '**/aethra.spec.ts', '**/aethra-flow.spec.ts', '**/aethra-motion-visual.spec.ts', '**/aethra-battle-visual.spec.ts', '**/aethra-result.spec.ts', '**/aethra-deck-visual.spec.ts', '**/aethra-shell-visual.spec.ts', '**/aethra-touch.spec.ts', '**/aethra-attack-touch.spec.ts'], use: { ...devices['Pixel 7'] } },
    { name: 'webkit-iphone', testMatch: ['**/phase3.spec.ts', '**/phase4.spec.ts', '**/lobby.spec.ts', '**/lobby-motion.spec.ts', '**/aethra.spec.ts', '**/aethra-flow.spec.ts', '**/aethra-motion-visual.spec.ts', '**/aethra-battle-visual.spec.ts', '**/aethra-result.spec.ts', '**/aethra-deck-visual.spec.ts', '**/aethra-shell-visual.spec.ts', '**/aethra-touch.spec.ts', '**/aethra-attack-touch.spec.ts'], use: { ...devices['iPhone 15'] } },
    { name: 'chromium-desktop', testMatch: ['**/desktop.spec.ts', '**/lobby.spec.ts', '**/lobby-motion.spec.ts', '**/aethra.spec.ts', '**/aethra-flow.spec.ts', '**/aethra-motion-visual.spec.ts', '**/aethra-battle-visual.spec.ts', '**/aethra-result.spec.ts', '**/aethra-deck-visual.spec.ts', '**/aethra-shell-visual.spec.ts'], use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4187 --strictPort',
    url: 'http://127.0.0.1:4187',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
})
