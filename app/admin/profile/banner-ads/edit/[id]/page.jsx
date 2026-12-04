'use client';

// Edit an ad. An ended ad cannot be changed - it is booked again instead.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import axios from '@/utils/axiosConfig';
import BannerAdsHeader from '../../components/BannerAdsHeader';
import AdForm from '../../components/AdForm';

export default function EditAdPage() {
  const { id } = useParams();
  const [ad, setAd] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    axios
      .get(`/admin/bannerAds/ads/${id}`)
      .then((res) => setAd(res.data.ad))
      .catch(() => setError('Could not find this ad.'));
  }, [id]);

  return (
    <>
      <BannerAdsHeader title={ad ? `Edit: ${ad.name}` : 'Edit ad'} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!ad && !error && <p className="text-sm text-slate-500">Loading...</p>}
      {ad && ad.label === 'ended' && (
        <p className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-700">
          This ad has ended and cannot be changed.{' '}
          <Link href={`/admin/profile/banner-ads/create?copy=${ad.adId}`} className="font-medium text-teal-700 underline">Book it again</Link> to run it for new dates.
        </p>
      )}
      {ad && ad.label !== 'ended' && <AdForm mode="edit" ad={ad} />}
    </>
  );
}
