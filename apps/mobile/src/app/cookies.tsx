import { COOKIE_POLICY } from '@kiwanja/client';
import { Text } from 'react-native';
import { Screen, type } from '@/components/ui';
import { DraftNote, LegalSections, PolicyTabs, StorageList } from '@/components/Legal';

export default function Cookies() {
  return (
    <Screen>
      <PolicyTabs current="cookies" />
      <Text style={type.small}>What the app keeps on your device, and why there is no cookie banner.</Text>
      <DraftNote />
      <LegalSections sections={COOKIE_POLICY} />
      <StorageList />
    </Screen>
  );
}
