'use client';

import Link from 'next/link';
import { Briefcase, Building2, LogOut, Settings } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/useAuth';
import { t } from '@/i18n';

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="flex h-16 shrink-0 items-center justify-end gap-2 border-b bg-background px-4 md:px-6">
      <Link href="/dashboard" className="mr-auto flex items-center gap-2 font-semibold md:hidden">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Briefcase className="size-4" aria-hidden />
        </span>
        JobFinder
      </Link>
      {user && (
        <>
          <NotificationBell />
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={t('Your account')} className="rounded-full">
              <Avatar>
                <AvatarFallback className="text-xs">
                  {`${user.first_name[0] ?? ''}${user.last_name[0] ?? ''}`.toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>
                <p className="truncate">{`${user.first_name} ${user.last_name}`}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/profile">
                  <Building2 /> {t('Company')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings">
                  <Settings /> {t('Settings')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void logout()}>
                <LogOut /> {t('Sign out')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </header>
  );
}
