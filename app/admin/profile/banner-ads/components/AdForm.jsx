'use client';

// The one ad form (feature 1017), used for a new ad, an edit and "Book again". Desktop only.
// Two independent questions decide the creative: "What shows in the spot" (a still picture or a
// moving banner) and "What happens when tapped" (exactly one of six). Every limit shown comes
// from the settings (GET /admin/bannerAds/config).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from '@/utils/axiosConfig';
import AdFilePicker, { ShapePreview } from './AdFilePicker';
import useConfirm from './useConfirm';
import { TAP_LABELS, niceDay } from '@/utils/bannerAds/adFiles';

const SHAPES = ['desktop', 'phone', 'box'];
const TAP_HINTS = {
  none: 'The ad is a picture only. A tap is still counted.',
  link: 'Opens the web address in a new tab.',
  file: 'Opens a menu or flyer - a PDF or a picture.',
  video: 'Plays a full-screen video. It starts silent, with a small sound button and a close button.',
  call: 'Dials the number on a phone. On a desktop computer the number is shown instead.',
  whatsapp: 'Opens a WhatsApp chat with the number.',
};

const stored = (asset) => (asset ? { asset, checks: [] } : null);

// Turns a saved ad into the form's state (also used to pre-fill "Book again").
const stateFrom = (ad) => {
  const files = {};
  for (const shape of SHAPES) {
    files[`${shape}.picture`] = stored(ad?.show?.[shape]?.picture);
    files[`${shape}.video`] = stored(ad?.show?.[shape]?.video);
  }
  files['tap.file'] = stored(ad?.tap?.file);
  files['tap.video'] = stored(ad?.tap?.video);
  return {
    fields: {
      businessId: ad?.business?.businessId || '',
      name: ad?.name || '',
      description: ad?.description || '',
      spot: ad?.spot || '',
      states: ad?.states || [],
      startDate: ad?.schedule?.startDate || '',
      endDate: ad?.schedule?.endDate || '',
      kind: ad?.show?.kind || 'still',
      tapType: ad?.tap?.type || 'none',
      url: ad?.tap?.url || '',
      phone: ad?.tap?.phone || '',
    },
    files,
  };
};

const Section = ({ number, title, hint, children }) => (
  <section className="rounded-lg border border-slate-200 bg-white p-5">
    <h2 className="text-lg font-semibold text-slate-900">
      <span className="mr-2 text-teal-700">{number}.</span>
      {title}
    </h2>
    {hint && <p className="mt-1 text-sm text-slate-600">{hint}</p>}
    <div className="mt-4 space-y-4">{children}</div>
  </section>
);

const inputClass =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600';

// mode: 'create' | 'edit'. ad: the saved ad (edit) or the ad being booked again (create).
export default function AdForm({ mode, ad, copiedFrom }) {
  const router = useRouter();
  const [config, setConfig] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [loadError, setLoadError] = useState('');
  const initial = useMemo(() => {
    const state = stateFrom(ad);
    // "Book again" keeps everything except the dates.
    if (copiedFrom) state.fields = { ...state.fields, startDate: '', endDate: '' };
    return state;
  }, [ad, copiedFrom]);
  const [fields, setFields] = useState(initial.fields);
  const [files, setFiles] = useState(initial.files);
  const [busy, setBusy] = useState({});
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [ask, confirmBox] = useConfirm();

  // Files are uploaded the moment they are picked, before the ad is saved. Leaving the form
  // without saving removes the files uploaded on this visit. The files the saved ad already had
  // are never touched (and the server refuses to remove a file any saved ad uses).
  const filesRef = useRef(files);
  filesRef.current = files;
  const leaving = useRef(false);
  const savedIds = useMemo(
    () => new Set(Object.values(initial.files).map((value) => value?.asset?.publicId).filter(Boolean)),
    [initial]
  );
  const removeUnsavedFiles = useCallback(async () => {
    const mine = Object.values(filesRef.current)
      .map((value) => value?.asset)
      .filter((asset) => asset?.publicId && !savedIds.has(asset.publicId));
    await Promise.all(
      mine.map((asset) =>
        axios.post('/admin/bannerAds/delete-asset', { publicId: asset.publicId, resourceType: asset.resourceType }).catch(() => {})
      )
    );
  }, [savedIds]);
  const leave = useCallback(
    async (href) => {
      leaving.current = true;
      await removeUnsavedFiles();
      router.push(href);
    },
    [removeUnsavedFiles, router]
  );

  // With unsaved work on the form, a click on any other page of the site asks first; closing or
  // reloading the tab gets the browser's own "leave site?" question.
  useEffect(() => {
    if (!dirty) return undefined;
    const onClick = async (event) => {
      if (leaving.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.target === '_blank' || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      const yes = await ask({
        title: 'Leave without saving?',
        message: 'This ad is not saved. If you leave, what you entered is lost and the files you uploaded are removed.',
        confirmText: 'Leave',
        cancelText: 'Stay',
      });
      if (yes) leave(link.pathname + link.search);
    };
    const onUnload = (event) => {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty, ask, leave]);

  useEffect(() => {
    Promise.all([axios.get('/admin/bannerAds/config'), axios.get('/admin/bannerAds/businesses')])
      .then(([configRes, businessRes]) => {
        setConfig(configRes.data);
        setBusinesses(businessRes.data.businesses || []);
      })
      .catch(() => setLoadError('Could not load the form. Refresh the page to try again.'));
  }, []);

  // Any change clears the "not saved" box, so an old message never sits under a corrected form.
  const set = (name, value) => {
    setErrors([]);
    setDirty(true);
    setFields((current) => ({ ...current, [name]: value }));
  };
  const setFile = (key) => (value) => {
    setErrors([]);
    setDirty(true);
    setFiles((current) => ({ ...current, [key]: value }));
  };
  const onBusy = useCallback((id, isBusy) => setBusy((current) => ({ ...current, [id]: isBusy })), []);

  if (loadError) return <p className="text-sm text-red-600">{loadError}</p>;
  if (!config) return <p className="text-sm text-slate-500">Loading...</p>;

  const { settings, spots, variants, states: allStates, rules } = config;
  const spot = spots.find((s) => s.id === fields.spot);
  const shapes = spot ? spot.variants : [];
  const moving = fields.kind === 'moving';
  const toggleState = (code) =>
    set('states', fields.states.includes(code) ? fields.states.filter((s) => s !== code) : [...fields.states, code]);

  // The file boxes that belong to the ad as it is filled in now.
  const neededKeys = [
    ...shapes.flatMap((shape) => (moving ? [`${shape}.video`, `${shape}.picture`] : [`${shape}.picture`])),
    ...(fields.tapType === 'file' ? ['tap.file'] : []),
    ...(fields.tapType === 'video' ? ['tap.video'] : []),
  ];
  const anyUploading = Object.values(busy).some(Boolean);
  const notOk = neededKeys.filter((key) => files[key]?.problem);

  const save = async (event) => {
    event.preventDefault();
    setErrors([]);
    if (anyUploading) return setErrors(['A file is still uploading. Wait for it to finish, then save.']);
    if (notOk.length > 0) return setErrors(['A file is NOT OK. Replace it, then save.']);

    const show = { kind: fields.kind };
    for (const shape of shapes) {
      show[shape] = {
        picture: files[`${shape}.picture`]?.asset || null,
        ...(moving ? { video: files[`${shape}.video`]?.asset || null } : {}),
      };
    }
    const tap = { type: fields.tapType };
    if (fields.tapType === 'link') tap.url = fields.url;
    if (fields.tapType === 'call' || fields.tapType === 'whatsapp') tap.phone = fields.phone;
    if (fields.tapType === 'file') tap.file = files['tap.file']?.asset || null;
    if (fields.tapType === 'video') tap.video = files['tap.video']?.asset || null;

    const body = {
      name: fields.name,
      description: fields.description,
      businessId: fields.businessId,
      spot: fields.spot,
      states: spot?.national ? [] : fields.states,
      startDate: fields.startDate,
      endDate: fields.endDate,
      show,
      tap,
      ...(copiedFrom ? { copiedFrom } : {}),
    };

    setSaving(true);
    try {
      if (mode === 'edit') await axios.put(`/admin/bannerAds/ads/${ad.adId}`, body);
      else await axios.post('/admin/bannerAds/ads', body);
      // Saved: nothing to ask about or clean up on the way out. (Files the ad no longer uses
      // are removed by the server as part of the save.)
      leaving.current = true;
      router.push('/admin/profile/banner-ads/ads');
    } catch (error) {
      const data = error.response?.data;
      setErrors(data?.errors || [data?.message || 'Not saved. Check your connection and try again.']);
      setSaving(false);
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }
  };

  const places = spot ? settings[spot.placesSetting] : null;

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      {copiedFrom && (
        <p className="rounded-md border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          Booking again: everything is copied from ad {copiedFrom}. Choose the new dates and save.
        </p>
      )}

      <Section number={1} title="Who is it for">
        <div>
          <label htmlFor="ad-business" className="block text-sm font-medium text-slate-700">Business</label>
          <select id="ad-business" value={fields.businessId} onChange={(e) => set('businessId', e.target.value)} className={inputClass}>
            <option value="">Choose a business</option>
            {businesses.map((b) => (
              <option key={b.businessId} value={b.businessId}>{b.name}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            Not in the list? <Link href="/admin/profile/banner-ads/businesses" target="_blank" className="text-teal-700 underline">Add the business</Link>, then refresh this page. The platform&apos;s own ads are booked the same way, under a business of its own.
          </p>
        </div>
        <div>
          <label htmlFor="ad-name" className="block text-sm font-medium text-slate-700">Ad name</label>
          <input id="ad-name" value={fields.name} maxLength={rules.nameMax} onChange={(e) => set('name', e.target.value)} className={inputClass} placeholder="For example: Diwali sweets" />
          <p className="mt-1 text-xs text-slate-500">Only you see this. Up to {rules.nameMax} characters.</p>
        </div>
        <div>
          <label htmlFor="ad-description" className="block text-sm font-medium text-slate-700">Short description</label>
          <input id="ad-description" value={fields.description} maxLength={rules.descriptionMax} onChange={(e) => set('description', e.target.value)} className={inputClass} placeholder="For example: Fresh Diwali sweets, made daily" />
          <p className="mt-1 text-xs text-slate-500">Read out to visitors who cannot see the picture. Up to {rules.descriptionMax} characters.</p>
        </div>
      </Section>

      <Section number={2} title="Where and when">
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Spot</legend>
          <div className="mt-2 grid grid-cols-3 gap-3">
            {spots.map((s) => (
              <label key={s.id} className={`cursor-pointer rounded-md border p-3 ${fields.spot === s.id ? 'border-teal-700 bg-teal-50' : 'border-slate-300 bg-white'}`}>
                <input type="radio" name="spot" value={s.id} checked={fields.spot === s.id} onChange={() => set('spot', s.id)} className="mr-2" />
                <span className="font-semibold text-slate-900">{s.name}</span>
                <span className="mt-1 block text-xs text-slate-600">{s.pages}</span>
                <span className="mt-1 block text-xs text-slate-500">
                  {s.national ? `All of Australia - ${settings.nationalPlaces} places` : `By state - ${settings.localPlacesPerState} places per state`}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {spot && !spot.national && (
          <fieldset>
            <legend className="text-sm font-medium text-slate-700">States</legend>
            <p className="text-xs text-slate-500">The ad takes one of the {places} places in each state you tick.</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {allStates.map((state) => (
                <label key={state.code} className="flex items-center gap-2 text-sm text-slate-800">
                  <input type="checkbox" checked={fields.states.includes(state.code)} onChange={() => toggleState(state.code)} />
                  {state.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {spot?.national && (
          <p className="text-sm text-slate-600">The national strip shows to all of Australia, so there is no state to choose.</p>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="ad-start" className="block text-sm font-medium text-slate-700">Start date</label>
            <input id="ad-start" type="date" value={fields.startDate} onChange={(e) => set('startDate', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="ad-end" className="block text-sm font-medium text-slate-700">End date</label>
            <input id="ad-end" type="date" value={fields.endDate} min={fields.startDate || undefined} onChange={(e) => set('endDate', e.target.value)} className={inputClass} />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          The ad runs from the start of the first day to the end of the last day, on Sydney and Melbourne time, in every state.
          {fields.startDate && fields.endDate && fields.endDate >= fields.startDate && ` That is ${niceDay(fields.startDate)} to ${niceDay(fields.endDate)}.`}
        </p>
      </Section>

      <Section number={3} title="What shows in the spot" hint="One still picture, or one silent moving banner. Each ad stays on screen for the same time and then the next ad slides in.">
        {!spot && <p className="text-sm text-slate-500">Choose a spot first.</p>}
        {spot && (
          <>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm text-slate-800">
                <input type="radio" name="kind" checked={!moving} onChange={() => set('kind', 'still')} /> A still picture
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-800">
                <input type="radio" name="kind" checked={moving} onChange={() => set('kind', 'moving')} /> A moving banner (MP4, no sound, up to {settings.secondsPerAd} seconds)
              </label>
            </div>
            {shapes.map((shape) => (
              <div key={shape} className="rounded-md bg-slate-50 p-3">
                <p className="mb-2 text-sm font-semibold text-slate-900">{variants[shape].label}</p>
                <div className="space-y-2">
                  {moving && (
                    <AdFilePicker id={`${shape}.video`} title="Moving banner" purpose="moving" variant={shape} config={config} value={files[`${shape}.video`]} onChange={setFile(`${shape}.video`)} onBusy={onBusy} />
                  )}
                  <AdFilePicker id={`${shape}.picture`} title={moving ? 'Backup still picture (shows while the banner loads)' : 'Picture'} purpose="picture" variant={shape} config={config} value={files[`${shape}.picture`]} onChange={setFile(`${shape}.picture`)} onBusy={onBusy} />
                </div>
                <ShapePreview shape={variants[shape]} label={variants[shape].label.toLowerCase()} pictureUrl={files[`${shape}.picture`]?.asset?.url} videoUrl={moving ? files[`${shape}.video`]?.asset?.url : null} />
              </div>
            ))}
          </>
        )}
      </Section>

      <Section number={4} title="What happens when it is tapped" hint="Choose exactly one.">
        <div className="grid grid-cols-2 gap-3">
          {config.tapTypes.map((type) => (
            <label key={type} className={`cursor-pointer rounded-md border p-3 ${fields.tapType === type ? 'border-teal-700 bg-teal-50' : 'border-slate-300 bg-white'}`}>
              <input type="radio" name="tapType" value={type} checked={fields.tapType === type} onChange={() => set('tapType', type)} className="mr-2" />
              <span className="font-semibold text-slate-900">{TAP_LABELS[type]}</span>
              <span className="mt-1 block text-xs text-slate-600">{TAP_HINTS[type]}</span>
            </label>
          ))}
        </div>

        {fields.tapType === 'link' && (
          <div>
            <label htmlFor="ad-link" className="block text-sm font-medium text-slate-700">Web address</label>
            <input id="ad-link" type="url" value={fields.url} maxLength={rules.linkMax} onChange={(e) => set('url', e.target.value)} className={inputClass} placeholder="https://" />
          </div>
        )}
        {(fields.tapType === 'call' || fields.tapType === 'whatsapp') && (
          <div>
            <label htmlFor="ad-phone" className="block text-sm font-medium text-slate-700">
              {fields.tapType === 'call' ? 'Australian phone number' : 'Australian mobile number'}
            </label>
            <input id="ad-phone" type="tel" value={fields.phone} onChange={(e) => set('phone', e.target.value)} className={inputClass} placeholder="0412 345 678" />
          </div>
        )}
        {fields.tapType === 'file' && (
          <div>
            <AdFilePicker id="tap.file" title="Menu or flyer" purpose="flyer" config={config} value={files['tap.file']} onChange={setFile('tap.file')} onBusy={onBusy} />
            {files['tap.file']?.asset && (
              <div className="mt-2 flex items-start gap-3 text-xs text-slate-600">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={files['tap.file'].asset.url.replace(/\.pdf$/i, '.jpg')} alt="" className="h-28 w-auto rounded border border-slate-300" />
                <span>
                  First page shown.
                  {files['tap.file'].asset.pages ? ` ${files['tap.file'].asset.pages} page${files['tap.file'].asset.pages === 1 ? '' : 's'} in the file.` : ''}
                </span>
              </div>
            )}
          </div>
        )}
        {fields.tapType === 'video' && (
          <div>
            <AdFilePicker id="tap.video" title="Video that plays when tapped" purpose="tapVideo" config={config} value={files['tap.video']} onChange={setFile('tap.video')} onBusy={onBusy} />
            {files['tap.video']?.asset && (
              <video src={files['tap.video'].asset.url} controls muted playsInline className="mt-2 max-h-64 rounded border border-slate-300" />
            )}
            <p className="mt-2 text-xs text-slate-500">Sound is allowed, but the video starts silent. Put the key message on screen as text - many people never turn the sound on.</p>
          </div>
        )}
      </Section>

      {errors.length > 0 && (
        <div role="alert" data-testid="ad-form-errors" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">The ad was not saved.</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={saving || anyUploading} className="rounded-md bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          {saving ? 'Saving...' : mode === 'edit' ? 'Save changes' : 'Save ad'}
        </button>
        <button type="button" onClick={() => leave('/admin/profile/banner-ads/ads')} disabled={saving} className="text-sm font-medium text-slate-600 hover:text-slate-900">
          Cancel
        </button>
        {notOk.length > 0 && <span className="text-sm font-medium text-red-700">A file is NOT OK - replace it to save.</span>}
        {mode !== 'edit' && notOk.length === 0 && (
          <span className="text-xs text-slate-500">A saved ad is booked straight away and holds its place. Visitors see it only when the spot is switched on.</span>
        )}
      </div>
      {confirmBox}
    </form>
  );
}
