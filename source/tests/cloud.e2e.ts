import { expect, test } from '@playwright/test';
const uid = '11111111-1111-4111-8111-111111111111';
const cloudUrl = 'https://pocket-test.supabase.co';
async function connect(page: import('@playwright/test').Page) {
  await page.goto('/'); await page.getByRole('button', { name: 'Cloud settings', exact: true }).click();
  await page.getByLabel('Supabase project URL').fill(cloudUrl); await page.getByLabel('Publishable API key').fill('sb_publishable_fixture'); await page.getByRole('button', { name: 'Connect database' }).click();
  await page.getByLabel('Owner email').fill('owner@example.com'); await page.getByLabel('Password', { exact: true }).fill('fixture-password'); await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
test('cloud sign-in, automatic insert/update, restore after clearing local expenses, revision conflict', async ({ page }) => {
  let row: any = null; let conflict = false; const uploads: any[] = [];
  await page.route(`${cloudUrl}/**`, async route => {
    const request = route.request(); const path = new URL(request.url()).pathname; const method = request.method();
    let body: any;
    if (path.endsWith('/token')) body = { access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEifQ.fixture', refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: 'owner@example.com', created_at: new Date().toISOString() } };
    else if (path.endsWith('/pocket_owner')) body = [{ user_id: uid }];
    else if (path.endsWith('/pocket_data')) {
      if (method === 'GET') body = row ? [row] : [];
      else {
        const incoming = request.postDataJSON(); uploads.push(incoming);
        if (method === 'PATCH') {
          expect(new URL(request.url()).searchParams.get('revision')).toBe(`eq.${row.revision}`);
          if (conflict) { await route.fulfill({ status: 204 }); return; }
          expect(incoming.revision).toBe(row.revision + 1);
        }
        row = incoming; body = { revision: row.revision };
      }
    } else if (path.endsWith('/logout')) { await route.fulfill({ status: 204 }); return; }
    else { await route.fulfill({ status: 404, json: { message: 'Unexpected test endpoint' } }); return; }
    await route.fulfill({ status: 200, json: body });
  });
  await connect(page);
  await expect(page.locator('.cloud-summary')).toContainText('private cloud');
  await expect.poll(() => uploads.length).toBe(1);
  await page.getByRole('navigation').getByRole('button', { name: 'New expense', exact: true }).click();
  await page.getByLabel('Amount paid').fill('100'); await page.getByRole('button', { name: 'Food', exact: true }).click(); await page.getByRole('button', { name: 'Just me', exact: true }).click(); await page.getByRole('button', { name: 'Save expense' }).click();
  await expect.poll(() => row?.data?.expenses?.length).toBe(1); await expect(page.locator('.cloud-summary')).toContainText('private cloud');
  await page.evaluate(() => { localStorage.removeItem('pocket.data.v1'); localStorage.removeItem('pocket.draft.v1'); }); await page.reload();
  await page.getByRole('button', { name: 'Cloud settings', exact: true }).click(); await expect(page.getByRole('button', { name: 'Merge with this browser' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept()); await page.getByRole('button', { name: 'Replace browser with cloud', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: /History/ }).click(); await expect(page.locator('article')).toContainText('Food');
  conflict = true;
  await page.getByRole('navigation').getByRole('button', { name: 'New expense', exact: true }).click(); await page.getByLabel('Amount paid').fill('200'); await page.getByRole('button', { name: 'Travel', exact: true }).click(); await page.getByRole('button', { name: 'Just me', exact: true }).click(); await page.getByRole('button', { name: 'Save expense' }).click();
  await expect(page.locator('.cloud-summary')).toContainText('upload failed'); await expect(page.locator('article')).toHaveCount(2); expect(row.data.expenses).toHaveLength(1);
});
test('cloud rejects secret keys', async ({ page }) => {
  await page.goto('/'); await page.getByRole('button', { name: 'Cloud settings', exact: true }).click();
  await page.getByLabel('Supabase project URL').fill(cloudUrl); await page.getByLabel('Publishable API key').fill('sb_secret_do_not_use'); await page.getByRole('button', { name: 'Connect database' }).click(); await expect(page.getByRole('alert')).toContainText('must never');
});

test('unapproved owner and failed cloud fetch leave browser expenses intact', async ({ page }) => {
  let approved = false;
  await page.route(`${cloudUrl}/**`, async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/token')) await route.fulfill({ status: 200, json: { access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEifQ.fixture', refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: 'owner@example.com', created_at: new Date().toISOString() } } });
    else if (path.endsWith('/pocket_owner')) await route.fulfill({ status: 200, json: approved ? [{ user_id: uid }] : [] });
    else await route.fulfill({ status: 503, headers: { 'Retry-After': '0' }, json: { message: 'Database temporarily unavailable' } });
  });
  await page.goto('/#amount=75'); await page.getByRole('button', { name: 'Food', exact: true }).click(); await page.getByRole('button', { name: 'Just me', exact: true }).click(); await page.getByRole('button', { name: 'Save expense' }).click();
  await connect(page); await expect(page.getByRole('alert')).toContainText('not the configured Pocket owner');
  approved = true; await page.getByRole('button', { name: 'Check cloud', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('temporarily unavailable', { timeout: 20000 });
  await page.getByRole('navigation').getByRole('button', { name: /History/ }).click(); await expect(page.locator('article')).toContainText('₹75.00');
});
