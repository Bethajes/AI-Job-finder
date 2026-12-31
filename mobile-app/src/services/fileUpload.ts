import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { Answer, PickedFile } from '../types';
import { t } from '../i18n';

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];

export const RESUME_PICKER_TYPES = [...ALLOWED_MIME_TYPES];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return t('{value} KB', { value: (bytes / 1024).toFixed(0) });
  return t('{value} MB', { value: (bytes / (1024 * 1024)).toFixed(1) });
}

function hasAllowedExtension(name: string): boolean {
  const lower = name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function validateResumeFile(file: PickedFile): string | null {
  const mime = file.mimeType ?? '';
  if (!ALLOWED_MIME_TYPES.includes(mime as (typeof ALLOWED_MIME_TYPES)[number]) && !hasAllowedExtension(file.name)) {
    return t('Only PDF, DOC, or DOCX files are allowed.');
  }
  if (file.size > MAX_RESUME_SIZE_BYTES) {
    return t('File is too large ({size}). Maximum size is 5 MB.', { size: formatFileSize(file.size) });
  }
  if (file.size === 0) {
    return t('The selected file is empty.');
  }
  return null;
}

/**
 * Opens the system document picker and returns a validated CV, or null when the
 * person closed it. Throws an Error with a message to show when the file is no good.
 */
export async function pickResume(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: RESUME_PICKER_TYPES,
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];
  const file: PickedFile = {
    uri: asset.uri,
    name: asset.name ?? 'resume.pdf',
    size: asset.size ?? 0,
    mimeType: asset.mimeType ?? null,
    file: asset.file,
  };

  const validationError = validateResumeFile(file);
  if (validationError) {
    throw new Error(validationError);
  }
  return file;
}

/** Opens the photo library and returns a square photo, or null. */
export async function pickPhoto(): Promise<PickedFile | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    // The server scales photos down anyway, so do not send more than needed.
    quality: 0.7,
  });
  if (result.canceled || !result.assets.length) return null;
  const asset = result.assets[0];
  return {
    uri: asset.uri,
    name: asset.fileName ?? 'photo.jpg',
    size: asset.fileSize ?? 0,
    mimeType: asset.mimeType ?? 'image/jpeg',
    file: asset.file,
  };
}

export function appendFile(form: FormData, field: string, picked: PickedFile): void {
  if (picked.file) {
    form.append(field, picked.file, picked.name);
    return;
  }
  // React Native reads the file from its address while sending.
  form.append(field, {
    uri: picked.uri,
    name: picked.name,
    type: picked.mimeType ?? 'application/octet-stream',
  } as unknown as Blob);
}

export interface ApplicationFormInput {
  jobId: string;
  /** A new file, or the id of a CV saved in the profile. */
  resume: PickedFile | string;
  coverLetter?: string;
  answers?: Answer[];
}

/** Builds the multipart/form-data body expected by POST /applications. */
export function buildApplicationForm(input: ApplicationFormInput): FormData {
  const form = new FormData();
  form.append('job_id', input.jobId);
  form.append('source', 'mobile');
  const letter = input.coverLetter?.trim();
  if (letter) form.append('cover_letter', letter);
  if (input.answers?.length) form.append('answers', JSON.stringify(input.answers));
  if (typeof input.resume === 'string') form.append('resume_id', input.resume);
  else appendFile(form, 'resume', input.resume);
  return form;
}
