import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import apiClient from '../api/client';
import { UPLOAD_TIMEOUT_MS } from '../config';
import { Resume } from '../types';

/** Downloads one of the person's own files and hands it to an app that can show or keep it. */
async function openFile(path: string, name: string): Promise<void> {
  const { data } = await apiClient.get<ArrayBuffer>(path, {
    responseType: 'arraybuffer',
    timeout: UPLOAD_TIMEOUT_MS,
  });

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([data]));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  // The name came from the person's own phone, but keep it from leaving the folder.
  const file = new File(Paths.cache, name.replace(/[/\\:]/g, '_'));
  file.create({ overwrite: true });
  file.write(new Uint8Array(data));
  try {
    await Sharing.shareAsync(file.uri);
  } finally {
    file.delete();
  }
}

export const openResume = ({ id, file_name }: Resume) =>
  openFile(`/profiles/me/resumes/${id}/file`, file_name);

/** Everything that JobFinder keeps about the person, as a ZIP file. */
export const openMyData = () => openFile('/users/me/data', 'jobfinder-my-data.zip');
