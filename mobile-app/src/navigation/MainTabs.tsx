import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ApplicationsScreen,
  HomeScreen,
  JobsScreen,
  ProfileScreen,
} from '../screens/main';
import { colors, fontSize } from '../constants/theme';
import { t } from '../i18n';
import { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const tabIcons = {
  Home: ['home', 'home-outline'],
  Jobs: ['briefcase', 'briefcase-outline'],
  Applications: ['document-text', 'document-text-outline'],
  Profile: ['person', 'person-outline'],
} as const;

/** The default bar cuts off the labels of our font. */
const BAR_HEIGHT = 60;

export function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontSize: fontSize.sm - 1 },
        tabBarStyle: { height: BAR_HEIGHT + insets.bottom },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons
            name={focused ? tabIcons[route.name][0] : tabIcons[route.name][1]}
            size={size}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: t('Home') }}
      />
      <Tab.Screen
        name="Jobs"
        component={JobsScreen}
        options={{ tabBarLabel: t('Jobs') }}
      />
      <Tab.Screen
        name="Applications"
        component={ApplicationsScreen}
        options={{ tabBarLabel: t('Applications') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: t('Profile') }}
      />
    </Tab.Navigator>
  );
}
