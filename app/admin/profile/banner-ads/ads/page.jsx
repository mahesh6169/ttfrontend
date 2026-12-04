'use client';

// All ads (feature 1017): every ad with its spot, states, dates and whether it is Running,
// Upcoming, Paused or Ended. Pause frees the ad's place; an ad that has been shown to visitors
// can be ended but never deleted, so its numbers stay for the report.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from '@/utils/axiosConfig';
import BannerAdsHeader from '../components/BannerAdsHeader';
import useConfirm from '../components/useConfirm';
import { niceDay, TAP_LABELS, LABEL_STYLES, LABEL_WORDS } from '@/utils/bannerAds/adFiles';

const FILTERS = ['all', 'running', 'upcoming', 'paused', 'ended'];
const SPOT_NAMES = { NATIONAL: 'National strip', LOCAL_TOP: 'Local top banner', IN_LIST: 'In-list box' };

export default function AllAdsPage() {
  const [ads, setAds] = useState(null);
  const [filter, setFilter] = useState('all');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [ask, confirmBox] = useConfirm();

  const load = () =>
    axios
      .get('/admin/bannerAds/ads')
      .then((res) => setAds(res.data.ads || []))
      .catch(() => setMessage({ type: 'error', text: 'Could not load the ads. Refresh the page to try again.' }));

  useEffect(() => {
    load();
  }, []);

  const act = async (ad, action, question) => {
    if (question && !(await ask(question))) return;
    setMessage({ type: '', text: '' });
    try {
      if (action === 'delete') await axios.delete(`/admin/bannerAds/ads/${ad.adId}`);
      else await axios.patch(`/admin/bannerAds/ads/${ad.adId}/status`, { action });
      const done = { pause: 'paused - its place is free', activate: 'active again', end: 'ended', delete: 'deleted' }[action];
      setMessage({ type: 'success', text: `"${ad.name}" is ${done}.` });
      await load();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'That did not work. Please try again.' });
    }
  };

  const shown = (ads || []).filter((ad) => filter === 'all' || ad.label === filter);
  const count = (name) => (ads || []).filter((ad) => name === 'all' || ad.label === name).length;
  const button = 'font-medium text-teal-700 hover:underline';

  return (
    <>
      <BannerAdsHeader title="All ads" subtitle="Running and upcoming ads hold a place. Paused and ended ads do not." />

      <div className="mb-4 flex gap-2" role="tablist" aria-label="Filter ads">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={filter === name}
            onClick={() => setFilter(name)}
            className={`rounded-full px-3 py-1 text-sm font-medium ${filter === name ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'}`}
          >
            {name === 'all' ? 'All' : LABEL_WORDS[name]} ({count(name)})
          </button>
        ))}
      </div>

      {message.text && (
        <p role="status" className={`mb-3 rounded-md p-3 text-sm ${message.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' : 'bg-teal-50 text-teal-900 border border-teal-200'}`}>
          {message.text}
        </p>
      )}

      {!ads && !message.text && <p className="text-sm text-slate-500">Loading...</p>}
      {ads && shown.length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          {ads.length === 0 ? 'No ads yet. Use "New ad" to book the first one.' : 'No ads in this list.'}
        </p>
      )}

      {shown.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Ad</th>
                <th className="px-4 py-3">Spot</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Shown / tapped</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((ad) => (
                <tr key={ad.adId} className="align-top" data-testid={`ad-${ad.adId}`}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{ad.name}</p>
                    <p className="text-slate-600">{ad.business?.name || 'Unknown business'}</p>
                    <p className="text-xs text-slate-500">
                      {ad.show?.kind === 'moving' ? 'Moving banner' : 'Still picture'} - tap: {TAP_LABELS[ad.tap?.type] || 'Nothing'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {SPOT_NAMES[ad.spot] || ad.spot}
                    <p className="text-xs text-slate-500">{ad.spot === 'NATIONAL' ? 'All of Australia' : (ad.states || []).join(', ')}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {niceDay(ad.schedule?.startDate)} to {niceDay(ad.schedule?.endDate)}
                    {ad.label === 'running' && (
                      <p className="text-xs text-slate-500">
                        {ad.daysLeft === 0 ? 'Last day today' : `${ad.daysLeft} day${ad.daysLeft === 1 ? '' : 's'} left`}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${LABEL_STYLES[ad.label]}`}>{LABEL_WORDS[ad.label]}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {ad.counters?.impressions || 0} / {ad.counters?.clicks || 0}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {ad.label !== 'ended' && (
                        <Link href={`/admin/profile/banner-ads/edit/${ad.adId}`} className={button}>Edit</Link>
                      )}
                      {(ad.label === 'running' || ad.label === 'upcoming') && (
                        <button type="button" className={button} onClick={() => act(ad, 'pause')}>Pause</button>
                      )}
                      {ad.label === 'paused' && (
                        <button type="button" className={button} onClick={() => act(ad, 'activate')}>Activate</button>
                      )}
                      <Link href={`/admin/profile/banner-ads/create?copy=${ad.adId}`} className={button}>Book again</Link>
                      {ad.label !== 'ended' && (
                        <button type="button" className="font-medium text-amber-700 hover:underline" onClick={() => act(ad, 'end', { title: `End "${ad.name}" now?`, message: 'This cannot be undone. Its numbers are kept.', confirmText: 'End ad' })}>
                          End
                        </button>
                      )}
                      {!ad.hasRun && (
                        <button type="button" className="font-medium text-red-700 hover:underline" onClick={() => act(ad, 'delete', { title: `Delete "${ad.name}"?`, message: 'It has never been shown, so nothing is lost.', confirmText: 'Delete' })}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirmBox}
    </>
  );
}
