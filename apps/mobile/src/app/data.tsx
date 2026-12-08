import { colors, DATA_PIPELINE, useCoverage } from '@kiwanja/client';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Ionicons, Loading, Row, Screen, SectionTitle, Stat, StatGrid, type, type IconName } from '@/components/ui';

/** Public explainer of how match data is collected, verified and published. */
export default function DataStory() {
  const { data, refetch, isRefetching } = useCoverage();
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <View style={styles.hero}>
        <Text style={styles.kicker}>Uganda's football data, collected in Uganda</Text>
        <Text style={styles.title}>How our match data is collected</Text>
        <Text style={styles.sub}>Official UPL results and season stats, plus our own analysts logging live events at the stadium.</Text>
      </View>
      {data ? (
        <StatGrid>
          <Stat accent label="Clubs covered" value={data.clubs} />
          <Stat label="Players" value={data.players} />
          <Stat label="Results" value={data.played} hint={`${data.scheduled} to come`} />
          <Stat label="Tracked live" value={data.tracked} hint={`${data.events} events, ${data.verified} verified`} />
        </StatGrid>
      ) : (
        <Loading />
      )}
      {DATA_PIPELINE.map((s, i) => (
        <Card key={s.key}>
          <Row style={{ gap: 12, alignItems: 'flex-start' }}>
            <View style={styles.icon}>
              <Ionicons name={s.icon as IconName} size={22} color={colors.pitch} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={type.label}>Step {i + 1}</Text>
              <Text style={type.h3}>{s.title}</Text>
              <Text style={[type.small, { marginTop: 2 }]}>{s.body}</Text>
            </View>
          </Row>
        </Card>
      ))}
      <Card>
        <SectionTitle>Sources</SectionTitle>
        {data?.sources
          .filter((s) => s.kind !== 'SAMPLE')
          .map((s) => (
            <View key={s.name} style={{ paddingVertical: 6 }}>
              <Text style={type.h3}>{s.name}</Text>
              {s.attribution ? <Text style={type.small}>{s.attribution}</Text> : null}
            </View>
          ))}
      </Card>
      <Button title="Open the league table" icon="podium-outline" onPress={() => router.push('/fixtures?view=table')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.pitch, borderRadius: 24, padding: 20, gap: 6 },
  kicker: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  title: { color: colors.white, fontSize: 26, fontWeight: '900', lineHeight: 30 },
  sub: { color: 'rgba(255,255,255,.8)', fontSize: 14 },
  icon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.pitchLight, alignItems: 'center', justifyContent: 'center' },
});
