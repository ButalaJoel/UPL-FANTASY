import { colors, useAuth, useNotifications } from '@kiwanja/client';
import { Tabs } from 'expo-router';
import { LogoMark } from '@/components/brand';
import { Ionicons } from '@/components/ui';

/**
 * Five tabs: News, Fantasy, Season (with the league logo), Explore and More.
 * Fewer choices at the bottom; each tab has its own pages along the top.
 */
export default function TabsLayout() {
  const { user } = useAuth();
  const unread = useNotifications(!!user).data?.unread ?? 0;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.ink },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '800' },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: 'rgba(10,31,60,0.42)',
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.line },
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'News', headerShown: false, tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'newspaper' : 'newspaper-outline'} color={color as string} size={size} /> }} />
      <Tabs.Screen name="fantasy" options={{ title: 'Fantasy', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'shirt' : 'shirt-outline'} color={color as string} size={size} /> }} />
      <Tabs.Screen name="fixtures" options={{ title: 'Season', tabBarIcon: ({ size, focused }) => <LogoMark size={size + 2} dim={!focused} /> }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'search' : 'search-outline'} color={color as string} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarBadge: unread ? unread : undefined, tabBarIcon: ({ color, size }) => <Ionicons name="ellipsis-horizontal" color={color as string} size={size} /> }} />
    </Tabs>
  );
}
