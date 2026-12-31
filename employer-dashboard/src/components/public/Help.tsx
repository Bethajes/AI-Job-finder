'use client';

import Link from 'next/link';
import { PublicPage } from '@/components/public/PublicPage';
import { AskUs } from '@/components/public/AskUs';
import { t } from '@/i18n';

export function Help() {
  const answers = [
    [
      t('How do I apply for a job?'),
      t('Create an account in the JobFinder app, add your CV or make one from your profile, open a job and tap Apply. The app shows every step of your application.'),
    ],
    [
      t('Does it cost anything to apply?'),
      t('No. Never pay money to get a job. If an employer asks for money, report the job or the message.'),
    ],
    [
      t('How do I report something?'),
      t('Open the job and choose Report this job, or choose Report under a message. The other side is not told who reported it.'),
    ],
    [
      t('How do I stop somebody from writing to me?'),
      t('Block them in the messages of the application. You can unblock them in the same place.'),
    ],
    [
      t('Who can see my CV?'),
      t('Only the companies that you apply to, for the application you sent it with.'),
    ],
    [
      t('How do I get a copy of my data?'),
      t('Sign in and choose Download my data in the settings.'),
    ],
  ];

  return (
    <PublicPage>
      <h1 className="text-2xl font-bold">{t('Help')}</h1>
      <dl className="space-y-5">
        {answers.map(([question, answer]) => (
          <div key={question} className="space-y-1">
            <dt className="font-semibold">{question}</dt>
            <dd className="text-muted-foreground">{answer}</dd>
          </div>
        ))}
        <div className="space-y-1">
          <dt className="font-semibold">{t('How do I delete my account?')}</dt>
          <dd>
            <Link href="/delete-account" className="font-medium text-primary hover:underline">
              {t('Delete your account on this website')}
            </Link>
          </dd>
        </div>
      </dl>
      <AskUs />
    </PublicPage>
  );
}
