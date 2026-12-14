import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { LoginScreen } from './src/screens/LoginScreen';
import { AdminDashboard } from './src/screens/AdminDashboard';
import { SupervisorDashboard } from './src/screens/SupervisorDashboard';
import { GuardDashboard } from './src/screens/GuardDashboard';
import { ShimmerBox, ShimmerKpiGrid, ShimmerTableOrCards } from './src/components/ShimmerSkeleton';
import { GlobalToastOverlay } from './src/components/GlobalToastOverlay';
import { gradients } from './src/theme/colors';
import securityApi from './src/services/securityApi';

export type SecurityRouteName = 'Login' | 'GuardDashboard' | 'SupervisorDashboard' | 'AdminDashboard';

const Stack = createNativeStackNavigator();
const VALID_DASHBOARD_ROUTES: SecurityRouteName[] = ['GuardDashboard', 'SupervisorDashboard', 'AdminDashboard'];

function resolveDashboardForUser(user: Record<string, unknown> | null): SecurityRouteName {
  if (!user) return 'GuardDashboard';
  const role = String(user.role ?? '').toUpperCase();
  if (role === 'SECURITY_SUPERVISOR' || role === 'SUPERVISOR' || role === 'AGENCY_ADMIN') {
    return 'SupervisorDashboard';
  }
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
    return 'AdminDashboard';
  }
  return 'GuardDashboard';
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [initialRoute, setInitialRoute] = useState<SecurityRouteName>('Login');

  useEffect(() => {
    let active = true;
    (async () => {
      const token = securityApi.getAccessToken();
      if (!token) {
        if (active) {
          setInitialRoute('Login');
          setBooting(false);
        }
        return;
      }

      try {
        const profile = (await securityApi.getMe()) as Record<string, unknown> | null;
        if (!active) return;
        if (profile && typeof profile === 'object') {
          securityApi.setStoredUser(profile);
          const saved = securityApi.getSavedRoute() as SecurityRouteName;
          const nextRoute = VALID_DASHBOARD_ROUTES.includes(saved)
            ? saved
            : resolveDashboardForUser(profile);
          securityApi.setSavedRoute(nextRoute);
          setInitialRoute(nextRoute);
        } else {
          securityApi.clearSession();
          setInitialRoute('Login');
        }
      } catch (err: unknown) {
        if (!active) return;
        const status = (err as { status?: number })?.status;
        if (status === 401 || status === 403) {
          securityApi.clearSession();
          setInitialRoute('Login');
        } else {
          const cached = securityApi.getStoredUser();
          if (cached) {
            const saved = securityApi.getSavedRoute() as SecurityRouteName;
            setInitialRoute(
              VALID_DASHBOARD_ROUTES.includes(saved) ? saved : resolveDashboardForUser(cached)
            );
          } else {
            securityApi.clearSession();
            setInitialRoute('Login');
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (booting) {
    return (
      <LinearGradient colors={gradients.lightBackground} style={{ flex: 1, padding: 20, justifyContent: 'center' }}>
        <View style={{ maxWidth: 1100, width: '100%', alignSelf: 'center', gap: 16 }}>
          <ShimmerBox height={58} borderRadius={24} />
          <ShimmerKpiGrid isDesktop={true} count={4} />
          <ShimmerTableOrCards isDesktop={true} rows={3} />
        </View>
      </LinearGradient>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer
        onStateChange={(state) => {
          const current = state?.routes?.[state.index]?.name as SecurityRouteName | undefined;
          if (current && VALID_DASHBOARD_ROUTES.includes(current)) {
            securityApi.setSavedRoute(current);
          }
        }}
      >
        <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
          <Stack.Screen name="SupervisorDashboard" component={SupervisorDashboard} />
          <Stack.Screen name="GuardDashboard" component={GuardDashboard} />
        </Stack.Navigator>
      </NavigationContainer>
      <GlobalToastOverlay />
    </View>
  );
}
