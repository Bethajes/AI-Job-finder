import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '@/lib/navigation';
import { proxy } from '@/proxy';

const HOME = '/dashboard';

/** Where a visitor ends up, or null when the page opens. */
function redirect(path: string, signedIn: boolean) {
  const request = new NextRequest(`https://app.example${path}`, {
    headers: signedIn ? { cookie: `${SESSION_COOKIE}=1` } : {},
  });
  const location = proxy(request).headers.get('location');
  return location && location.replace('https://app.example', '');
}

describe('redirects', () => {
  it('sends visitors to sign in, and back afterwards', () => {
    expect(redirect('/jobs', false)).toBe('/login?next=%2Fjobs');
    expect(redirect('/login', false)).toBeNull();
  });

  it('opens the public pages for everyone', () => {
    for (const path of ['/job', '/job?q=nurse', '/company/abay', '/help', '/delete-account', '/robots.txt', '/sitemap.xml']) {
      expect(redirect(path, false)).toBeNull();
    }
    expect(redirect('/jobs', false)).not.toBeNull();
    expect(redirect('/job/1', false)).toBeNull();
    expect(redirect('/job/1', true)).toBeNull();
    expect(redirect('/jobs/1/edit', false)).toBe('/login?next=%2Fjobs%2F1%2Fedit');
  });

  it('keeps signed-in people away from the sign-in page', () => {
    expect(redirect('/login', true)).toBe(HOME);
    expect(redirect('/jobs', true)).toBeNull();
  });
});
