import { Briefcase, Building2, LayoutDashboard, Settings, Users, type LucideIcon } from 'lucide-react';
import type { Text } from '@/i18n';

export const NAV_ITEMS: { href: string; label: Text; icon: LucideIcon }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/applicants', label: 'Applicants', icon: Users },
  { href: '/profile', label: 'Company', icon: Building2 },
  { href: '/settings', label: 'Settings', icon: Settings },
];
