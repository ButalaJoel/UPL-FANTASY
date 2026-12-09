import { usePrizes } from '@kiwanja/client';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { PrizesList } from '@/components/fantasy/FantasyExtras';
import { Button, Loading, Screen, type } from '@/components/ui';

export default function Prizes() {
  const { data, isLoading } = usePrizes();
  if (isLoading) return <Loading />;
  return (
    <Screen>
      {data?.intro ? <Text style={type.body}>{data.intro}</Text> : null}
      <PrizesList />
      <Button variant="ghost" title="Read the rules" icon="book-outline" onPress={() => router.push('/rules')} />
    </Screen>
  );
}
