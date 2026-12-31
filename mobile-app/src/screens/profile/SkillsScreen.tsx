import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  Chips,
  FormError,
  Input,
  Screen,
  SectionTitle,
  Select,
} from '../../components/common';
import { WithProfile } from '../../components/profile/WithProfile';
import { LANGUAGE_LEVELS } from '../../constants/labels';
import { spacing } from '../../constants/theme';
import { useReference } from '../../hooks/useProfile';
import { useSaveProfile } from '../../hooks/useSaveProfile';
import { SeekerProfile } from '../../types';

const TITLE = 'Skills and languages';
const MAX_SKILLS = 50;

export function SkillsScreen() {
  return <WithProfile title={TITLE}>{(profile) => <SkillsForm profile={profile} />}</WithProfile>;
}

/** Adds what was typed, split at commas, without repeating a skill. */
export function addSkills(skills: string[], typed: string): string[] {
  const known = new Set(skills.map((skill) => skill.toLowerCase()));
  const added = typed
    .split(',')
    .map((skill) => skill.trim())
    .filter((skill) => {
      const isNew = skill !== '' && !known.has(skill.toLowerCase());
      known.add(skill.toLowerCase());
      return isNew;
    });
  return [...skills, ...added].slice(0, MAX_SKILLS);
}

function SkillsForm({ profile }: { profile: SeekerProfile }) {
  const [skills, setSkills] = useState(profile.skills ?? []);
  const [typed, setTyped] = useState('');
  const [languages, setLanguages] = useState(profile.languages ?? []);
  const reference = useReference();
  const { save, isPending, error } = useSaveProfile();

  const add = () => {
    setSkills(addSkills(skills, typed));
    setTyped('');
  };

  return (
    <Screen
      title={TITLE}
      footer={
        <Button
          title="Save"
          loading={isPending}
          // Also what is typed but not added yet.
          onPress={() => void save({ skills: addSkills(skills, typed), languages })}
        />
      }
    >
      <SectionTitle>Skills</SectionTitle>
      <View style={styles.addRow}>
        <Input
          accessibilityLabel="Add a skill"
          placeholder="For example: Excel, bookkeeping"
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={add}
          maxLength={200}
          containerStyle={styles.addField}
        />
        <Button title="Add" variant="outline" fullWidth={false} onPress={add} />
      </View>
      <Chips>
        {skills.map((skill) => (
          <Chip
            key={skill}
            label={skill}
            onRemove={() => setSkills(skills.filter((item) => item !== skill))}
          />
        ))}
      </Chips>

      <SectionTitle>Languages</SectionTitle>
      {languages.map((language) => (
        <Card key={language.name}>
          <Select
            label={language.name}
            value={language.proficiency}
            options={LANGUAGE_LEVELS}
            onChange={(proficiency) =>
              setLanguages(
                proficiency
                  ? languages.map((item) =>
                      item.name === language.name ? { ...item, proficiency } : item,
                    )
                  : languages.filter((item) => item.name !== language.name),
              )
            }
          />
          <Button
            title={`Remove ${language.name}`}
            variant="ghost"
            fullWidth={false}
            onPress={() => setLanguages(languages.filter((item) => item.name !== language.name))}
          />
        </Card>
      ))}
      <Select
        label="Add a language"
        value={null}
        options={reference.languages.filter(
          ({ value }) => !languages.some((item) => item.name === value),
        )}
        allowOther
        onChange={(name) => {
          if (name && !languages.some((item) => item.name === name)) {
            setLanguages([...languages, { name, proficiency: 'fluent' }]);
          }
        }}
      />
      <FormError message={error} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  addRow: { flexDirection: 'row', gap: spacing.sm },
  addField: { flex: 1, marginBottom: 0 },
});
