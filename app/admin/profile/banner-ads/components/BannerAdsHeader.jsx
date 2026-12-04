'use client';

// Title row for every admin Banner Ads page: the page name, the links between the pages and the
// Help / Information button (opens in a new tab so a half-filled form is never lost).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FaQuestionCircle, FaPlusCircle } from 'react-icons/fa';

const PAGES = [
  { href: '/admin/profile/banner-ads', label: 'What runs where' },
  { href: '/admin/profile/banner-ads/ads', label: 'All ads' },
  { href: '/admin/profile/banner-ads/businesses', label: 'Businesses' },
  { href: '/admin/profile/banner-ads/metrics', label: 'Metrics' },
  { href: '/admin/profile/settings/banner-ads', label: 'Settings' },
];

export default function BannerAdsHeader({ title, subtitle }) {
  const pathname = usePathname();
  return (
    <div className="mb-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <Link
            href="/admin/profile/banner-ads/help"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <FaQuestionCircle className="text-teal-700" /> Help / Information
          </Link>
          <Link
            href="/admin/profile/banner-ads/create"
            className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            <FaPlusCircle /> New ad
          </Link>
        </div>
      </div>
      <nav aria-label="Banner ads pages" className="mt-4 flex gap-1 border-b border-slate-200">
        {PAGES.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              pathname === page.href
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {page.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
