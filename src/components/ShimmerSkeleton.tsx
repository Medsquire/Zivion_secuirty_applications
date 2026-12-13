import React, { useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { residentGlassWeb } from '../theme/colors';

interface ShimmerBoxProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle | ViewStyle[];
}

/**
 * Frosted glass shimmer placeholder block driven by real API loading states.
 */
export const ShimmerBox: React.FC<ShimmerBoxProps> = ({
  width = '100%',
  height = 16,
  borderRadius = 10,
  style,
}) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const bgColor = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(203, 213, 225, 0.52)', 'rgba(219, 234, 254, 0.92)'],
  });

  const highlightOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.95],
  });

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: bgColor,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: highlightOpacity }]}>
        <LinearGradient
          colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0.1)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Animated.View>
  );
};

export const ShimmerKpiGrid: React.FC<{ isDesktop?: boolean; count?: number }> = ({
  isDesktop = true,
  count = 4,
}) => {
  return (
    <View style={styles.kpiGrid}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[styles.kpiCard, isDesktop ? styles.kpiCardDesktop : styles.kpiCardMobile]}
        >
          <View style={styles.kpiHeader}>
            <ShimmerBox width={34} height={34} borderRadius={10} />
            <ShimmerBox width={26} height={26} borderRadius={13} />
          </View>
          <ShimmerBox width="42%" height={26} borderRadius={8} style={{ marginBottom: 8 }} />
          <ShimmerBox width="68%" height={14} borderRadius={6} style={{ marginBottom: 6 }} />
          <ShimmerBox width="84%" height={11} borderRadius={6} />
        </View>
      ))}
    </View>
  );
};

export const ShimmerTableOrCards: React.FC<{ isDesktop?: boolean; rows?: number }> = ({
  isDesktop = true,
  rows = 5,
}) => {
  if (!isDesktop) {
    return (
      <View style={styles.cardsWrap}>
        {Array.from({ length: rows }).map((_, idx) => (
          <View key={idx} style={styles.mobileCard}>
            <View style={styles.mobileCardTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <ShimmerBox width={38} height={38} borderRadius={12} />
                <View style={{ flex: 1, gap: 6 }}>
                  <ShimmerBox width="62%" height={15} borderRadius={6} />
                  <ShimmerBox width="45%" height={11} borderRadius={6} />
                </View>
              </View>
              <ShimmerBox width={68} height={24} borderRadius={999} />
            </View>
            <ShimmerBox width="100%" height={36} borderRadius={12} style={{ marginTop: 12 }} />
            <View style={styles.mobileInfoGrid}>
              <ShimmerBox width="48%" height={46} borderRadius={12} />
              <ShimmerBox width="48%" height={46} borderRadius={12} />
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.tableCard}>
      <View style={styles.tableHeader}>
        {[140, 160, 170, 190, 150, 110].map((w, i) => (
          <ShimmerBox key={i} width={w} height={12} borderRadius={6} />
        ))}
      </View>
      {Array.from({ length: rows }).map((_, idx) => (
        <View key={idx} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
          <View style={{ width: 140, gap: 6 }}>
            <ShimmerBox width="78%" height={13} borderRadius={6} />
            <ShimmerBox width="52%" height={10} borderRadius={5} />
          </View>
          <View style={{ width: 160, gap: 6 }}>
            <ShimmerBox width="82%" height={13} borderRadius={6} />
            <ShimmerBox width="65%" height={10} borderRadius={5} />
          </View>
          <View style={{ width: 170, gap: 6 }}>
            <ShimmerBox width="88%" height={13} borderRadius={6} />
            <ShimmerBox width="45%" height={10} borderRadius={5} />
          </View>
          <View style={{ width: 190, gap: 6 }}>
            <ShimmerBox width="86%" height={13} borderRadius={6} />
            <ShimmerBox width="55%" height={10} borderRadius={5} />
          </View>
          <View style={{ width: 150, gap: 6 }}>
            <ShimmerBox width="70%" height={13} borderRadius={6} />
            <ShimmerBox width="80%" height={10} borderRadius={5} />
          </View>
          <ShimmerBox width={88} height={26} borderRadius={10} />
        </View>
      ))}
    </View>
  );
};

export const ShimmerProfileCards: React.FC<{ isDesktop?: boolean }> = ({ isDesktop = true }) => {
  return (
    <View style={[styles.profileWrap, isDesktop && styles.profileWrapDesktop]}>
      <View style={[styles.profileCol, isDesktop && { flex: 1 }]}>
        <View style={styles.profileCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <ShimmerBox width={50} height={50} borderRadius={16} />
            <View style={{ flex: 1, gap: 6 }}>
              <ShimmerBox width="60%" height={17} borderRadius={7} />
              <ShimmerBox width={72} height={22} borderRadius={999} />
            </View>
          </View>
          <ShimmerBox width="100%" height={126} borderRadius={18} style={{ marginBottom: 14 }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ShimmerBox width="48%" height={44} borderRadius={14} />
            <ShimmerBox width="48%" height={44} borderRadius={14} />
          </View>
        </View>
      </View>

      <View style={[styles.profileCol, isDesktop && { flex: 1 }]}>
        <View style={styles.profileCard}>
          <ShimmerBox width="42%" height={16} borderRadius={7} style={{ marginBottom: 16 }} />
          <ShimmerBox width="100%" height={42} borderRadius={13} style={{ marginBottom: 12 }} />
          <ShimmerBox width="100%" height={42} borderRadius={13} style={{ marginBottom: 12 }} />
          <ShimmerBox width="100%" height={42} borderRadius={13} style={{ marginBottom: 14 }} />
          <ShimmerBox width="100%" height={44} borderRadius={14} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flexGrow: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    padding: 15,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  kpiCardDesktop: {
    flexBasis: '23%',
    minWidth: 170,
  },
  kpiCardMobile: {
    flexBasis: '47%',
    minWidth: 145,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardsWrap: {
    gap: 12,
  },
  mobileCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    padding: 14,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  mobileCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mobileInfoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  tableCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'rgba(226, 240, 255, 0.45)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.75)',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(241, 245, 249, 0.9)',
  },
  tableRowAlt: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  profileWrap: {
    gap: 14,
    padding: 12,
  },
  profileWrapDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 20,
    maxWidth: 1020,
    width: '100%',
    alignSelf: 'center',
  },
  profileCol: {
    width: '100%',
  },
  profileCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    padding: 18,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
});
