import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useApplyToJob } from '../../hooks/useApplications';
import { useResumes } from '../../hooks/useProfile';
import { formatFileSize, pickResume } from '../../services/fileUpload';
import { Job, PickedFile } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { Button } from '../common/Button';
import { showMessage } from '../common/Dialogs';
import { Input } from '../common/Input';
import { FormError } from '../common/Layout';
import { Loading } from '../common/Loading';
import { Sheet } from '../common/Sheet';

const MAX_LETTER = 5000;

export function ApplyModal({ job, onClose }: { job: Job; onClose: () => void }) {
  const [letter, setLetter] = useState('');
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resumesQuery = useResumes();
  const apply = useApplyToJob();

  const resumes = resumesQuery.data ?? [];
  const defaultId = resumes.find((resume) => resume.is_default)?.id ?? null;
  const resume = picked ?? chosenId ?? defaultId;

  const pick = async () => {
    setError(null);
    try {
      const file = await pickResume();
      if (file) setPicked(file);
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  };

  const send = () => {
    if (!resume) {
      setError('Add your CV first.');
      return;
    }
    setError(null);
    apply.mutate(
      { jobId: job.id, resume, coverLetter: letter },
      {
        onSuccess: () => {
          onClose();
          showMessage(`Your application for ${job.title} was sent.`);
        },
        onError: (failure) => setError(extractErrorMessage(failure)),
      },
    );
  };

  return (
    <Sheet
      visible
      title={`Apply to ${job.company.name}`}
      onClose={onClose}
      footer={
        <Button
          title="Send application"
          onPress={send}
          loading={apply.isPending}
          style={styles.send}
        />
      }
    >
      <Text style={styles.label}>Your CV</Text>
      {resumesQuery.isLoading ? <Loading message="Loading your CVs" /> : null}
      {resumes.map(({ id, file_name, size_bytes }) => (
        <FileRow
          key={id}
          name={file_name}
          size={size_bytes}
          selected={resume === id}
          onPress={() => {
            setPicked(null);
            setChosenId(id);
          }}
        />
      ))}
      {picked ? (
        <FileRow name={picked.name} size={picked.size} selected onPress={() => void pick()} />
      ) : null}
      <Button
        title={picked ? 'Choose another file' : 'Use a file from this phone'}
        variant="outline"
        onPress={() => void pick()}
      />
      <Text style={styles.hint}>PDF or Word, up to 5 MB</Text>

      <Input
        label="Cover letter (optional)"
        placeholder="Why are you a good fit for this job?"
        value={letter}
        onChangeText={setLetter}
        multiline
        maxLength={MAX_LETTER}
        containerStyle={styles.letter}
      />
      <Text style={styles.hint}>
        The employer sees your profile, email address and phone number.
      </Text>
      <FormError message={error} />
    </Sheet>
  );
}

function FileRow({
  name,
  size,
  selected,
  onPress,
}: {
  name: string;
  size: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={name}
      onPress={onPress}
      style={[styles.file, selected && styles.fileSelected]}
    >
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={20}
        color={selected ? colors.primary : colors.textMuted}
      />
      <View style={styles.fileText}>
        <Text style={styles.fileName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.hint}>{formatFileSize(size)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: spacing.sm,
    fontSize: fontSize.sm,
    fontFamily: fontFamily.medium,
    color: colors.text,
  },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    marginBottom: spacing.sm,
    padding: spacing.sm + 4,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  fileSelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  fileText: { flex: 1 },
  fileName: { fontSize: fontSize.md, fontFamily: fontFamily.medium, color: colors.text },
  hint: { marginTop: spacing.xs, fontSize: fontSize.sm, color: colors.textMuted },
  letter: { marginTop: spacing.lg, marginBottom: spacing.xs },
  send: { flex: 1 },
});
