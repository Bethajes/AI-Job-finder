import { Briefcase } from 'lucide-react';
import { LanguageChoice } from '@/components/LanguageChoice';
import { LegalLinks } from '@/components/LegalLinks';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface AuthCardProps {
  title: string;
  description: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}

/** Shared frame for every signed-out page. */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Briefcase className="size-5" aria-hidden />
          </span>
          <span className="text-xl font-semibold">JobFinder</span>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              <h1>{title}</h1>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          {children && <CardContent>{children}</CardContent>}
          {footer && (
            <CardFooter className="justify-center text-sm text-muted-foreground">
              {footer}
            </CardFooter>
          )}
        </Card>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <LanguageChoice />
          <LegalLinks />
        </div>
      </div>
    </main>
  );
}
