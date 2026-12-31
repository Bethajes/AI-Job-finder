import { t } from '../../i18n';
import { JobMatch } from '../../types';

/** Why a job fits, in a few words: "Excel, Peachtree · In your city". */
export function reasonsOf({ skills, profession, place, experience }: JobMatch): string {
  return [
    profession && t('Your profession'),
    skills.length > 3
      ? `${skills.slice(0, 3).join(', ')} +${skills.length - 3}`
      : skills.join(', '),
    place === 'city' && t('In your city'),
    place === 'region' && t('In your region'),
    place === 'remote' && t('Remote'),
    experience && t('Your experience level'),
  ]
    .filter(Boolean)
    .join(' · ');
}
