import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FantasyHome } from '@/components/fantasy/FantasyHome';
import { LeaguesView } from '@/components/fantasy/LeaguesView';
import { MyTeamView } from '@/components/fantasy/MyTeamView';
import { Segmented } from '@/components/ui';

type FantasyView = 'overview' | 'team' | 'leagues';

/** Fantasy tab: one place for the game, with Home, My Team and Leagues along the top. */
export default function Fantasy() {
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<FantasyView>((params.view as FantasyView) ?? 'overview');
  useEffect(() => {
    if (params.view) setView(params.view as FantasyView);
  }, [params.view]);
  const seg = (
    <Segmented
      value={view}
      onChange={setView}
      options={[
        { value: 'overview', label: 'Home' },
        { value: 'team', label: 'My Team' },
        { value: 'leagues', label: 'Leagues' },
      ]}
    />
  );
  return (
    <>
      {/* Home draws its own header (league logo and Nova Stats), like the News tab. */}
      <Stack.Screen options={{ headerShown: view !== 'overview' }} />
      {view === 'leagues' && <Stack.Screen options={{ headerTitle: 'Leagues', headerRight: () => null }} />}
      {view === 'team' ? <MyTeamView seg={seg} /> : view === 'leagues' ? <LeaguesView seg={seg} /> : <FantasyHome seg={seg} onTeam={() => setView('team')} onLeagues={() => setView('leagues')} />}
    </>
  );
}
