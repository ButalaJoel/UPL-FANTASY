import { useSetPieces } from '@kiwanja/client';
import { Text } from 'react-native';
import { SetPieceCard } from '@/components/fantasy/FantasyExtras';
import { Loading, Screen, type } from '@/components/ui';

/** Who takes each club's penalties, free kicks and corners. */
export default function SetPieces() {
  const { data, isLoading, refetch, isRefetching } = useSetPieces();
  if (isLoading) return <Loading />;
  const clubs = [...(data?.clubs ?? [])].sort((a, b) => Number(!a.penalties.length) - Number(!b.penalties.length));
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Text style={type.small}>First name listed is first choice. Provisional means picked from match reports and season stats, not yet confirmed by an analyst.</Text>
      {clubs.map((c) => (
        <SetPieceCard key={c.club.id} row={c} />
      ))}
    </Screen>
  );
}
