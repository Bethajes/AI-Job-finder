'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import type { ApplicationFilters } from '@/hooks/useApplications';
import { t } from '@/i18n';
import { downloadFile, getApiErrorMessage } from '@/lib/api';

/** Everyone who fits the filters, on every page, as an Excel file. */
export function ExportButton({ filters }: { filters: ApplicationFilters }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const wanted = Object.entries(filters).filter(([, value]) => value) as [string, string][];
      await downloadFile(
        `/applications/company/export?${new URLSearchParams(wanted)}`,
        `${t('Applicants')}.xlsx`
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not download the list')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" onClick={() => void download()} disabled={busy}>
      <Download /> {busy ? t('Downloading…') : t('Download for Excel')}
    </Button>
  );
}
