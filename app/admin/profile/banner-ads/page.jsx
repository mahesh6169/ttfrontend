'use client';

// Banner Ads front page (feature 1017): the "what runs where" board - for each spot and state,
// how many places are taken and free today and which businesses hold them - and the ads that
// end within the next two weeks, so renewals can be chased before a place goes empty.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from '@/utils/axiosConfig';
import BannerAdsHeader from './components/BannerAdsHeader';
import { niceDay } from '@/utils/bannerAds/adFiles';

const Dots = ({ taken, places }) => (
  <span className="inline-flex items-center gap-1" aria-hidden="true">
    {Array.from({ length: places }, (_, i) => (
      <span key={i} className={`h-3 w-3 rounded-full ${i < taken ? 'bg-teal-700' : 'border border-slate-400 bg-white'}`} />
    ))}
  </span>
);

const AdLinks = ({ ads, withDates }) =>
  ads.length === 0 ? (
    <span className="text-slate-400">-</span>
  ) : (
    <ul className="space-y-0.5">
      {ads.map((ad) => (
        <li key={ad.adId}>
          <Link href={`/admin/profile/banner-ads/edit/${ad.adId}`} className="font-medium text-teal-800 hover:underline">
            {ad.businessName}
          </Link>
          <span className="text-slate-500">
            {' '}
            - {ad.name}
            {withDates ? `, from ${niceDay(ad.startDate)}` : `, until ${niceDay(ad.endDate)}`}
          </span>
        </li>
      ))}
    </ul>
  );

export default function BannerAdsBoardPage() {
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    axios
      .get('/admin/bannerAds/board')
      .then((res) => setBoard(res.data))
      .catch(() => setError('Could not load the board. Refresh the page to try again.'));
  }, []);

  return (
    <>
      <BannerAdsHeader
        title="Banner Ads"
        subtitle={board ? `What runs where today, ${niceDay(board.today)} (Sydney and Melbourne time).` : 'What runs where today.'}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!board && !error && <p className="text-sm text-slate-500">Loading...</p>}

      {board && (
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5" data-testid="ending-soon">
            <h2 className="text-lg font-semibold text-slate-900">Ending soon</h2>
            <p className="text-sm text-slate-600">Running ads that end within {board.endingSoonDays} days. A good time to ask about renewing.</p>
            {board.endingSoon.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Nothing ends in the next {board.endingSoonDays} days.</p>
            ) : (
              <table className="mt-3 min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-4">Business</th>
                    <th className="py-2 pr-4">Ad</th>
                    <th className="py-2 pr-4">Spot</th>
                    <th className="py-2 pr-4">Ends</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {board.endingSoon.map((ad) => (
                    <tr key={ad.adId}>
                      <td className="py-2 pr-4 font-medium text-slate-900">{ad.businessName}</td>
                      <td className="py-2 pr-4 text-slate-700">{ad.name}</td>
                      <td className="whitespace-nowrap py-2 pr-4 text-slate-700">
                        {ad.spotName}
                        {ad.states.length > 0 && <span className="text-slate-500"> - {ad.states.join(', ')}</span>}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-4 text-slate-700">
                        {niceDay(ad.endDate)}{' '}
                        <span className="font-medium text-amber-700">
                          ({ad.daysLeft === 0 ? 'today' : `in ${ad.daysLeft} day${ad.daysLeft === 1 ? '' : 's'}`})
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        <Link href={`/admin/profile/banner-ads/create?copy=${ad.adId}`} className="font-medium text-teal-700 hover:underline">
                          Book again
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {board.spots.map((spot) => (
            <section key={spot.id} className="rounded-lg border border-slate-200 bg-white p-5" data-testid={`board-${spot.id}`}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-900">{spot.name}</h2>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${spot.on ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700'}`}>
                  {spot.on ? 'Switched on for visitors' : 'Switched off - visitors see nothing'}
                </span>
              </div>
              <p className="text-sm text-slate-600">
                {spot.national ? `All of Australia - ${spot.places} places.` : `${spot.places} places in each state.`}
              </p>
              <table className="mt-3 min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                    <th className="w-56 py-2 pr-4">{spot.national ? 'Where' : 'State'}</th>
                    <th className="w-56 py-2 pr-4">Places today</th>
                    <th className="py-2 pr-4">Running today</th>
                    <th className="py-2">Booked for later</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {spot.rows.map((row) => (
                    <tr key={row.state} className="align-top" data-testid={`board-${spot.id}-${row.state}`}>
                      <td className="py-2 pr-4 font-medium text-slate-900">{row.stateName}</td>
                      <td className="whitespace-nowrap py-2 pr-4 text-slate-700">
                        <Dots taken={row.taken} places={row.places} />{' '}
                        <span className="ml-1">
                          {row.taken} of {row.places} taken
                        </span>
                        {row.free === 0 && <span className="ml-2 font-semibold text-amber-700">Full</span>}
                      </td>
                      <td className="py-2 pr-4"><AdLinks ads={row.running} /></td>
                      <td className="py-2"><AdLinks ads={row.upcoming} withDates /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
