import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Building2, LogOut, ShieldCheck } from 'lucide-react-native';

export interface SecuritySidebarNavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  active?: boolean;
  badge?: number;
  onPress: () => void;
}

interface SecuritySidebarProps {
  items: SecuritySidebarNavItem[];
  contextTitle: string;
  contextSubtitle: string;
  userName: string;
  userRoleLabel: string;
  onUserPress?: () => void;
  onLogout: () => void;
  width?: number;
}

/**
 * Floating frosted-glass laptop navigation sidebar modeled on Resident Portal's Sidebar.
 */
export const SecuritySidebar: React.FC<SecuritySidebarProps> = ({
  items,
  contextTitle,
  contextSubtitle,
  userName,
  userRoleLabel,
  onUserPress,
  onLogout,
  width = 264,
}) => {
  const initials = (userName || 'S')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'S';

  return (
    <View style={[styles.sidebarShell, { width }]}>
      {/* Ambient refraction glows matching Resident Portal */}
      <View style={styles.glowTop} pointerEvents="none" />
      <View style={styles.glowBottom} pointerEvents="none" />

      {/* Brand Header */}
      <View style={styles.brandSection}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Image
              source={require('../assets/logo.jpg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandTitle} numberOfLines={1}>
              Bee Property
            </Text>
            <Text style={styles.brandSubtitle} numberOfLines={1}>
              SECURITY PORTAL
            </Text>
          </View>
        </View>

        {/* Active Gate / Console Context Pill */}
        <View style={styles.contextPill}>
          <View style={styles.contextIconBox}>
            <Building2 size={16} color="#2563EB" strokeWidth={1.7} />
          </View>
          <View style={styles.contextTextWrap}>
            <Text style={styles.contextTitle} numberOfLines={1}>
              {contextTitle}
            </Text>
            <Text style={styles.contextSub} numberOfLines={1}>
              {contextSubtitle}
            </Text>
          </View>
        </View>
      </View>

      {/* Main Menu Navigation */}
      <ScrollView
        style={styles.navScroll}
        contentContainerStyle={styles.navScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.menuHeading}>MAIN MENU</Text>

        {items.map((item) => {
          const IconComp = item.icon;
          const isActive = Boolean(item.active);
          return (
            <TouchableOpacity
              key={item.key}
              onPress={item.onPress}
              activeOpacity={0.82}
              style={styles.navItemTouchable}
            >
              {isActive ? (
                <LinearGradient
                  colors={['rgba(37, 99, 235, 0.94)', 'rgba(14, 165, 233, 0.88)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.navItemPill, styles.navItemActive]}
                >
                  <View style={styles.navItemLeft}>
                    <IconComp size={16} color="#FFFFFF" strokeWidth={1.85} />
                    <Text style={[styles.navItemLabel, styles.navItemLabelActive]} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </View>
                  {typeof item.badge === 'number' && (
                    <View style={styles.badgeActive}>
                      <Text style={styles.badgeTextActive}>{item.badge}</Text>
                    </View>
                  )}
                </LinearGradient>
              ) : (
                <View style={[styles.navItemPill, styles.navItemInactive]}>
                  <View style={styles.navItemLeft}>
                    <IconComp size={16} color="#1E293B" strokeWidth={1.65} />
                    <Text style={styles.navItemLabel} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </View>
                  {typeof item.badge === 'number' && (
                    <View style={styles.badgeInactive}>
                      <Text style={styles.badgeTextInactive}>{item.badge}</Text>
                    </View>
                  )}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* User Card & Logout Footer */}
      <View style={styles.footerSection}>
        <View style={styles.userCard}>
          <TouchableOpacity
            style={styles.userLeft}
            onPress={onUserPress}
            disabled={!onUserPress}
            activeOpacity={0.78}
            accessibilityLabel="Open Profile"
          >
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
            <View style={styles.userTextWrap}>
              <Text style={styles.userName} numberOfLines={1}>
                {userName}
              </Text>
              <View style={styles.roleRow}>
                <ShieldCheck size={11} color="#2563EB" strokeWidth={1.8} />
                <Text style={styles.roleLabel} numberOfLines={1}>
                  {userRoleLabel}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onLogout}
            style={styles.logoutBtn}
            activeOpacity={0.8}
            accessibilityLabel="Logout"
          >
            <LogOut size={16} color="#475569" strokeWidth={1.75} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebarShell: {
    position: 'absolute',
    top: 12,
    bottom: 12,
    left: 12,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    zIndex: 35,
    ...Platform.select({
      web: {
        position: 'fixed',
        backgroundImage:
          'linear-gradient(155deg, rgba(255, 255, 255, 0.68) 0%, rgba(226, 240, 255, 0.45) 52%, rgba(255, 255, 255, 0.60) 100%)',
        backdropFilter: 'blur(22px) saturate(185%)',
        WebkitBackdropFilter: 'blur(22px) saturate(185%)',
        boxShadow:
          '0 24px 50px -12px rgba(30, 58, 138, 0.20), inset 0 1.5px 1px rgba(255, 255, 255, 0.94), inset -1px 0 1px rgba(255, 255, 255, 0.60)',
      } as any,
    }),
  },
  glowTop: {
    position: 'absolute',
    top: -40,
    left: -32,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
    ...Platform.select({ web: { filter: 'blur(34px)' } as any }),
  },
  glowBottom: {
    position: 'absolute',
    bottom: -40,
    right: -32,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
    ...Platform.select({ web: { filter: 'blur(34px)' } as any }),
  },
  brandSection: {
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.70)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    overflow: 'hidden',
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.10)',
      } as any,
    }),
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
    letterSpacing: 1.2,
    marginTop: 2,
  },
  contextPill: {
    marginTop: 14,
    padding: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...Platform.select({
      web: {
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.85)',
      } as any,
    }),
  },
  contextIconBox: {
    width: 30,
    height: 30,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  contextTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  contextSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 1,
  },
  navScroll: {
    flex: 1,
  },
  navScrollContent: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 6,
  },
  menuHeading: {
    paddingHorizontal: 12,
    marginBottom: 6,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: '#2563EB',
  },
  navItemTouchable: {
    width: '100%',
  },
  navItemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10.5,
    borderRadius: 16,
  },
  navItemActive: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    ...Platform.select({
      web: {
        boxShadow:
          '0 8px 18px -4px rgba(37, 99, 235, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.45)',
      } as any,
    }),
  },
  navItemInactive: {
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  navItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
    minWidth: 0,
  },
  navItemLabel: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#0F172A',
    flexShrink: 1,
  },
  navItemLabelActive: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  badgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginLeft: 6,
  },
  badgeTextActive: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  badgeInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginLeft: 6,
  },
  badgeTextInactive: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  footerSection: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.65)',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    gap: 8,
  },
  userLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  userTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  roleLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
    letterSpacing: 0.4,
  },
  logoutBtn: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
