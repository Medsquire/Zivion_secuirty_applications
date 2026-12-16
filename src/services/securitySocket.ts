import { Platform } from 'react-native';
import { io, Socket } from 'socket.io-client';
import securityApi from './securityApi';

const REST_API_BASE = (process.env.EXPO_PUBLIC_REST_APIS ?? '').replace(/\/+$/, '');

/**
 * Creates an authenticated Socket.IO client connected to the Node REST backend
 * for real-time Gate Pass approval/rejection and gate movement events.
 */
export function createSecurityGateSocket(): Socket | null {
  const token = securityApi.getAccessToken();
  if (!REST_API_BASE || !token) return null;

  return io(REST_API_BASE, {
    auth: {
      token,
      clientType: Platform.OS === 'web' ? 'web' : 'mobile',
      appState:
        Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden
          ? 'background'
          : 'foreground',
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
  });
}
