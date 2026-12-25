import { colors, shareMessage, type ShareItem } from '@kiwanja/client';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Platform, Pressable, Share, Text } from 'react-native';
import { Ionicons } from './ui';

/** Opens the phone's share sheet (WhatsApp, Messages...). Where there is none, the link is copied instead. */
export async function shareItem(item: ShareItem): Promise<'shared' | 'copied'> {
  try {
    await Share.share({ message: shareMessage(item) });
    return 'shared';
  } catch (e) {
    // The person closed the sheet: nothing to do.
    if ((e as Error)?.name === 'AbortError') return 'shared';
    await Clipboard.setStringAsync(shareMessage(item));
    return 'copied';
  }
}

export function ShareButton({ item, light, compact }: { item: ShareItem; light?: boolean; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const fg = light ? colors.white : colors.ink;
  const onPress = async () => {
    if ((await shareItem(item).catch(() => 'shared')) !== 'copied') return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Share"
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 6 },
        !compact && { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: light ? 'rgba(255,255,255,.18)' : colors.faint },
        !compact && light && { borderWidth: 1, borderColor: 'rgba(255,255,255,.5)' },
        // Phones inset header buttons themselves; the web preview does not.
        compact && Platform.OS === 'web' && { marginRight: 16 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name={copied ? 'checkmark' : 'share-social-outline'} size={compact ? 22 : 16} color={fg} />
      {!compact || copied ? <Text style={{ color: fg, fontWeight: '800', fontSize: 13 }}>{copied ? 'Copied' : 'Share'}</Text> : null}
    </Pressable>
  );
}
