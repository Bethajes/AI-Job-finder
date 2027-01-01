import { Linking } from 'react-native';

import { showError } from '../components/common';
import { t } from '../i18n';

/** Opens a web page or an email. Shows its address if the phone cannot. */
export function openPage(address: string): void {
  void Linking.openURL(address).catch(() =>
    showError(
      address.startsWith('mailto:')
        ? t('Write to {address}', { address: address.slice('mailto:'.length) })
        : t('Open {address} in your browser.', { address }),
    ),
  );
}
