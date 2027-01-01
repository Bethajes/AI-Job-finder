import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  applicationsApi,
  authApi,
  companiesApi,
  jobsApi,
  messagesApi,
  aboutApi,
  notificationsApi,
  profileApi,
  savedJobsApi,
  savedSearchesApi,
} from '../api';
import { Dialogs } from '../components/common';
import { ApplyModal } from '../components/jobs';
import { ApplicationDetailScreen } from '../screens/main/ApplicationDetailScreen';
import { CompanyScreen } from '../screens/main/CompanyScreen';
import { JobDetailScreen } from '../screens/main/JobDetailScreen';
import { JobsScreen } from '../screens/main/JobsScreen';
import { MessagesScreen } from '../screens/main/MessagesScreen';
import { RecommendedJobsScreen } from '../screens/main/RecommendedJobsScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { VisitorHomeScreen } from '../screens/main/VisitorHomeScreen';
import { SkillsScreen } from '../screens/profile/SkillsScreen';
import { queryClient } from '../services/queryClient';
import { useAuthStore } from '../store';
import {
  ApplicationDetail,
  ChatMessage,
  Company,
  Job,
  JobDetailResponse,
  MessagesResponse,
  NotificationPreferences,
  RecommendedJobsResponse,
  Resume,
  SeekerProfile,
} from '../types';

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
            <Stack.Screen name="Register" component={RegisterScreen} />
          </Stack.Navigator>
        </NavigationContainer>
        <Dialogs />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => useAuthStore.setState({ isAuthenticated: true }));
afterEach(() => {
  queryClient.clear();
  jest.restoreAllMocks();
  jest.clearAllMocks();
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

describe('registering', () => {
  const fill = async () => {
    for (const [label, value] of [
      ['First name', 'Sara'],
      ['Last name', 'Tesfaye'],
      ['Email', 'sara@example.com'],
      ['Password', 'a-long-password'],
    ]) {
      await fireEvent.changeText(screen.getByLabelText(label), value);
    }
  };

  it('needs the terms once there are any', async () => {
    jest.spyOn(aboutApi, 'get').mockResolvedValue({
      terms_url: 'https://example.com/terms',
      privacy_url: 'https://example.com/privacy',
      support_email: null,
    });
    const send = jest.spyOn(authApi, 'register').mockRejectedValue(new Error('No connection'));
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await show(RegisterScreen);
    await fireEvent.press(await screen.findByRole('link', { name: 'Privacy policy' }));
    expect(open).toHaveBeenCalledWith('https://example.com/privacy');
    await fill();
    await press('Create account');
    expect(await screen.findByText('Accept them to create an account.')).toBeOnTheScreen();
    expect(send).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('checkbox', { name: /I have read and accept/ }));
    await press('Create account');
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0]).toMatchObject({ accepts_terms: true });
  });

  it('does not mention terms before there are any', async () => {
    jest
      .spyOn(aboutApi, 'get')
      .mockResolvedValue({ terms_url: null, privacy_url: null, support_email: null });
    const send = jest.spyOn(authApi, 'register').mockRejectedValue(new Error('No connection'));
    await show(RegisterScreen);
    await fill();
    expect(screen.queryByRole('checkbox', { name: /I have read and accept/ })).toBeNull();
    await press('Create account');
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });
});

describe('an application', () => {
  const application = {
    id: 'a1',
    job_id: 'j1',
    status: 'interviewed',
    interview_date: '2030-01-07T07:00:00Z',
    cover_letter: 'Dear employer',
    answers: [{ question: 'When can you start?', answer: 'On Monday' }],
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
    expect(screen.getByText('On Monday')).toBeOnTheScreen();

    await press('Withdraw application');
    await press('Cancel');
    expect(withdraw).not.toHaveBeenCalled();

    await press('Withdraw application');
    await press('Withdraw');
    await waitFor(() => expect(withdraw.mock.calls[0][0]).toBe('a1'));
  });

  it('asks whether the applicant comes to the interview', async () => {
    jest.spyOn(applicationsApi, 'getById').mockResolvedValue({
      ...application,
      interview_place: 'https://meet.example/abc',
    });
    const confirmed = jest
      .spyOn(applicationsApi, 'confirmInterview')
      .mockRejectedValueOnce(new Error('The interview has changed. Look at the new time.'))
      .mockResolvedValue(application);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await show(ApplicationDetailScreen, { applicationId: 'a1' });

    await press('I will come');
    expect(
      await screen.findByText('The interview has changed. Look at the new time.'),
    ).toBeOnTheScreen();
    jest.spyOn(applicationsApi, 'getById').mockResolvedValue({
      ...application,
      interview_confirmed_at: '2026-12-31T07:00:00Z',
    });
    await press('I will come');
    expect(
      await screen.findByText('You confirmed that you will come. The employer knows.'),
    ).toBeOnTheScreen();
    expect(confirmed).toHaveBeenLastCalledWith('a1', '2030-01-07T07:00:00Z');
    expect(screen.queryByText('I will come')).toBeNull();

    await press('Add to Google Calendar');
    expect(open.mock.calls[0][0]).toContain('dates=20300107T070000Z%2F20300107T080000Z');
  });

  it('opens a link to a video call', async () => {
    jest.spyOn(applicationsApi, 'getById').mockResolvedValue({
      ...application,
      interview_place: 'https://meet.example/abc',
    });
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await show(ApplicationDetailScreen, { applicationId: 'a1' });
    await fireEvent.press(await screen.findByRole('link', { name: 'https://meet.example/abc' }));
    expect(open).toHaveBeenCalledWith('https://meet.example/abc');
  });

  it('cannot be withdrawn when it is finished', async () => {
    jest.spyOn(applicationsApi, 'getById').mockResolvedValue({ ...application, status: 'rejected' });
    await show(ApplicationDetailScreen, { applicationId: 'a1' });
    expect(await screen.findByText('Not selected')).toBeOnTheScreen();
    expect(screen.queryByText('Withdraw application')).toBeNull();
  });
});

it('sends an application only with every question answered', async () => {
  jest.spyOn(profileApi, 'resumes').mockResolvedValue([
    { id: 'r1', file_name: 'cv.pdf', size_bytes: 1000, is_default: true } as Resume,
  ]);
  const apply = jest.spyOn(applicationsApi, 'apply').mockRejectedValue(new Error('No connection'));
  const append = jest.spyOn(FormData.prototype, 'append');
  const job = {
    id: 'j1',
    title: 'Driver',
    company: { name: 'Abay' },
    questions: ['When can you start?'],
  } as Job;
  await show(() => <ApplyModal job={job} onClose={jest.fn()} />);
  expect(await screen.findByText('cv.pdf')).toBeOnTheScreen();
  await press('Send application');
  expect(await screen.findByText('Write an answer')).toBeOnTheScreen();
  expect(apply).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByLabelText('When can you start?'), ' On Monday ');
  await press('Send application');
  expect(await screen.findByText('No connection')).toBeOnTheScreen();
  expect(append).toHaveBeenCalledWith(
    'answers',
    JSON.stringify([{ question: 'When can you start?', answer: 'On Monday' }]),
  );
  // Nothing that was written is lost.
  expect(screen.getByLabelText('When can you start?').props.value).toBe(' On Monday ');
});

describe('messages', () => {
  it('starts from a draft that nobody has sent yet', async () => {
    jest.spyOn(messagesApi, 'list').mockResolvedValue({ ...conversation, items: [] });
    const send = jest.spyOn(messagesApi, 'send');
    await show(MessagesScreen, { applicationId: 'a1', draft: 'Could we do it later?' });
    expect(await screen.findByDisplayValue('Could we do it later?')).toBeOnTheScreen();
    expect(send).not.toHaveBeenCalled();
  });

  const fromEmployer: ChatMessage = {
    id: 'm1',
    body: 'Can you come on Monday?',
    is_removed: false,
    from_applicant: false,
    sender_name: 'Dawit Bekele',
    read_at: null,
    created_at: '2026-12-02T07:00:00Z',
    is_reported: false,
  };
  const conversation: MessagesResponse = {
    items: [fromEmployer],
    can_write: true,
    is_blocked: false,
    page: 1,
    has_next: false,
  };

  beforeEach(() => {
    jest
      .spyOn(applicationsApi, 'getById')
      .mockResolvedValue({ id: 'a1', job: { company_name: 'Abay' } } as ApplicationDetail);
  });

  it('are marked as seen, and answered', async () => {
    jest.spyOn(messagesApi, 'list').mockResolvedValue(conversation);
    const markRead = jest.spyOn(messagesApi, 'markRead').mockImplementation(async () => {
      jest.spyOn(messagesApi, 'list').mockResolvedValue({
        ...conversation,
        items: [{ ...fromEmployer, read_at: '2026-12-02T08:00:00Z' }],
      });
    });
    const send = jest.spyOn(messagesApi, 'send').mockRejectedValue(new Error('No connection'));
    await show(MessagesScreen, { applicationId: 'a1' });
    expect(await screen.findByText('Can you come on Monday?')).toBeOnTheScreen();
    await waitFor(() => expect(markRead).toHaveBeenCalledTimes(1));

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Your message'), ' Yes ');
    await press('Send');
    expect(await screen.findByText('No connection')).toBeOnTheScreen();
    expect(send).toHaveBeenCalledWith('a1', 'Yes');
    // Nothing that was written is lost.
    expect(screen.getByLabelText('Your message')).toHaveProp('value', ' Yes ');
  });

  it('can be reported', async () => {
    const seen = { ...fromEmployer, read_at: '2026-12-02T08:00:00Z' };
    jest.spyOn(messagesApi, 'list').mockResolvedValue({ ...conversation, items: [seen] });
    const report = jest.spyOn(messagesApi, 'report').mockResolvedValue();
    await show(MessagesScreen, { applicationId: 'a1' });
    await press('Report');
    await press('Send report');
    expect(await screen.findByText('Choose what is wrong.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Asks for money' }));
    await press('Send report');
    await waitFor(() => expect(report).toHaveBeenCalledWith('a1', 'm1', 'asks-for-money', ''));
  });

  it('can be blocked, and allowed again', async () => {
    const seen = { ...fromEmployer, read_at: '2026-12-02T08:00:00Z' };
    const list = jest
      .spyOn(messagesApi, 'list')
      .mockResolvedValue({ ...conversation, items: [seen] });
    const setBlocked = jest.spyOn(messagesApi, 'setBlocked').mockResolvedValue();
    await show(MessagesScreen, { applicationId: 'a1' });
    await press('Block messages');
    expect(setBlocked).not.toHaveBeenCalled();
    list.mockResolvedValue({ items: [seen], can_write: false, is_blocked: true, page: 1, has_next: false });
    await press('Block');
    await press('Unblock');
    expect(screen.queryByLabelText('Your message')).toBeNull();
    await waitFor(() => expect(setBlocked.mock.calls).toEqual([['a1', true], ['a1', false]]));
  });

  it('cannot be written when the conversation is closed', async () => {
    const removed = { ...fromEmployer, body: null, is_removed: true, read_at: 'x' };
    jest
      .spyOn(messagesApi, 'list')
      .mockResolvedValue({ ...conversation, items: [removed], can_write: false });
    await show(MessagesScreen, { applicationId: 'a1' });
    expect(await screen.findByText('This conversation is closed.')).toBeOnTheScreen();
    expect(screen.getByText('Removed by JobFinder')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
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
    expect(screen.getByRole('button', { name: 'Go to my skills' })).toBeOnTheScreen();
  });
});

it('shows a company, and takes back a follow that did not work', async () => {
  const company = {
    id: 'c1',
    slug: 'abay',
    name: 'Abay Trading',
    is_verified: true,
    description: 'We sell coffee.',
    website: 'https://www.abay.et/',
    company_size: '11-50',
  } as Company;
  jest.spyOn(companiesApi, 'get').mockResolvedValue(company);
  jest.spyOn(companiesApi, 'followed').mockResolvedValue([]);
  jest
    .spyOn(notificationsApi, 'preferences')
    .mockResolvedValue({ new_jobs: true } as NotificationPreferences);
  const search = jest
    .spyOn(jobsApi, 'search')
    .mockResolvedValue({ items: [], has_next: false } as never);
  const follow = jest.spyOn(companiesApi, 'follow').mockRejectedValueOnce(new Error('No connection'));
  await show(CompanyScreen, { slug: 'abay' });

  expect(await screen.findByText('We sell coffee.')).toBeOnTheScreen();
  expect(screen.getByText('Verified company')).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: 'abay.et' })).toBeOnTheScreen();
  expect(await screen.findByText('This company has no open jobs now.')).toBeOnTheScreen();
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ company_id: 'c1' }));

  await press('Follow');
  expect(await screen.findByText('No connection')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'Follow' })).toBeOnTheScreen();

  follow.mockImplementation(async () => {
    jest.spyOn(companiesApi, 'followed').mockResolvedValue([company]);
  });
  await press('Follow');
  expect(await screen.findByText('You hear about each new job of this company.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Stop following' })).toBeOnTheScreen();
});

describe('saving a search', () => {
  const nothing = { items: [], has_next: false, is_similar: false } as never;
  const saved = { id: 's1', filters: { q: 'driver', location: 'Adama' }, created_at: '2026-12-01T07:00:00Z' };

  it('is offered once there is something to search for', async () => {
    jest.spyOn(jobsApi, 'search').mockResolvedValue(nothing);
    jest.spyOn(savedSearchesApi, 'list').mockResolvedValueOnce([]).mockResolvedValue([saved]);
    const save = jest.spyOn(savedSearchesApi, 'save').mockResolvedValue(saved);
    await show(JobsScreen);
    expect(await screen.findByText('No jobs found')).toBeOnTheScreen();
    expect(screen.queryByText('Save this search')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search jobs'), 'cook ');
    await press('Save this search');
    await waitFor(() => expect(save.mock.calls[0][0]).toEqual({ q: 'cook' }));
  });

  it('opens with its words and filters', async () => {
    const search = jest.spyOn(jobsApi, 'search').mockResolvedValue(nothing);
    jest.spyOn(savedSearchesApi, 'list').mockResolvedValue([saved]);
    await show(JobsScreen, { search: 's1', opened: '1' });
    expect(await screen.findByDisplayValue('driver')).toBeOnTheScreen();
    expect(await screen.findByText('Search saved')).toBeOnTheScreen();
    expect(search).toHaveBeenCalledWith(expect.objectContaining(saved.filters));
  });
});

describe('without an account', () => {
  const job = {
    id: 'j1',
    title: 'Accountant',
    description: 'Keep the books.',
    company: { name: 'Abay', slug: 'abay', logo_url: null, is_verified: false },
    employment_type: 'full-time',
    is_open: true,
    related_jobs: [],
    requirements: [],
    responsibilities: [],
  } as unknown as JobDetailResponse;

  beforeEach(() => useAuthStore.setState({ isAuthenticated: false }));

  it('a job can be read, and applying asks to register', async () => {
    jest.spyOn(jobsApi, 'getById').mockResolvedValue(job);
    const personal = [
      jest.spyOn(savedJobsApi, 'listMine'),
      jest.spyOn(savedJobsApi, 'save'),
      jest.spyOn(applicationsApi, 'listMine'),
    ];
    await show(JobDetailScreen, { jobId: 'j1' });
    expect(await screen.findByText('Keep the books.')).toBeOnTheScreen();
    await press('Apply');
    expect(
      await screen.findByText('Create an account to apply. Afterwards you are back at the job.'),
    ).toBeOnTheScreen();
    await press('Go back');
    await press('Save job');
    expect(await screen.findByText('Create an account to save jobs.')).toBeOnTheScreen();
    for (const request of personal) expect(request).not.toHaveBeenCalled();
  });

  it('the first screen shows jobs, and a search cannot be saved yet', async () => {
    jest.spyOn(jobsApi, 'search').mockResolvedValue({ items: [job], has_next: false } as never);
    const searches = jest.spyOn(savedSearchesApi, 'list');
    await show(VisitorHomeScreen);
    expect(await screen.findByRole('button', { name: 'Accountant, Abay' })).toBeOnTheScreen();
    await show(JobsScreen);
    await fireEvent.changeText(screen.getByLabelText('Search jobs'), 'cook ');
    await press('Save this search');
    expect(await screen.findByText(/Create an account to save this search/)).toBeOnTheScreen();
    expect(searches).not.toHaveBeenCalled();
  });
});
