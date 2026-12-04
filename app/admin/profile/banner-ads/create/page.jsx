'use client';

// New ad, or "Book again" (?copy=AD-XXXX pre-fills everything except the dates).
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import axios from '@/utils/axiosConfig';
import BannerAdsHeader from '../components/BannerAdsHeader';
import AdForm from '../components/AdForm';

function CreateAd() {
  const copyId = useSearchParams().get('copy');
  const [source, setSource] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!copyId) return;
    axios
      .get(`/admin/bannerAds/ads/${copyId}`)
      .then((res) => setSource(res.data.ad))
      .catch(() => setError('Could not find the ad to book again.'));
  }, [copyId]);

  return (
    <>
      <BannerAdsHeader title={copyId ? 'Book again' : 'New ad'} subtitle="Files are checked as you pick them. Anything NOT OK must be replaced before the ad can be saved." />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {copyId && !source && !error && <p className="text-sm text-slate-500">Loading...</p>}
      {(!copyId || source) && <AdForm mode="create" ad={source} copiedFrom={source?.adId} />}
    </>
  );
}

export default function CreateAdPage() {
  return (
    <Suspense fallback={null}>
      <CreateAd />
    </Suspense>
  );
}
