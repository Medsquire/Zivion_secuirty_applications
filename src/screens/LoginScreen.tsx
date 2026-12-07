import React, { useState, useEffect } from 'react';
import {
  Image,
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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Mail,
  Lock,
  ArrowRight,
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim()) {
      setErrorMessage('Please enter your mobile number or email address');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);
    try {
      const data = await securityApi.login(email.trim(), password);
      const user = (data?.user ?? data ?? {}) as Record<string, unknown>;
      const role = String(user?.role ?? '').toUpperCase();

      securityApi.setStoredUser(user);

      // Route based on backend role
      if (role === 'SECURITY_SUPERVISOR' || role === 'SUPERVISOR' || role === 'AGENCY_ADMIN') {
        navigation.navigate('SupervisorDashboard');
      } else if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
        navigation.navigate('AdminDashboard');
      } else {
        // Default: guard dashboard for SECURITY_GUARD, GUARD, TECHNICIAN etc.
        navigation.navigate('GuardDashboard');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed. Please check your credentials.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require('../assets/apartment-gate-bg.jpg')}
      resizeMode="cover"
      style={styles.fullScreenBackground}
    >
      <LinearGradient
        colors={[
          'rgba(15, 23, 42, 0.38)',
          'rgba(15, 23, 42, 0.58)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.gradientOverlay}
      >
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <SafeAreaView style={styles.safeArea}>
          <KeyboardAvoidingView
            style={styles.keyboardContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContainer}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.contentWrapper}>
                {/* Logo */}
                <View style={styles.brandHeader}>
                  <View style={styles.brandIconBox}>
                    <Image
                      source={require('../assets/logo.jpg')}
                      style={styles.brandLogoImage}
                      resizeMode="cover"
                    />
                  </View>
                </View>

                {/* Form Card */}
                <View style={styles.formCard}>
                  <Text style={styles.formTitle}>Security Sign In</Text>
                  <Text style={styles.formSubtitle}>BEE Property Management</Text>

                  <View style={styles.inputsSection}>
                    {/* Email Field */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        Mobile Number or Email <Text style={styles.requiredMark}>*</Text>
                      </Text>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconBox}>
                          <Mail size={19} color="#2563EB" />
                        </View>
                        <View style={styles.inputDivider} />
                        <TextInput
                          style={styles.textInput}
                          value={email}
                          onChangeText={(t) => { setEmail(t); setErrorMessage(''); }}
                          placeholder="Enter mobile number or email"
                          placeholderTextColor="#94A3B8"
                          keyboardType="default"
                          autoCapitalize="none"
                          autoFocus={true}
                        />
                      </View>
                    </View>

                    {/* Password Field */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        Password <Text style={styles.requiredMark}>*</Text>
                      </Text>
                      <View style={styles.inputContainer}>
                        <View style={styles.iconBox}>
                          <Lock size={19} color="#2563EB" />
                        </View>
                        <View style={styles.inputDivider} />
                        <TextInput
                          style={[styles.textInput, { flex: 1 }]}
                          value={password}
                          onChangeText={(t) => { setPassword(t); setErrorMessage(''); }}
                          placeholder="Enter your password"
                          placeholderTextColor="#94A3B8"
                          secureTextEntry={!showPassword}
                        />
                        <TouchableOpacity
                          onPress={() => setShowPassword(!showPassword)}
                          style={styles.eyeBtn}
                          activeOpacity={0.7}
                        >
                          {showPassword
                            ? <EyeOff size={18} color="#64748B" />
                            : <Eye size={18} color="#64748B" />}
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Error */}
                    {errorMessage ? (
                      <View style={styles.errorContainer}>
                        <AlertCircle size={15} color="#EF4444" />
                        <Text style={styles.errorText}>{errorMessage}</Text>
                      </View>
                    ) : null}

                    {/* Sign In Button */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={handleLogin}
                      style={styles.primaryBtnWrapper}
                      disabled={isLoading}
                    >
                      <LinearGradient
                        colors={['#2563EB', '#0EA5E9']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.primaryBtnGradient}
                      >
                        {isLoading ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Text style={styles.primaryBtnText}>Sign In</Text>
                            <View style={styles.primaryBtnIconBox}>
                              <ArrowRight size={18} color="#FFFFFF" />
                            </View>
                          </>
                        )}
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  fullScreenBackground: { flex: 1, width: '100%', height: '100%' },
  gradientOverlay: { flex: 1 },
  safeArea: { flex: 1 },
  keyboardContainer: { flex: 1 },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingTop: 40,
    paddingBottom: 0,
  },
  contentWrapper: { width: '100%', maxWidth: 460 },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  brandIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.30,
    shadowRadius: 14,
    elevation: 6,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
  },
  brandLogoImage: { width: '100%', height: '100%', borderRadius: 14 },
  formCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: Platform.OS === 'ios' ? 44 : 32,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 12,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        boxShadow: '0 -10px 30px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      } as any,
    }),
  },
  formTitle: { fontSize: 24, fontWeight: '800', color: '#0F172A', letterSpacing: -0.4 },
  formSubtitle: { fontSize: 13, color: '#64748B', marginTop: 3, marginBottom: 20 },
  inputsSection: { gap: 16 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#334155' },
  requiredMark: { color: '#EF4444', fontWeight: '700' },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: 14,
    height: 52,
    paddingHorizontal: 14,
    ...Platform.select({
      web: { backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' } as any,
    }),
  },
  iconBox: { alignItems: 'center', justifyContent: 'center', paddingRight: 8 },
  eyeBtn: { padding: 4 },
  inputDivider: { width: 1, height: 22, backgroundColor: '#CBD5E1', marginRight: 10 },
  textInput: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '600',
    letterSpacing: 0.5,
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
  errorText: { color: '#DC2626', fontSize: 12, fontWeight: '600', flex: 1 },
  primaryBtnWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    gap: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  primaryBtnIconBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
