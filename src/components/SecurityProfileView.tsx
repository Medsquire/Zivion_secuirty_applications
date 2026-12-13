import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Mail,
  Phone,
  User,
  Save,
  Play,
  Square,
  LogOut,
} from 'lucide-react-native';
import securityApi, { SecurityDutyState } from '../services/securityApi';
import { residentGlassWeb } from '../theme/colors';

interface SecurityProfileViewProps {
  user: Record<string, unknown> | null;
  roleLabel: string;
  isDesktop: boolean;
  dutyState?: SecurityDutyState;
  onDutyStateChange?: (next: SecurityDutyState) => void;
  onProfileSaved: (updatedUser: Record<string, unknown>) => void;
  onLogout?: () => void;
}

function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${hrs.toString().padStart(2, '0')}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
}

function formatTimeValue(iso?: string | null): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export const SecurityProfileView: React.FC<SecurityProfileViewProps> = ({
  user,
  roleLabel,
  isDesktop,
  dutyState,
  onDutyStateChange,
  onProfileSaved,
  onLogout,
}) => {
  const fallbackName = roleLabel.includes('SUPERVISOR') ? 'Security Supervisor' : 'Main Gate Guard';
  const [name, setName] = useState(String(user?.name || user?.fullName || fallbackName));
  const [phone, setPhone] = useState(String(user?.phone || user?.username || ''));
  const [email, setEmail] = useState(String(user?.email || ''));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [localDuty, setLocalDuty] = useState<SecurityDutyState>(() => dutyState || securityApi.getDutyState());
  const activeDuty = dutyState || localDuty;

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setName(String(user?.name || user?.fullName || fallbackName));
    setPhone(String(user?.phone || user?.username || ''));
    setEmail(String(user?.email || ''));
  }, [user, fallbackName]);

  useEffect(() => {
    if (!activeDuty.isOnDuty) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeDuty.isOnDuty]);

  const durationSeconds = useMemo(() => {
    const startMs = new Date(activeDuty.startTime).getTime();
    if (Number.isNaN(startMs)) return 0;
    const endMs = activeDuty.isOnDuty
      ? nowMs
      : (activeDuty.endTime ? new Date(activeDuty.endTime).getTime() : startMs);
    return Math.max(0, Math.floor((endMs - startMs) / 1000));
  }, [activeDuty, nowMs]);

  const initials = useMemo(() => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length > 1) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (name.trim().slice(0, 2) || 'SG').toUpperCase();
  }, [name]);

  const commitDutyState = (next: SecurityDutyState) => {
    securityApi.setDutyState(next);
    setLocalDuty(next);
    if (onDutyStateChange) onDutyStateChange(next);
  };

  const handleStartDuty = () => {
    const nowIso = new Date().toISOString();
    securityApi.setLoginTimestamp(nowIso);
    commitDutyState({
      isOnDuty: true,
      startTime: nowIso,
      endTime: null,
    });
    setNowMs(Date.now());
    setFeedback(null);
  };

  const handleEndDuty = () => {
    const nowIso = new Date().toISOString();
    commitDutyState({
      isOnDuty: false,
      startTime: activeDuty.startTime,
      endTime: nowIso,
    });
    setNowMs(Date.now());
    setFeedback(null);
  };

  const handleSave = async () => {
    setFeedback(null);
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Enter name.' });
      return;
    }

    setSaving(true);
    try {
      const res = await securityApi.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
      });
      onProfileSaved(res.user);
      setFeedback({ type: 'success', text: 'Saved.' });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: (err as { message?: string })?.message || 'Save failed.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.columnsWrap, isDesktop && styles.columnsWrapDesktop]}>
        {/* Card 1: Duty Status, Time Duration, Start / End Duty Buttons */}
        <View style={[styles.colCard, isDesktop && styles.colFlex]}>
          <View style={styles.glassCard}>
            <View style={styles.identityRow}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.userName} numberOfLines={1}>{name || fallbackName}</Text>
                <View style={styles.statusRow}>
                  <View style={[styles.dutyPill, activeDuty.isOnDuty ? styles.dutyPillOn : styles.dutyPillOff]}>
                    <Text style={[styles.dutyPillText, activeDuty.isOnDuty ? styles.dutyTextOn : styles.dutyTextOff]}>
                      {activeDuty.isOnDuty ? 'On Duty' : 'Ended'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Duration Box */}
            <View style={styles.durationBox}>
              <View style={styles.durationTop}>
                <View style={styles.clockBadge}>
                  <Clock size={18} color="#2563EB" strokeWidth={2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.durationLabel}>
                    {activeDuty.isOnDuty ? 'TIME DURATION' : 'END DURATION'}
                  </Text>
                  <Text style={styles.durationValue}>{formatDurationSeconds(durationSeconds)}</Text>
                </View>
              </View>

              <View style={styles.timesRow}>
                <View style={styles.timeTile}>
                  <Text style={styles.timeTileLabel}>Start Time</Text>
                  <Text style={styles.timeTileVal}>{formatTimeValue(activeDuty.startTime)}</Text>
                </View>
                <View style={styles.timeTile}>
                  <Text style={styles.timeTileLabel}>End Time</Text>
                  <Text style={styles.timeTileVal}>{formatTimeValue(activeDuty.endTime)}</Text>
                </View>
              </View>
            </View>

            {/* Start Duty & End Duty Buttons Only */}
            <View style={styles.dutyBtnRow}>
              <TouchableOpacity
                style={[styles.dutyBtn, styles.startBtn, activeDuty.isOnDuty && styles.dutyBtnMuted]}
                onPress={handleStartDuty}
                disabled={activeDuty.isOnDuty}
                activeOpacity={0.85}
              >
                <Play size={15} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.dutyBtnText}>Start Duty</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dutyBtn, styles.endBtn, !activeDuty.isOnDuty && styles.dutyBtnMuted]}
                onPress={handleEndDuty}
                disabled={!activeDuty.isOnDuty}
                activeOpacity={0.85}
              >
                <Square size={14} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.dutyBtnText}>End Duty</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Card 2: Simple Name & Contact Details */}
        <View style={[styles.colCard, isDesktop && styles.colFlex]}>
          <View style={styles.glassCard}>
            <Text style={styles.sectionTitle}>Profile Details</Text>

            {feedback && (
              <View
                style={[
                  styles.feedbackBanner,
                  feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                ]}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 size={15} color="#059669" strokeWidth={2} />
                ) : (
                  <AlertCircle size={15} color="#DC2626" strokeWidth={2} />
                )}
                <Text
                  style={[
                    styles.feedbackText,
                    { color: feedback.type === 'success' ? '#047857' : '#B91C1C' },
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>NAME *</Text>
              <View style={styles.inputBox}>
                <User size={15} color="#64748B" strokeWidth={1.8} />
                <TextInput
                  style={styles.textInput}
                  value={name}
                  onChangeText={setName}
                  placeholder="Full name"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>PHONE</Text>
              <View style={styles.inputBox}>
                <Phone size={15} color="#64748B" strokeWidth={1.8} />
                <TextInput
                  style={styles.textInput}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Mobile number"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>EMAIL</Text>
              <View style={styles.inputBox}>
                <Mail size={15} color="#64748B" strokeWidth={1.8} />
                <TextInput
                  style={styles.textInput}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email address"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
              style={{ marginTop: 4 }}
            >
              <LinearGradient
                colors={['#2563EB', '#0EA5E9']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.saveBtn, saving && { opacity: 0.7 }]}
              >
                <Save size={15} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
              </LinearGradient>
            </TouchableOpacity>

            {onLogout && (
              <TouchableOpacity
                onPress={onLogout}
                activeOpacity={0.82}
                style={styles.logoutBtn}
              >
                <LogOut size={15} color="#DC2626" strokeWidth={2} />
                <Text style={styles.logoutBtnText}>Log Out</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    padding: 12,
    paddingBottom: 96,
  },
  scrollContentDesktop: {
    padding: 20,
    paddingBottom: 44,
    maxWidth: 1020,
    width: '100%',
    alignSelf: 'center',
  },
  columnsWrap: {
    gap: 14,
  },
  columnsWrapDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  colCard: {
    width: '100%',
  },
  colFlex: {
    flex: 1,
    minWidth: 300,
  },
  glassCard: {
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
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#1D4ED8',
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  dutyPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  dutyPillOn: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.30)',
  },
  dutyPillOff: {
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  dutyPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  dutyTextOn: {
    color: '#047857',
  },
  dutyTextOff: {
    color: '#DC2626',
  },
  durationBox: {
    backgroundColor: 'rgba(226, 240, 255, 0.45)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.86)',
    padding: 14,
    marginBottom: 14,
  },
  durationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  clockBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.9,
  },
  durationValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
    marginTop: 1,
  },
  timesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeTile: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.86)',
    padding: 10,
  },
  timeTileLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
  timeTileVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  dutyBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dutyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 14,
  },
  startBtn: {
    backgroundColor: '#059669',
    ...Platform.select({
      web: {
        boxShadow: '0 6px 16px -4px rgba(5, 150, 105, 0.35)',
      } as any,
    }),
  },
  endBtn: {
    backgroundColor: '#DC2626',
    ...Platform.select({
      web: {
        boxShadow: '0 6px 16px -4px rgba(220, 38, 38, 0.35)',
      } as any,
    }),
  },
  dutyBtnMuted: {
    opacity: 0.38,
  },
  dutyBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  feedbackSuccess: {
    backgroundColor: 'rgba(236, 253, 245, 0.92)',
    borderColor: 'rgba(110, 231, 183, 0.9)',
  },
  feedbackError: {
    backgroundColor: 'rgba(254, 242, 242, 0.92)',
    borderColor: 'rgba(252, 165, 165, 0.9)',
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '700',
  },
  fieldGroup: {
    marginBottom: 11,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.7,
    marginBottom: 5,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.86)',
  },
  textInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      } as any,
    }),
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: 14,
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  logoutBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(254, 242, 242, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.85)',
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#DC2626',
  },
});
