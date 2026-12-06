import { expect, test } from '@playwright/test';
test('common contacts migrate once, purpose shortcuts save, and deleted contacts stay removed', async ({ page }) => {
  await page.goto('/#amount=850');
  for (const name of ['dhairya', 'dakshin', 'swami', 'shreya', 'saanvi', 'pragatti', 'sanskar', 'pradnil', 'michelle']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  for (const purpose of ['Food', 'Travel', 'Shopping', 'Others']) {
    await page.getByRole('button', { name: purpose, exact: true }).click(); await expect(page.getByLabel(/What was this payment/)).toHaveValue(purpose);
  }
  await page.getByRole('button', { name: 'Food', exact: true }).click();
  await page.getByRole('button', { name: 'dhairya', exact: true }).click();
  await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: 'preview-personalized.png', fullPage: true, scale: 'css' });
  await page.getByRole('button', { name: 'Save expense', exact: true }).click();
  await expect(page.locator('article')).toContainText('Food');
  await page.getByRole('navigation').getByRole('button', { name: 'People', exact: true }).click();
  await page.getByRole('button', { name: 'Remove michelle', exact: true }).click(); await page.reload();
  await expect(page.getByRole('button', { name: 'michelle', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Just me', exact: true }).click(); await expect(page.getByRole('button', { name: 'Just me ✓', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
test('voice transcript fills description with no auto-save', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).SpeechRecognition = class {
      onresult: any; onend: any;
      start() { setTimeout(() => { this.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Lunch with friends' } }] }); this.onend?.(); }, 30); }
      stop() { this.onend?.(); } abort() {}
    };
  });
  await page.goto('/#amount=250'); await page.getByRole('button', { name: 'Speak description' }).click();
  await expect(page.getByLabel(/What was this payment/)).toHaveValue('Lunch with friends');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pocket.data.v1')!).expenses.length)).toBe(0);
  await page.getByRole('button', { name: 'Just me', exact: true }).click(); await page.getByRole('button', { name: 'Save expense' }).click(); await expect(page.locator('article')).toContainText('Lunch with friends');
});
test('unsupported voice and denied microphone keep manual entry usable', async ({ page }) => {
  await page.addInitScript(() => { (window as any).SpeechRecognition = undefined; (window as any).webkitSpeechRecognition = undefined; });
  await page.goto('/'); await page.getByRole('button', { name: 'Speak description' }).click();
  await expect(page.locator('#voice-help')).toContainText('keyboard'); await expect(page.getByLabel(/What was this payment/)).toBeFocused();
  await page.evaluate(() => { (window as any).SpeechRecognition = class { onerror: any; start() { setTimeout(() => this.onerror({ error: 'not-allowed' }), 10); } abort() {} }; });
  await page.getByRole('button', { name: 'Speak description' }).click(); await expect(page.locator('#voice-help')).toContainText('permission denied');
  await page.getByLabel(/What was this payment/).fill('Manual after denial'); await expect(page.getByLabel(/What was this payment/)).toHaveValue('Manual after denial');
});
