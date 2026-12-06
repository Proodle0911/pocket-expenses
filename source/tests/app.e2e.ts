import { test, expect } from '@playwright/test';

// Existing-user regression fixtures keep their own contact list.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pocket.commonPeople.v1', 'true');
    if (!localStorage.getItem('pocket.data.v1')) localStorage.setItem('pocket.data.v1', JSON.stringify({ version: 1, people: [], expenses: [] }));
  });
});

test('capture, multiple people, persistence, rename snapshots, edit and delete', async ({ page }) => {
  await page.goto('/#amount=1250.50');
  await expect(page.getByLabel('Amount paid')).toHaveValue('1250.50');
  await expect(page).toHaveURL('http://127.0.0.1:4173/');
  await page.getByRole('navigation').getByRole('button', { name: 'People', exact: true }).click();
  for (const name of ['Asha', 'Ravi']) { await page.getByLabel('Add a saved name').fill(name); await page.getByRole('button', { name: 'Add person', exact: true }).click(); }
  await page.getByRole('button', { name: 'New expense', exact: false }).click();
  await page.getByLabel(/What was this payment/).fill('Dinner');
  await page.getByRole('button', { name: 'Asha', exact: true }).click();
  await page.getByRole('button', { name: 'Ravi', exact: true }).click();
  await expect(page.getByRole('button', { name: /Asha/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Save expense' }).click();
  await expect(page.locator('article')).toContainText('₹1,250.50');
  await expect(page.locator('article')).toContainText('Asha, Ravi');
  await page.reload(); await page.getByRole('button', { name: /History/ }).click();
  await expect(page.locator('article')).toContainText('Dinner');
  await page.getByRole('navigation').getByRole('button', { name: 'People', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Asha', exact: true }).click();
  await page.getByLabel('Edit saved name').fill('Asha Sharma'); await page.getByRole('button', { name: 'Update', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Ravi', exact: true }).click();
  await page.getByRole('button', { name: /History/ }).click();
  await page.getByLabel('Search history').fill('Asha'); await expect(page.locator('article')).toContainText('Asha, Ravi');
  await page.getByRole('button', { name: 'Edit Dinner' }).click();
  await page.getByLabel(/What was this payment/).fill('Dinner out'); await page.getByLabel('Amount paid').fill('1300');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('article')).toContainText('₹1,300.00');
  await page.getByRole('button', { name: 'Delete Dinner out' }).click(); await page.getByRole('button', { name: 'Delete expense', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(0);
});

test('manual entry, validation, just me exclusivity, guest and draft capture protection', async ({ page }) => {
  await page.goto('/'); await expect(page.getByLabel('Amount paid')).toHaveValue('');
  await page.getByRole('button', { name: 'Save expense' }).click(); await expect(page.getByRole('alert')).toContainText('positive INR');
  await page.getByLabel('Amount paid').fill('850'); await page.getByRole('button', { name: 'Save expense' }).click(); await expect(page.getByRole('alert')).toContainText('what this payment');
  await page.getByLabel(/What was this payment/).fill('Coffee'); await page.getByRole('button', { name: 'Save expense' }).click(); await expect(page.getByRole('alert')).toContainText('at least one person');
  await page.getByLabel('One-time guest name').fill('Guest'); await page.getByRole('button', { name: 'Add guest', exact: true }).click();
  await page.getByRole('button', { name: 'Just me', exact: true }).click(); await expect(page.getByRole('button', { name: 'Guest ×', exact: true })).toHaveCount(0);
  await page.reload(); await expect(page.getByLabel(/What was this payment/)).toHaveValue('Coffee');
  await page.evaluate(() => { location.hash = 'amount=250'; }); await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep current draft' }).click(); await expect(page.getByLabel('Amount paid')).toHaveValue('850');
  await page.evaluate(() => { location.hash = 'amount=500'; }); await page.getByRole('button', { name: 'Replace draft' }).click();
  await expect(page.getByLabel('Amount paid')).toHaveValue('500.00'); await expect(page.getByLabel(/What was this payment/)).toHaveValue('');
  await page.getByLabel(/What was this payment/).fill('Tea'); await page.getByRole('button', { name: 'Just me', exact: true }).click(); await page.getByRole('button', { name: 'Save expense' }).click();
  await expect(page.locator('article')).toContainText('Just me');
});

test('invalid fragment, backup restore, duplicate import, invalid backup rejected', async ({ page }) => {
  await page.goto('/#amount=not-a-number'); await expect(page.getByLabel('Amount paid')).toHaveValue(''); await expect(page.locator('#app-notice')).toContainText('No valid amount');
  await page.getByLabel('Amount paid').fill('0.01'); await page.getByLabel(/What was this payment/).fill('Backup example'); await page.getByRole('button', { name: 'Just me', exact: true }).click(); await page.getByRole('button', { name: 'Save expense' }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Backup', exact: true }).click();
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download JSON' }).click();
  const file = await download; const path = await file.path();
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.getByRole('navigation').getByRole('button', { name: 'Backup', exact: true }).click();
  await page.getByLabel('Choose JSON backup').setInputFiles(path!); await page.getByRole('button', { name: 'Merge backup' }).click(); await expect(page.locator('#app-notice')).toContainText('Imported 1');
  await page.getByLabel('Choose JSON backup').setInputFiles(path!); await page.getByRole('button', { name: 'Merge backup' }).click(); await expect(page.locator('#app-notice')).toContainText('Imported 0');
  await page.getByLabel('Choose JSON backup').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1,"expenses": [123],"people":[]}') }); await expect(page.getByRole('alert')).toContainText('invalid expense');
  await page.getByRole('button', { name: /History/ }).click(); await expect(page.locator('article')).toHaveCount(1);
});

for (const width of [320, 375, 390, 430]) test(`iPhone-width layout ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); await page.goto('/#amount=1250.50');
  await expect(page.getByRole('button', { name: 'Save expense' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const tab of [/People/, /History/, /Backup/]) { await page.getByRole('navigation').getByRole('button', { name: tab }).click(); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
});

test('representative mobile and desktop screenshots', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pocket.data.v1', JSON.stringify({ version: 1, people: [{ id: 'asha', name: 'Asha' }, { id: 'ravi', name: 'Ravi' }], expenses: [] })));
  await page.goto('/#amount=1250.50');
  await page.getByLabel(/What was this payment/).fill('Dinner');
  await page.getByRole('button', { name: 'Asha', exact: true }).click();
  await page.getByRole('button', { name: 'Ravi', exact: true }).click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: 'preview-mobile.png', fullPage: true, scale: 'css' });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: 'preview-desktop.png', fullPage: true, scale: 'css' });
});

test('ten saved names, guest saved without a slot, and participant selection clears Just me', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', { name: 'People' }).click();
  for (let i = 1; i <= 10; i++) { await page.getByLabel('Add a saved name').fill(`Friend ${i}`); await page.getByRole('button', { name: 'Add person', exact: true }).click(); }
  await expect(page.getByRole('button', { name: 'Add person', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'New expense', exact: true }).click();
  await page.getByLabel('Amount paid').fill('1,00,000.50'); await page.getByLabel(/What was this payment/).fill('Trip');
  await page.getByRole('button', { name: 'Just me', exact: true }).click();
  await page.getByRole('button', { name: 'Friend 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Just me', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.getByLabel('One-time guest name').fill('One-time visitor'); await page.getByRole('button', { name: 'Add guest', exact: true }).click();
  await page.getByRole('button', { name: 'Save expense' }).click(); await expect(page.locator('article')).toContainText('Friend 1, One-time visitor');
  await page.getByRole('navigation').getByRole('button', { name: 'People' }).click(); await expect(page.locator('.people-list li')).toHaveCount(10);
});
