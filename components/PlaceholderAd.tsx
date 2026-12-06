import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { AnimatedButton } from '@/components/AnimatedButton';
import { FONTS } from '@/constants/fonts';
import { PLACEHOLDER_AD_SECONDS, finishAd, useAdRequest } from '@/lib/ads';

/**
 * Stand-in for a rewarded ad (see lib/ads.ts). Mounted once at the app root;
 * shows full screen whenever a screen asks for an ad.
 */
export function PlaceholderAd() {
  const id = useAdRequest();
  if (id === null) return null;
  // Keyed so each ad starts its countdown fresh.
  return <AdScreen key={id} />;
}

function AdScreen() {
  const [left, setLeft] = useState(PLACEHOLDER_AD_SECONDS);

  useEffect(() => {
    const timer = setInterval(() => setLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  const done = left === 0;

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.close} onPress={() => finishAd(done)} accessibilityLabel="Close ad">
        <FontAwesome5 name="times" size={16} color="#ffffff" />
      </Pressable>

      <View style={styles.body}>
        <Text style={styles.tag}>AD</Text>
        <Text style={styles.title}>Your ad here</Text>
        <Text style={styles.subtitle}>Placeholder for a rewarded ad.{'\n'}Real ads need AdMob and a development build.</Text>
      </View>

      <View style={styles.footer}>
        {done ? (
          <AnimatedButton title="Collect reward" onPress={() => finishAd(true)} color="#f7c948" style={styles.collect} borderRadius={16} />
        ) : (
          <Text style={styles.countdown}>Reward in {left}s · closing now skips it</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#121527',
    zIndex: 1000,
    padding: 24,
    justifyContent: 'space-between',
  },
  close: {
    alignSelf: 'flex-end',
    marginTop: 24,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    alignItems: 'center',
    gap: 12,
  },
  tag: {
    color: '#121527',
    backgroundColor: '#f7c948',
    fontFamily: FONTS.black,
    fontSize: 12,
    letterSpacing: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    overflow: 'hidden',
  },
  title: {
    color: '#ffffff',
    fontFamily: FONTS.brand,
    fontSize: 32,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: FONTS.semibold,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    height: 64,
    marginBottom: 24,
    justifyContent: 'center',
  },
  collect: {
    height: 56,
  },
  countdown: {
    color: 'rgba(255,255,255,0.7)',
    fontFamily: FONTS.bold,
    fontSize: 15,
    textAlign: 'center',
  },
});
