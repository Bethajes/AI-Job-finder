import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  /** The saved search to start with. */
  Jobs: { search: string; opened: string } | undefined;
  Applications: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  JobDetail: { jobId: string };
  Company: { slug: string };
  FollowedCompanies: undefined;
  ApplicationDetail: { applicationId: string };
  /** The draft is only typed in. The person sends it. */
  Messages: { applicationId: string; draft?: string };
  Notifications: undefined;
  SavedJobs: undefined;
  SavedSearches: undefined;
  RecommendedJobs: undefined;
  Personal: undefined;
  Skills: undefined;
  /** Without an index, a new entry is added. */
  Education: { index?: number } | undefined;
  Experience: { index?: number } | undefined;
  Resumes: undefined;
  Settings: undefined;
};

declare global {
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
