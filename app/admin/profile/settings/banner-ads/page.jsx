'use client';

// Platform Settings > Banner Ads (feature 1017): one switch per spot and the eight numbers that
// rule the ads. Each number shows its recommended value. The backend guards booked ads: it
// refuses fewer places than are booked, and asks "are you sure" before a change that gives
// booked advertisers less (GET/PUT /admin/platform-settings/banner-ads, POST .../reset).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from '@/utils/axiosConfig';
import useConfirm from '../../banner-ads/components/useConfirm';

const URL = '/admin/platform-settings/banner-ads';

const SWITCHES = [
  { name: 'nationalOn', label: 'National strip', where: 'Top of the page, all of Australia.' },
  { name: 'localTopOn', label: 'Local top banner', where: 'Under the national strip, by state.' },
  { name: 'inListOn', label: 'In-list box', where: 'Inside the lists of Listings, Events, Deals and Forum, by state.' },
];

const NUMBER_HINTS = {
  secondsPerAd: 'How long one ad shows before the next slides in. Also the longest a moving banner may be.',
  localPlacesPerState: 'How many ads can share the Local top banner, and the In-list box, in one state.',
  nationalPlaces: 'How many ads can share the National strip.',
  pictureMaxMb: 'The heaviest still picture the ad form accepts.',
  movingMaxMb: 'The heaviest moving banner (MP4) the ad form accepts.',
  flyerMaxMb: 'The heaviest menu or flyer (PDF or picture) the ad form accepts.',
  tapVideoMaxSeconds: 'The longest video that can play when an ad is tapped.',
  tapVideoMaxMb: 'The heaviest video that can play when an ad is tapped.',
};

export default function BannerAdSettingsPage() {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [ask, confirmBox] = useConfirm();

  const take = (res) => {
    setData(res.data);
    setDraft(Object.fromEntries(Object.keys(res.data.numbers).map((name) => [name, String(res.data.settings[name])])));
  };

  useEffect(() => {
    axios
      .get(URL)
      .then(take)
      .catch(() => setMessage({ type: 'error', text: 'Could not load the settings. Refresh the page to try again.' }));
  }, []);

  // Sends a change. A warning from the backend is shown as a question; "OK" sends it again confirmed.
  const send = async (request, successText) => {
    setMessage({ type: '', text: '' });
    try {
      take(await request(false));
      setMessage({ type: 'success', text: successText });
    } catch (error) {
      const body = error.response?.data;
      if (body?.code === 'CONFIRM_NEEDED') {
        const yes = await ask({
          title: 'This change affects ads that are already booked',
          message: [...body.warnings, 'Are you sure?'],
          confirmText: 'Yes, save',
        });
        if (!yes) {
          setMessage({ type: 'info', text: 'Nothing was changed.' });
          return;
        }
        try {
          take(await request(true));
          setMessage({ type: 'success', text: successText });
        } catch (again) {
          setMessage({ type: 'error', text: again.response?.data?.message || 'Not saved. Check your connection and try again.' });
        }
        return;
      }
      setMessage({ type: 'error', text: body?.message || 'Not saved. Check your connection and try again.' });
    }
  };

  const toggle = async (item) => {
    const next = !data.settings[item.name];
    setSaving(item.name);
    await send(
      () => axios.put(URL, { [item.name]: next }),
      `Saved. ${item.label} is switched ${next ? 'on' : 'off'}.`
    );
    setSaving('');
  };

  const changed = data
    ? Object.keys(data.numbers).filter((name) => draft[name] !== String(data.settings[name]))
    : [];

  const saveNumbers = async (event) => {
    event.preventDefault();
    const update = {};
    for (const name of changed) {
      const rule = data.numbers[name];
      const value = Number(draft[name]);
      if (!Number.isInteger(value) || value < rule.min || value > rule.max) {
        setMessage({ type: 'error', text: `${rule.label} must be a whole number from ${rule.min} to ${rule.max}.` });
        return;
      }
      update[name] = value;
    }
    setSaving('numbers');
    await send((confirm) => axios.put(URL, { ...update, ...(confirm ? { confirm: true } : {}) }), 'Saved.');
    setSaving('');
  };

  const reset = async () => {
    const yes = await ask({
      title: 'Reset to recommended?',
      message: 'The eight numbers go back to their recommended values. The three switches are not changed.',
      confirmText: 'Reset',
    });
    if (!yes) return;
    setSaving('reset');
    await send((confirm) => axios.post(`${URL}/reset`, confirm ? { confirm: true } : {}), 'The eight numbers are back to their recommended values.');
    setSaving('');
  };

  const messageStyle = { error: 'border-red-200 bg-red-50 text-red-800', success: 'border-teal-200 bg-teal-50 text-teal-900', info: 'border-slate-200 bg-slate-50 text-slate-700' }[message.type];

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6">
      <h1 className="text-xl md:text-2xl font-bold text-slate-900">Banner Ads settings</h1>
      <p className="mt-1 text-sm text-slate-600">
        The switches and numbers behind banner ads. The ad form and the{' '}
        <Link href="/admin/profile/banner-ads/help" target="_blank" className="text-teal-700 underline">Help page</Link> follow whatever is set here.
      </p>

      {!data && !message.text && <p className="mt-5 text-sm text-slate-500">Loading...</p>}

      {message.text && (
        <p role="status" className={`mt-4 whitespace-pre-line rounded-md border p-3 text-sm ${messageStyle}`}>
          {message.text}
        </p>
      )}

      {data && (
        <>
          <h2 className="mt-6 text-lg font-semibold text-slate-900">Spots</h2>
          <p className="text-sm text-slate-600">
            Off = visitors see nothing in that spot. Ads can still be set up and booked while a spot is off.
            The spots start to appear on the site when the visitor side is built (the next build); until then these switches are ready but have nothing to show.
          </p>
          <div className="mt-3 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {SWITCHES.map((item) => {
              const isOn = data.settings[item.name] === true;
              return (
                <div key={item.name} className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{item.label}</p>
                    <p className="text-sm text-slate-600">{item.where}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    aria-label={item.label}
                    disabled={saving === item.name}
                    onClick={() => toggle(item)}
                    className="flex-shrink-0 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-md p-1"
                  >
                    <span className="w-8 text-right">{isOn ? 'On' : 'Off'}</span>
                    <span className={`relative w-11 h-6 rounded-full transition-colors ${isOn ? 'bg-teal-700' : 'bg-slate-300'}`}>
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${isOn ? 'left-[22px]' : 'left-0.5'}`} />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          <form onSubmit={saveNumbers} noValidate>
            <h2 className="mt-8 text-lg font-semibold text-slate-900">Numbers</h2>
            <p className="text-sm text-slate-600">
              Ads that are already running are never cut off: a lower file limit applies to the next upload only, and places cannot go below what is booked.
            </p>
            <div className="mt-3 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {Object.entries(data.numbers).map(([name, rule]) => {
                const isChanged = draft[name] !== String(data.settings[name]);
                const offRecommended = data.settings[name] !== rule.recommended;
                return (
                  <div key={name} className="flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <label htmlFor={`setting-${name}`} className="font-semibold text-slate-900">{rule.label}</label>
                      <p className="text-sm text-slate-600">{NUMBER_HINTS[name]}</p>
                      <p className={`text-xs ${offRecommended ? 'font-semibold text-amber-700' : 'text-slate-500'}`}>
                        Recommended: {rule.recommended} {rule.unit}. Allowed: {rule.min} to {rule.max}.
                        {offRecommended && ` Now set to ${data.settings[name]}.`}
                      </p>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-2">
                      <input
                        id={`setting-${name}`}
                        type="number"
                        min={rule.min}
                        max={rule.max}
                        step={1}
                        value={draft[name] ?? ''}
                        onChange={(e) => setDraft((current) => ({ ...current, [name]: e.target.value }))}
                        className={`w-20 rounded-md border px-2 py-1.5 text-right text-sm ${isChanged ? 'border-teal-600 ring-1 ring-teal-600' : 'border-slate-300'}`}
                      />
                      <span className="w-16 text-sm text-slate-600">{rule.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <button type="submit" disabled={changed.length === 0 || saving !== ''} className="rounded-md bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
                {saving === 'numbers' ? 'Saving...' : 'Save numbers'}
              </button>
              <button type="button" onClick={reset} disabled={saving !== ''} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                Reset to recommended
              </button>
              {changed.length > 0 && <span className="text-sm text-slate-600">{changed.length} change{changed.length === 1 ? '' : 's'} not saved yet.</span>}
            </div>
          </form>

          <h2 className="mt-8 text-lg font-semibold text-slate-900">Fixed (not settings)</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-600 space-y-1">
            <li>Banner shapes and sizes: strips 728 x 90 on desktop and 320 x 50 on phone; the in-list box 300 x 250.</li>
            <li>File types: pictures JPG, PNG or WebP; moving banners and tapped videos MP4; menus and flyers PDF or a picture. No GIFs.</li>
            <li>A moving banner is never longer than the seconds each ad stays on screen.</li>
            <li>Ad dates are whole days on Sydney and Melbourne time, for every state.</li>
          </ul>
        </>
      )}
      {confirmBox}
    </div>
  );
}
