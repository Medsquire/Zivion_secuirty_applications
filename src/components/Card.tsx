import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, residentGlassWeb } from '../theme/colors';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  active?: boolean;
  noPadding?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, style, active = false, noPadding = false }) => {
  const gradientColors = active ? gradients.cardActive : gradients.cardBase;

  return (
    <View style={[styles.cardWrapper, active && styles.activeCardWrapper, style]}>
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientContainer, noPadding && { padding: 0 }]}
      >
        {children}
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  cardWrapper: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
    overflow: 'hidden',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.13,
    shadowRadius: 30,
    elevation: 4,
    marginBottom: 16,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  activeCardWrapper: {
    borderColor: colors.glass.activeBorder,
  },
  gradientContainer: {
    padding: 18,
  },
});
