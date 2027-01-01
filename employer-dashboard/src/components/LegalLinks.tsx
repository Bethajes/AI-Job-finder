'use client';

import { useAbout } from '@/hooks/useAbout';
import { t } from '@/i18n';

/** Nothing until there are terms and a privacy policy. */
export function LegalLinks() {
  const { data } = useAbout();
  if (!data?.terms_url || !data.privacy_url) return null;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      {[
        [t('Terms of use'), data.terms_url],
        [t('Privacy policy'), data.privacy_url],
      ].map(([label, url]) => (
        <a
          key={label}
          href={url}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary hover:underline"
        >
          {label}
        </a>
      ))}
    </span>
  );
}
