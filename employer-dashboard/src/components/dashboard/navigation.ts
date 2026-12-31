import { Briefcase, Building2, LayoutDashboard, Settings, Users } from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/applicants', label: 'Applicants', icon: Users },
  { href: '/profile', label: 'Company', icon: Building2 },
  { href: '/settings', label: 'Settings', icon: Settings },
];
