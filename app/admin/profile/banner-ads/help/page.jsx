'use client';

// Help / Information for banner ads (feature 1017): everything that was decided about how the
// ads work, in plain words. No number is typed in here - every limit, the seconds per ad and
// the number of places are read from Platform Settings > Banner Ads, so this page is always
// right. The parts meant for advertisers have a Copy button.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from '@/utils/axiosConfig';
import { toast } from 'react-toastify';
import { FaRegCopy, FaCheck } from 'react-icons/fa';
import BannerAdsHeader from '../components/BannerAdsHeader';

const formats = (list) => [...new Set(list.map((f) => (f === 'jpeg' ? 'jpg' : f)))].map((f) => f.toUpperCase()).join(', ');

// The advertiser-facing texts, built from the live settings.
const buildTexts = ({ settings, variants, rules }) => {
  const d = variants.desktop.recommended;
  const p = variants.phone.recommended;
  const b = variants.box.recommended;
  const sizes = [
    'BANNER SIZES AND FILE LIMITS',
    '',
    `Strip banner, desktop: ${d.width} x ${d.height} pixels (shown at ${variants.desktop.show.width} x ${variants.desktop.show.height})`,
    `Strip banner, phone: ${p.width} x ${p.height} pixels (shown at ${variants.phone.show.width} x ${variants.phone.show.height})`,
    `Box banner (inside lists): ${b.width} x ${b.height} pixels (shown at ${variants.box.show.width} x ${variants.box.show.height})`,
    '',
    `Still picture: ${formats(rules.pictureFormats)}, up to ${settings.pictureMaxMb} MB. No GIFs.`,
    `Moving banner: MP4 with no sound, ${settings.secondsPerAd} seconds or less, up to ${settings.movingMaxMb} MB, in the same sizes as above. Please also send a still picture of each size as a backup.`,
    `Menu or flyer (opens when the ad is tapped): PDF or a picture, up to ${settings.flyerMaxMb} MB.`,
    `Video (plays when the ad is tapped): MP4, ${settings.tapVideoMaxSeconds} seconds or less, up to ${settings.tapVideoMaxMb} MB. It starts silent; the viewer can turn the sound on.`,
    '',
    'The shape matters more than the exact pixels: a file in the right shape that is at least the shown size is accepted.',
  ].join('\n');

  const tips = [
    'ARTWORK TIPS',
    '',
    'A strip banner is small - on a phone it is about the height of a fingertip. Keep it simple:',
    '1. Your name or logo, so people know who it is from at a glance.',
    '2. One short message of 5 to 7 words. One idea, not a list.',
    '3. One call to action, for example "Order now" or "Call today".',
    '4. Large text that stands out from the background (white on dark red, not yellow on white).',
    '5. Design the phone strip separately - simpler than the desktop one: logo and message only.',
    '',
    'Good: logo + "Fresh Diwali sweets, made daily" + "Order now".',
    'Not good: logo, address, three phone numbers, opening hours and a list of twelve sweets.',
    '',
    'Details such as the menu, address and opening hours belong behind the tap - in the link, flyer or video.',
    'For a video, put the key message on screen as text: many people never turn the sound on.',
  ].join('\n');

  const canva = [
    'MAKING YOUR AD IN CANVA',
    '',
    '1. In Canva choose "Custom size" and type the size in pixels:',
    `   - desktop strip: ${d.width} x ${d.height}`,
    `   - phone strip: ${p.width} x ${p.height}`,
    `   - box: ${b.width} x ${b.height}`,
    '2. Still picture: Share > Download > PNG or JPG.',
    `3. Moving banner: keep it to ${settings.secondsPerAd} seconds, no music, then Share > Download > MP4 Video. Also download one still frame as PNG for the backup picture.`,
    '4. Menu or flyer: Share > Download > PDF Standard (not PDF Print - that is much heavier).',
    `5. Video for the tap: download as MP4. If it is over ${settings.tapVideoMaxMb} MB, choose 720p quality.`,
    '',
    'Pictures made with ChatGPT and similar AI tools come out square or in standard wide shapes. They can work for the box after cropping, but not for the strips - make strips in Canva.',
  ].join('\n');

  return { sizes, tips, canva, all: [sizes, tips, canva].join('\n\n\n') };
};

function CopyButton({ text, label = 'Copy for an advertiser' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Could not copy. Select the text on the page and copy it by hand.');
    }
  };
  return (
    <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
      {copied ? <FaCheck className="text-green-600" /> : <FaRegCopy />} {copied ? 'Copied' : label}
    </button>
  );
}

const Section = ({ id, title, action, children }) => (
  <section id={id} className="rounded-lg border border-slate-200 bg-white p-5">
    <div className="flex items-start justify-between gap-3">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {action}
    </div>
    <div className="mt-3 space-y-3 text-sm leading-6 text-slate-700">{children}</div>
  </section>
);

const Th = ({ children }) => <th className="border-b border-slate-200 py-2 pr-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">{children}</th>;
const Td = ({ children }) => <td className="border-b border-slate-100 py-2 pr-4 align-top">{children}</td>;

export default function BannerAdsHelpPage() {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    axios
      .get('/admin/bannerAds/config')
      .then((res) => setConfig(res.data))
      .catch(() => setError('Could not load the help page. Refresh to try again.'));
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!config) return <p className="text-sm text-slate-500">Loading...</p>;

  const { settings, recommended, numbers, spots, variants, rules } = config;
  const texts = buildTexts(config);
  const changed = Object.keys(numbers).filter((name) => settings[name] !== recommended[name]);
  const size = (v) => `${v.width} x ${v.height}`;

  return (
    <>
      <BannerAdsHeader title="Banner ads - help and information" subtitle="How banner ads work on this site. Every number on this page follows Platform Settings > Banner Ads." />

      <div className="space-y-5">
        {changed.length > 0 && (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {changed.length} setting{changed.length === 1 ? ' is' : 's are'} different from the recommended value: {changed.map((name) => `${numbers[name].label} is ${settings[name]} (recommended ${recommended[name]})`).join('; ')}. This page shows the current values.
          </p>
        )}

        <Section id="spots" title="1. The three spots">
          <table className="min-w-full">
            <thead>
              <tr><Th>Spot</Th><Th>Where it shows</Th><Th>Who sees it</Th><Th>Places</Th><Th>Switch</Th></tr>
            </thead>
            <tbody>
              {spots.map((spot) => (
                <tr key={spot.id}>
                  <Td><span className="font-semibold text-slate-900">{spot.name}</span></Td>
                  <Td>{spot.pages}</Td>
                  <Td>{spot.national ? 'Everyone in Australia' : 'Visitors in the states the ad is booked for'}</Td>
                  <Td>{spot.national ? `${settings.nationalPlaces}` : `${settings.localPlacesPerState} per state`}</Td>
                  <Td>{settings[spot.switchName] ? 'On' : 'Off'}</Td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Blog, support, login, forms, checkout, chat, profile and admin pages never show ads. Side banners are not offered for now.</p>
        </Section>

        <Section id="national-local" title="2. National or local">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>National strip:</strong> one ad shows to all of Australia. There is no state to choose. It has {settings.nationalPlaces} places.</li>
            <li><strong>Local spots</strong> (Local top banner and In-list box): an ad is booked for one or more states and takes one of the {settings.localPlacesPerState} places in each state it is booked for.</li>
            <li>A business that serves a few states buys a place in each of them. A business that serves most of Australia is better off in the national strip.</li>
            <li>A logged-in visitor&apos;s state comes from their profile suburb. A guest&apos;s state is worked out for them, with a link to change it. When the state is not known, only national ads show.</li>
          </ul>
        </Section>

        <Section id="sharing" title="3. How a spot is shared">
          <ul className="list-disc space-y-1 pl-5">
            <li>The spot slides through all its ads on every page view. Each ad stays for <strong>{settings.secondsPerAd} seconds</strong>, then the next one slides in.</li>
            <li>The ad that goes first takes turns from one page view to the next (A, B, C - then B, C, A - then C, A, B), so every business is first an equal share of the time.</li>
            <li>Sliding pauses while a finger or the mouse is on the ad. A tap always goes to the ad that is showing.</li>
            <li>The national strip and the local top banner never change at the same moment.</li>
            <li>Two ads take turns between the two. One ad alone simply stays. No ad at all = the spot shows nothing and takes no space.</li>
            <li>Every place is worth the same. A business that wants more screen time books another place.</li>
            <li>There is no &quot;Advertise here&quot; banner. To fill a gap, book the platform&apos;s own ad exactly like a customer&apos;s - it uses a place like any other ad.</li>
          </ul>
        </Section>

        <Section id="show" title="4. What an ad shows">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>A still picture</strong> ({formats(rules.pictureFormats)}), or</li>
            <li><strong>A moving banner</strong>: an MP4 that plays by itself inside the spot, with no sound, no longer than the {settings.secondsPerAd} seconds an ad stays on screen. A still picture is also needed as a backup while it loads.</li>
            <li>One picture or one moving banner per ad. Strips need a desktop file and a phone file; the box needs one file. No GIFs.</li>
          </ul>
        </Section>

        <Section id="tap" title="5. What happens when an ad is tapped">
          <p>Exactly one of these, chosen on the ad form:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li><strong>Nothing</strong> - the ad is a picture only (the tap is still counted).</li>
            <li><strong>Open a link</strong> - a web address, in a new tab.</li>
            <li><strong>Open a menu or flyer</strong> - a PDF or a picture, up to {settings.flyerMaxMb} MB.</li>
            <li><strong>Play a video</strong> - full screen, MP4, up to {settings.tapVideoMaxSeconds} seconds and {settings.tapVideoMaxMb} MB. Sound is allowed, but it starts silent with a small sound button and a close button.</li>
            <li><strong>Call a number</strong> - dials on a phone; a desktop computer shows the number instead.</li>
            <li><strong>Open WhatsApp</strong> - a chat with an Australian mobile number.</li>
          </ol>
          <p>A moving banner (plays by itself in the spot, always silent) and a tapped video (opens only after a tap) are two different things. One ad can have either, both or neither.</p>
        </Section>

        <Section id="sizes" title="6. Sizes and file limits" action={<CopyButton text={texts.sizes} />}>
          <table className="min-w-full">
            <thead>
              <tr><Th>Banner</Th><Th>Used in</Th><Th>Shown at</Th><Th>Artwork to supply</Th></tr>
            </thead>
            <tbody>
              <tr><Td>Desktop strip</Td><Td>National strip, Local top banner</Td><Td>{size(variants.desktop.show)}</Td><Td><strong>{size(variants.desktop.recommended)}</strong></Td></tr>
              <tr><Td>Phone strip</Td><Td>National strip, Local top banner</Td><Td>{size(variants.phone.show)}</Td><Td><strong>{size(variants.phone.recommended)}</strong></Td></tr>
              <tr><Td>Box</Td><Td>In-list box (desktop and phone)</Td><Td>{size(variants.box.show)}</Td><Td><strong>{size(variants.box.recommended)}</strong></Td></tr>
            </tbody>
          </table>
          <table className="min-w-full">
            <thead>
              <tr><Th>File</Th><Th>Type</Th><Th>Length</Th><Th>Weight limit</Th></tr>
            </thead>
            <tbody>
              <tr><Td>Still picture</Td><Td>{formats(rules.pictureFormats)}</Td><Td>-</Td><Td>{settings.pictureMaxMb} MB</Td></tr>
              <tr><Td>Moving banner</Td><Td>MP4, no sound</Td><Td>{settings.secondsPerAd} seconds or less</Td><Td>{settings.movingMaxMb} MB</Td></tr>
              <tr><Td>Menu or flyer</Td><Td>{formats(rules.flyerFormats)}</Td><Td>Any number of pages</Td><Td>{settings.flyerMaxMb} MB</Td></tr>
              <tr><Td>Tapped video</Td><Td>MP4, sound allowed</Td><Td>{settings.tapVideoMaxSeconds} seconds or less</Td><Td>{settings.tapVideoMaxMb} MB</Td></tr>
            </tbody>
          </table>
          <p>The artwork is supplied at double size so it stays sharp on phones. The site checks the <strong>shape</strong>, not the exact pixels: a file in the right shape and at least the &quot;shown at&quot; size is accepted, and heavy pictures are slimmed down before visitors get them.</p>
        </Section>

        <Section id="tips" title="7. Artwork tips" action={<CopyButton text={texts.tips} />}>
          <p>Guidance for whoever makes the banner. The site does not check these.</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li><strong>Name or logo</strong> - people should know who the ad is from at a glance.</li>
            <li><strong>One short message, 5 to 7 words</strong> - one idea, not a list.</li>
            <li><strong>One call to action</strong> - &quot;Order now&quot;, &quot;Call today&quot;.</li>
            <li><strong>Large, high-contrast text</strong> - white on dark red, not yellow on white.</li>
            <li><strong>A separate phone strip</strong> - simpler than the desktop one: logo and message only.</li>
          </ol>
          <div className="grid grid-cols-2 gap-3">
            <p className="rounded-md border border-green-200 bg-green-50 p-3"><strong>Good:</strong> logo + &quot;Fresh Diwali sweets, made daily&quot; + &quot;Order now&quot;.</p>
            <p className="rounded-md border border-red-200 bg-red-50 p-3"><strong>Not good:</strong> logo, address, three phone numbers, opening hours and a list of twelve sweets.</p>
          </div>
          <p>Details such as the menu, address and opening hours belong behind the tap - in the link, flyer or video. In a tapped video, put the key message on screen as text: many people never turn the sound on.</p>
        </Section>

        <Section id="canva" title="8. Making an ad in Canva" action={<CopyButton text={texts.canva} />}>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Choose <strong>Custom size</strong> and type the pixels: {size(variants.desktop.recommended)} (desktop strip), {size(variants.phone.recommended)} (phone strip) or {size(variants.box.recommended)} (box).</li>
            <li>Still picture: Share &gt; Download &gt; PNG or JPG.</li>
            <li>Moving banner: keep it to {settings.secondsPerAd} seconds, no music, then download as MP4 Video. Download one still frame as PNG for the backup.</li>
            <li>Menu or flyer: download as <strong>PDF Standard</strong>, not PDF Print (much heavier).</li>
            <li>Tapped video: download as MP4. Over {settings.tapVideoMaxMb} MB? Choose 720p.</li>
          </ol>
          <p>Pictures from ChatGPT and similar AI tools come out square or in standard wide shapes. They can suit the box after cropping, but not the strips. Moving banners can also be made with Remotion at the same sizes.</p>
          <p><CopyButton text={texts.all} label="Copy the whole advertiser guide (sizes, tips and Canva)" /></p>
        </Section>

        <Section id="booking" title="9. Booking an ad">
          <ul className="list-disc space-y-1 pl-5">
            <li>An ad has a start date and an end date - any dates you like. It runs from the start of the first day to the end of the last day on <strong>Sydney and Melbourne time</strong>, in every state, and starts and stops by itself.</li>
            <li><strong>Spot is full:</strong> when every place is taken for some part of the dates, the form says which state is full and when the first place frees up.</li>
            <li><strong>Running</strong> and <strong>Upcoming</strong> ads hold a place. <strong>Paused</strong> and <strong>Ended</strong> ads do not. A paused ad can be activated again only while a place is free.</li>
            <li><strong>Book again</strong> copies an ad - business, spot, states, artwork and tap action - so a renewal only needs new dates.</li>
            <li>An ad that has been shown to visitors can be ended but never deleted, so its numbers stay. Delete works only for an ad that never ran.</li>
            <li>The front page shows <Link href="/admin/profile/banner-ads" className="text-teal-700 underline">what runs where</Link> today and which ads end within 14 days.</li>
          </ul>
        </Section>

        <Section id="checks" title="10. File checks: OK or NOT OK">
          <p>The moment a file is picked, the form reads it and shows each check - type, size, length, weight - as OK or NOT OK with the reason. For example:</p>
          <pre className="rounded-md bg-slate-900 p-3 text-xs leading-5 text-slate-100">{`banner-desktop.mp4
  Length:  10.0 seconds   NOT OK - must be ${settings.secondsPerAd} seconds or less
  Size:    1920 x 1080    NOT OK - wrong shape - make it ${size(variants.desktop.recommended)}
  Weight:  6.4 MB         NOT OK - limit is ${settings.movingMaxMb} MB`}</pre>
          <p>Anything NOT OK must be replaced before the ad can be saved. The site checks the file once more after it is uploaded.</p>
          <p>A file is uploaded as soon as it passes, before the ad is saved. Replacing or removing it, pressing Cancel, or leaving the form (the site asks first) removes it again. Anything still left behind - a closed tab, a lost connection - is cleared out automatically within a day or so. Files that a saved ad uses are never touched.</p>
        </Section>

        <Section id="settings" title="11. Settings and safeguards">
          <p>
            <Link href="/admin/profile/settings/banner-ads" className="text-teal-700 underline">Platform Settings &gt; Banner Ads</Link> holds one switch per spot and eight numbers. Each number shows its recommended value, and &quot;Reset to recommended&quot; puts the eight numbers back (the switches are left alone).
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>All three switches start off. Off = visitors see nothing in that spot; ads can still be set up and booked.</li>
            <li>Running ads are never cut off by a change. A lower file limit applies to the next upload only.</li>
            <li>Places cannot be reduced below what is already booked - the save is refused and says which state and until when.</li>
            <li>A change that gives booked advertisers less (fewer seconds per ad, or more places to share with) asks &quot;are you sure&quot; first.</li>
          </ul>
          <table className="min-w-full">
            <thead>
              <tr><Th>Setting</Th><Th>Now</Th><Th>Recommended</Th><Th>Allowed</Th></tr>
            </thead>
            <tbody>
              {Object.entries(numbers).map(([name, rule]) => (
                <tr key={name}>
                  <Td>{rule.label}</Td>
                  <Td><strong>{settings[name]}</strong> {rule.unit}</Td>
                  <Td>{rule.recommended}</Td>
                  <Td>{rule.min} to {rule.max}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section id="selling" title="12. Selling, reporting and which ads run">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Pricing, invoices and payment are outside the website.</strong> Every place costs the same; there are two prices - a state place and a national place.</li>
            <li><strong>Which ads run is your call.</strong> Nothing goes on the site unless you create it here; advertisers never log in.</li>
            <li><strong>What you can tell an advertiser:</strong> how many times the ad was shown and how many times it was tapped, for the booking period. The count and the &quot;Copy report&quot; button arrive with the visitor side (the next build).</li>
            <li><strong>Until the visitor side is built</strong>, ads can be created, checked and booked here, but nothing appears on the site.</li>
          </ul>
        </Section>
      </div>
    </>
  );
}
