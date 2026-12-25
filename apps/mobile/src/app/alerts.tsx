import { colors, useAuth, useClubAlerts, useClubs } from '@kiwanja/client';
import { CLUB_ALERTS } from '@kiwanja/core';
import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { FollowButton } from '@/components/Season';
import { Button, Card, Empty, ErrorView, Screen, SectionTitle, type } from '@/components/ui';

/** Choose which clubs to follow and which alerts to get for them. */
export default function ClubAlerts() {
  const { user } = useAuth();
  const clubs = useClubs();
  const alerts = useClubAlerts();
  const n = user?.followedClubIds.length ?? 0;
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Club alerts' }} />
      {!user ? (
        <>
          <Empty icon="notifications-outline" title="Sign in to get club alerts">Follow your clubs and hear about their goals, results and news.</Empty>
          <Button title="Sign in" onPress={() => router.push('/login')} />
        </>
      ) : (
        <>
          <Text style={type.body}>{n ? `You follow ${n} ${n === 1 ? 'club' : 'clubs'}. Alerts pop up while the app is open and wait in Notifications.` : 'Follow a club to get its goals, results and news.'}</Text>
          <ErrorView error={alerts.error} />
          <Card>
            <SectionTitle>Alert me about</SectionTitle>
            {CLUB_ALERTS.map((a) => (
              <View key={a.key} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={type.h3}>{a.label}</Text>
                  <Text style={type.small}>{a.hint}</Text>
                </View>
                <Switch value={alerts.on.includes(a.key)} onValueChange={() => alerts.toggle(a.key)} trackColor={{ true: colors.pitch, false: colors.line }} thumbColor={colors.white} accessibilityLabel={a.label} />
              </View>
            ))}
          </Card>
          <Card>
            <SectionTitle>Clubs</SectionTitle>
            {(clubs.data ?? []).map((c) => (
              <View key={c.id} style={s.row}>
                <Pressable onPress={() => router.push(`/club/${c.id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <ClubCrest club={c} size={30} />
                  <Text style={[type.h3, { flex: 1 }]} numberOfLines={1}>
                    {c.name}
                  </Text>
                </Pressable>
                <FollowButton kind="club" id={c.id} />
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
