import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import {
  DefaultTheme,
  LinkingOptions,
  NavigationContainer,
  Theme,
  useNavigation,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as ExpoSplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';

import { colors } from '../constants/theme';
import { restoreLanguage, useLanguage } from '../i18n';
import { SplashScreen } from '../screens/SplashScreen';
import { EmployerScreen } from '../screens/main/EmployerScreen';
import { ApplicationDetailScreen } from '../screens/main/ApplicationDetailScreen';
import { CompanyScreen } from '../screens/main/CompanyScreen';
import { FollowedCompaniesScreen } from '../screens/main/FollowedCompaniesScreen';
import { JobDetailScreen } from '../screens/main/JobDetailScreen';
import { MessagesScreen } from '../screens/main/MessagesScreen';
import { NotificationsScreen } from '../screens/main/NotificationsScreen';
import { RecommendedJobsScreen } from '../screens/main/RecommendedJobsScreen';
import { SavedJobsScreen } from '../screens/main/SavedJobsScreen';
import { SavedSearchesScreen } from '../screens/main/SavedSearchesScreen';
import { EducationScreen } from '../screens/profile/EducationScreen';
import { ExperienceScreen } from '../screens/profile/ExperienceScreen';
import { PersonalScreen } from '../screens/profile/PersonalScreen';
import { ResumesScreen } from '../screens/profile/ResumesScreen';
import { SettingsScreen } from '../screens/profile/SettingsScreen';
import { SkillsScreen } from '../screens/profile/SkillsScreen';
import { onPushOpened, registerPush } from '../services/push';
import { useAuthStore } from '../store';
import { AuthStack } from './AuthStack';
import { InLanguage } from './InLanguage';
import { MainTabs } from './MainTabs';
import { openNews } from './openNews';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

void ExpoSplashScreen.preventAutoHideAsync().catch(() => undefined);

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
};

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['jobfinder://'],
  config: {
    initialRouteName: 'MainTabs',
    screens: {
      MainTabs: {
        screens: { Home: '', Jobs: 'jobs', Applications: 'applications', Profile: 'profile' },
      },
      JobDetail: 'jobs/:jobId',
      Company: 'companies/:slug',
      FollowedCompanies: 'companies',
      ApplicationDetail: 'applications/:applicationId',
      Messages: 'applications/:applicationId/messages',
      Notifications: 'notifications',
      SavedJobs: 'saved',
      SavedSearches: 'searches',
      RecommendedJobs: 'recommended',
      Personal: 'profile/personal',
      Skills: 'profile/skills',
      Education: { path: 'profile/education', parse: { index: Number } },
      Experience: { path: 'profile/experience', parse: { index: Number } },
      Resumes: 'profile/cvs',
      Settings: 'settings',
    },
  },
};

export function AppNavigator() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);
  const role = useAuthStore((state) => state.user?.role);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const syncLanguage = useAuthStore((state) => state.syncLanguage);

  const { language } = useLanguage();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_700Bold,
  });
  const isReady = (fontsLoaded || fontError != null) && !isBootstrapping && language !== null;

  useEffect(() => {
    void restoreLanguage();
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (isAuthenticated) void syncLanguage();
  }, [isAuthenticated, language, syncLanguage]);

  useEffect(() => {
    if (isReady) ExpoSplashScreen.hideAsync().catch(() => undefined);
  }, [isReady]);

  if (!isReady) return <SplashScreen />;

  return (
    <NavigationContainer
      theme={navigationTheme}
      linking={isAuthenticated ? linking : undefined}
      documentTitle={{ formatter: () => 'JobFinder' }}
    >
      {!isAuthenticated ? (
        <AuthStack />
      ) : role === 'job_seeker' ? (
        <SeekerStack />
      ) : (
        <InLanguage>
          <EmployerScreen />
        </InLanguage>
      )}
    </NavigationContainer>
  );
}

function SeekerStack() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      screenLayout={({ children }) => <InLanguage>{children}</InLanguage>}
    >
      <Stack.Screen name="MainTabs" component={TabsWithPush} />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} />
      <Stack.Screen name="ApplicationDetail" component={ApplicationDetailScreen} />
      <Stack.Screen name="Messages" component={MessagesScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Company" component={CompanyScreen} />
      <Stack.Screen name="FollowedCompanies" component={FollowedCompaniesScreen} />
      <Stack.Screen name="SavedJobs" component={SavedJobsScreen} />
      <Stack.Screen name="SavedSearches" component={SavedSearchesScreen} />
      <Stack.Screen name="RecommendedJobs" component={RecommendedJobsScreen} />
      <Stack.Screen name="Personal" component={PersonalScreen} />
      <Stack.Screen name="Skills" component={SkillsScreen} />
      <Stack.Screen name="Education" component={EducationScreen} />
      <Stack.Screen name="Experience" component={ExperienceScreen} />
      <Stack.Screen name="Resumes" component={ResumesScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}

/** Push messages need someone signed in, and screens to open. */
function TabsWithPush() {
  const navigation = useNavigation();

  useEffect(() => {
    void registerPush();
    return onPushOpened(({ type, ...data }) => openNews(navigation, type, data));
  }, [navigation]);

  return <MainTabs />;
}
