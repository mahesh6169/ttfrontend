'use client';

// Platform Settings is split into sub pages, one per feature (feature 1017). This frame only
// adds the tabs; each sub page keeps its own heading.
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/profile/settings', label: 'General' },
  { href: '/admin/profile/settings/banner-ads', label: 'Banner Ads' },
];

export default function PlatformSettingsLayout({ children }) {
  const pathname = usePathname();
  return (
    <div>
      <nav aria-label="Platform settings pages" className="flex gap-1 border-b border-slate-200 bg-white px-4 pt-3 md:px-6">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={pathname === tab.href ? 'page' : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              pathname === tab.href ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
