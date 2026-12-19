import { BRAND, PRIVACY_POLICY } from '@kiwanja/client';
import { Text } from 'react-native';
import { Screen, type } from '@/components/ui';
import { DraftNote, LegalSections, PolicyTabs } from '@/components/Legal';

export default function Privacy() {
  return (
    <Screen>
      <PolicyTabs current="privacy" />
      <Text style={type.small}>How {BRAND.name} collects, uses and protects your personal data.</Text>
      <DraftNote />
      <LegalSections sections={PRIVACY_POLICY} />
    </Screen>
  );
}
