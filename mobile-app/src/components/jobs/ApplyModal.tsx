import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useApplyToJob } from '../../hooks/useApplications';
import { useMakeResume, useResumes } from '../../hooks/useProfile';
import { t } from '../../i18n';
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
const MAX_ANSWER = 1000;

export function ApplyModal({ job, onClose }: { job: Job; onClose: () => void }) {
  const [letter, setLetter] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isChecked, setIsChecked] = useState(false);
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resumesQuery = useResumes();
  const makeResume = useMakeResume();
  const apply = useApplyToJob();

  const questions = job.questions ?? [];
  const answerTo = (question: string) => (answers[question] ?? '').trim();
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

  const make = () => {
    setError(null);
    makeResume.mutate(undefined, {
      onSuccess: (made) => setChosenId(made.id),
      onError: (failure) => setError(extractErrorMessage(failure)),
    });
  };

  const send = () => {
    if (!resume) {
      setError(t('Add your CV first.'));
      return;
    }
    setIsChecked(true);
    if (!questions.every(answerTo)) {
      setError(t('Answer each question of the employer.'));
      return;
    }
    setError(null);
    apply.mutate(
      {
        jobId: job.id,
        resume,
        coverLetter: letter,
        answers: questions.map((question) => ({ question, answer: answerTo(question) })),
      },
      {
        onSuccess: () => {
          onClose();
          showMessage(t('Your application for {title} was sent.', { title: job.title }));
        },
        onError: (failure) => setError(extractErrorMessage(failure)),
      },
    );
  };

  return (
    <Sheet
      visible
      title={t('Apply to {name}', { name: job.company.name })}
      onClose={onClose}
      footer={
        <Button
          title={t('Send application')}
          onPress={send}
          loading={apply.isPending}
          style={styles.send}
        />
      }
    >
      <Text style={styles.label}>{t('Your CV')}</Text>
      {resumesQuery.isLoading ? <Loading message={t('Loading your CVs')} /> : null}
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
        title={picked ? t('Choose another file') : t('Use a file from this phone')}
        variant="outline"
        onPress={() => void pick()}
      />
      <Text style={styles.hint}>{t('PDF or Word, up to 5 MB')}</Text>
      {resumes.length === 0 && resumesQuery.data && !picked ? (
        <View style={styles.make}>
          <Text style={styles.hint}>{t('No file? The app can make a CV from your profile.')}</Text>
          <Button
            title={t('Make a CV from my profile')}
            variant="outline"
            loading={makeResume.isPending}
            onPress={make}
          />
        </View>
      ) : null}

      {questions.length ? (
        <View style={styles.questions}>
          <Text style={styles.label}>{t('Questions of the employer')}</Text>
          {questions.map((question) => (
            <Input
              key={question}
              label={question}
              value={answers[question] ?? ''}
              onChangeText={(text) => setAnswers((all) => ({ ...all, [question]: text }))}
              error={isChecked && !answerTo(question) ? t('Write an answer') : undefined}
              multiline
              maxLength={MAX_ANSWER}
              style={styles.answer}
            />
          ))}
          <Text style={styles.hint}>
            {t('Never write a password, a PIN or bank details here.')}
          </Text>
        </View>
      ) : null}

      <Input
        label={t('Cover letter (optional)')}
        placeholder={t('Why are you a good fit for this job?')}
        value={letter}
        onChangeText={setLetter}
        multiline
        maxLength={MAX_LETTER}
        containerStyle={styles.letter}
      />
      <Text style={styles.hint}>
        {t('The employer sees your profile, email address and phone number.')}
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
  make: { marginTop: spacing.md, gap: spacing.sm },
  letter: { marginTop: spacing.lg, marginBottom: spacing.xs },
  questions: { marginTop: spacing.lg },
  answer: { minHeight: 64 },
  send: { flex: 1 },
});
