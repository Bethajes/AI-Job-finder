import { NavigatorScreenParams } from '@react-navigation/native';

/** What a visitor wanted to do when they were asked to register. */
export type RegisterReason = 'apply' | 'save' | 'search' | 'follow' | 'report';

export type MainTabParamList = {
  Home: undefined;
  /** The saved search to start with. */
  Jobs: { search: string; opened: string } | undefined;
  /** Only for who is signed in, like `Profile`. */
  Applications: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  JobDetail: { jobId: string };
  Company: { slug: string };
  // Only for visitors
  Login: undefined;
  Register: { why?: RegisterReason } | undefined;
  ForgotPassword: undefined;
  // Only for who is signed in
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
