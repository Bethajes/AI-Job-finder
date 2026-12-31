'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { downloadFile, getApiErrorMessage } from '@/lib/api';
import type { Application } from '@/types';

export function ResumeButton({ application }: { application: Application }) {
  const [busy, setBusy] = useState(false);
  if (!application.resume_file_name) return null;

  if (application.status === 'withdrawn') {
    return (
      <p className="text-sm text-muted-foreground">
        The CV is not available because the applicant withdrew.
      </p>
    );
  }

  async function download() {
    setBusy(true);
    try {
      await downloadFile(
        `/applications/${application.id}/resume`,
        `${application.applicant.full_name} - ${application.resume_file_name}`
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not download the CV'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" onClick={download} disabled={busy}>
      <Download /> {busy ? 'Downloading…' : 'Download CV'}
    </Button>
  );
}
