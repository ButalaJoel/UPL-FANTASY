import { BRAND, colors } from '@kiwanja/client';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LEAGUE_LOGO } from './brand';

const native = Platform.OS !== 'web';

/**
 * Launch animation, played on every cold start straight after the splash screen (same black background):
 * the league logo pops in with a pulse ring, a black-yellow-red stripe sweeps across, the league name
 * rises, then it fades into the app. Our own animation in league colours. Tap to skip.
 */
export function Intro() {
  const { width } = useWindowDimensions();
  const [done, setDone] = useState(false);
  const logo = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const stripe = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        const out = Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: native });
        if (reduce) {
          logo.setValue(1);
          text.setValue(1);
          Animated.sequence([Animated.delay(700), out]).start(() => setDone(true));
          return;
        }
        Animated.sequence([
          Animated.parallel([
            Animated.timing(stripe, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
            Animated.spring(logo, { toValue: 1, friction: 5, tension: 70, delay: 150, useNativeDriver: native }),
            Animated.timing(ring, { toValue: 1, duration: 1200, delay: 450, easing: Easing.out(Easing.quad), useNativeDriver: native }),
            Animated.timing(text, { toValue: 1, duration: 450, delay: 750, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          ]),
          Animated.delay(350),
          out,
        ]).start(() => setDone(true));
      });
    return () => {
      cancelled = true;
    };
  }, [fade, logo, ring, stripe, text]);
  if (done) return null;
  const sweep = stripe.interpolate({ inputRange: [0, 1], outputRange: [-width * 1.4, width * 1.4] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setDone(true)} accessibilityLabel="Skip intro" />
      <Animated.View pointerEvents="none" style={[styles.stripes, { transform: [{ translateX: sweep }, { rotate: '-20deg' }] }]}>
        <View style={{ width: 70, backgroundColor: colors.gold }} />
        <View style={{ width: 70, backgroundColor: colors.pitch }} />
      </Animated.View>
      <View pointerEvents="none" style={styles.center}>
        <Animated.View style={[styles.ring, { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }] }]} />
        <Animated.Image source={LEAGUE_LOGO} resizeMode="contain" style={[styles.logo, { opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]} />
      </View>
      <Animated.View pointerEvents="none" style={{ alignItems: 'center', marginTop: 44, opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
        <Animated.Text style={styles.word}>{BRAND.wordmark}</Animated.Text>
        <Animated.Text style={styles.league}>{BRAND.league.toUpperCase()}</Animated.Text>
      </Animated.View>
      <View pointerEvents="none" style={styles.flag}>
        <View style={{ flex: 1, backgroundColor: colors.pitch }} />
        <View style={{ flex: 1, backgroundColor: colors.white }} />
        <View style={{ flex: 1, backgroundColor: colors.gold }} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 100 },
  stripes: { position: 'absolute', top: -200, bottom: -200, flexDirection: 'row', gap: 18 },
  center: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 4, borderColor: colors.gold },
  logo: { width: 170, height: 170 },
  word: { color: colors.white, fontSize: 38, fontWeight: '800', letterSpacing: -0.5 },
  league: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 4, marginTop: 4 },
  flag: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, flexDirection: 'row' },
});
