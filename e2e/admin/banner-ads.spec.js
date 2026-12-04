// Banner ads, the admin side (feature 1017): Platform Settings > Banner Ads (three spot switches,
// eight numbers, safeguards), the ad form's OK / NOT OK file checks, the "what runs where" board,
// the "spot is full" rule and the help page that follows the settings. Visitors see no ads yet.
// Ads are created through the admin API with made-up file facts (no real upload), and everything
// is removed and reset at the end so later specs see a clean slate.
import { test, expect } from '@playwright/test';
import { API, KEY } from '../helpers.js';

const SETTINGS = `${API}/admin/platform-settings/banner-ads`;

// A calendar day on the Sydney clock, `offset` days from today.
const day = (offset) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date());
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
};

const picture = (shape, id) => ({
  url: `https://res.cloudinary.com/demo/image/upload/sample.jpg`,
  publicId: `tagtelugudev/banner-ads/e2e-${shape}-${id}`,
  resourceType: 'image',
  format: 'jpg',
  width: shape === 'phone' ? 640 : 1456,
  height: shape === 'phone' ? 100 : 180,
  bytes: 120000,
});

// A PNG of the given size, drawn in the page and handed to a file input.
const png = async (page, width, height) => {
  const dataUrl = await page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8b0000';
    ctx.fillRect(0, 0, w, h);
    return canvas.toDataURL('image/png');
  }, [width, height]);
  return { name: `banner-${width}x${height}.png`, mimeType: 'image/png', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
};

test.describe('banner ads admin', () => {
  test.use({ storageState: 'e2e/.auth/admin.json', viewport: { width: 1440, height: 900 } });

  let business;
  const adIds = [];

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({ storageState: 'e2e/.auth/admin.json' });
    const made = await context.request.post(`${API}/admin/bannerAds/businesses`, {
      headers: KEY,
      data: { name: `E2E Sweets ${Date.now()}`, contact: { email: 'sweets-e2e@test.dev' } },
    });
    expect(made.ok()).toBeTruthy();
    business = (await made.json()).business;

    // Victoria: three ads on the Local top banner - two for 20 days, one that ends in 5 days.
    for (const [name, end] of [['E2E Ad One', 20], ['E2E Ad Two', 20], ['E2E Ad Soon', 5]]) {
      const res = await context.request.post(`${API}/admin/bannerAds/ads`, {
        headers: KEY,
        data: {
          name,
          businessId: business.businessId,
          spot: 'LOCAL_TOP',
          states: ['VIC'],
          startDate: day(-1),
          endDate: day(end),
          show: { kind: 'still', desktop: { picture: picture('desktop', name) }, phone: { picture: picture('phone', name) } },
          tap: { type: 'link', url: 'https://example.com/sweets' },
        },
      });
      expect(res.ok()).toBeTruthy();
      adIds.push((await res.json()).ad.adId);
    }
    await context.close();
  });

  test.afterAll(async ({ browser }) => {
    const context = await browser.newContext({ storageState: 'e2e/.auth/admin.json' });
    const list = await (await context.request.get(`${API}/admin/bannerAds/ads?businessId=${business.businessId}`, { headers: KEY })).json();
    for (const ad of list.ads || []) {
      await context.request.delete(`${API}/admin/bannerAds/ads/${ad.adId}`, { headers: KEY });
    }
    await context.request.delete(`${API}/admin/bannerAds/businesses/${business.businessId}`, { headers: KEY });
    await context.request.post(`${SETTINGS}/reset`, { headers: KEY, data: { confirm: true } });
    await context.request.put(SETTINGS, { headers: KEY, data: { nationalOn: false, localTopOn: false, inListOn: false } });
    await context.close();
  });

  test('Platform Settings has a Banner Ads sub page: three switches all off, eight numbers with their recommended values, and the help page follows a change', async ({ page }) => {
    await page.goto('/admin/profile/settings');
    await expect(page.getByRole('heading', { name: 'Platform Settings' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('switch', { name: 'Show Deals' })).toBeVisible(); // General is unchanged

    await page.getByRole('navigation', { name: 'Platform settings pages' }).getByRole('link', { name: 'Banner Ads' }).click();
    await expect(page.getByRole('heading', { name: 'Banner Ads settings' })).toBeVisible({ timeout: 20_000 });
    for (const name of ['National strip', 'Local top banner', 'In-list box']) {
      await expect(page.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'false');
    }
    const seconds = page.getByLabel('Seconds each ad stays on screen');
    await expect(seconds).toHaveValue('5');
    await expect(page.getByLabel('Local places per state, per spot')).toHaveValue('3');
    await expect(page.getByLabel('Picture weight limit')).toHaveValue('5');
    await expect(page.getByLabel('Tapped video weight limit')).toHaveValue('40');
    await expect(page.getByText('Recommended: 5 seconds. Allowed: 3 to 15.')).toBeVisible();

    // More seconds takes nothing from the booked ads, so it saves without a question.
    await seconds.fill('8');
    await page.getByRole('button', { name: 'Save numbers' }).click();
    await expect(page.getByRole('status')).toContainText('Saved.');
    await expect(page.getByText('Now set to 8.')).toBeVisible();

    await page.goto('/admin/profile/banner-ads/help');
    await expect(page.getByText('Each ad stays for 8 seconds')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Seconds each ad stays on screen is 8 (recommended 5)')).toBeVisible();

    // Fewer seconds gives the three booked ads less: the page asks first. Saying no changes nothing.
    await page.goto('/admin/profile/settings/banner-ads');
    await expect(seconds).toHaveValue('8', { timeout: 20_000 });
    await seconds.fill('4');
    await page.getByRole('button', { name: 'Save numbers' }).click();
    await expect(page.getByText('3 booked ads will stay on screen for 4 seconds each turn instead of 8.')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('status')).toContainText('Nothing was changed.');

    // Victoria has three ads booked, so two places is refused outright.
    await page.reload();
    await expect(seconds).toHaveValue('8', { timeout: 20_000 });
    await page.getByLabel('Local places per state, per spot').fill('2');
    await page.getByRole('button', { name: 'Save numbers' }).click();
    await expect(page.getByRole('status')).toContainText('Cannot reduce to 2 places. Victoria has 3 ads booked on Local top banner');

    // Reset puts the numbers back.
    await page.reload();
    // Two questions: "put the numbers back?" and, because 8 seconds drops to 5, "are you sure?".
    // All questions use the site's own confirm box, never the browser's pop-up.
    page.on('dialog', () => { throw new Error('a browser pop-up appeared'); });
    await page.getByRole('button', { name: 'Reset to recommended' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page.getByText('3 booked ads will stay on screen for 5 seconds each turn instead of 8.')).toBeVisible();
    await page.getByRole('button', { name: 'Yes, save' }).click();
    await expect(page.getByRole('status')).toContainText('back to their recommended values');
    await expect(seconds).toHaveValue('5');
  });

  test('the board shows what runs where and what ends soon; the fourth ad for a full state is refused when booking again', async ({ page }) => {
    await page.goto('/admin/profile/banner-ads');
    const victoria = page.getByTestId('board-LOCAL_TOP-VIC');
    await expect(victoria).toContainText('3 of 3 taken', { timeout: 20_000 });
    await expect(victoria).toContainText('Full');
    await expect(victoria).toContainText(business.name);
    await expect(page.getByTestId('board-LOCAL_TOP-NSW')).toContainText('0 of 3 taken');
    await expect(page.getByTestId('board-NATIONAL-AU')).toContainText('0 of 3 taken');
    await expect(page.getByTestId('board-LOCAL_TOP')).toContainText('Switched off - visitors see nothing');

    const soon = page.getByTestId('ending-soon');
    await expect(soon).toContainText('E2E Ad Soon');
    await expect(soon).toContainText('in 5 days');
    await expect(soon).not.toContainText('E2E Ad One');

    // Book again copies everything but the dates; the same dates have no free place in Victoria.
    await soon.getByRole('link', { name: 'Book again' }).click();
    await expect(page.getByRole('heading', { name: 'Book again' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByLabel('Ad name')).toHaveValue('E2E Ad Soon');
    await expect(page.getByLabel('Start date')).toHaveValue('');
    await expect(page.getByRole('checkbox', { name: 'Victoria' })).toBeChecked();
    await expect(page.getByTestId('preview-desktop')).toBeVisible();
    await page.getByLabel('Start date').fill(day(0));
    await page.getByLabel('End date').fill(day(3));
    await page.getByRole('button', { name: 'Save ad' }).click();
    await expect(page.getByTestId('ad-form-errors')).toContainText('Victoria is full on Local top banner for those dates: 3 of 3 places are taken');

    // After the last of the three has ended there is room, and the copy is saved.
    await page.getByLabel('Start date').fill(day(21));
    await page.getByLabel('End date').fill(day(30));
    await page.getByRole('button', { name: 'Save ad' }).click();
    await expect(page.getByRole('heading', { name: 'All ads' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tab', { name: /Upcoming/ }).click();
    await expect(page.getByText('E2E Ad Soon')).toHaveCount(1);
  });

  test('the ad form checks a picked file on the spot: a wrong-shaped picture is NOT OK and the ad cannot be saved', async ({ page }) => {
    await page.goto('/admin/profile/banner-ads/create');
    await expect(page.getByRole('heading', { name: 'New ad' })).toBeVisible({ timeout: 20_000 });
    await page.getByLabel('Business').selectOption({ label: business.name });
    await page.getByLabel('Ad name').fill('E2E wrong shape');
    await page.getByRole('radio', { name: /Local top banner/ }).check();
    await page.getByRole('checkbox', { name: 'New South Wales' }).check();
    await page.getByLabel('Start date').fill(day(1));
    await page.getByLabel('End date').fill(day(10));

    // The strip spots ask for a desktop file and a phone file; no view or tap limit anywhere.
    const desktop = page.getByTestId('file-desktop.picture');
    await expect(desktop).toContainText('1456 x 180 pixels, JPG, PNG, WEBP, up to 5 MB');
    await expect(page.getByTestId('file-phone.picture')).toContainText('640 x 100 pixels');
    await expect(page.getByText(/max(imum)? (impressions|clicks)/i)).toHaveCount(0);

    await desktop.locator('input[type="file"]').setInputFiles(await png(page, 1024, 1024));
    await expect(desktop).toContainText('1024 x 1024');
    await expect(desktop).toContainText('NOT OK - wrong shape - make it 1456 x 180');
    await expect(desktop).toContainText('This file cannot be used. Replace it to save the ad.');
    await expect(page.getByText('A file is NOT OK - replace it to save.')).toBeVisible();

    await page.getByRole('button', { name: 'Save ad' }).click();
    await expect(page.getByTestId('ad-form-errors')).toContainText('A file is NOT OK. Replace it, then save.');
    await expect(page).toHaveURL(/banner-ads\/create/);

    // The in-list box asks for one box picture instead; the six tap actions are offered, one at a time.
    await page.getByRole('radio', { name: /In-list box/ }).check();
    await expect(page.getByTestId('file-box.picture')).toContainText('600 x 500 pixels');
    await expect(page.getByTestId('file-desktop.picture')).toHaveCount(0);
    for (const name of ['Nothing', 'Open a link', 'Open a menu or flyer', 'Play a video', 'Call a number', 'Open WhatsApp']) {
      await expect(page.getByRole('radio', { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    await page.getByRole('radio', { name: /^Play a video/ }).check();
    await expect(page.getByTestId('file-tap.video')).toContainText('MP4, 60 seconds or less, up to 40 MB');
    await page.getByRole('radio', { name: /^A moving banner/ }).check();
    await expect(page.getByTestId('file-box.video')).toContainText('MP4 with no sound, 5 seconds or less, up to 5 MB');

    // The form is half filled: going to another page asks first, in the site's own box.
    const pages = page.getByRole('navigation', { name: 'Banner ads pages' });
    await pages.getByRole('link', { name: 'All ads' }).click();
    await expect(page.getByText('Leave without saving?')).toBeVisible();
    await page.getByRole('button', { name: 'Stay' }).click();
    await expect(page).toHaveURL(/banner-ads\/create/);
    await expect(page.getByLabel('Ad name')).toHaveValue('E2E wrong shape'); // nothing was lost
    await pages.getByRole('link', { name: 'All ads' }).click();
    await page.getByRole('button', { name: 'Leave' }).click();
    await expect(page.getByRole('heading', { name: 'All ads' })).toBeVisible({ timeout: 20_000 });

    // An untouched form lets you go without a question, and Cancel never asks.
    await page.goto('/admin/profile/banner-ads/create');
    await expect(page.getByLabel('Ad name')).toBeVisible({ timeout: 20_000 });
    await page.getByLabel('Ad name').fill('E2E cancelled');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: 'All ads' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('E2E cancelled')).toHaveCount(0);
  });

  test('the help page explains the spots, sizes and limits from the live settings, and the old Spots page is gone', async ({ page }) => {
    await page.goto('/admin/profile/banner-ads/help');
    await expect(page.getByRole('heading', { name: 'Banner ads - help and information' })).toBeVisible({ timeout: 20_000 });
    for (const title of ['1. The three spots', '5. What happens when an ad is tapped', '6. Sizes and file limits', '7. Artwork tips', '8. Making an ad in Canva', '11. Settings and safeguards']) {
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
    }
    await expect(page.getByText('Each ad stays for 5 seconds')).toBeVisible();
    await expect(page.getByRole('cell', { name: '1456 x 180' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy for an advertiser' })).toHaveCount(3);

    const gone = await page.goto('/admin/profile/banner-ads/placements');
    expect(gone.status()).toBe(404);
  });
});
