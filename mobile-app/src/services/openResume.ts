import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import apiClient from '../api/client';
import { UPLOAD_TIMEOUT_MS } from '../config';
import { Resume } from '../types';

/** Downloads one of the person's own CVs and hands it to an app that can show it. */
export async function openResume({ id, file_name }: Resume): Promise<void> {
  const { data } = await apiClient.get<ArrayBuffer>(`/profiles/me/resumes/${id}/file`, {
    responseType: 'arraybuffer',
    timeout: UPLOAD_TIMEOUT_MS,
  });

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([data]));
    const link = document.createElement('a');
    link.href = url;
    link.download = file_name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  // The name came from the person's own phone, but keep it from leaving the folder.
  const file = new File(Paths.cache, file_name.replace(/[/\\:]/g, '_'));
  file.create({ overwrite: true });
  file.write(new Uint8Array(data));
  try {
    await Sharing.shareAsync(file.uri);
  } finally {
    file.delete();
  }
}
