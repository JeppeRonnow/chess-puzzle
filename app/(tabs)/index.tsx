import { StyleSheet, Text, View, SafeAreaView, Platform, ScrollView, Image, Pressable } from 'react-native';
import { router } from 'expo-router';
import { AnimatedButton } from '@/components/AnimatedButton';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  withSpring,
  Easing
} from 'react-native-reanimated';
import { useEffect } from 'react';

const V3 = {
  bg: '#f4f1ea', 
  card: '#ffffff', 
  ink: '#1a1f2e', 
  mute: '#6b7088',
  yellow: '#f7c948', 
  teal: '#14b8a6', 
  orange: '#f97849',
  purple: '#6366f1',
  primary: '#14b8a6',
};

function LevelCardButton({ emoji, title, range, shadowColor, onPress }: any) {
  const isPressed = useSharedValue(false);
  const isHovered = useSharedValue(false);

  const animatedStyle = useAnimatedStyle(() => {
    const active = isPressed.value || isHovered.value;
    return {
      transform: [
        { translateY: withSpring(active ? 4 : 0, { mass: 0.5, damping: 10, stiffness: 200 }) },
        { scale: withSpring(active ? 0.98 : 1, { mass: 0.5, damping: 10, stiffness: 200 }) },
      ],
      boxShadow: active ? `0px 0px 0px ${shadowColor}` : `0px 4px 0px ${shadowColor}`,
    } as any;
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => (isPressed.value = true)}
      onPressOut={() => (isPressed.value = false)}
      // @ts-ignore
      onHoverIn={() => (isHovered.value = true)}
      onHoverOut={() => (isHovered.value = false)}
      style={styles.levelCardWrapper}
    >
      <Animated.View style={[styles.levelCard, animatedStyle]}>
        <Text style={styles.levelEmoji}>{emoji}</Text>
        <Text style={styles.levelTitle}>{title}</Text>
        <Text style={styles.levelRange}>{range}</Text>
      </Animated.View>
    </Pressable>
  );
}

function PulsingBoard() {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1, // infinite
      true // reverse
    );
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: '-4deg' }, { scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.boardContainer, animatedStyle]}>
      <Image 
        source={require('@/assets/images/dailypuzzelimage.png')} 
        style={styles.boardImage}
        resizeMode="cover"
      />
    </Animated.View>
  );
}

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image source={require('@/assets/images/logo.png')} style={styles.logoImage} />
            <Text style={styles.logoText}>Puzzly</Text>
          </View>
          
          <View style={styles.streakBadge}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <Text style={styles.streakText}>12</Text>
          </View>
        </View>

        {/* Hero Section */}
        <View style={styles.hero}>
          <Text style={styles.heroText}>
            Solve. Smile.{'\n'}
            <Text style={styles.heroTextHighlight}>Repeat.</Text>
          </Text>
          <Text style={styles.heroSubtitle}>3 puzzles a day keeps the rust away</Text>
        </View>

        {/* Daily Card */}
        <View style={styles.cardContainer}>
          <View style={styles.card}>
            <View style={styles.cardHighlight} />
            <View style={styles.cardContent}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTag}>★ DAILY</Text>
                <Text style={styles.cardTitle}>Today&apos;s mate-in-3</Text>
                <Text style={styles.cardSubtitle}>+50 XP bonus</Text>
                
                <AnimatedButton 
                  title="Play ➔" 
                  onPress={() => router.push('/puzzle')} 
                  color={V3.yellow}
                  shadowColor="rgba(26,23,48,0.2)"
                  style={styles.playButton}
                />
              </View>
              <View style={styles.boardWrapper}>
                 <PulsingBoard />
              </View>
            </View>
          </View>
        </View>

        {/* Level Picker */}
        <View style={styles.levelSection}>
          <Text style={styles.sectionTitle}>Pick your level</Text>
          <View style={styles.levelGrid}>
            
            <LevelCardButton 
              emoji="🐣" title="Beginner" range="800–1200" 
              shadowColor="rgba(247, 201, 72, 0.4)" 
              onPress={() => router.push('/puzzle')} 
            />

            <LevelCardButton 
              emoji="🚀" title="Intermediate" range="1200–1600" 
              shadowColor="rgba(20, 184, 166, 0.4)" 
              onPress={() => router.push('/puzzle')} 
            />

            <LevelCardButton 
              emoji="🔥" title="Advanced" range="1600–2000" 
              shadowColor="rgba(249, 120, 73, 0.4)" 
              onPress={() => router.push('/puzzle')} 
            />

            <LevelCardButton 
              emoji="💎" title="Expert" range="2000+" 
              shadowColor="rgba(99, 102, 241, 0.4)" 
              onPress={() => router.push('/puzzle')} 
            />

          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: V3.bg,
    paddingTop: Platform.OS === 'android' ? 25 : 0,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 20,
    marginTop: 10,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoImage: {
    width: 32,
    height: 32,
    resizeMode: 'contain',
  },
  logoText: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    color: V3.ink,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: V3.yellow,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  streakEmoji: {
    fontSize: 16,
  },
  streakText: {
    fontSize: 16,
    fontWeight: '900',
    color: V3.ink,
  },
  hero: {
    paddingVertical: 10,
  },
  heroText: {
    fontSize: 42,
    fontWeight: '900',
    lineHeight: 46,
    letterSpacing: -1,
    color: V3.ink,
  },
  heroTextHighlight: {
    color: V3.primary,
  },
  heroSubtitle: {
    fontSize: 16,
    color: V3.mute,
    marginTop: 12,
    fontWeight: '600',
  },
  cardContainer: {
    marginTop: 20,
  },
  card: {
    backgroundColor: V3.primary,
    borderRadius: 24,
    padding: 20,
    shadowColor: 'rgba(26,23,48,0.25)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
    position: 'relative',
    overflow: 'hidden',
  },
  cardHighlight: {
    position: 'absolute',
    top: -20,
    right: -20,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  cardInfo: {
    flex: 1,
    paddingRight: 10,
  },
  cardTag: {
    fontSize: 12,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 6,
    letterSpacing: 1,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 6,
    lineHeight: 28,
  },
  cardSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 16,
  },
  playButton: {
    marginTop: 8,
    height: 48,
    width: 130,
  },
  boardWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardContainer: {
    width: 120,
    height: 120,
    borderRadius: 12,
    backgroundColor: '#ffb3c6', // Placeholder pink
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    shadowColor: 'rgba(26,23,48,0.3)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    overflow: 'hidden',
  },
  boardImage: {
    width: '100%',
    height: '100%',
  },
  placeholderBoard: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelSection: {
    marginTop: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: V3.ink,
    marginBottom: 16,
  },
  levelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  levelCardWrapper: {
    width: '48%',
    marginBottom: 8,
  },
  levelCard: {
    width: '100%',
    backgroundColor: V3.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(26,23,48,0.08)',
  },
  levelEmoji: {
    fontSize: 28,
    marginBottom: 12,
    backgroundColor: '#f4f1ea',
    alignSelf: 'flex-start',
    padding: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  levelTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: V3.ink,
    marginBottom: 4,
  },
  levelRange: {
    fontSize: 14,
    fontWeight: '600',
    color: V3.mute,
  },
});
