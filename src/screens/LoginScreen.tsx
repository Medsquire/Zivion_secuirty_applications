import React, { useState } from 'react';
import {
  ImageBackground,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Mail,
  Lock,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import securityApi from '../services/securityApi';

interface LoginScreenProps {
  navigation: {
    navigate: (screen: 'GuardDashboard' | 'SupervisorDashboard' | 'AdminDashboard') => void;
  };
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'identifier' | 'password' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    setInfoMessage('');
    if (!email.trim()) {
      setErrorMessage('Please enter your phone number or email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);
    try {
      const data = await securityApi.login(email.trim(), password);
      const user = (data?.user ?? data ?? {}) as Record<string, unknown>;
      const role = String(user?.role ?? '').toUpperCase();

      securityApi.setStoredUser(user);

      if (role === 'SECURITY_SUPERVISOR' || role === 'SUPERVISOR' || role === 'AGENCY_ADMIN') {
        navigation.navigate('SupervisorDashboard');
      } else if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
        navigation.navigate('AdminDashboard');
      } else {
        navigation.navigate('GuardDashboard');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed. Please check your credentials.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = () => {
    const message = 'Contact your Security Agency Admin to reset your guard password.';
    setInfoMessage(message);
    if (Platform.OS !== 'web') {
      Alert.alert('Password Reset', message);
    }
  };

  const brandBlock = (
    <View style={[styles.brandRow, isWide && styles.brandRowWide]}>
      <View style={styles.brandSquare}>
        <Text style={styles.brandSquareLetter}>B</Text>
      </View>
      <View style={styles.brandTextCol}>
        <Text style={styles.brandTitle}>BEE SECURITY PORTAL</Text>
        <Text style={styles.brandSubtitle}>BEE PROPERTY MANAGEMENT</Text>
      </View>
    </View>
  );

  const signInCard = (
    <View style={[styles.formCard, isWide && styles.formCardWide]}>
      <Text style={styles.formTitle}>Sign in</Text>

      <View style={styles.inputsSection}>
        {/* Phone Number or Email */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Phone Number or Email</Text>
          <View
            style={[
              styles.inputContainer,
              focusedField === 'identifier' && styles.inputContainerFocused,
            ]}
          >
            <Mail size={17} color={focusedField === 'identifier' ? '#2563EB' : '#94A3B8'} />
            <TextInput
              style={styles.textInput}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setErrorMessage('');
              }}
              onFocus={() => setFocusedField('identifier')}
              onBlur={() => setFocusedField(null)}
              placeholder="8000000101 or email"
              placeholderTextColor="#94A3B8"
              keyboardType="default"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          </View>
        </View>

        {/* Password */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Password</Text>
          <View
            style={[
              styles.inputContainer,
              focusedField === 'password' && styles.inputContainerFocused,
            ]}
          >
            <Lock size={17} color={focusedField === 'password' ? '#2563EB' : '#94A3B8'} />
            <TextInput
              style={styles.textInput}
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setErrorMessage('');
              }}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              placeholder="••••••••"
              placeholderTextColor="#94A3B8"
              secureTextEntry={!showPassword}
              returnKeyType="go"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeBtn}
              activeOpacity={0.7}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff size={18} color="#94A3B8" />
              ) : (
                <Eye size={18} color="#94A3B8" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {errorMessage ? (
          <View style={styles.errorContainer}>
            <AlertCircle size={15} color="#DC2626" />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {infoMessage ? (
          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>{infoMessage}</Text>
          </View>
        ) : null}

        {/* Classic Solid Royal Blue Sign-in CTA */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={handleLogin}
          style={[styles.primaryBtn, isLoading && styles.primaryBtnDisabled]}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Sign in →</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleForgotPassword}
          activeOpacity={0.7}
          style={styles.forgotBtn}
        >
          <Text style={styles.forgotText}>Forgot password?</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.rootNavy}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      {isWide ? (
        <ImageBackground
          source={require('../assets/apartment-gate-bg.jpg')}
          resizeMode="cover"
          style={styles.fullBgWide}
        >
          <LinearGradient
            colors={['rgba(3, 10, 30, 0.45)', 'rgba(6, 18, 55, 0.70)', '#08216B']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.wideOverlay}
          >
            <SafeAreaView style={styles.safeArea}>
              <KeyboardAvoidingView
                style={styles.keyboardContainer}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              >
                <ScrollView
                  contentContainerStyle={styles.wideScrollContainer}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.wideRow}>
                    <View style={styles.wideHeroCol}>
                      {brandBlock}
                      <Text style={styles.wideHeroHeadline}>
                        Smart Gate Security & Visitor Control
                      </Text>
                      <Text style={styles.wideHeroCopy}>
                        Verify pre-approved passes, log visitor entries, and coordinate live with residents across every community gate.
                      </Text>
                    </View>
                    <View style={styles.wideCardCol}>{signInCard}</View>
                  </View>
                </ScrollView>
              </KeyboardAvoidingView>
            </SafeAreaView>
          </LinearGradient>
        </ImageBackground>
      ) : (
        <SafeAreaView style={styles.safeArea}>
          <KeyboardAvoidingView
            style={styles.keyboardContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.mobileScrollContainer}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <ImageBackground
                source={require('../assets/apartment-gate-bg.jpg')}
                resizeMode="cover"
                style={styles.mobileHeroBg}
              >
                <LinearGradient
                  colors={['rgba(3, 10, 30, 0.15)', 'rgba(8, 28, 84, 0.65)', '#08216B']}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.mobileHeroOverlay}
                >
                  {brandBlock}
                </LinearGradient>
              </ImageBackground>

              <View style={styles.mobileCardWrap}>{signInCard}</View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  rootNavy: {
    flex: 1,
    backgroundColor: '#08216B',
  },
  safeArea: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },

  /* Mobile / Portrait Hero -> Navy -> Floating Card Layout */
  mobileScrollContainer: {
    flexGrow: 1,
    backgroundColor: '#08216B',
    paddingBottom: 28,
  },
  mobileHeroBg: {
    width: '100%',
    height: 240,
  },
  mobileHeroOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  mobileCardWrap: {
    paddingHorizontal: 14,
    marginTop: -12,
  },

  /* Wide Desktop Split Layout */
  fullBgWide: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  wideOverlay: {
    flex: 1,
  },
  wideScrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 48,
    paddingVertical: 40,
  },
  wideRow: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 48,
  },
  wideHeroCol: {
    flex: 1,
    maxWidth: 540,
    gap: 18,
  },
  wideHeroHeadline: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 42,
    letterSpacing: -0.5,
  },
  wideHeroCopy: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.78)',
    lineHeight: 23,
  },
  wideCardCol: {
    width: '100%',
    maxWidth: 420,
  },

  /* Brand Badge */
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  brandRowWide: {
    marginBottom: 4,
  },
  brandSquare: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 6,
  },
  brandSquareLetter: {
    fontSize: 23,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 26,
  },
  brandTextCol: {
    flexShrink: 1,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.78)',
    letterSpacing: 1.1,
    marginTop: 2,
  },

  /* Classic Solid White Card */
  formCard: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 26,
    elevation: 10,
  },
  formCardWide: {
    paddingHorizontal: 32,
    paddingVertical: 34,
  },
  formTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
    marginBottom: 22,
  },
  inputsSection: {
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF4FA',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    gap: 10,
  },
  inputContainerFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: '#2563EB',
  },
  eyeBtn: {
    padding: 4,
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '600',
    ...Platform.select({ web: { outlineStyle: 'none' } as any }),
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  infoContainer: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  infoText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtn: {
    marginTop: 4,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  primaryBtnDisabled: {
    opacity: 0.75,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  forgotBtn: {
    alignSelf: 'flex-start',
    paddingTop: 4,
  },
  forgotText: {
    color: '#2563EB',
    fontSize: 13,
    fontWeight: '700',
  },
});
