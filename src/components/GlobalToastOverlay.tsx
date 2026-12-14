import React, { useEffect, useState, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, X } from 'lucide-react-native';
import { subscribeCreated201Toast } from '../services/securityApi';

interface ToastItem {
  id: string;
  message: string;
}

export function GlobalToastOverlay() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeCreated201Toast((detail) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const message = detail?.message || 'Created successfully (201).';
      setToasts((prev) => [...prev.slice(-3), { id, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    });
    return unsubscribe;
  }, []);

  if (toasts.length === 0) return null;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {toasts.map((toast) => (
        <View key={toast.id} style={styles.card}>
          <View style={styles.iconWrap}>
            <CheckCircle2 size={16} color="#059669" />
          </View>
          <View style={styles.textWrap}>
            <Text style={styles.title}>CREATED (201)</Text>
            <Text style={styles.message}>{toast.message}</Text>
          </View>
          <Pressable
            onPress={() => removeToast(toast.id)}
            hitSlop={8}
            accessibilityLabel="Dismiss notification"
            style={styles.closeBtn}
          >
            <X size={14} color="#64748b" />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 18 : 52,
    right: 16,
    left: Platform.OS === 'web' ? undefined : 16,
    maxWidth: 360,
    width: Platform.OS === 'web' ? 340 : undefined,
    zIndex: 9999,
    gap: 10
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.38)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 8
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center'
  },
  textWrap: {
    flex: 1
  },
  title: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    letterSpacing: 0.5
  },
  message: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1e293b',
    marginTop: 2
  },
  closeBtn: {
    padding: 4
  }
});
