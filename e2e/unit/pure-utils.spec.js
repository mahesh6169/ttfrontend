// Pure-function checks for small shared utilities (no page, no browser, no server).
import { test, expect } from '@playwright/test';
import { tidyUrl, tidyLinksInHtml, normaliseLinkInput, isGoogleMapsUrl, splitThreadContent, sizedPictureUrl } from '../../utils/helpers/threads/richText.js';
import { checkFile, allOk, requirementText, niceDay } from '../../utils/bannerAds/adFiles.js';
import { isTravelRequest, isIndiaToIndia, getTravelCardLabel, getTravelFieldLabel, formatTravelDate, getTravelPlaceText } from '../../components/adverts/travelRequests.js';

// Tidied URL display for thread links - featureplans/threads-url-display.md.
test('tidyUrl strips scheme and www, never cuts the domain, and caps at the 60-char budget', () => {
  expect(tidyUrl('https://desify.com.au')).toBe('desify.com.au');
  expect(tidyUrl('https://www.example.com/path')).toBe('example.com/path');
  expect(tidyUrl('https://desify.com.au/events')).toBe('desify.com.au/events'); // fits -> no dots
  expect(tidyUrl('http://foo.com/bar')).toBe('foo.com/bar'); // scheme-agnostic display

  // Long path: domain intact, ends with "...", total exactly the budget, scheme gone.
  const long = 'https://desify.com.au/deals/view/abcdef1234567890/redeem-your-code-now-summer-2026';
  const t = tidyUrl(long);
  expect(t.startsWith('desify.com.au/deals/view')).toBeTruthy();
  expect(t.endsWith('...')).toBeTruthy();
  expect(t.length).toBe(60);
  expect(t).not.toContain('https://');

  // Over-budget domain: shown in FULL (rule 2 outranks the budget), path replaced by "...".
  expect(tidyUrl('https://' + 'a'.repeat(70) + '.com/some/path')).toBe('a'.repeat(70) + '.com...');

  // Query-string shape (raw href): scheme stripped, truncated with "...".
  const q = tidyUrl('https://x.io/p?v=1730000000000&campaign=spring-referral-longlonglonglong');
  expect(q.startsWith('x.io/p?v=')).toBeTruthy();
  expect(q).not.toContain('https://');
});

// Travel Requests cards show the budget kept in fields, e.g. "Wanted - $50".
// Feature 1012 - blog-style thread posts.
test('links: https is added for you, http and other schemes are refused, the Map box takes only Google Maps', () => {
  expect(normaliseLinkInput('google.com')).toEqual({ href: 'https://google.com' });
  expect(normaliseLinkInput('https://example.com/a')).toEqual({ href: 'https://example.com/a' });
  expect(normaliseLinkInput('http://example.com').error).toMatch(/https/);
  expect(normaliseLinkInput('javascript:alert(1)').error).toBeTruthy();
  expect(normaliseLinkInput('').error).toBeTruthy();
  expect(normaliseLinkInput('example.com', { mapsOnly: true }).error).toMatch(/Google Maps/);
  for (const u of ['https://maps.app.goo.gl/abc', 'https://www.google.com/maps/place/x', 'https://www.google.com.au/maps?q=a', 'https://maps.google.com/?q=a', 'https://goo.gl/maps/x']) {
    expect(isGoogleMapsUrl(u)).toBe(true);
  }
  for (const u of ['https://example.com/maps', 'http://maps.google.com/?q=a', 'https://google.com/search?q=maps']) {
    expect(isGoogleMapsUrl(u)).toBe(false);
  }
});

test('thread links: web-address text is tidied, chosen words are kept, Google Maps links get the pin class', () => {
  const html =
    '<p><a href="https://maps.app.goo.gl/x">the place</a> ' +
    '<a href="https://example.com/a/b">https://example.com/a/b</a> ' +
    '<a href="https://example.com/c">click here</a></p>';
  const out = tidyLinksInHtml(html);
  expect(out).toContain('<a class="map-link" href="https://maps.app.goo.gl/x">the place</a>');
  expect(out).toContain('>example.com/a/b</a>');
  expect(out).toContain('>click here</a>');
  expect(out.match(/map-link/g)).toHaveLength(1);
});

test('a post splits into text and picture blocks in the written order; pictures get screen-sized versions', () => {
  const pic = 'https://res.cloudinary.com/demo/image/upload/v1/tagtelugu/threads/a.jpg';
  const parts = splitThreadContent(
    `<h2>Top</h2><div data-pictures><img src="${pic}" alt="one" width="1600" height="1200" /></div>` +
    `<p>Middle</p><div data-pictures=""><img src="${pic}"><img src="${pic}"></div><p>End</p>`
  );
  expect(parts.map((p) => p.type)).toEqual(['html', 'pictures', 'html', 'pictures', 'html']);
  expect(parts[1].pictures).toEqual([{ src: pic, alt: 'one', width: 1600, height: 1200 }]);
  expect(parts[3].pictures).toHaveLength(2);
  expect(sizedPictureUrl(pic, 800)).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_800/v1/tagtelugu/threads/a.jpg');
  expect(sizedPictureUrl('https://example.com/a.jpg', 800)).toBe('https://example.com/a.jpg');
});

test('travel request cards read "Wanted/Offered - budget" from the ad fields', () => {
  const ad = (adType, fields) => ({ subcategory: 'Parcel', adType, fields });
  expect(getTravelCardLabel(ad('wanted', { budgetType: 'Fixed amount', budgetAmount: 50 }))).toBe('Wanted - $50');
  expect(getTravelCardLabel(ad('wanted', { budgetType: 'Favour' }))).toBe('Wanted - Favour');
  expect(getTravelCardLabel(ad('wanted', { budgetType: 'Negotiable' }))).toBe('Wanted - Negotiable');
  expect(getTravelCardLabel(ad('offered', { budgetType: 'Fixed amount', budgetAmount: 30 }))).toBe('Offered - $30');
  expect(getTravelCardLabel(ad('wanted', {}))).toBe('Wanted');
  expect(isTravelRequest({ subcategory: 'Parcel' })).toBe(true);
  expect(isTravelRequest({ subcategory: 'Cars & Vehicles' })).toBe(false);
});

test('a wanted parcel request calls its date "Delivered By"; offered ads keep "Travel Date"', () => {
  const ad = (adType, subcategory) => ({ adType, subcategory });
  expect(getTravelFieldLabel(ad('wanted', 'Parcel'), 'travelDate', 'Travel Date')).toBe('Delivered By');
  expect(getTravelFieldLabel(ad('offered', 'Parcel'), 'travelDate', 'Travel Date')).toBe('Travel Date');
  expect(getTravelFieldLabel(ad('wanted', 'Travel Companion'), 'travelDate', 'Travel Date')).toBe('Travel Date');
  expect(getTravelFieldLabel(ad('wanted', 'Travel Companion'), 'numberOfParents', 'Number Of Parents')).toBe('Number of People');
  expect(getTravelFieldLabel(ad('offered', 'Travel Companion'), 'numberOfParents', 'Number Of Parents')).toBe('Number of People');
});

test('a travel date is shown exactly as picked, with no timezone shift', () => {
  expect(formatTravelDate('2026-12-20')).toBe('20 Dec 2026');
  expect(formatTravelDate('2026-01-05')).toBe('5 Jan 2026');
  expect(formatTravelDate('Flexible')).toBe('Flexible'); // old free-text values pass through
});

test('a travel place reads "Perth / WA" or "India / City"', () => {
  expect(getTravelPlaceText({ fromPlace: 'Perth / WA' }, 'from')).toBe('Perth / WA');
  expect(getTravelPlaceText({ toPlace: 'India', toCity: ' Hyderabad ' }, 'to')).toBe('India / Hyderabad');
  expect(getTravelPlaceText({}, 'from')).toBe('');
});

test('India to India is refused; one end must be in Australia', () => {
  expect(isIndiaToIndia({ fromPlace: 'India', toPlace: 'India' })).toBe(true);
  expect(isIndiaToIndia({ fromPlace: 'India', toPlace: 'Perth / WA' })).toBe(false);
  expect(isIndiaToIndia({})).toBe(false);
});

// Banner ad file checks (feature 1017): the OK / NOT OK lines the ad form shows the moment a file
// is picked. The limits come from the settings; the shape rule is "right shape, at least the
// smallest size", not exact pixels.
const AD_CONFIG = {
  settings: { secondsPerAd: 5, pictureMaxMb: 5, movingMaxMb: 5, flyerMaxMb: 10, tapVideoMaxSeconds: 60, tapVideoMaxMb: 40 },
  rules: {
    pictureFormats: ['jpg', 'jpeg', 'png', 'webp'], movingFormats: ['mp4'], flyerFormats: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
    tapVideoFormats: ['mp4'], shapeTolerance: 0.03, movingGraceSeconds: 0.25, tapVideoGraceSeconds: 0.5,
  },
  variants: {
    desktop: { min: { width: 728, height: 90 }, recommended: { width: 1456, height: 180 } },
    phone: { min: { width: 320, height: 50 }, recommended: { width: 640, height: 100 } },
    box: { min: { width: 300, height: 250 }, recommended: { width: 600, height: 500 } },
  },
};
const MB = 1024 * 1024;
const adCheck = (purpose, variant, facts) => checkFile({ purpose, variant, facts, config: AD_CONFIG });
const line = (checks, name) => checks.find((c) => c.name === name);

test('banner ad pictures: right shape and big enough is OK; wrong shape, too small, too heavy or a GIF is NOT OK', () => {
  expect(allOk(adCheck('picture', 'desktop', { format: 'png', bytes: 1 * MB, width: 1456, height: 180 }))).toBe(true);
  expect(allOk(adCheck('picture', 'desktop', { format: 'jpg', bytes: 4 * MB, width: 2912, height: 362 }))).toBe(true); // bigger, a pixel or two off
  expect(allOk(adCheck('picture', 'box', { format: 'webp', bytes: 2 * MB, width: 300, height: 250 }))).toBe(true); // the smallest allowed

  const square = adCheck('picture', 'desktop', { format: 'png', bytes: 3 * MB, width: 1024, height: 1024 });
  expect(line(square, 'Size')).toEqual({ name: 'Size', ok: false, value: '1024 x 1024', message: 'wrong shape - make it 1456 x 180' });
  expect(line(square, 'Weight').ok).toBe(true);
  expect(allOk(square)).toBe(false);

  expect(line(adCheck('picture', 'phone', { format: 'jpg', bytes: MB, width: 160, height: 25 }), 'Size').message).toBe('too small - at least 320 x 50, best 640 x 100');
  expect(line(adCheck('picture', 'box', { format: 'jpg', bytes: 6.4 * MB, width: 600, height: 500 }), 'Weight')).toMatchObject({ ok: false, value: '6.4 MB', message: 'limit is 5 MB' });
  expect(line(adCheck('picture', 'box', { format: 'gif', bytes: MB, width: 600, height: 500 }), 'Type')).toMatchObject({ ok: false, value: 'GIF', message: 'must be JPG, PNG, WEBP' });
  expect(line(adCheck('picture', 'box', { format: 'png', bytes: MB }), 'Size').message).toBe('could not read the size');
  expect(allOk([])).toBe(false);
});

test('banner ad videos and flyers: a moving banner fits the seconds per ad, a tapped video its own limits, a flyer only type and weight', () => {
  expect(allOk(adCheck('moving', 'desktop', { format: 'mp4', bytes: 1.2 * MB, width: 1456, height: 180, duration: 5.1 }))).toBe(true);
  const long = adCheck('moving', 'desktop', { format: 'mp4', bytes: 6.4 * MB, width: 1920, height: 1080, duration: 10 });
  expect(long.map((c) => [c.name, c.ok])).toEqual([['Type', true], ['Length', false], ['Size', false], ['Weight', false]]);
  expect(line(long, 'Length')).toMatchObject({ value: '10.0 seconds', message: 'must be 5 seconds or less' });

  expect(allOk(adCheck('tapVideo', undefined, { format: 'mp4', bytes: 38 * MB, width: 1080, height: 1920, duration: 60.3 }))).toBe(true);
  expect(line(adCheck('tapVideo', undefined, { format: 'mp4', bytes: 38 * MB, duration: 75 }), 'Length').message).toBe('must be 60 seconds or less');
  expect(line(adCheck('tapVideo', undefined, { format: 'mp4', bytes: 41 * MB, duration: 30 }), 'Weight').message).toBe('limit is 40 MB');

  expect(adCheck('flyer', undefined, { format: 'pdf', bytes: 8 * MB }).map((c) => c.name)).toEqual(['Type', 'Weight']);
  expect(allOk(adCheck('flyer', undefined, { format: 'pdf', bytes: 8 * MB }))).toBe(true);
  expect(line(adCheck('flyer', undefined, { format: 'mp4', bytes: MB }), 'Type').message).toBe('must be PDF, JPG, PNG, WEBP');

  // A raised setting is followed straight away.
  const eight = { ...AD_CONFIG, settings: { ...AD_CONFIG.settings, secondsPerAd: 8 } };
  expect(allOk(checkFile({ purpose: 'moving', variant: 'box', facts: { format: 'mp4', bytes: MB, width: 600, height: 500, duration: 8 }, config: eight }))).toBe(true);
  expect(requirementText({ purpose: 'moving', variant: 'box', config: eight })).toBe('600 x 500 pixels, MP4 with no sound, 8 seconds or less, up to 5 MB');
  expect(requirementText({ purpose: 'picture', variant: 'desktop', config: AD_CONFIG })).toBe('1456 x 180 pixels, JPG, PNG, WEBP, up to 5 MB');
  expect(niceDay('2026-11-01')).toBe('1 Nov 2026');
});
