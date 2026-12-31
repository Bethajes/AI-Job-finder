import { Share } from 'react-native';

import { EMPLOYER_APP_URL } from '../config';
import { t } from '../i18n';

/** Shares some lines and the address of a web page that opens without the app. */
export async function shareLink(lines: (string | null | undefined)[], path: string) {
  const message = [...lines.filter(Boolean), t('Found on JobFinder'), EMPLOYER_APP_URL + path];
  // Rejects when the person closes the share sheet on the web.
  await Share.share({ message: message.join('\n') }).catch(() => undefined);
}
