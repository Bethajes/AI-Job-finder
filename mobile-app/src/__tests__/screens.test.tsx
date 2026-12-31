import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { applicationsApi, authApi, jobsApi, profileApi } from '../api';
import { Dialogs } from '../components/common';
import { ApplicationDetailScreen } from '../screens/main/ApplicationDetailScreen';
import { RecommendedJobsScreen } from '../screens/main/RecommendedJobsScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { SkillsScreen } from '../screens/profile/SkillsScreen';
import { queryClient } from '../services/queryClient';
import { ApplicationDetail, RecommendedJobsResponse, SeekerProfile } from '../types';

const Stack = createNativeStackNavigator();
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function show(component: React.ComponentType<any>, params?: object) {
  await render(
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider initialMetrics={metrics}>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Test" component={component} initialParams={params} />
          </Stack.Navigator>
        </NavigationContainer>
        <Dialogs />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

afterEach(() => {
  queryClient.clear();
  jest.restoreAllMocks();
});

describe('signing in', () => {
  it('explains what is missing and does not send anything', async () => {
    const login = jest.spyOn(authApi, 'login');
    await show(LoginScreen);
    await press('Sign in');
    expect(await screen.findByText('Enter a valid email address')).toBeOnTheScreen();
    expect(screen.getByText('Enter your password')).toBeOnTheScreen();
    expect(login).not.toHaveBeenCalled();
  });

  it('shows why it did not work', async () => {
    jest.spyOn(authApi, 'login').mockRejectedValue(new Error('Incorrect email or password'));
    await show(LoginScreen);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'sara@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong');
    await press('Sign in');
    expect(await screen.findByText('Incorrect email or password')).toBeOnTheScreen();
  });
});

describe('an application', () => {
  const application = {
    id: 'a1',
    job_id: 'j1',
    status: 'interviewed',
    interview_date: '2030-01-07T07:00:00Z',
    cover_letter: 'Dear employer',
    resume_file_name: 'cv.pdf',
    job: { title: 'Accountant', company_name: 'Abay' },
    status_changes: [
      { status: 'applied', changed_at: '2026-12-01T07:00:00Z' },
      { status: 'viewed', changed_at: '2026-12-02T07:00:00Z' },
    ],
  } as ApplicationDetail;

  it('is only withdrawn after confirming', async () => {
    jest.spyOn(applicationsApi, 'getById').mockResolvedValue(application);
    const withdraw = jest.spyOn(applicationsApi, 'withdraw').mockResolvedValue();
    await show(ApplicationDetailScreen, { applicationId: 'a1' });
    expect(await screen.findByText('Under review')).toBeOnTheScreen();

    await press('Withdraw application');
    await press('Cancel');
    expect(withdraw).not.toHaveBeenCalled();

    await press('Withdraw application');
    await press('Withdraw');
    await waitFor(() => expect(withdraw.mock.calls[0][0]).toBe('a1'));
  });

  it('cannot be withdrawn when it is finished', async () => {
    jest.spyOn(applicationsApi, 'getById').mockResolvedValue({ ...application, status: 'rejected' });
    await show(ApplicationDetailScreen, { applicationId: 'a1' });
    expect(await screen.findByText('Not selected')).toBeOnTheScreen();
    expect(screen.queryByText('Withdraw application')).toBeNull();
  });
});

it('saves a skill that was typed but not added', async () => {
  const profile = { skills: ['Excel'], languages: [] } as unknown as SeekerProfile;
  jest.spyOn(profileApi, 'get').mockResolvedValue(profile);
  jest.spyOn(profileApi, 'reference').mockResolvedValue({
    regions: [],
    industries: [],
    languages: ['Amharic'],
  });
  const update = jest.spyOn(profileApi, 'update').mockRejectedValue(new Error('No connection'));
  await show(SkillsScreen);
  await fireEvent.changeText(await screen.findByLabelText('Add a skill'), 'Typing');
  await press('Save');
  expect(await screen.findByText('No connection')).toBeOnTheScreen();
  expect(update.mock.calls[0][0]).toEqual({ skills: ['Excel', 'Typing'], languages: [] });
});

describe('jobs that fit', () => {
  const none = {
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    pages: 1,
    has_next: false,
    has_previous: false,
    needs_profile: false,
  };

  it('say why', async () => {
    const job = {
      id: 'j1',
      title: 'Accountant',
      employment_type: 'full-time',
      experience_level: 'mid',
      company: { name: 'Abay' },
      match: {
        skills: ['Excel', 'Tax', 'Audit', 'IFRS'],
        profession: false,
        place: 'city',
        experience: true,
      },
    } as RecommendedJobsResponse['items'][number];
    jest.spyOn(jobsApi, 'recommended').mockResolvedValue({ ...none, total: 1, items: [job] });
    await show(RecommendedJobsScreen);
    expect(
      await screen.findByText('Excel, Tax, Audit +1 · In your city · Your experience level'),
    ).toBeOnTheScreen();
  });

  it('ask for skills when the profile has none', async () => {
    jest.spyOn(jobsApi, 'recommended').mockResolvedValue({ ...none, needs_profile: true });
    await show(RecommendedJobsScreen);
    expect(await screen.findByText('Which jobs fit you?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add your skills' })).toBeOnTheScreen();
  });
});
