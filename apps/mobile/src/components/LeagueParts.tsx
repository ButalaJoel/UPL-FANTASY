/** Leagues pieces for mobile: FPL-style rank arrow and the invite box (code, share, WhatsApp). */
import { colors, inviteMessage, movement, whatsappLink, type League } from '@kiwanja/client';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { Button, Row } from './ui';

export function RankMove({ rank, lastRank }: { rank: number | null | undefined; lastRank: number | null | undefined }) {
  const m = movement(rank, lastRank);
  if (m === 'none') return <View style={{ width: 16 }} />;
  return (
    <View style={[s.move, { backgroundColor: m === 'up' ? colors.win : m === 'down' ? colors.clay : 'rgba(10,31,60,.25)' }]} accessibilityLabel={m === 'same' ? 'No change' : `${m} from ${lastRank}`}>
      <Text style={s.moveText}>{m === 'up' ? '▲' : m === 'down' ? '▼' : '●'}</Text>
    </View>
  );
}

export function InviteBox({ league }: { league: Pick<League, 'name' | 'code'> }) {
  const [copied, setCopied] = useState(false);
  const text = inviteMessage(league);
  // Browsers without the Web Share API (most desktops) throw: copy the message instead.
  const share = async () => {
    try {
      if (Platform.OS === 'web' && !(globalThis.navigator as Navigator | undefined)?.share) throw new Error('no web share');
      await Share.share({ message: text });
    } catch {
      await Clipboard.setStringAsync(text);
      setCopied(true);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={s.codeBox}>
        <Text style={s.codeLabel}>League code</Text>
        <Text style={s.code}>{league.code}</Text>
      </View>
      <Row>
        <Button style={{ flex: 1 }} small variant="ghost" icon={copied ? 'checkmark' : 'copy-outline'} title={copied ? 'Copied' : 'Copy code'} onPress={() => (Clipboard.setStringAsync(league.code), setCopied(true))} />
        <Button style={{ flex: 1 }} small variant="ghost" icon="share-social-outline" title="Share" onPress={share} />
      </Row>
      <Button icon="logo-whatsapp" title="Send on WhatsApp" style={{ backgroundColor: '#25D366' }} onPress={() => Linking.openURL(whatsappLink(text))} />
    </View>
  );
}

const s = StyleSheet.create({
  move: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  moveText: { color: colors.white, fontSize: 8, fontWeight: '900' },
  codeBox: { backgroundColor: colors.ink, borderRadius: 16, padding: 14, alignItems: 'center' },
  codeLabel: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.5 },
  code: { color: colors.white, fontSize: 30, fontWeight: '900', letterSpacing: 8 },
});
