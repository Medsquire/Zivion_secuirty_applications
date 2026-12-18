import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  SafeAreaView, 
  Modal, 
  TextInput, 
  Alert,
  Image,
  StatusBar,
  Platform,
  Linking,
  useWindowDimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients, residentGlassWeb } from '../theme/colors';
import {
  initSecurityAudioUnlock,
  playSecurityGateRing,
  getSecurityPushPermission,
  requestSecurityPushPermission,
  sendSecurityPushNotification,
  registerSecurityPushServiceWorker,
  subscribeSecurityWebPush,
} from '../utils/securityNotifications';
import { SecuritySidebar, SecuritySidebarNavItem } from '../components/SecuritySidebar';
import { SecurityProfileView } from '../components/SecurityProfileView';
import { PaginationBar } from '../components/PaginationBar';
import {
  ShimmerBox,
  ShimmerTableOrCards,
  ShimmerProfileCards,
} from '../components/ShimmerSkeleton';
import securityApi, { SecurityDutyState } from '../services/securityApi';
import { createSecurityGateSocket } from '../services/securitySocket';
import { 
  Shield, 
  KeyRound, 
  QrCode, 
  UserPlus, 
  Car, 
  Package, 
  CircleCheck, 
  TriangleAlert, 
  Clock, 
  LogOut, 
  Search, 
  X, 
  Check, 
  Send, 
  SlidersHorizontal, 
  Camera, 
  Building, 
  User, 
  ChevronLeft, 
  ChevronDown,
  Layers,
  Grid3x3,
  Users, 
  ScanLine,
  Bell,
  Phone,
  LayoutDashboard
} from 'lucide-react-native';

interface FlatOccupantInfo {
  id?: string;
  name: string;
  phone: string;
  residentType: string;
  isActiveTenant?: boolean;
}

interface FlatItem {
  id: string;
  number: string;
  status?: string;
  residentName?: string;
  phone?: string;
  residentType?: string;
  occupants?: FlatOccupantInfo[];
}

interface FloorItem {
  id: string;
  floorNumber: number;
  name: string;
  flats: FlatItem[];
}

interface BlockItem {
  id: string;
  code?: string;
  name: string;
  floors: FloorItem[];
}

interface PropertySummary {
  id: string;
  name: string;
  city?: string;
  totalBlocks?: number;
  totalFlats?: number;
}

type ScreenTab = 'otp' | 'visitors' | 'profile';
type EntryType = 'visitor' | 'delivery';
type QueueFilter = 'pending' | 'in' | 'out';

interface VisitorEntry {
  id: string;
  propertyId?: string;
  name: string;
  phone?: string;
  type: EntryType;
  company?: string;
  apartmentName: string;
  block: string;
  floor: string;
  flat: string;
  residentName: string;
  residentPhone?: string;
  vehicleNo?: string;
  photoUrl?: string;
  status: 'pending' | 'in' | 'out';
  requestedAt: string;
  entryTime?: string;
  exitTime?: string;
  residentApproved: boolean;
  residentRejected?: boolean;
  passPublicId?: string;
  ringCount?: number;
  lastRingAt?: string;
}

const DEFAULT_APARTMENT_NAME = '';
const DEFAULT_BLOCKS: string[] = [];
const DEFAULT_FLOORS: string[] = [];

const DELIVERY_COMPANIES = [
  { name: 'Swiggy', color: '#FC8019', bg: '#FFF7ED', border: '#FDBA74' },
  { name: 'Zomato', color: '#E23744', bg: '#FEF2F2', border: '#FCA5A5' },
  { name: 'Amazon', color: '#D97706', bg: '#FEF3C7', border: '#FCD34D' },
  { name: 'Flipkart', color: '#2563EB', bg: '#EFF6FF', border: '#93C5FD' },
  { name: 'Blinkit', color: '#CA8A04', bg: '#FEF9C3', border: '#FDE047' },
  { name: 'Zepto', color: '#7C3AED', bg: '#F5F3FF', border: '#C4B5FD' },
  { name: 'Uber Eats', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
  { name: 'Blue Dart', color: '#1E40AF', bg: '#EEF2FF', border: '#A5B4FC' },
  { name: 'Other', color: '#475569', bg: '#F1F5F9', border: '#CBD5E1' },
];

let globalId = 8000;
const nextId = () => {
  globalId += 1;
  return `req_${globalId}`;
};

const INITIAL_RECORDS: VisitorEntry[] = [];

export const GuardDashboard: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isDesktop = winWidth >= 768;
  const sidebarWidth = winWidth >= 1024 ? 264 : 238;
  const clampPx = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(val * 10) / 10));

  // Percentage-scaled dimensions for ALL mobile viewports (fixed non-scrolling OTP screen)
  const refW = Math.min(winWidth, 460);
  const headerPadV = clampPx(winHeight * 0.012, 8, 13);
  const headerPadH = clampPx(refW * 0.04, 12, 18);
  const headerLogoSize = clampPx(winHeight * 0.044, 30, 36);
  const headerTitleSize = clampPx(refW * 0.046, 15, 19);
  const headerIconBox = clampPx(winHeight * 0.046, 32, 38);

  const tabBarHeight = clampPx(winHeight * 0.072, 48, 62);
  const tabBarBottom = clampPx(winHeight * 0.014, 8, 14);
  const tabBarSide = clampPx(refW * 0.038, 10, 16);
  const bottomReserved = isDesktop ? 16 : tabBarHeight + tabBarBottom + clampPx(winHeight * 0.012, 6, 12);
  const bottomTabFont = clampPx(refW * 0.031, 10.5, 13);
  const bottomTabIcon = clampPx(refW * 0.048, 17, 20);

  const estHeaderH = headerPadV * 2 + headerIconBox + 2;
  const otpAvailH = Math.max(360, winHeight - estHeaderH - bottomReserved);
  const otpOuterPadV = clampPx(otpAvailH * 0.02, 6, 16);
  const otpOuterPadH = clampPx(refW * 0.038, 10, 18);
  const otpCardPad = clampPx(Math.min(refW * 0.046, otpAvailH * 0.032), 11, 22);
  const otpCardAvailH = Math.max(320, otpAvailH - otpOuterPadV * 2 - otpCardPad * 2);

  const keyBadgeSize = clampPx(otpCardAvailH * 0.09, 34, 48);
  const keyIconSize = clampPx(keyBadgeSize * 0.46, 16, 22);
  const otpHeadingFont = clampPx(Math.min(refW * 0.048, otpCardAvailH * 0.044), 15, 21);
  const otpHeaderMarginB = clampPx(otpCardAvailH * 0.022, 6, 14);
  const otpBoxHeight = clampPx(otpCardAvailH * 0.115, 38, 54);
  const otpBoxGap = clampPx(refW * 0.018, 5, 8);
  const otpBoxFont = clampPx(Math.min(refW * 0.056, otpBoxHeight * 0.44), 16, 24);
  const otpHintFont = clampPx(refW * 0.027, 9.5, 12);
  const otpActionGap = clampPx(refW * 0.024, 8, 10);
  const otpActionPadV = clampPx(otpCardAvailH * 0.024, 9, 13);
  const otpActionMarginB = clampPx(otpCardAvailH * 0.024, 8, 15);
  const scanBtnFont = clampPx(refW * 0.034, 12, 14.5);
  const submitBtnFont = clampPx(refW * 0.037, 12.5, 15.5);

  const dialGap = clampPx(otpCardAvailH * 0.015, 5, 9);
  const dialKeyHeight = clampPx(otpCardAvailH * 0.112, 36, 56);
  const dialKeyFont = clampPx(Math.min(refW * 0.054, dialKeyHeight * 0.43), 15, 22);
  const dialSpecialFont = clampPx(refW * 0.031, 10.5, 13);
  const dialDeleteFont = clampPx(Math.min(refW * 0.05, dialKeyHeight * 0.42), 15, 21);

  // Navigation: 1st Screen = OTP, Next Screen = Visitors & Vehicles, 3rd = Profile
  const [storedAuthUser, setStoredAuthUser] = useState<Record<string, unknown> | null>(() => securityApi.getStoredUser());
  const storedRole = String(storedAuthUser?.role || '').toUpperCase();
  const isSupervisorUser =
    storedRole === 'SECURITY_SUPERVISOR' ||
    storedRole === 'SUPERVISOR' ||
    storedRole === 'AGENCY_ADMIN' ||
    storedRole === 'AGENCY_SUPERVISOR';
  const initialUi = securityApi.getGuardUiState();
  const [currentScreen, setCurrentScreen] = useState<ScreenTab>(
    initialUi.screen === 'visitors' || initialUi.screen === 'profile' ? initialUi.screen : 'otp'
  );

  // Guard Shift / Duty Login & Live Duration State
  const [dutyState, setDutyState] = useState<SecurityDutyState>(() => securityApi.getDutyState());
  const isOnDuty = dutyState.isOnDuty;
  const [shiftDurationSeconds, setShiftDurationSeconds] = useState(() => {
    const startMs = new Date(dutyState.startTime).getTime();
    if (Number.isNaN(startMs)) return 0;
    const endMs = dutyState.isOnDuty ? Date.now() : (dutyState.endTime ? new Date(dutyState.endTime).getTime() : startMs);
    return Math.max(0, Math.floor((endMs - startMs) / 1000));
  });
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(() => !securityApi.getStoredUser());

  useEffect(() => {
    if (!initialLoading) return;
    const t = setTimeout(() => setInitialLoading(false), 3000);
    return () => clearTimeout(t);
  }, [initialLoading]);

  useEffect(() => {
    if (!loadingProfile) return;
    const t = setTimeout(() => setLoadingProfile(false), 3000);
    return () => clearTimeout(t);
  }, [loadingProfile]);

  const GUARD_PAGE_SIZE = 10;
  const [visitorPage, setVisitorPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [visitorPagination, setVisitorPagination] = useState({ total: 0, totalPages: 1 });
  const [guardCounts, setGuardCounts] = useState({ pending: 0, in: 0, out: 0, total: 0 });
  const visitorFetchSeqRef = useRef(0);
  const visitorPollInFlightRef = useRef(false);
  const seenApprovedIdsRef = useRef<Set<string> | null>(null);
  const [pushPerm, setPushPerm] = useState(() => getSecurityPushPermission());
  const [residentPassAlert, setResidentPassAlert] = useState<VisitorEntry | null>(null);

  useEffect(() => {
    initSecurityAudioUnlock();
    registerSecurityPushServiceWorker();
    const token = securityApi.getAccessToken();
    if (token) {
      subscribeSecurityWebPush({
        restBase: securityApi.REST_API_BASE,
        token,
        propertyId: String(storedAuthUser?.propertyId || ''),
      });
    }
  }, []);

  const handleTogglePushAlerts = async () => {
    const res = await requestSecurityPushPermission({
      restBase: securityApi.REST_API_BASE,
      token: securityApi.getAccessToken(),
      propertyId: String(selectedPropertyId || storedAuthUser?.propertyId || ''),
    });
    setPushPerm(res);
    if (res === 'granted') {
      Alert.alert('Push & Ring Enabled', 'Gate notifications and ring alerts are active (even in background).');
    } else if (res === 'denied') {
      Alert.alert('Notifications Blocked', 'Please allow notifications in your browser site settings to receive push alerts.');
    } else {
      playSecurityGateRing('approved');
    }
  };

  useEffect(() => {
    const cachedUser = securityApi.getStoredUser();
    if (cachedUser) {
      setLoadingProfile(false);
      return;
    }
    securityApi.getMe().then((me) => {
      if (me && typeof me === 'object') {
        const merged = { ...(securityApi.getStoredUser() ?? {}), ...(me as Record<string, unknown>) };
        securityApi.setStoredUser(merged);
        setStoredAuthUser(merged);
      }
    }).catch(() => { /* keep cached session user */ }).finally(() => {
      setLoadingProfile(false);
    });
  }, []);

  // Live duration ticker
  useEffect(() => {
    const compute = () => {
      const startMs = new Date(dutyState.startTime).getTime();
      if (Number.isNaN(startMs)) {
        setShiftDurationSeconds(0);
        return;
      }
      const endMs = dutyState.isOnDuty
        ? Date.now()
        : (dutyState.endTime ? new Date(dutyState.endTime).getTime() : startMs);
      setShiftDurationSeconds(Math.max(0, Math.floor((endMs - startMs) / 1000)));
    };
    compute();
    if (!dutyState.isOnDuty) return;
    const timer = setInterval(compute, 1000);
    return () => clearInterval(timer);
  }, [dutyState]);

  const formatDuration = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
  };

  const handleConfirmLogout = async () => {
    setLogoutModalOpen(false);
    await securityApi.logout();
    if (navigation?.reset) {
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } else if (navigation?.navigate) {
      navigation.navigate('Login');
    }
  };

  // Shared Entry Records & Live SQL/REST Property Hierarchy State
  const [propertiesList, setPropertiesList] = useState<PropertySummary[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [propertyHierarchy, setPropertyHierarchy] = useState<BlockItem[]>([]);
  const [loadingHierarchy, setLoadingHierarchy] = useState(false);
  const [APARTMENT_NAME, setApartmentName] = useState(DEFAULT_APARTMENT_NAME);
  const [FLATS_MAP, setFlatsMap] = useState<Record<string, { resident: string; phone: string; residentType?: string; occupants?: FlatOccupantInfo[] }>>({});
  const [loadingFloorResidents, setLoadingFloorResidents] = useState(false);
  const [entries, setEntries] = useState<VisitorEntry[]>(INITIAL_RECORDS);
  const [activeQueue, setActiveQueue] = useState<QueueFilter>(
    initialUi.queue === 'in' || initialUi.queue === 'out' ? initialUi.queue : 'pending'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    securityApi.setSavedRoute('GuardDashboard');
  }, []);

  useEffect(() => {
    securityApi.setGuardUiState(currentScreen, activeQueue);
  }, [currentScreen, activeQueue]);

  const resolveFlatOccupants = (
    flatId: string,
    flatNo: string,
    residentsRaw: any[],
    tenanciesRaw: any[],
    fallbackName = '',
    fallbackPhone = ''
  ): { primaryName: string; primaryPhone: string; primaryType: string; occupants: FlatOccupantInfo[] } => {
    const flatRes = (Array.isArray(residentsRaw) ? residentsRaw : []).filter((r) => {
      if (r?.isActive === false) return false;
      if (r?.flatId && flatId && /^\d+$/.test(String(flatId))) {
        return String(r.flatId) === String(flatId);
      }
      return String(r?.flatNumber || '') === String(flatNo);
    });

    const activeTenancy = (Array.isArray(tenanciesRaw) ? tenanciesRaw : []).find(
      (t) =>
        t?.isCurrentOccupant &&
        String(t?.status || '').toLowerCase() === 'approved' &&
        (String(t?.flatId || '') === String(flatId) || String(t?.flatNumber || '') === String(flatNo))
    );

    const priorityRank = (rel = '') => {
      const low = String(rel).toLowerCase();
      if (low.includes('tenant')) return 1;
      if (low.includes('owner') || low.includes('head')) return 2;
      if (low.includes('spouse') || low.includes('wife') || low.includes('husband')) return 3;
      if (low.includes('parent') || low.includes('father') || low.includes('mother')) return 4;
      return 5;
    };

    let filtered = flatRes;
    if (activeTenancy) {
      const tenantOnly = flatRes.filter(
        (r) =>
          String(r?.tenancyId || '') === String(activeTenancy.id) ||
          String(r?.residentType || '').toLowerCase() === 'tenant'
      );
      if (tenantOnly.length > 0) {
        filtered = tenantOnly;
      } else {
        const syntheticTenant: FlatOccupantInfo = {
          id: `ten-${activeTenancy.id}`,
          name: activeTenancy.tenantName || 'Tenant',
          phone: activeTenancy.tenantPhone || '',
          residentType: 'Tenant (Temporary Owner)',
          isActiveTenant: true
        };
        return {
          primaryName: syntheticTenant.name,
          primaryPhone: syntheticTenant.phone,
          primaryType: syntheticTenant.residentType,
          occupants: [syntheticTenant]
        };
      }
    } else {
      filtered = flatRes.filter((r) => String(r?.residentType || '').toLowerCase() !== 'tenant' && !r?.tenancyId);
    }

    const sorted = [...filtered].sort((a, b) => {
      const diff = priorityRank(a.residentType) - priorityRank(b.residentType);
      if (diff !== 0) return diff;
      return Number(a.id || 0) - Number(b.id || 0);
    });

    const occupants: FlatOccupantInfo[] = sorted.map((r) => ({
      id: String(r.id || ''),
      name: r.fullName || 'Resident',
      phone: r.phone || '',
      residentType: activeTenancy && String(r.residentType || '').toLowerCase() === 'tenant'
        ? 'Tenant (Temporary Owner)'
        : (r.residentType || 'Owner'),
      isActiveTenant: Boolean(activeTenancy)
    }));

    if (occupants.length > 0) {
      return {
        primaryName: occupants[0].name,
        primaryPhone: occupants[0].phone,
        primaryType: occupants[0].residentType,
        occupants
      };
    }

    if (fallbackName || fallbackPhone) {
      return {
        primaryName: fallbackName || 'Resident',
        primaryPhone: fallbackPhone || '',
        primaryType: activeTenancy ? 'Tenant (Temporary Owner)' : 'Owner',
        occupants: [{
          name: fallbackName || 'Resident',
          phone: fallbackPhone || '',
          residentType: activeTenancy ? 'Tenant (Temporary Owner)' : 'Owner',
          isActiveTenant: Boolean(activeTenancy)
        }]
      };
    }

    return { primaryName: '', primaryPhone: '', primaryType: '', occupants: [] };
  };

  const loadPropertyHierarchy = async (propId: string, propNameOverride?: string) => {
    if (!propId) return;
    setLoadingHierarchy(true);
    try {
      const [detailRaw, residentsRaw, tenanciesRaw] = await Promise.all([
        securityApi.getPropertyById(propId).catch(() => null),
        securityApi.getResidents(propId).catch(() => []),
        securityApi.getFlatTenancies(propId, undefined, 'Approved').catch(() => [])
      ]);

      const residentLookup: Record<string, { resident: string; phone: string; residentType?: string; occupants?: FlatOccupantInfo[] }> = {};
      const detail = (detailRaw || {}) as any;
      if (detail?.name || propNameOverride) {
        setApartmentName(detail?.name || propNameOverride || '');
      }

      const rawBlocks = Array.isArray(detail?.blocks) ? detail.blocks : [];
      const parsedBlocks: BlockItem[] = rawBlocks.map((b: any, bIdx: number) => {
        const rawFloors = Array.isArray(b.floors) ? [...b.floors] : [];
        rawFloors.sort((a: any, c: any) => Number(a.floorNumber || 0) - Number(c.floorNumber || 0));

        const floors: FloorItem[] = rawFloors.map((f: any, fIdx: number) => {
          const rawFlats = Array.isArray(f.flats) ? [...f.flats] : [];
          rawFlats.sort((a: any, c: any) =>
            String(a.number || '').localeCompare(String(c.number || ''), undefined, { numeric: true })
          );

          const flats: FlatItem[] = rawFlats.map((flt: any, fltIdx: number) => {
            const flatIdStr = String(flt.id || `${fIdx}-${fltIdx}`);
            const flatNo = String(flt.number || flt.flatNumber || fltIdx + 1);
            const resolved = resolveFlatOccupants(
              flatIdStr,
              flatNo,
              residentsRaw as any[],
              tenanciesRaw as any[],
              flt.residentName || '',
              flt.phone || ''
            );
            if (resolved.primaryName || resolved.primaryPhone) {
              residentLookup[flatNo] = {
                resident: resolved.primaryName || 'Resident',
                phone: resolved.primaryPhone,
                residentType: resolved.primaryType,
                occupants: resolved.occupants
              };
            }
            return {
              id: flatIdStr,
              number: flatNo,
              status: flt.status || (resolved.primaryName ? 'Occupied' : 'Vacant'),
              residentName: resolved.primaryName,
              phone: resolved.primaryPhone,
              residentType: resolved.primaryType,
              occupants: resolved.occupants
            };
          });

          return {
            id: String(f.id || `${bIdx}-${fIdx}`),
            floorNumber: Number(f.floorNumber ?? fIdx + 1),
            name: f.name || `Floor ${f.floorNumber ?? fIdx + 1}`,
            flats
          };
        });

        return {
          id: String(b.id || bIdx),
          code: b.code || '',
          name: b.name || b.code || `Block ${bIdx + 1}`,
          floors
        };
      });

      setFlatsMap(residentLookup);
      setPropertyHierarchy(parsedBlocks);
      setSelectedBlock('');
      setSelectedFloor('');
      setSelectedFlat('');
    } finally {
      setLoadingHierarchy(false);
    }
  };

  const refreshLiveFloorResidents = async (propId: string) => {
    if (!propId) return;
    setLoadingFloorResidents(true);
    try {
      const [residentsRaw, tenanciesRaw] = await Promise.all([
        securityApi.getResidents(propId).catch(() => []),
        securityApi.getFlatTenancies(propId, undefined, 'Approved').catch(() => [])
      ]);

      const nextLookup: Record<string, { resident: string; phone: string; residentType?: string; occupants?: FlatOccupantInfo[] }> = {};
      setPropertyHierarchy((prev) =>
        prev.map((blk) => ({
          ...blk,
          floors: blk.floors.map((flr) => ({
            ...flr,
            flats: flr.flats.map((flt) => {
              const resolved = resolveFlatOccupants(
                flt.id,
                flt.number,
                residentsRaw as any[],
                tenanciesRaw as any[],
                flt.residentName || '',
                flt.phone || ''
              );
              if (resolved.primaryName || resolved.primaryPhone) {
                nextLookup[flt.number] = {
                  resident: resolved.primaryName || 'Resident',
                  phone: resolved.primaryPhone,
                  residentType: resolved.primaryType,
                  occupants: resolved.occupants
                };
              }
              return {
                ...flt,
                status: resolved.primaryName ? 'Occupied' : (flt.status || 'Vacant'),
                residentName: resolved.primaryName,
                phone: resolved.primaryPhone,
                residentType: resolved.primaryType,
                occupants: resolved.occupants
              };
            })
          }))
        }))
      );
      if (Object.keys(nextLookup).length > 0) {
        setFlatsMap((prev) => ({ ...prev, ...nextLookup }));
      }
    } finally {
      setLoadingFloorResidents(false);
    }
  };

  const mapAccessRequests = (accessReqs: any[], cleanProps: PropertySummary[]): VisitorEntry[] => {
    if (!Array.isArray(accessReqs)) return [];
    return accessReqs.map((a, idx) => {
      const issuedPass = a.issuedPassId && typeof a.issuedPassId === 'object' ? a.issuedPassId : null;
      const rawStatus = String(a.status || '').toUpperCase();
      const passStatus = String(issuedPass?.status || '').toUpperCase();
      const checkedOut = Boolean(issuedPass?.checkedOutAt || rawStatus === 'CHECKEDOUT' || a.status === 'CheckedOut');
      const checkedIn = !checkedOut && Boolean(issuedPass?.checkedInAt || passStatus === 'USED' || rawStatus === 'CHECKEDIN' || a.status === 'CheckedIn');
      const isSecurityArrival =
        String(a.requestType || '').toUpperCase() === 'SECURITY_ARRIVAL' ||
        String(a.source?.application || '').toUpperCase() === 'SECURITY';
      const residentApproved = Boolean(
        isSecurityArrival && (
          a.residentApproved ||
          a.approval?.status === 'APPROVED' ||
          rawStatus === 'APPROVED' ||
          rawStatus === 'ISSUED'
        )
      );
      const residentRejected = Boolean(a.approval?.status === 'REJECTED' || rawStatus === 'REJECTED');
      const residentPhoneFromDoc = String(
        a.residentPhone ||
        a.resident?.phone ||
        FLATS_MAP[String(a.flatNumber || a.unit || '')]?.phone ||
        ''
      );
      return {
        id: String(a.id || a.publicId || idx + 1),
        propertyId: a.propertyId ? String(a.propertyId) : undefined,
        name: a.visitorName || a.visitor?.name || a.name || 'Visitor',
        phone: a.visitorPhone || a.visitor?.phone || a.phone || '',
        type: (a.purpose || a.visitor?.purpose || a.requestType || '').toUpperCase().includes('DELIVERY') ? 'delivery' : 'visitor',
        company: a.company || a.visitor?.organization || undefined,
        apartmentName: a.apartmentName || cleanProps[0]?.name || DEFAULT_APARTMENT_NAME,
        block: a.blockName || '',
        floor: a.floorName || '',
        flat: String(a.flatNumber || a.unit || ''),
        residentName: a.residentName || a.requestedBy?.name || '',
        residentPhone: residentPhoneFromDoc,
        vehicleNo: a.vehicleNumber || a.visitor?.vehicleNumber || undefined,
        photoUrl: a.visitor?.photoUrl || a.photoUrl || undefined,
        status: checkedOut ? 'out' : checkedIn ? 'in' : 'pending',
        requestedAt: a.createdAt ? new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
        entryTime: issuedPass?.checkedInAt
          ? new Date(issuedPass.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : undefined,
        exitTime: issuedPass?.checkedOutAt
          ? new Date(issuedPass.checkedOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : undefined,
        residentApproved,
        residentRejected,
        passPublicId: issuedPass?.publicId ? String(issuedPass.publicId) : undefined,
        ringCount: typeof a.ringCount === 'number' ? a.ringCount : 0,
        lastRingAt: a.lastRingAt ? String(a.lastRingAt) : undefined
      };
    });
  };

  const getLocalTodayYmd = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const loadGuardCounts = async () => {
    try {
      const c = await securityApi.getSecurityCounts(
        undefined,
        getLocalTodayYmd(),
        String(new Date().getTimezoneOffset())
      );
      setGuardCounts({
        pending: Number(c.guardPending || 0),
        in: Number(c.guardIn || 0),
        out: Number(c.guardOut || 0),
        total: Number(c.guardTotal || 0),
      });
    } catch {
      // ignore count fetch error
    }
  };

  const detectResidentApprovals = (mappedItems: VisitorEntry[]) => {
    const approvedPending = mappedItems.filter((it) => it.status === 'pending' && it.residentApproved);
    if (seenApprovedIdsRef.current === null) {
      seenApprovedIdsRef.current = new Set(approvedPending.map((it) => it.id));
      return;
    }
    let newlyApproved: VisitorEntry | null = null;
    for (const item of approvedPending) {
      if (!seenApprovedIdsRef.current.has(item.id)) {
        seenApprovedIdsRef.current.add(item.id);
        newlyApproved = item;
      }
    }
    if (newlyApproved) {
      playSecurityGateRing('approved');
      setResidentPassAlert(newlyApproved);
      sendSecurityPushNotification({
        title: `Gate Pass Allowed — ${newlyApproved.name}`,
        body: `Resident approved entry for Flat ${newlyApproved.flat || ''}. Tap to Allow In.`,
        tag: `guard-approved-${newlyApproved.id}`,
        onClick: () => setCurrentScreen('visitors'),
      });
    }
    setResidentPassAlert((prev) => {
      if (!prev) return null;
      const stillPending = mappedItems.find((it) => it.id === prev.id);
      if (stillPending && stillPending.status !== 'pending') return null;
      return prev;
    });
  };

  const loadGuardVisitorsPage = async (showShimmer = false, refreshCounts = false) => {
    const reqSeq = ++visitorFetchSeqRef.current;
    visitorPollInFlightRef.current = true;
    if (showShimmer) setInitialLoading(true);
    try {
      const tasks: Promise<any>[] = [
        securityApi.getAccessRequestsPaged({
          page: String(visitorPage),
          limit: String(GUARD_PAGE_SIZE),
          queue: activeQueue,
          search: debouncedSearch,
          ...(activeQueue === 'out'
            ? {
                date: getLocalTodayYmd(),
                tzOffsetMinutes: String(new Date().getTimezoneOffset()),
              }
            : {}),
        })
      ];
      if (refreshCounts) {
        tasks.push(loadGuardCounts());
      }
      const [res] = await Promise.all(tasks);
      if (reqSeq !== visitorFetchSeqRef.current) return;
      const items = Array.isArray(res?.items) ? res.items : [];
      const mapped = mapAccessRequests(items, propertiesList);
      detectResidentApprovals(mapped);
      setEntries(mapped);
      setVisitorPagination({
        total: Number(res?.pagination?.total || items.length),
        totalPages: Math.max(1, Number(res?.pagination?.totalPages || 1)),
      });
    } catch {
      // ignore fetch errors
    } finally {
      if (reqSeq === visitorFetchSeqRef.current) {
        setInitialLoading(false);
      }
      visitorPollInFlightRef.current = false;
    }
  };

  const handleSelectQueue = (nextQueue: QueueFilter) => {
    if (nextQueue === activeQueue) {
      setVisitorPage(1);
      loadGuardVisitorsPage(true, true);
      return;
    }
    setEntries([]);
    setVisitorPagination({ total: 0, totalPages: 1 });
    setInitialLoading(true);
    setVisitorPage(1);
    setActiveQueue(nextQueue);
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === debouncedSearch) return;
    const t = setTimeout(() => {
      setVisitorPage(1);
      setDebouncedSearch(trimmed);
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery, debouncedSearch]);

  useEffect(() => {
    if (currentScreen !== 'visitors') return;
    loadGuardVisitorsPage(true, true);
  }, [currentScreen, visitorPage, activeQueue, debouncedSearch]);

  const propertiesListRef = useRef(propertiesList);
  propertiesListRef.current = propertiesList;

  const latestGuardSyncRef = useRef({
    currentScreen,
    activeQueue,
    loadGuardVisitorsPage,
    loadGuardCounts,
    detectResidentApprovals,
    mapAccessRequests,
  });
  latestGuardSyncRef.current = {
    currentScreen,
    activeQueue,
    loadGuardVisitorsPage,
    loadGuardCounts,
    detectResidentApprovals,
    mapAccessRequests,
  };

  // Fetch counts once when entering non-visitors views (initial hydration only; no periodic polling)
  useEffect(() => {
    if (currentScreen === 'visitors') return;
    loadGuardCounts();
  }, [currentScreen]);

  // Real-time Socket.IO listener for Gate Pass decisions & arrivals (replaces 10s polling)
  useEffect(() => {
    const socket = createSecurityGateSocket();
    if (!socket) return undefined;

    let hasConnectedOnce = false;
    let wasDisconnected = false;

    const handleVisibility = () => {
      if (Platform.OS === 'web' && typeof document !== 'undefined' && socket.connected) {
        socket.emit('app:state', {
          state: document.hidden ? 'background' : 'foreground',
        });
      }
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    const syncAfterReconnect = async () => {
      const ctx = latestGuardSyncRef.current;
      if (ctx.currentScreen === 'visitors') {
        ctx.loadGuardVisitorsPage(false, true);
        return;
      }
      try {
        const res = await securityApi.getAccessRequestsPaged({
          page: '1',
          limit: '10',
          queue: 'pending',
          search: '',
        });
        const items = Array.isArray(res?.items) ? res.items : [];
        ctx.detectResidentApprovals(ctx.mapAccessRequests(items, propertiesListRef.current));
        ctx.loadGuardCounts();
      } catch {
        // ignore reconnect recovery error
      }
    };

    const handleConnect = () => {
      if (hasConnectedOnce && wasDisconnected) {
        syncAfterReconnect();
      }
      hasConnectedOnce = true;
      wasDisconnected = false;
    };

    const handleDisconnect = () => {
      wasDisconnected = true;
    };

    const handleGateDecision = (payload: any = {}) => {
      const ctx = latestGuardSyncRef.current;
      const reqDoc = payload.request ? { ...payload.request } : null;
      if (reqDoc && payload.issuedPass && !reqDoc.issuedPassId) {
        reqDoc.issuedPassId = payload.issuedPass;
      }

      if (reqDoc) {
        const mappedList = ctx.mapAccessRequests([reqDoc], propertiesListRef.current);
        const mapped = mappedList[0];
        if (mapped) {
          if (payload.event === 'gatePassApproved') {
            ctx.detectResidentApprovals([mapped]);
          } else if (payload.event === 'gatePassRejected') {
            if (seenApprovedIdsRef.current) {
              seenApprovedIdsRef.current.delete(mapped.id);
            }
            setResidentPassAlert((prev) => (prev?.id === mapped.id ? null : prev));
            sendSecurityPushNotification({
              title: `Gate Entry Denied — ${mapped.name}`,
              body: `Resident denied entry for Flat ${mapped.flat || ''}.`,
              tag: `guard-rejected-${mapped.id}`,
              onClick: () => setCurrentScreen('visitors'),
            });
          }

          setEntries((prev) => {
            const exists = prev.some((it) => it.id === mapped.id);
            if (!exists) return prev;
            return prev.map((it) => (it.id === mapped.id ? mapped : it));
          });
        }
      }

      ctx.loadGuardCounts();
      if (ctx.currentScreen === 'visitors') {
        ctx.loadGuardVisitorsPage(false, false);
      }
    };

    const handleGateQueueSync = () => {
      const ctx = latestGuardSyncRef.current;
      ctx.loadGuardCounts();
      if (ctx.currentScreen === 'visitors') {
        ctx.loadGuardVisitorsPage(false, false);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('gatePassApproved', handleGateDecision);
    socket.on('gatePassRejected', handleGateDecision);
    socket.on('securityGatePassCreated', handleGateQueueSync);
    socket.on('gatePassCheckedIn', handleGateQueueSync);
    socket.on('gatePassCheckedOut', handleGateQueueSync);

    return () => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('gatePassApproved', handleGateDecision);
      socket.off('gatePassRejected', handleGateDecision);
      socket.off('securityGatePassCreated', handleGateQueueSync);
      socket.off('gatePassCheckedIn', handleGateQueueSync);
      socket.off('gatePassCheckedOut', handleGateQueueSync);
      socket.disconnect();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // FIRST SCREEN: OTP STATE & ACTIONS
  // ---------------------------------------------------------------------------
  const [otpDigits, setOtpDigits] = useState('');
  const otpInputRef = useRef<any>(null);
  const otpDigitsRef = useRef('');
  otpDigitsRef.current = otpDigits;

  const [validatedPass, setValidatedPass] = useState<{
    passId?: string;
    code: string;
    flat: string;
    resident: string;
    guest: string;
  } | null>(null);
  const [verificationPopup, setVerificationPopup] = useState<{
    visible: boolean;
    status: 'success' | 'error';
    mode?: 'verified' | 'checked_in' | 'invalid';
    title: string;
    message: string;
    passId?: string;
    code?: string;
    flat?: string;
    resident?: string;
    guest?: string;
  } | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [qrCodeInput, setQrCodeInput] = useState('');

  // Dialpad input for OTP
  const handleKeypadPress = (val: string) => {
    if (otpDigits.length < 6) {
      const next = (otpDigits + val).toUpperCase();
      setOtpDigits(next);
      setValidatedPass(null);
      if (next.length === 6) {
        triggerValidation(next, /^\d+$/.test(next) ? 'otp' : 'qr');
      }
    }
  };

  const handleBackspace = () => {
    setOtpDigits(prev => prev.slice(0, -1));
    setValidatedPass(null);
  };

  const triggerValidation = async (codeOrToken: string, mode: 'otp' | 'qr' = 'otp') => {
    const trimmed = codeOrToken.trim().toUpperCase();
    if (!trimmed) {
      setValidatedPass(null);
      setVerificationPopup({
        visible: true,
        status: 'error',
        mode: 'invalid',
        title: 'Wrong OTP',
        message: 'Please enter a valid 4-6 character OTP or QR code.',
      });
      return;
    }
    const effectiveMode: 'otp' | 'qr' = mode === 'qr' ? 'qr' : /^\d+$/.test(trimmed) ? 'otp' : 'qr';
    try {
      const payload = effectiveMode === 'qr'
        ? { qrPayload: trimmed, gateId: 'Main Gate' }
        : { otp: trimmed, gateId: 'Main Gate' };
      const res: any = await securityApi.verifyPassWithCode(payload);
      if (res?.allowed && res?.pass) {
        const p = res.pass;
        const aptLabel = p.apartmentName ? `${p.apartmentName} • ` : '';
        const verifiedObj = {
          passId: p.publicId || p._id,
          code: trimmed,
          flat: `${aptLabel}Flat ${p.flatNumber || '101'}`,
          resident: p.requestedBy?.name || 'Resident',
          guest: p.visitor?.name ? `${p.visitor.name} (${p.publicId || 'Verified Pass'})` : 'Verified Gate Pass'
        };
        setValidatedPass(verifiedObj);
        otpInputRef.current?.blur?.();
        setVerificationPopup({
          visible: true,
          status: 'success',
          mode: 'verified',
          title: 'Pass Verified',
          message: 'Pre-approved pass is valid and ready for entry.',
          ...verifiedObj,
        });
      } else {
        setValidatedPass(null);
        otpInputRef.current?.blur?.();
        const rawMsg = res?.message || '';
        const codeTag = res?.code || '';
        const isUsed = codeTag === 'PASS_ALREADY_USED' || /already used|checked in/i.test(rawMsg);
        const isExpired = codeTag === 'PASS_EXPIRED' || /expired/i.test(rawMsg);
        setVerificationPopup({
          visible: true,
          status: 'error',
          mode: 'invalid',
          title: isUsed ? 'Pass Already Used' : isExpired ? 'Pass Expired' : 'Wrong OTP',
          message: rawMsg || 'Wrong OTP. No active gate pass matches this code.',
          code: trimmed,
        });
      }
    } catch (err: any) {
      setValidatedPass(null);
      otpInputRef.current?.blur?.();
      const errMsg = err?.message || '';
      const isUsed = /already used|checked in/i.test(errMsg);
      const isExpired = /expired/i.test(errMsg);
      setVerificationPopup({
        visible: true,
        status: 'error',
        mode: 'invalid',
        title: isUsed ? 'Pass Already Used' : isExpired ? 'Pass Expired' : 'Wrong OTP',
        message: errMsg || 'Wrong OTP. Unable to verify pass code with server.',
        code: trimmed,
      });
    }
  };

  const handleOtpSubmit = () => {
    const trimmed = otpDigits.trim().toUpperCase();
    if (!trimmed) {
      setValidatedPass(null);
      setVerificationPopup({
        visible: true,
        status: 'error',
        mode: 'invalid',
        title: 'Wrong OTP',
        message: 'Please enter resident OTP or pass code.',
      });
      return;
    }
    if (trimmed.length < 4) {
      setValidatedPass(null);
      setVerificationPopup({
        visible: true,
        status: 'error',
        mode: 'invalid',
        title: 'Wrong OTP',
        message: 'Please enter at least 4 characters or digits of the OTP.',
        code: trimmed,
      });
      return;
    }
    triggerValidation(trimmed, /^\d+$/.test(trimmed) ? 'otp' : 'qr');
  };

  const handleAllowOtpEntry = async () => {
    const activePass = validatedPass || (verificationPopup?.status === 'success' ? {
      passId: verificationPopup.passId,
      code: verificationPopup.code || otpDigits,
      flat: verificationPopup.flat || 'Flat 101',
      resident: verificationPopup.resident || 'Resident',
      guest: verificationPopup.guest || 'Verified Gate Pass',
    } : null);
    if (!activePass) return;
    if (activePass.passId) {
      try {
        await securityApi.checkInVisitor(activePass.passId, { gateId: 'Main Gate', remarks: `OTP ${activePass.code}` });
      } catch (err: any) {
        setVerificationPopup({
          visible: true,
          status: 'error',
          mode: 'invalid',
          title: 'Check-In Failed',
          message: err?.message || 'Failed to record check-in with Gate Server.',
          code: activePass.code,
        });
        return;
      }
    }
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newEntry: VisitorEntry = {
      id: activePass.passId || nextId(),
      name: activePass.guest || 'Pre-Approved Guest',
      type: 'visitor',
      apartmentName: APARTMENT_NAME,
      block: selectedBlock,
      floor: selectedFloor,
      flat: activePass.flat,
      residentName: activePass.resident,
      status: 'in',
      requestedAt: timeStr,
      entryTime: timeStr,
      residentApproved: true,
    };

    setEntries(prev => [newEntry, ...prev]);
    setValidatedPass(null);
    setOtpDigits('');
    loadGuardCounts();
    if (currentScreen === 'visitors') {
      loadGuardVisitorsPage(false, false);
    }
    setVerificationPopup({
      visible: true,
      status: 'success',
      mode: 'checked_in',
      title: 'Entry Permitted',
      message: 'Guest check-in recorded with Gate Server.',
      flat: activePass.flat,
      resident: activePass.resident,
      guest: activePass.guest,
      code: activePass.code,
    });
  };

  // ---------------------------------------------------------------------------
  // NEXT PAGE: VISITOR & VEHICLE MODALS
  // ---------------------------------------------------------------------------
  const [visitorModalOpen, setVisitorModalOpen] = useState(false);
  const [entryKind, setEntryKind] = useState<EntryType>('visitor');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [deliveryPopupOpen, setDeliveryPopupOpen] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [selectedPropertyNameModal, setSelectedPropertyNameModal] = useState('');
  const [selectedBlock, setSelectedBlock] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('');
  const [selectedFlat, setSelectedFlat] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState<'apartment' | 'tower' | 'floor' | null>(null);
  const [floorFlatPopupOpen, setFloorFlatPopupOpen] = useState(false);
  const [flatSearchQuery, setFlatSearchQuery] = useState('');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [vehPlate, setVehPlate] = useState('');
  const [serviceOption, setServiceOption] = useState<'RWA' | 'Admin'>('RWA');
  const [vehLocation, setVehLocation] = useState('');

  // Modals (SOS Alert & Logout Confirmation)
  const [sosModalOpen, setSosModalOpen] = useState(false);

  // Visitor Card Detail Popup (Resident Phone, Call Owner, Ring Residence)
  const [selectedCardEntry, setSelectedCardEntry] = useState<VisitorEntry | null>(null);
  const [cardResolvedPhone, setCardResolvedPhone] = useState('');
  const [loadingCardPhone, setLoadingCardPhone] = useState(false);
  const [ringingId, setRingingId] = useState<string | null>(null);
  const [ringFeedbackText, setRingFeedbackText] = useState('');

  // Desktop physical keyboard support (letters & numbers) when on OTP screen
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const isBlocked =
      currentScreen !== 'otp' ||
      scanModalOpen ||
      visitorModalOpen ||
      vehicleModalOpen ||
      sosModalOpen ||
      logoutModalOpen ||
      Boolean(verificationPopup?.visible);
    if (isBlocked) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        const next = otpDigitsRef.current.slice(0, -1);
        otpDigitsRef.current = next;
        setOtpDigits(next);
        setValidatedPass(null);
      } else if (e.key === 'Escape') {
        otpDigitsRef.current = '';
        setOtpDigits('');
        setValidatedPass(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const cur = otpDigitsRef.current.trim().toUpperCase();
        if (cur.length >= 4) {
          triggerValidation(cur, /^\d+$/.test(cur) ? 'otp' : 'qr');
        } else {
          setVerificationPopup({
            visible: true,
            status: 'error',
            mode: 'invalid',
            title: 'Wrong OTP',
            message: 'Please enter at least 4 characters or digits of the OTP.',
            code: cur,
          });
        }
      } else if (/^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault();
        const cur = otpDigitsRef.current;
        if (cur.length < 6) {
          const next = (cur + e.key).toUpperCase();
          otpDigitsRef.current = next;
          setOtpDigits(next);
          setValidatedPass(null);
          if (next.length === 6) {
            triggerValidation(next, /^\d+$/.test(next) ? 'otp' : 'qr');
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentScreen,
    scanModalOpen,
    visitorModalOpen,
    vehicleModalOpen,
    sosModalOpen,
    logoutModalOpen,
    verificationPopup?.visible,
  ]);

  const openVisitorModal = (kind: EntryType) => {
    setEntryKind(kind);
    setSelectedCompany('');
    setDeliveryPopupOpen(false);
    setVisitorName('');
    setVisitorPhone('');
    setVehicleNumber('');
    setCapturedPhoto(null);
    setSelectedPropertyId('');
    setSelectedPropertyNameModal('');
    setPropertyHierarchy([]);
    setSelectedBlock('');
    setSelectedFloor('');
    setSelectedFlat('');
    setDropdownOpen('apartment');
    setFloorFlatPopupOpen(false);
    setFlatSearchQuery('');
    setVisitorModalOpen(true);

    if (propertiesList.length === 0) {
      securityApi
        .getProperties()
        .then((propsRaw) => {
          if (Array.isArray(propsRaw)) {
            const cleanProps: PropertySummary[] = (propsRaw as any[]).map((p) => ({
              id: String(p.id),
              name: p.name || `Apartment ${p.id}`,
              city: p.city || '',
              totalBlocks: p.totalBlocks,
              totalFlats: p.totalFlats,
            }));
            setPropertiesList(cleanProps);
            if (cleanProps.length > 0 && !APARTMENT_NAME) {
              setApartmentName(cleanProps[0].name);
            }
          }
        })
        .catch(() => { /* ignore */ });
    }
  };

  const handleSnapPhoto = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.setAttribute('capture', 'environment');
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          // Compress large camera/PNG uploads to compact JPEG so access-request payloads stay fast and light
          if (typeof window !== 'undefined' && typeof window.Image !== 'undefined') {
            const img = new window.Image();
            img.onload = () => {
              try {
                const maxDim = 320;
                const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.drawImage(img, 0, 0, w, h);
                  const compressed = canvas.toDataURL('image/jpeg', 0.65);
                  setCapturedPhoto(compressed || dataUrl);
                  return;
                }
              } catch {
                // Fallback to original dataUrl
              }
              setCapturedPhoto(dataUrl);
            };
            img.onerror = () => setCapturedPhoto(dataUrl);
            img.src = dataUrl;
          } else {
            setCapturedPhoto(dataUrl);
          }
        };
        reader.readAsDataURL(file);
      };
      input.click();
      return;
    }
    Alert.alert('Camera Upload', 'Please use camera capture on mobile device to attach visitor photo.');
  };

  const handleSendRequestToResident = async () => {
    if (!selectedPropertyId || !selectedBlock || !selectedFloor || !selectedFlat) {
      Alert.alert('Destination Required *', 'Please complete Apartment, Tower/Block, Floor, and Flat selection.');
      return;
    }
    if (entryKind === 'delivery' && !selectedCompany) {
      Alert.alert('Delivery Company Required *', 'Please select a Delivery Company.');
      return;
    }
    if (!visitorName.trim()) {
      Alert.alert('Name Required *', 'Please enter person or rider name.');
      return;
    }
    const cleanPhoneDigits = visitorPhone.replace(/\D/g, '');
    if (cleanPhoneDigits.length < 10) {
      Alert.alert('Phone Number Required *', 'Please enter a valid 10-digit mobile phone number.');
      return;
    }
    if (!capturedPhoto) {
      Alert.alert('Visitor Photo Required *', 'Please capture or upload a live visitor photo.');
      return;
    }

    const mapped = selectedResident || FLATS_MAP[selectedFlat] || { resident: '', phone: '' };
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const displayName = entryKind === 'delivery' ? `${selectedCompany} Partner` : visitorName.trim();

    try {
      const created: any = await securityApi.createAccessRequest({
        visitorName: displayName,
        phone: visitorPhone.trim(),
        vehicleNumber: vehicleNumber.trim() ? vehicleNumber.toUpperCase() : undefined,
        purpose: entryKind === 'delivery' ? `${selectedCompany} Delivery` : 'Visitor Arrival',
        category: entryKind === 'delivery' ? 'DELIVERY' : 'VISITOR',
        organization: entryKind === 'delivery' ? selectedCompany : undefined,
        propertyId: selectedPropertyId,
        householdId: selectedFlatObj?.id && /^\d+$/.test(String(selectedFlatObj.id)) ? `flat-${selectedFlatObj.id}` : undefined,
        apartmentName: selectedPropertyNameModal || APARTMENT_NAME,
        blockName: selectedBlock,
        floorName: selectedFloor,
        flatNumber: selectedFlat,
        residentName: mapped.resident || '',
        residentPhone: mapped.phone || '',
        photoUrl: capturedPhoto,
        gateId: 'Main Gate'
      });

      const remoteId = created?.publicId || created?._id || created?.id;
      if (!remoteId) {
        Alert.alert('Request Failed', 'Server did not return a valid access request ID.');
        return;
      }

      const newReq: VisitorEntry = {
        id: String(remoteId),
        propertyId: selectedPropertyId,
        name: displayName,
        phone: visitorPhone.trim(),
        type: entryKind,
        company: entryKind === 'delivery' ? selectedCompany : undefined,
        apartmentName: selectedPropertyNameModal || APARTMENT_NAME,
        block: selectedBlock,
        floor: selectedFloor,
        flat: selectedFlat,
        residentName: mapped.resident,
        residentPhone: mapped.phone || '',
        vehicleNo: vehicleNumber.trim() ? vehicleNumber.toUpperCase() : undefined,
        photoUrl: capturedPhoto,
        status: 'pending',
        requestedAt: timeStr,
        residentApproved: false,
        ringCount: 0,
      };

      setVisitorModalOpen(false);
      setActiveQueue('pending');
      setVisitorPage(1);
      await loadGuardVisitorsPage(false, true);
    } catch (err: any) {
      Alert.alert('Request Failed', err?.message || 'Unable to send gate permission request to server.');
    }
  };

  const handleAllowIn = async (id: string) => {
    try {
      await securityApi.checkInVisitor(id, { gateId: 'Main Gate' });
      setActiveQueue('in');
      setVisitorPage(1);
      await loadGuardVisitorsPage(false, true);
    } catch (err: any) {
      Alert.alert('Entry Denied', err?.message || 'Could not record check-in in database.');
    }
  };

  const handleMarkOut = async (id: string) => {
    try {
      await securityApi.checkOutVisitor(id, { gateId: 'Main Gate' });
      await loadGuardVisitorsPage(false, true);
    } catch (err: any) {
      Alert.alert('Exit Failed', err?.message || 'Could not record check-out in database.');
    }
  };

  const handleOpenCardPopup = async (entry: VisitorEntry) => {
    setSelectedCardEntry(entry);
    setRingFeedbackText('');
    if (!entry.photoUrl) {
      securityApi.getAccessRequestById(entry.id).then((detail: any) => {
        const fetchedPhoto = detail?.visitor?.photoUrl || detail?.photoUrl;
        if (fetchedPhoto) {
          setSelectedCardEntry((prev) => (prev && prev.id === entry.id ? { ...prev, photoUrl: fetchedPhoto } : prev));
        }
      }).catch(() => {});
    }
    const cached = entry.residentPhone || FLATS_MAP[entry.flat]?.phone || '';
    setCardResolvedPhone(cached);
    if (cached) return;

    const matchedProp =
      propertiesList.find((p) => entry.propertyId && String(p.id) === String(entry.propertyId)) ||
      propertiesList.find((p) => (p.name || '').toLowerCase() === (entry.apartmentName || '').toLowerCase()) ||
      propertiesList[0];

    const propId = entry.propertyId || matchedProp?.id;
    if (!propId) return;

    setLoadingCardPhone(true);
    try {
      const [residentsRaw, tenanciesRaw, hierarchyRaw] = await Promise.all([
        securityApi.getResidents(propId).catch(() => []),
        securityApi.getFlatTenancies(propId, undefined, 'Approved').catch(() => []),
        securityApi.getPropertyById(propId).catch(() => null),
      ]);

      let foundFlatId = '';
      let fallbackPhone = '';
      const blocksArr = Array.isArray((hierarchyRaw as any)?.blocks) ? (hierarchyRaw as any).blocks : [];
      for (const blk of blocksArr) {
        const floorsArr = Array.isArray(blk.floors) ? blk.floors : [];
        for (const flr of floorsArr) {
          const flatsArr = Array.isArray(flr.flats) ? flr.flats : [];
          const match = flatsArr.find(
            (flt: any) => String(flt.flatNumber || flt.unitNumber || '').trim().toLowerCase() === String(entry.flat || '').trim().toLowerCase()
          );
          if (match) {
            foundFlatId = String(match.id || '');
            fallbackPhone = String(match.residentPhone || match.phone || match.ownerPhone || '');
            break;
          }
        }
        if (foundFlatId) break;
      }

      const resolved = resolveFlatOccupants(
        foundFlatId,
        entry.flat,
        residentsRaw as any[],
        tenanciesRaw as any[],
        entry.residentName || '',
        fallbackPhone
      );

      let bestPhone = resolved.primaryPhone || fallbackPhone;
      if (!bestPhone && Array.isArray(residentsRaw)) {
        const nameLower = String(entry.residentName || '').trim().toLowerCase();
        const nameMatch = (residentsRaw as any[]).find(
          (r: any) => String(r.fullName || r.name || '').trim().toLowerCase() === nameLower
        );
        if (nameMatch) {
          bestPhone = String(nameMatch.phone || nameMatch.mobile || nameMatch.phoneNumber || '');
        }
      }
      if (bestPhone) {
        setCardResolvedPhone(bestPhone);
        setEntries((prev) => prev.map((it) => (it.id === entry.id ? { ...it, residentPhone: bestPhone } : it)));
        setSelectedCardEntry((prev) => (prev && prev.id === entry.id ? { ...prev, residentPhone: bestPhone } : prev));
      }
    } finally {
      setLoadingCardPhone(false);
    }
  };

  const handleRingResident = async (entry: VisitorEntry) => {
    setRingingId(entry.id);
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.14);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.36);
          }
        } catch {
          // ignore audio errors
        }
      }

      const res: any = await securityApi.ringResident(entry.id);
      const nextCount = typeof res?.ringCount === 'number' ? res.ringCount : (entry.ringCount || 0) + 1;
      const nextLastRing = res?.lastRingAt || new Date().toISOString();
      const updatedPhone = res?.residentPhone || entry.residentPhone || cardResolvedPhone;

      setEntries((prev) =>
        prev.map((it) =>
          it.id === entry.id
            ? { ...it, ringCount: nextCount, lastRingAt: nextLastRing, residentPhone: updatedPhone || it.residentPhone }
            : it
        )
      );
      setSelectedCardEntry((prev) =>
        prev && prev.id === entry.id
          ? { ...prev, ringCount: nextCount, lastRingAt: nextLastRing, residentPhone: updatedPhone || prev.residentPhone }
          : prev
      );
      if (updatedPhone && !cardResolvedPhone) setCardResolvedPhone(updatedPhone);

      const label = entry.residentName || `Flat ${entry.flat}`;
      setRingFeedbackText(`Ringing ${label} on Residence App (Sent ${nextCount}x)`);
      if (!selectedCardEntry) {
        Alert.alert('Ring Sent', `Ringing ${label} on Residence App (Flat ${entry.flat}).`);
      }
    } catch (err: any) {
      Alert.alert('Ring Failed', err?.message || 'Unable to ring resident app right now.');
    } finally {
      setRingingId(null);
    }
  };

  const handleCallOwner = async (phone: string, residentName?: string) => {
    const cleanDigits = String(phone || '').replace(/[^\d+]/g, '');
    if (!cleanDigits) {
      Alert.alert('No Phone Number', 'Owner phone number is not available for this flat.');
      return;
    }
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(cleanDigits);
      } catch {
        // ignore clipboard errors
      }
    }
    try {
      await Linking.openURL(`tel:${cleanDigits}`);
    } catch {
      Alert.alert('Call Resident', `Call ${residentName || 'Owner'}: ${cleanDigits}`);
    }
  };

  const handleAddVehicle = () => {
    if (!vehPlate.trim()) {
      Alert.alert('Required', 'Please enter vehicle registration number.');
      return;
    }
    if (!vehLocation.trim()) {
      Alert.alert('Required', 'Please enter service location.');
      return;
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newVehicleEntry: VisitorEntry = {
      id: nextId(),
      name: `Service Vehicle (${vehPlate.toUpperCase()})`,
      type: 'visitor',
      company: serviceOption,
      apartmentName: APARTMENT_NAME,
      block: `${serviceOption} Service`,
      floor: 'Society Ground',
      flat: vehLocation.trim(),
      residentName: `${serviceOption} Authority`,
      vehicleNo: vehPlate.toUpperCase(),
      status: 'in',
      requestedAt: timeStr,
      entryTime: timeStr,
      residentApproved: true,
    };

    setEntries(prev => [newVehicleEntry, ...prev]);
    setVehicleModalOpen(false);
    setVehPlate('');
    setVehLocation('');
    setActiveQueue('in');
  };

  const pendingCount = guardCounts.pending;
  const inCount = guardCounts.in;
  const outCount = guardCounts.out;

  const filteredList = entries.filter((item) => item.status === activeQueue);

  const currentBlockObj = propertyHierarchy.find(b => b.name === selectedBlock) || null;
  const currentFloors = currentBlockObj?.floors || [];
  const currentFloorObj = currentFloors.find(flr => flr.name === selectedFloor) || null;
  const selectedFlatObj = (currentFloorObj?.flats || [])
    .find(flt => flt.number === selectedFlat);
  const selectedResident = selectedFlatObj?.residentName
    ? {
        resident: selectedFlatObj.residentName,
        phone: selectedFlatObj.phone || '',
        residentType: selectedFlatObj.residentType || 'Owner',
        occupants: selectedFlatObj.occupants || []
      }
    : (selectedFlat && FLATS_MAP[selectedFlat] ? FLATS_MAP[selectedFlat] : null);

  const handleSelectApartment = async (prop: PropertySummary) => {
    setSelectedPropertyId(prop.id);
    setSelectedPropertyNameModal(prop.name);
    setApartmentName(prop.name);
    setSelectedBlock('');
    setSelectedFloor('');
    setSelectedFlat('');
    setDropdownOpen('tower');
    await loadPropertyHierarchy(prop.id, prop.name);
  };

  const handleSelectTower = (block: BlockItem) => {
    setSelectedBlock(block.name);
    setSelectedFloor('');
    setSelectedFlat('');
    setDropdownOpen('floor');
  };

  const handleSelectFloor = (flr: FloorItem) => {
    setSelectedFloor(flr.name);
    setSelectedFlat('');
    setDropdownOpen(null);
    setFlatSearchQuery('');
    setFloorFlatPopupOpen(true);
    if (selectedPropertyId) {
      refreshLiveFloorResidents(selectedPropertyId);
    }
  };

  const handleSelectFlat = (flt: FlatItem, floorName?: string) => {
    if (floorName) setSelectedFloor(floorName);
    setSelectedFlat(flt.number);
    setFloorFlatPopupOpen(false);
    setFlatSearchQuery('');
  };

  return (
    <LinearGradient
      colors={gradients.lightBackground}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* Ambient Glassmorphism Glow Spheres */}
      <View style={styles.ambientGlowTop} pointerEvents="none" />
      <View style={styles.ambientGlowBottom} pointerEvents="none" />
      <View style={styles.ambientGlowCenter} pointerEvents="none" />
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#F0F6FF" />

      {/* Resident-style Floating Glass Sidebar on Laptop / Desktop */}
      {isDesktop && (
        <SecuritySidebar
          width={sidebarWidth}
          items={[
            {
              key: 'otp',
              label: 'OTP / QR Verify',
              icon: KeyRound,
              active: currentScreen === 'otp',
              onPress: () => setCurrentScreen('otp'),
            },
            {
              key: 'visitors',
              label: 'Visitors & Vehicles',
              icon: Users,
              active: currentScreen === 'visitors',
              badge: guardCounts.total,
              onPress: () => setCurrentScreen('visitors'),
            },
            {
              key: 'profile',
              label: 'My Profile',
              icon: User,
              active: currentScreen === 'profile',
              onPress: () => setCurrentScreen('profile'),
            },
            {
              key: 'sos',
              label: 'Emergency SOS',
              icon: TriangleAlert,
              active: sosModalOpen,
              onPress: () => setSosModalOpen(true),
            },
            ...(isSupervisorUser && navigation?.navigate
              ? [
                  {
                    key: 'supervisor',
                    label: 'Supervisor Overview',
                    icon: LayoutDashboard,
                    active: false,
                    onPress: () => navigation.navigate('SupervisorDashboard'),
                  },
                ]
              : []),
          ] as SecuritySidebarNavItem[]}
          contextTitle={APARTMENT_NAME || 'Bee Property'}
          contextSubtitle={isOnDuty ? `On Duty • ${formatDuration(shiftDurationSeconds)}` : `Ended • ${formatDuration(shiftDurationSeconds)}`}
          userName={String(storedAuthUser?.name || storedAuthUser?.fullName || (isSupervisorUser ? 'Security Supervisor' : 'Gate Guard'))}
          userRoleLabel={isSupervisorUser ? 'SUPERVISOR' : 'GATE GUARD'}
          onUserPress={() => setCurrentScreen('profile')}
          onLogout={() => setLogoutModalOpen(true)}
        />
      )}

      <View style={[styles.mainShell, isDesktop && { paddingLeft: sidebarWidth + 16 }]}>
      {/* =========================================================================
          FLOATING FROSTED GLASS PILL HEADER (MATCHED TO RESIDENT PORTAL)
         ========================================================================= */}
      <View style={[styles.header, isDesktop && styles.headerDesktop, { paddingHorizontal: headerPadH, paddingVertical: headerPadV }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.logoBadge, { width: headerLogoSize, height: headerLogoSize, borderRadius: Math.round(headerLogoSize * 0.34) }]}>
            <Image 
              source={require('../assets/logo.jpg')} 
              style={styles.logoImage} 
              resizeMode="cover" 
            />
          </View>
          <View style={{ minWidth: 0 }}>
            <Text style={[styles.headerTitle, { fontSize: headerTitleSize }]} numberOfLines={1}>Bee Property</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>SECURITY PORTAL</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {isSupervisorUser && navigation?.navigate && (
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: '#2563EB',
                paddingHorizontal: 11,
                height: headerIconBox,
                borderRadius: Math.round(headerIconBox / 2),
              }}
              onPress={() => navigation.navigate('SupervisorDashboard')}
              activeOpacity={0.85}
              accessibilityLabel="Back to Supervisor Console"
            >
              <LayoutDashboard size={14} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>
                Supervisor
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.classicIconButton,
              pushPerm === 'granted' && { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.45)' },
              { width: headerIconBox, height: headerIconBox, borderRadius: Math.round(headerIconBox / 2) }
            ]}
            onPress={handleTogglePushAlerts}
            activeOpacity={0.7}
            accessibilityLabel="Enable Push Notifications & Gate Ring"
          >
            <Bell size={18} color={pushPerm === 'granted' ? '#059669' : '#2563EB'} strokeWidth={1.85} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.classicIconButton, { width: headerIconBox, height: headerIconBox, borderRadius: Math.round(headerIconBox / 2) }]} 
            onPress={() => setSosModalOpen(true)}
            activeOpacity={0.7}
            accessibilityLabel="Emergency SOS"
          >
            <TriangleAlert size={18} color="#DC2626" strokeWidth={1.75} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={[
              styles.classicIconButton,
              currentScreen === 'profile' && { backgroundColor: '#2563EB', borderColor: '#2563EB' },
              { width: headerIconBox, height: headerIconBox, borderRadius: Math.round(headerIconBox / 2) }
            ]} 
            onPress={() => setCurrentScreen(currentScreen === 'profile' ? 'otp' : 'profile')}
            activeOpacity={0.7}
            accessibilityLabel="My Profile"
          >
            <User size={18} color={currentScreen === 'profile' ? '#FFFFFF' : '#1E3A8A'} strokeWidth={1.85} />
          </TouchableOpacity>
        </View>
      </View>



      {/* =========================================================================
          FIRST SCREEN: FIXED NON-SCROLL MOBILE VIEWPORT • OTP, SCAN & DIALPAD
         ========================================================================= */}
      {currentScreen === 'otp' && (
        <View
          style={[
            styles.otpFixedViewport,
            {
              paddingTop: otpOuterPadV,
              paddingBottom: bottomReserved,
              paddingHorizontal: otpOuterPadH,
            },
          ]}
        >
          {/* Main OTP Input Card */}
          <View style={styles.otpMainCard}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.95)', 'rgba(246, 250, 255, 0.85)', 'rgba(238, 246, 255, 0.80)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.cardGradientInner, { padding: otpCardPad }]}
            >
              <View style={[styles.otpHeaderBox, { marginBottom: otpHeaderMarginB }]}>
                <View style={[styles.keyIconBadge, { width: keyBadgeSize, height: keyBadgeSize, marginBottom: clampPx(otpCardAvailH * 0.015, 4, 10) }]}>
                  <KeyRound size={keyIconSize} color="#2563EB" strokeWidth={2} />
                </View>
                <Text style={[styles.otpHeading, { fontSize: otpHeadingFont }]}>Enter 6-Digit OTP</Text>
              </View>

              {/* 6 Character Display Boxes (Supports Dialpad & Physical Keyboard Letters/Digits) */}
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => otpInputRef.current?.focus?.()}
                style={styles.otpInputTouchArea}
              >
                <TextInput
                  ref={otpInputRef}
                  value={otpDigits}
                  onChangeText={(text) => {
                    const sanitized = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
                    otpDigitsRef.current = sanitized;
                    setOtpDigits(sanitized);
                    setValidatedPass(null);
                    if (sanitized.length === 6) {
                      triggerValidation(sanitized, /^\d+$/.test(sanitized) ? 'otp' : 'qr');
                    }
                  }}
                  onSubmitEditing={handleOtpSubmit}
                  keyboardType="default"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={6}
                  caretHidden
                  accessibilityLabel="Enter 6-character OTP or pass code"
                  style={styles.hiddenOtpTextInput}
                />
                <View style={[styles.otpBoxRow, { gap: otpBoxGap, marginTop: 2, marginBottom: clampPx(otpCardAvailH * 0.018, 6, 12) }]}>
                  {[0, 1, 2, 3, 4, 5].map(idx => (
                    <View 
                      key={idx} 
                      style={[
                        styles.otpBoxCell,
                        { height: otpBoxHeight },
                        otpDigits.length === idx && styles.otpBoxCellActive,
                        otpDigits.length > idx && styles.otpBoxCellFilled
                      ]}
                    >
                      <Text style={[styles.otpBoxCellText, { fontSize: otpBoxFont }]}>
                        {otpDigits[idx] ? otpDigits[idx] : ''}
                      </Text>
                    </View>
                  ))}
                </View>
                
              </TouchableOpacity>

              {/* Small Scan Button & Submit Button Row */}
              <View style={[styles.otpActionControlsRow, { gap: otpActionGap, marginBottom: otpActionMarginB }]}>
                {/* Small Scan Button */}
                <TouchableOpacity 
                  style={[styles.smallScanButton, { paddingVertical: otpActionPadV }]}
                  onPress={() => setScanModalOpen(true)}
                  activeOpacity={0.8}
                >
                  <QrCode size={clampPx(scanBtnFont * 1.15, 14, 17)} color="#2563EB" strokeWidth={2} />
                  <Text style={[styles.smallScanButtonText, { fontSize: scanBtnFont }]}>Scan</Text>
                </TouchableOpacity>

                {/* Submit Button */}
                <TouchableOpacity 
                  style={[styles.submitOtpButton, { paddingVertical: otpActionPadV }]}
                  onPress={handleOtpSubmit}
                  activeOpacity={0.85}
                >
                  <Check size={clampPx(submitBtnFont * 1.15, 15, 18)} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={[styles.submitOtpButtonText, { fontSize: submitBtnFont }]}>Submit</Text>
                </TouchableOpacity>
              </View>

              {/* Direct Touch Keypad (Single-handed rapid touch for guards) */}
              <View style={[styles.dialpadGrid, { gap: dialGap }]}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                  <TouchableOpacity 
                    key={num} 
                    style={[styles.dialKey, { height: dialKeyHeight }]} 
                    onPress={() => handleKeypadPress(num)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.dialKeyText, { fontSize: dialKeyFont }]}>{num}</Text>
                  </TouchableOpacity>
                ))}
                
                {/* Clear Dialpad Key */}
                <TouchableOpacity 
                  style={[styles.dialKey, styles.dialKeySpecial, { height: dialKeyHeight }]} 
                  onPress={() => {
                    otpDigitsRef.current = '';
                    setOtpDigits('');
                    setValidatedPass(null);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dialKeySpecialText, { fontSize: dialSpecialFont }]}>Clear</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.dialKey, { height: dialKeyHeight }]} 
                  onPress={() => handleKeypadPress('0')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dialKeyText, { fontSize: dialKeyFont }]}>0</Text>
                </TouchableOpacity>

                {/* Backspace Delete Key */}
                <TouchableOpacity 
                  style={[styles.dialKey, styles.dialKeyDelete, { height: dialKeyHeight }]} 
                  onPress={handleBackspace}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dialKeyDeleteText, { fontSize: dialDeleteFont }]}>⌫</Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>
        </View>
      )}

      {/* =========================================================================
          NEXT PAGE: VISITORS & VEHICLES (VERY SIMPLE UI)
         ========================================================================= */}
      {currentScreen === 'visitors' && (
        <ScrollView 
          style={styles.mainScrollView} 
          contentContainerStyle={[
            styles.visitorsScreenContainer,
            isDesktop && styles.visitorsScreenContainerDesktop
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Top 2 Simple Primary Action Buttons */}
          <View style={styles.simpleActionRow}>
            {/* 1. Add Visitor / Delivery */}
            <TouchableOpacity 
              style={styles.primaryVisitorCard} 
              onPress={() => openVisitorModal('delivery')}
              activeOpacity={0.85}
            >
              <View style={styles.primaryVisitorIconWrap}>
                <UserPlus size={22} color="#FFFFFF" strokeWidth={1.75} />
              </View>
              <Text style={styles.primaryVisitorTitle}>+ Add Visitor</Text>
              <Text style={styles.primaryVisitorSub}>Guest & Delivery</Text>
            </TouchableOpacity>

            {/* 2. Add Vehicle */}
            <TouchableOpacity 
              style={styles.secondaryVehicleCard} 
              onPress={() => { setVehPlate(''); setVehLocation(''); setServiceOption('RWA'); setVehicleModalOpen(true); }}
              activeOpacity={0.85}
            >
              <View style={styles.secondaryVehicleIconWrap}>
                <Car size={22} color="#059669" strokeWidth={1.75} />
              </View>
              <Text style={styles.secondaryVehicleTitle}>+ Log Vehicle</Text>
              <Text style={styles.secondaryVehicleSub}>Service (RWA / Admin)</Text>
            </TouchableOpacity>
          </View>

          {/* 3 Simple Queues (Pending, In, Out) */}
          <View style={styles.queuesSection}>
            <View style={styles.queueTabsBar}>
              {/* PENDING Tab */}
              <TouchableOpacity 
                style={[styles.queueTab, activeQueue === 'pending' && styles.queueTabActive]}
                onPress={() => handleSelectQueue('pending')}
                activeOpacity={0.8}
              >
                <Clock size={15} color={activeQueue === 'pending' ? '#FFFFFF' : '#D97706'} strokeWidth={1.75} />
                <Text style={[styles.queueTabText, activeQueue === 'pending' && styles.queueTabTextActive]}>
                  PENDING
                </Text>
                <View style={[styles.queueBadge, activeQueue === 'pending' ? styles.queueBadgeActive : styles.queueBadgePending]}>
                  <Text style={[styles.queueBadgeText, activeQueue === 'pending' ? styles.queueBadgeTextActive : { color: '#B45309' }]}>
                    {pendingCount}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* IN Tab */}
              <TouchableOpacity 
                style={[styles.queueTab, activeQueue === 'in' && styles.queueTabActive]}
                onPress={() => handleSelectQueue('in')}
                activeOpacity={0.8}
              >
                <CircleCheck size={15} color={activeQueue === 'in' ? '#FFFFFF' : '#059669'} strokeWidth={1.75} />
                <Text style={[styles.queueTabText, activeQueue === 'in' && styles.queueTabTextActive]}>
                  IN
                </Text>
                <View style={[styles.queueBadge, activeQueue === 'in' ? styles.queueBadgeActive : styles.queueBadgeIn]}>
                  <Text style={[styles.queueBadgeText, activeQueue === 'in' ? styles.queueBadgeTextActive : { color: '#047857' }]}>
                    {inCount}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* OUT Tab */}
              <TouchableOpacity 
                style={[styles.queueTab, activeQueue === 'out' && styles.queueTabActive]}
                onPress={() => handleSelectQueue('out')}
                activeOpacity={0.8}
              >
                <LogOut size={15} color={activeQueue === 'out' ? '#FFFFFF' : '#64748B'} strokeWidth={1.75} />
                <Text style={[styles.queueTabText, activeQueue === 'out' && styles.queueTabTextActive]}>
                  OUT
                </Text>
                <View style={[styles.queueBadge, activeQueue === 'out' ? styles.queueBadgeActive : styles.queueBadgeOut]}>
                  <Text style={[styles.queueBadgeText, activeQueue === 'out' ? styles.queueBadgeTextActive : { color: '#475569' }]}>
                    {outCount}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Simple Search Filter */}
            <View style={styles.searchBox}>
              <Search size={16} color="#64748B" strokeWidth={1.75} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search visitor name or flat (e.g. 104)..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color="#94A3B8" strokeWidth={1.75} />
                </TouchableOpacity>
              )}
            </View>

            {/* Entries List */}
            {initialLoading ? (
              <ShimmerTableOrCards isDesktop={false} rows={4} />
            ) : filteredList.length === 0 ? (
              <View style={styles.emptyState}>
                <Shield size={36} color="#CBD5E1" strokeWidth={1.5} />
                <Text style={styles.emptyStateTitle}>
                  {activeQueue === 'out' ? 'No exits recorded today' : 'No data available'}
                </Text>
                <Text style={styles.emptyStateSub}>
                  {activeQueue === 'out'
                    ? 'Today’s checked-out visitors will appear here'
                    : 'Entries will appear here automatically'}
                </Text>
              </View>
            ) : (
              filteredList.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.entryCard}
                  activeOpacity={0.88}
                  onPress={() => handleOpenCardPopup(item)}
                >
                  <View style={styles.entryCardTop}>
                    <View style={styles.entryAvatar}>
                      {item.photoUrl ? (
                        <Image source={{ uri: item.photoUrl }} style={styles.avatarImg} />
                      ) : item.type === 'delivery' ? (
                        <Package size={20} color="#2563EB" strokeWidth={1.75} />
                      ) : item.vehicleNo ? (
                        <Car size={20} color="#059669" strokeWidth={1.75} />
                      ) : (
                        <User size={20} color="#2563EB" strokeWidth={1.75} />
                      )}
                    </View>

                    <View style={styles.entryHeaderDetails}>
                      <View style={styles.entryNameRow}>
                        <Text style={styles.entryNameText}>{item.name}</Text>
                        <View style={styles.cardTopBadges}>
                          {item.company && (
                            <View style={styles.companyBadge}>
                              <Text style={styles.companyBadgeText}>{item.company}</Text>
                            </View>
                          )}
                          <TouchableOpacity
                            style={styles.cardCallHintBadge}
                            onPress={(e: any) => {
                              e?.stopPropagation?.();
                              handleOpenCardPopup(item);
                            }}
                            activeOpacity={0.8}
                          >
                            <Phone size={11} color="#059669" strokeWidth={2.2} />
                            <Text style={styles.cardCallHintText}>View / Call</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={styles.entrySubTime}>Requested at {item.requestedAt}</Text>
                    </View>
                  </View>

                  {/* Destination Flat & Resident Card */}
                  <View style={styles.entryDestBox}>
                    <View style={styles.destRow}>
                      <Building size={14} color="#2563EB" strokeWidth={1.75} />
                      <Text style={styles.destText}>
                        {item.company === 'RWA' || item.company === 'Admin' || item.block.includes('Service')
                          ? `${item.block} • Location: ${item.flat}`
                          : `${item.block} • ${item.floor} • Flat ${item.flat}`}
                      </Text>
                    </View>
                    <View style={styles.residentRow}>
                      <User size={13} color="#475569" strokeWidth={1.75} />
                      <Text style={styles.residentText}>
                        {item.company === 'RWA' || item.company === 'Admin' || item.block.includes('Service')
                          ? `Authority: ${item.residentName}`
                          : `Resident: ${item.residentName}`}
                      </Text>
                    </View>
                    {item.vehicleNo && (
                      <View style={styles.plateRow}>
                        <Car size={13} color="#059669" strokeWidth={1.75} />
                        <Text style={styles.plateText}>Plate: {item.vehicleNo}</Text>
                      </View>
                    )}
                  </View>

                  {/* Action Row */}
                  {activeQueue === 'pending' && (
                    <View style={styles.queueActionArea}>
                      {item.residentApproved ? (
                        <View style={styles.positiveApprovalBox}>
                          <View style={styles.approvalHeader}>
                            <CircleCheck size={16} color="#059669" strokeWidth={2} />
                            <Text style={styles.approvalSuccessText}>APPROVED BY RESIDENT</Text>
                          </View>
                          <TouchableOpacity 
                            style={styles.allowEntryBtn}
                            onPress={(e: any) => {
                              e?.stopPropagation?.();
                              handleAllowIn(item.id);
                            }}
                            activeOpacity={0.8}
                          >
                            <Check size={18} color="#FFFFFF" strokeWidth={2.2} />
                            <Text style={styles.allowEntryBtnText}>ALLOW IN</Text>
                          </TouchableOpacity>
                        </View>
                      ) : item.residentRejected ? (
                        <View style={styles.rejectedApprovalBox}>
                          <View style={styles.waitingHeader}>
                            <X size={15} color="#DC2626" strokeWidth={2.2} />
                            <Text style={styles.rejectedText}>DENIED BY RESIDENT</Text>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.waitingApprovalBox}>
                          <View style={styles.waitingHeader}>
                            <Clock size={15} color="#D97706" strokeWidth={1.75} />
                            <Text style={styles.waitingText} numberOfLines={2}>
                              Waiting for resident approval...
                              {item.ringCount && item.ringCount > 0 ? ` (Rang ${item.ringCount}x)` : ''}
                            </Text>
                          </View>
                          <View style={styles.waitingBtnGroup}>
                            <TouchableOpacity
                              style={styles.ringResidentBtn}
                              onPress={(e: any) => {
                                e?.stopPropagation?.();
                                handleRingResident(item);
                              }}
                              disabled={ringingId === item.id}
                              activeOpacity={0.8}
                            >
                              <Bell size={13} color="#FFFFFF" strokeWidth={2.2} />
                              <Text style={styles.ringResidentBtnText}>
                                {ringingId === item.id ? 'Ringing...' : 'Ring'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                              style={styles.manualAllowBtn}
                              onPress={(e: any) => {
                                e?.stopPropagation?.();
                                handleAllowIn(item.id);
                              }}
                              activeOpacity={0.8}
                            >
                              <Text style={styles.manualAllowBtnText}>Allow</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  )}

                  {activeQueue === 'in' && (
                    <View style={styles.inActionArea}>
                      <View style={styles.inStatusBadge}>
                        <View style={styles.inDot} />
                        <Text style={styles.inStatusText}>Inside since {item.entryTime || 'Just Now'}</Text>
                      </View>
                      <TouchableOpacity 
                        style={styles.markOutBtn}
                        onPress={(e: any) => {
                          e?.stopPropagation?.();
                          handleMarkOut(item.id);
                        }}
                        activeOpacity={0.8}
                      >
                        <LogOut size={16} color="#DC2626" strokeWidth={1.75} />
                        <Text style={styles.markOutBtnText}>MARK OUT</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {activeQueue === 'out' && (
                    <View style={styles.outActionArea}>
                      <Text style={styles.outHistoryText}>
                        In: {item.entryTime || '—'}  •  Out: {item.exitTime || 'Just now'}
                      </Text>
                      <View style={styles.outPill}>
                        <Text style={styles.outPillText}>EXITED</Text>
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              ))
            )}
            {!initialLoading && (
              <PaginationBar
                page={visitorPage}
                totalPages={visitorPagination.totalPages}
                totalItems={visitorPagination.total}
                pageSize={GUARD_PAGE_SIZE}
                onPageChange={setVisitorPage}
              />
            )}
          </View>
        </ScrollView>
      )}

      {/* =========================================================================
          PROFILE PAGE: EDIT NAME / DETAILS & LIVE LOGIN TIME DURATIONS
         ========================================================================= */}
      {currentScreen === 'profile' && (
        loadingProfile ? (
          <ShimmerProfileCards isDesktop={isDesktop} />
        ) : (
        <SecurityProfileView
          user={storedAuthUser}
          roleLabel={isSupervisorUser ? 'SECURITY SUPERVISOR' : 'GATE SECURITY GUARD'}
          isDesktop={isDesktop}
          dutyState={dutyState}
          onDutyStateChange={(next) => setDutyState(next)}
          onProfileSaved={(updated) => setStoredAuthUser(updated)}
          onLogout={() => setLogoutModalOpen(true)}
        />
        )
      )}

      {/* =========================================================================
          BOTTOM 2-PAGE SWITCHER BAR (MOBILE VIEW ONLY; DESKTOP USES SIDEBAR)
         ========================================================================= */}
      {!isDesktop && (
      <View style={[styles.bottomTabBar, { height: tabBarHeight, bottom: tabBarBottom, left: tabBarSide, right: tabBarSide }]}>
        <TouchableOpacity 
          style={[styles.bottomTabItem, currentScreen === 'otp' && styles.bottomTabItemActive]}
          onPress={() => setCurrentScreen('otp')}
          activeOpacity={0.8}
        >
          <KeyRound size={bottomTabIcon} color={currentScreen === 'otp' ? '#2563EB' : '#64748B'} strokeWidth={1.75} />
          <Text style={[styles.bottomTabLabel, { fontSize: bottomTabFont }, currentScreen === 'otp' && styles.bottomTabLabelActive]}>
            1. OTP / Scan
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.bottomTabItem, currentScreen === 'visitors' && styles.bottomTabItemActive]}
          onPress={() => setCurrentScreen('visitors')}
          activeOpacity={0.8}
        >
          <Users size={bottomTabIcon} color={currentScreen === 'visitors' ? '#2563EB' : '#64748B'} strokeWidth={1.75} />
          <Text style={[styles.bottomTabLabel, { fontSize: bottomTabFont }, currentScreen === 'visitors' && styles.bottomTabLabelActive]}>
            2. Visitors & Vehicles
          </Text>
        </TouchableOpacity>
      </View>
      )}
      </View>

      {/* =========================================================================
          OTP / PASS VERIFICATION RESULT POPUP (POSITIVE & NEGATIVE)
         ========================================================================= */}
      <Modal
        visible={Boolean(verificationPopup?.visible)}
        animationType="fade"
        transparent
        onRequestClose={() => setVerificationPopup(null)}
      >
        <View style={styles.verificationPopupOverlay}>
          <View
            style={[
              styles.verificationPopupCard,
              verificationPopup?.status === 'success'
                ? styles.verificationPopupCardSuccess
                : styles.verificationPopupCardError,
            ]}
          >
            <TouchableOpacity
              style={styles.verificationPopupCloseBtn}
              onPress={() => setVerificationPopup(null)}
              activeOpacity={0.75}
            >
              <X size={18} color="#64748B" strokeWidth={2.2} />
            </TouchableOpacity>

            <View
              style={[
                styles.verificationPopupIconBadge,
                verificationPopup?.status === 'success'
                  ? styles.verificationPopupIconSuccess
                  : styles.verificationPopupIconError,
              ]}
            >
              {verificationPopup?.status === 'success' ? (
                <CircleCheck size={34} color="#059669" strokeWidth={2.2} />
              ) : (
                <TriangleAlert size={34} color="#DC2626" strokeWidth={2.2} />
              )}
            </View>

            <Text
              style={[
                styles.verificationPopupTitle,
                verificationPopup?.status === 'success'
                  ? styles.verificationPopupTitleSuccess
                  : styles.verificationPopupTitleError,
              ]}
            >
              {verificationPopup?.title}
            </Text>

            <Text style={styles.verificationPopupSubtitle}>
              {verificationPopup?.message}
            </Text>

            {verificationPopup?.code ? (
              <View style={styles.verificationPopupCodePill}>
                <KeyRound size={13} color="#475569" strokeWidth={2} />
                <Text style={styles.verificationPopupCodeText}>
                  Code: {verificationPopup.code}
                </Text>
              </View>
            ) : null}

            {verificationPopup?.status === 'success' && (
              <View style={styles.verificationPopupDetailsBox}>
                {verificationPopup.guest ? (
                  <View style={styles.verificationDetailRow}>
                    <Text style={styles.verificationDetailLabel}>Visitor / Pass</Text>
                    <Text style={styles.verificationDetailValue}>{verificationPopup.guest}</Text>
                  </View>
                ) : null}
                {verificationPopup.flat ? (
                  <View style={styles.verificationDetailRow}>
                    <Text style={styles.verificationDetailLabel}>Destination</Text>
                    <Text style={styles.verificationDetailValue}>{verificationPopup.flat}</Text>
                  </View>
                ) : null}
                {verificationPopup.resident ? (
                  <View style={styles.verificationDetailRow}>
                    <Text style={styles.verificationDetailLabel}>Approved By</Text>
                    <Text style={styles.verificationDetailValue}>{verificationPopup.resident}</Text>
                  </View>
                ) : null}
              </View>
            )}

            {verificationPopup?.status === 'success' && verificationPopup?.mode !== 'checked_in' ? (
              <View style={styles.verificationPopupActions}>
                <TouchableOpacity
                  style={styles.verificationAllowBtn}
                  onPress={handleAllowOtpEntry}
                  activeOpacity={0.85}
                >
                  <Check size={18} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.verificationAllowBtnText}>ALLOW ENTRY NOW</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.verificationSecondaryBtn}
                  onPress={() => setVerificationPopup(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.verificationSecondaryBtnText}>Close</Text>
                </TouchableOpacity>
              </View>
            ) : verificationPopup?.status === 'success' && verificationPopup?.mode === 'checked_in' ? (
              <View style={styles.verificationPopupActions}>
                <TouchableOpacity
                  style={styles.verificationAllowBtn}
                  onPress={() => {
                    setVerificationPopup(null);
                    setCurrentScreen('visitors');
                    setActiveQueue('in');
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.verificationAllowBtnText}>View Inside Log</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.verificationSecondaryBtn}
                  onPress={() => setVerificationPopup(null)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.verificationSecondaryBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.verificationPopupActions}>
                <TouchableOpacity
                  style={styles.verificationRetryBtn}
                  onPress={() => {
                    setVerificationPopup(null);
                    setOtpDigits('');
                    otpDigitsRef.current = '';
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.verificationRetryBtnText}>Try Again</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* =========================================================================
          VISITOR CARD DETAILS POPUP: RESIDENT PHONE NUMBER, RING & CALL OWNER
         ========================================================================= */}
      <Modal
        visible={Boolean(selectedCardEntry)}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedCardEntry(null)}
      >
        <View style={styles.verificationPopupOverlay}>
          <View style={styles.cardDetailPopupCard}>
            <TouchableOpacity
              style={styles.verificationPopupCloseBtn}
              onPress={() => setSelectedCardEntry(null)}
              activeOpacity={0.75}
            >
              <X size={18} color="#64748B" strokeWidth={2.2} />
            </TouchableOpacity>

            <View style={styles.cardDetailHeaderRow}>
              <View style={styles.cardDetailAvatar}>
                {selectedCardEntry?.photoUrl ? (
                  <Image source={{ uri: selectedCardEntry.photoUrl }} style={styles.avatarImg} />
                ) : selectedCardEntry?.type === 'delivery' ? (
                  <Package size={24} color="#2563EB" strokeWidth={1.75} />
                ) : (
                  <User size={24} color="#2563EB" strokeWidth={1.75} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardDetailTitle}>{selectedCardEntry?.name}</Text>
                <Text style={styles.cardDetailSub}>
                  {selectedCardEntry?.company ? `${selectedCardEntry.company} • ` : ''}
                  Requested at {selectedCardEntry?.requestedAt || '—'}
                </Text>
              </View>
            </View>

            <View style={styles.cardDetailMetaBox}>
              <View style={styles.cardDetailMetaRow}>
                <Text style={styles.cardDetailMetaLabel}>Destination</Text>
                <Text style={styles.cardDetailMetaValue}>
                  {[selectedCardEntry?.apartmentName, selectedCardEntry?.block, selectedCardEntry?.floor, selectedCardEntry?.flat ? `Flat ${selectedCardEntry.flat}` : '']
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
              {selectedCardEntry?.phone ? (
                <View style={styles.cardDetailMetaRow}>
                  <Text style={styles.cardDetailMetaLabel}>Visitor Phone</Text>
                  <Text style={styles.cardDetailMetaValue}>{selectedCardEntry.phone}</Text>
                </View>
              ) : null}
              {selectedCardEntry?.vehicleNo ? (
                <View style={styles.cardDetailMetaRow}>
                  <Text style={styles.cardDetailMetaLabel}>Vehicle No.</Text>
                  <Text style={styles.cardDetailMetaValue}>{selectedCardEntry.vehicleNo}</Text>
                </View>
              ) : null}
            </View>

            {/* Owner / Resident Contact & Ring/Call Box */}
            <View style={styles.ownerContactCard}>
              <Text style={styles.ownerContactHeading}>RESIDENT / OWNER CONTACT</Text>
              <Text style={styles.ownerContactName}>
                Owner Name : {selectedCardEntry?.residentName || 'Flat Resident'}
              </Text>
              <Text style={styles.ownerContactPhone}>
                Phone :{' '}
                {loadingCardPhone
                  ? 'Loading owner phone...'
                  : cardResolvedPhone || selectedCardEntry?.residentPhone || 'Not available'}
              </Text>

              {ringFeedbackText ? (
                <View style={styles.ringFeedbackPill}>
                  <Bell size={13} color="#D97706" strokeWidth={2.2} />
                  <Text style={styles.ringFeedbackText}>{ringFeedbackText}</Text>
                </View>
              ) : null}

              <View style={styles.ownerActionBtnRow}>
                {selectedCardEntry?.status === 'pending' && !selectedCardEntry.residentRejected && (
                  <TouchableOpacity
                    style={styles.popupRingBtn}
                    onPress={() => selectedCardEntry && handleRingResident(selectedCardEntry)}
                    disabled={ringingId === selectedCardEntry?.id}
                    activeOpacity={0.85}
                  >
                    <Bell size={16} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.popupRingBtnText}>
                      {ringingId === selectedCardEntry?.id ? 'Ringing...' : 'Ring Residence'}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[
                    styles.popupCallOwnerBtn,
                    !(cardResolvedPhone || selectedCardEntry?.residentPhone) && { opacity: 0.55 },
                  ]}
                  onPress={() =>
                    handleCallOwner(
                      cardResolvedPhone || selectedCardEntry?.residentPhone || '',
                      selectedCardEntry?.residentName
                    )
                  }
                  activeOpacity={0.85}
                >
                  <Phone size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.popupCallOwnerBtnText}>Call Owner</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.cardDetailFooterBtns}>
              {selectedCardEntry?.status === 'pending' && !selectedCardEntry.residentRejected && (
                <TouchableOpacity
                  style={styles.verificationAllowBtn}
                  onPress={async () => {
                    const id = selectedCardEntry.id;
                    setSelectedCardEntry(null);
                    await handleAllowIn(id);
                  }}
                  activeOpacity={0.85}
                >
                  <Check size={17} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.verificationAllowBtnText}>Allow Entry Now</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.verificationSecondaryBtn}
                onPress={() => setSelectedCardEntry(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.verificationSecondaryBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* =========================================================================
          QR SCANNER SIMULATION MODAL
         ========================================================================= */}
      <Modal visible={scanModalOpen} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.scannerCard}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Scan QR Code</Text>
              
              </View>
              <TouchableOpacity onPress={() => setScanModalOpen(false)} style={styles.closeBtn}>
                <X size={20} color="#475569" strokeWidth={1.75} />
              </TouchableOpacity>
            </View>

            <View style={styles.scannerViewfinder}>
              <ScanLine size={48} color="#2563EB" strokeWidth={1.5} />
              <Text style={styles.scannerPrompt}>Paste or scan Resident Pass QR / OTP</Text>
            </View>

            <TextInput
              style={styles.qrInputField}
              placeholder='Paste QR token, QR JSON, or OTP code...'
              placeholderTextColor="#94A3B8"
              value={qrCodeInput}
              onChangeText={setQrCodeInput}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TouchableOpacity 
              style={styles.scanSimulateBtn}
              onPress={() => {
                const code = qrCodeInput.trim();
                if (!code) {
                  Alert.alert('QR Code Required', 'Please scan or paste the visitor QR token or OTP.');
                  return;
                }
                setScanModalOpen(false);
                const cleanCode = code.trim().toUpperCase();
                if (/^\d{4,6}$/.test(cleanCode)) {
                  setOtpDigits(cleanCode);
                  triggerValidation(cleanCode, 'otp');
                } else {
                  setOtpDigits(cleanCode.replace(/[^A-Z0-9]/g, '').slice(0, 6));
                  triggerValidation(cleanCode, 'qr');
                }
              }}
              activeOpacity={0.85}
            >
              <Check size={18} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.scanSimulateBtnText}>Verify QR Code</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =========================================================================
          MODAL: ADD VISITOR / DELIVERY (Hierarchy & Company Chips)
         ========================================================================= */}
      <Modal visible={visitorModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderTitleGroup}>
                <Text style={styles.sheetTitle}>New Entry Request</Text>
              </View>
              <TouchableOpacity onPress={() => setVisitorModalOpen(false)} style={styles.closeBtn}>
                <X size={20} color="#475569" strokeWidth={1.75} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
              <View style={styles.typeSwitcher}>
                <TouchableOpacity 
                  style={[styles.typeSwitchBtn, entryKind === 'delivery' && styles.typeSwitchBtnActive]}
                  onPress={() => {
                    setEntryKind('delivery');
                    setVisitorName(selectedCompany ? `${selectedCompany} Partner` : '');
                    if (!selectedCompany) {
                      setDropdownOpen(null);
                      setDeliveryPopupOpen(true);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Package size={16} color={entryKind === 'delivery' ? '#FFFFFF' : '#475569'} strokeWidth={1.75} />
                  <Text style={[styles.typeSwitchText, entryKind === 'delivery' && styles.typeSwitchTextActive]}>
                    Delivery Partner
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.typeSwitchBtn, entryKind === 'visitor' && styles.typeSwitchBtnActive]}
                  onPress={() => {
                    setEntryKind('visitor');
                    setVisitorName('');
                  }}
                  activeOpacity={0.8}
                >
                  <User size={16} color={entryKind === 'visitor' ? '#FFFFFF' : '#475569'} strokeWidth={1.75} />
                  <Text style={[styles.typeSwitchText, entryKind === 'visitor' && styles.typeSwitchTextActive]}>
                    Personal Visitor
                  </Text>
                </TouchableOpacity>
              </View>

              {/* 4-Step Live DB Cascading Flow (Apartment -> Block/Tower -> Floor -> Flat) */}
              <View style={styles.hierarchyCard}>
                <View style={styles.hierarchyTitleRow}>
                  <Building size={16} color="#2563EB" strokeWidth={1.75} />
                  <Text style={styles.hierarchyTitle}>DESTINATION FLAT HIERARCHY</Text>
                </View>

                {/* Step 1: Apartment Dropdown */}
                <View style={styles.hierarchyStep}>
                  <Text style={styles.stepLabel}>
                    1. Apartment <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={[styles.dropdownTrigger, dropdownOpen === 'apartment' && styles.dropdownTriggerActive]}
                    onPress={() => setDropdownOpen(prev => (prev === 'apartment' ? null : 'apartment'))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[styles.dropdownTriggerText, !selectedPropertyId && styles.dropdownPlaceholderText]}
                      numberOfLines={1}
                    >
                      {selectedPropertyId
                        ? selectedPropertyNameModal || APARTMENT_NAME
                        : propertiesList.length === 0
                          ? 'Loading apartments...'
                          : 'Select Apartment...'}
                    </Text>
                    <ChevronDown size={17} color="#2563EB" />
                  </TouchableOpacity>
                  {dropdownOpen === 'apartment' && (
                    <View style={styles.dropdownMenu}>
                      <ScrollView style={{ maxHeight: 175 }} nestedScrollEnabled>
                        {propertiesList.length === 0 ? (
                          <Text style={styles.dropdownEmptyText}>No apartments found in database.</Text>
                        ) : (
                          propertiesList.map((prop) => {
                            const active = prop.id === selectedPropertyId;
                            return (
                              <TouchableOpacity
                                key={prop.id}
                                style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                                onPress={() => handleSelectApartment(prop)}
                                activeOpacity={0.75}
                              >
                                <View style={{ flex: 1 }}>
                                  <Text style={[styles.dropdownItemTitle, active && styles.dropdownItemTitleActive]}>
                                    {prop.name}
                                  </Text>
                                  <Text style={styles.dropdownItemSub}>
                                    {prop.city ? `${prop.city} • ` : ''}{prop.totalBlocks ?? 0} Towers • {prop.totalFlats ?? 0} Flats
                                  </Text>
                                </View>
                                {active && <Check size={16} color="#2563EB" />}
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Step 2: Block / Tower Dropdown */}
                <View style={styles.hierarchyStep}>
                  <Text style={styles.stepLabel}>
                    2. Block / Tower <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.dropdownTrigger,
                      dropdownOpen === 'tower' && styles.dropdownTriggerActive,
                      !selectedPropertyId && { opacity: 0.55 }
                    ]}
                    disabled={!selectedPropertyId || loadingHierarchy}
                    onPress={() => setDropdownOpen(prev => (prev === 'tower' ? null : 'tower'))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[styles.dropdownTriggerText, !selectedBlock && styles.dropdownPlaceholderText]}
                      numberOfLines={1}
                    >
                      {loadingHierarchy
                        ? 'Loading towers...'
                        : selectedBlock || (selectedPropertyId ? 'Select Block / Tower...' : 'Select Apartment first')}
                    </Text>
                    <ChevronDown size={17} color="#2563EB" />
                  </TouchableOpacity>
                  {dropdownOpen === 'tower' && (
                    <View style={styles.dropdownMenu}>
                      <ScrollView style={{ maxHeight: 170 }} nestedScrollEnabled>
                        {loadingHierarchy && propertyHierarchy.length === 0 ? (
                          <View style={{ padding: 8, gap: 8 }}>
                            <ShimmerBox height={36} borderRadius={10} />
                            <ShimmerBox height={36} borderRadius={10} />
                          </View>
                        ) : propertyHierarchy.length === 0 ? (
                          <Text style={styles.dropdownEmptyText}>
                            No blocks/towers found for this apartment.
                          </Text>
                        ) : (
                          propertyHierarchy.map((blk) => {
                            const active = blk.name === selectedBlock;
                            return (
                              <TouchableOpacity
                                key={blk.id}
                                style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                                onPress={() => handleSelectTower(blk)}
                                activeOpacity={0.75}
                              >
                                <View style={{ flex: 1 }}>
                                  <Text style={[styles.dropdownItemTitle, active && styles.dropdownItemTitleActive]}>
                                    {blk.name}
                                  </Text>
                                  <Text style={styles.dropdownItemSub}>
                                    {blk.floors.length} Floors • {blk.floors.reduce((s, f) => s + f.flats.length, 0)} Flats
                                  </Text>
                                </View>
                                {active && <Check size={16} color="#2563EB" />}
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Step 3: Floor Selector Dropdown (Row & Column Grid) */}
                <View style={styles.hierarchyStep}>
                  <Text style={styles.stepLabel}>
                    3. Floor <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.dropdownTrigger,
                      dropdownOpen === 'floor' && styles.dropdownTriggerActive,
                      !selectedBlock && { opacity: 0.55 }
                    ]}
                    disabled={!selectedBlock}
                    onPress={() => setDropdownOpen(prev => (prev === 'floor' ? null : 'floor'))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[styles.dropdownTriggerText, !selectedFloor && styles.dropdownPlaceholderText]}
                      numberOfLines={1}
                    >
                      {selectedFloor || (selectedBlock ? 'Select Floor...' : 'Select Block / Tower first')}
                    </Text>
                    <ChevronDown size={17} color="#2563EB" />
                  </TouchableOpacity>
                  {dropdownOpen === 'floor' && (
                    <View style={styles.dropdownMenu}>
                      <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled>
                        {currentFloors.length === 0 ? (
                          <Text style={styles.dropdownEmptyText}>No floors found in {selectedBlock}.</Text>
                        ) : (
                          <View style={styles.floorPickerGrid}>
                            {currentFloors.map((flr) => {
                              const active = flr.name === selectedFloor;
                              return (
                                <TouchableOpacity
                                  key={flr.id}
                                  style={[styles.floorGridCell, active && styles.floorGridCellActive]}
                                  onPress={() => handleSelectFloor(flr)}
                                  activeOpacity={0.8}
                                >
                                  <Text style={[styles.floorGridCellTitle, active && styles.floorGridCellTitleActive]}>
                                    {flr.name}
                                  </Text>
                                  <Text style={[styles.floorGridCellSub, active && styles.floorGridCellSubActive]}>
                                    {flr.flats.length} Flats
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Step 4: Flat Selector (Row & Column Matrix Popup) */}
                <View style={styles.hierarchyStep}>
                  <Text style={styles.stepLabel}>
                    4. Flat / Door <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={[styles.floorFlatTrigger, !selectedFloor && { opacity: 0.55 }]}
                    disabled={!selectedFloor}
                    onPress={() => {
                      setDropdownOpen(null);
                      setFlatSearchQuery('');
                      setFloorFlatPopupOpen(true);
                      if (selectedPropertyId) {
                        refreshLiveFloorResidents(selectedPropertyId);
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View style={styles.matrixTriggerIcon}>
                        <Grid3x3 size={17} color="#2563EB" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.floorFlatTriggerTitle, !selectedFlat && styles.dropdownPlaceholderText]}
                          numberOfLines={1}
                        >
                          {selectedFlat ? `Flat ${selectedFlat}` : selectedFloor ? `Select Flat in ${selectedFloor}...` : 'Select Floor first'}
                        </Text>
                        <Text style={styles.floorFlatTriggerSub} numberOfLines={1}>
                          {currentFloorObj
                            ? `${currentFloorObj.flats.length} Flats available on ${currentFloorObj.name}`
                            : 'Choose Apartment, Tower & Floor first'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.openGridBadge}>
                      <Text style={styles.openGridBadgeText}>{selectedFlat ? 'Edit Flat' : 'Select Flat'}</Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {selectedFlat && selectedResident ? (
                  <View style={styles.linkedResidentBox}>
                    <Text style={styles.linkedResidentName}>
                      {selectedResident.residentType === 'Tenant' ? 'Tenant Name' : 'Owner Name'} : {selectedResident.resident}
                    </Text>
                    {selectedResident.phone ? (
                      <Text style={styles.linkedResidentPhone}>
                        Phone : {selectedResident.phone}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* Step 4 Popup: Uniform Row & Column Flat Matrix */}
              <Modal visible={floorFlatPopupOpen} animationType="fade" transparent>
                <View style={styles.matrixOverlay}>
                  <View style={styles.matrixDialog}>
                    <View style={styles.matrixHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.matrixTitle}>
                          Select Flat — {selectedFloor || 'Floor'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setFloorFlatPopupOpen(false);
                          setFlatSearchQuery('');
                        }}
                        style={styles.closeBtn}
                      >
                        <X size={20} color="#475569" strokeWidth={1.8} />
                      </TouchableOpacity>
                    </View>

                    {/* Search Bar & Quick Floor Switcher */}
                    <View style={styles.matrixSearchRow}>
                      <View style={styles.matrixSearchBox}>
                        <Search size={15} color="#64748B" />
                        <TextInput
                          style={styles.matrixSearchInput}
                          value={flatSearchQuery}
                          onChangeText={setFlatSearchQuery}
                          placeholder="Search flat number or resident..."
                          placeholderTextColor="#94A3B8"
                        />
                        {flatSearchQuery ? (
                          <TouchableOpacity onPress={() => setFlatSearchQuery('')}>
                            <X size={14} color="#64748B" />
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      {currentFloors.length > 1 && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 4 }}>
                          {currentFloors.map((flr) => {
                            const active = flr.name === selectedFloor;
                            return (
                              <TouchableOpacity
                                key={flr.id}
                                style={[styles.floorSwitchTab, active && styles.floorSwitchTabActive]}
                                onPress={() => {
                                  setSelectedFloor(flr.name);
                                  setSelectedFlat('');
                                  if (selectedPropertyId) {
                                    refreshLiveFloorResidents(selectedPropertyId);
                                  }
                                }}
                              >
                                <Text style={[styles.floorSwitchTabText, active && styles.floorSwitchTabTextActive]}>
                                  {flr.name}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      )}
                    </View>

                    {/* Clean Uniform Row & Column Grid of Flats */}
                    {loadingFloorResidents ? (
                      <View style={{ paddingVertical: 10, paddingHorizontal: 16, gap: 8 }}>
                        <ShimmerBox width="60%" height={12} borderRadius={6} />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <ShimmerBox width="31%" height={44} borderRadius={10} />
                          <ShimmerBox width="31%" height={44} borderRadius={10} />
                          <ShimmerBox width="31%" height={44} borderRadius={10} />
                        </View>
                      </View>
                    ) : null}
                    <ScrollView showsVerticalScrollIndicator contentContainerStyle={styles.matrixScrollContent}>
                      {(currentFloorObj ? [currentFloorObj] : currentFloors)
                        .map((flr) => {
                          const q = flatSearchQuery.trim().toLowerCase();
                          const matchingFlats = !q
                            ? flr.flats
                            : flr.flats.filter(
                                (flt) =>
                                  flt.number.toLowerCase().includes(q) ||
                                  (flt.residentName || '').toLowerCase().includes(q)
                              );
                          return { ...flr, flats: matchingFlats };
                        })
                        .filter((flr) => flr.flats.length > 0)
                        .map((flr) => (
                          <View key={flr.id} style={styles.floorRowCard}>
                            <View style={styles.floorRowHeader}>
                              <View style={styles.floorBadge}>
                                <Layers size={13} color="#1D4ED8" />
                                <Text style={styles.floorBadgeText}>{flr.name}</Text>
                              </View>
                              <Text style={styles.floorUnitCount}>{flr.flats.length} Flats</Text>
                            </View>

                            <View style={styles.flatColumnsGrid}>
                              {flr.flats.map((flt) => {
                                const isSelected = selectedFlat === flt.number && selectedFloor === flr.name;
                                const isOccupied = (flt.status || '').toLowerCase() === 'occupied' || Boolean(flt.residentName);
                                return (
                                  <TouchableOpacity
                                    key={flt.id}
                                    style={[
                                      styles.flatGridCell,
                                      isOccupied && styles.flatGridCellOccupied,
                                      isSelected && styles.flatGridCellActive
                                    ]}
                                    onPress={() => handleSelectFlat(flt, flr.name)}
                                    activeOpacity={0.8}
                                  >
                                    <Text style={[styles.flatCellNumber, isSelected && styles.flatCellNumberActive]}>
                                      {flt.number}
                                    </Text>
                                    <Text
                                      style={[styles.flatCellResident, isSelected && styles.flatCellResidentActive]}
                                      numberOfLines={1}
                                    >
                                      {flt.residentName ? flt.residentName.split(' ')[0] : 'Vacant'}
                                    </Text>
                                    {flt.residentName && flt.residentType ? (
                                      <Text
                                        style={[
                                          styles.flatCellResident,
                                          { fontSize: 9, opacity: 0.85 },
                                          isSelected && styles.flatCellResidentActive
                                        ]}
                                        numberOfLines={1}
                                      >
                                        {flt.residentType.includes('Tenant') ? 'Tenant' : flt.residentType}
                                      </Text>
                                    ) : null}
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>
                        ))}
                    </ScrollView>
                  </View>
                </View>
              </Modal>

              {entryKind === 'delivery' && (
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>
                    DELIVERY COMPANY <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setDeliveryPopupOpen(true)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <Package size={16} color={selectedCompany ? '#2563EB' : '#94A3B8'} />
                      <Text
                        style={[styles.dropdownTriggerText, !selectedCompany && styles.dropdownPlaceholderText]}
                        numberOfLines={1}
                      >
                        {selectedCompany || 'Select Delivery Company...'}
                      </Text>
                    </View>
                    <ChevronDown size={17} color="#2563EB" />
                  </TouchableOpacity>
                </View>
              )}

              {/* Delivery Company Row & Column Popup (No Subtitles) */}
              <Modal visible={deliveryPopupOpen} animationType="fade" transparent>
                <View style={styles.matrixOverlay}>
                  <View style={[styles.matrixDialog, { maxWidth: 460 }]}>
                    <View style={styles.matrixHeader}>
                      <Text style={styles.matrixTitle}>Select Delivery Company</Text>
                      <TouchableOpacity
                        onPress={() => setDeliveryPopupOpen(false)}
                        style={styles.closeBtn}
                      >
                        <X size={20} color="#475569" strokeWidth={1.8} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.deliveryPopupGrid}>
                      {DELIVERY_COMPANIES.map((comp) => {
                        const active = selectedCompany === comp.name;
                        return (
                          <TouchableOpacity
                            key={comp.name}
                            style={[
                              styles.deliveryGridCell,
                              { backgroundColor: comp.bg, borderColor: comp.border },
                              active && styles.deliveryGridCellActive
                            ]}
                            onPress={() => {
                              setSelectedCompany(comp.name);
                              setVisitorName(`${comp.name} Partner`);
                              setDeliveryPopupOpen(false);
                            }}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[styles.deliveryGridCellText, { color: comp.color }]}
                              numberOfLines={1}
                            >
                              {comp.name}
                            </Text>
                            {active && <Check size={14} color={comp.color} strokeWidth={2.5} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              </Modal>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>
                  PERSON / RIDER NAME <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Ramesh Singh"
                  placeholderTextColor="#94A3B8"
                  value={visitorName}
                  onChangeText={setVisitorName}
                />
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.formLabel}>
                    PHONE NUMBER <Text style={styles.requiredAsterisk}>*</Text>
                  </Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Enter 10-digit phone"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={visitorPhone}
                    onChangeText={(t) => setVisitorPhone(t.replace(/\D/g, '').slice(0, 10))}
                  />
                </View>

                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.formLabel}>VEHICLE NO. (OPTIONAL)</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="MH 02 CK 4567"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="characters"
                    value={vehicleNumber}
                    onChangeText={setVehicleNumber}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>
                  VISITOR PHOTO <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <View style={styles.photoCaptureRow}>
                  <TouchableOpacity 
                    style={styles.cameraBtn} 
                    onPress={handleSnapPhoto}
                    activeOpacity={0.8}
                  >
                    <Camera size={18} color="#2563EB" strokeWidth={1.75} />
                    <Text style={styles.cameraBtnText}>{capturedPhoto ? 'Retake Photo' : 'Capture / Upload Photo'}</Text>
                  </TouchableOpacity>

                  {capturedPhoto ? (
                    <View style={styles.photoThumbWrap}>
                      <Image source={{ uri: capturedPhoto }} style={styles.photoThumb} />
                      <Text style={styles.photoCapturedLabel}>Captured</Text>
                    </View>
                  ) : (
                    <Text style={[styles.photoOptionalNote, { color: '#EF4444' }]}>Photo is required *</Text>
                  )}
                </View>
              </View>



              <TouchableOpacity 
                style={styles.submitReqBtn} 
                onPress={handleSendRequestToResident}
                activeOpacity={0.85}
              >
                <Send size={18} color="#FFFFFF" strokeWidth={2} />
                <Text style={styles.submitReqBtnText}>SEND REQUEST TO RESIDENCE APP</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =========================================================================
          MODAL: LOG VEHICLE
         ========================================================================= */}
      <Modal visible={vehicleModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Vehicle Entry Log</Text>
                  </View>
              <TouchableOpacity onPress={() => setVehicleModalOpen(false)} style={styles.closeBtn}>
                <X size={20} color="#475569" strokeWidth={1.75} />
              </TouchableOpacity>
            </View>

            <View style={styles.sheetContent}>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>VEHICLE REGISTRATION NUMBER *</Text>
                <TextInput
                  style={[styles.formInput, styles.plateInput]}
                  placeholder="e.g. MH 02 CK 4567"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="characters"
                  value={vehPlate}
                  onChangeText={setVehPlate}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>SERVICE CATEGORY *</Text>
                <View style={styles.vehTypeRow}>
                  {(['RWA', 'Admin'] as const).map(opt => (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.vehTypeBtn, serviceOption === opt && styles.vehTypeBtnActive]}
                      onPress={() => setServiceOption(opt)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.vehTypeBtnText, serviceOption === opt && styles.vehTypeBtnTextActive]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>LOCATION *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Enter location (e.g. Clubhouse, STP Plant, Basement, Gate 2)"
                  placeholderTextColor="#94A3B8"
                  value={vehLocation}
                  onChangeText={setVehLocation}
                />
              </View>

              <TouchableOpacity 
                style={styles.submitReqBtn} 
                onPress={handleAddVehicle}
                activeOpacity={0.85}
              >
                <Car size={18} color="#FFFFFF" strokeWidth={2} />
                <Text style={styles.submitReqBtnText}>ALLOW SERVICE VEHICLE INSIDE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Logout Confirmation Modal rendered cleanly below */}

      {/* =========================================================================
          MODAL: GUARD LOGOUT CONFIRMATION WITH TOTAL SHIFT DURATION
         ========================================================================= */}
      <Modal visible={logoutModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.logoutModalCard}>
            <View style={styles.logoutHandle} />
            <View style={styles.logoutIconCircle}>
              <LogOut size={26} color="#DC2626" strokeWidth={2} />
            </View>
            <Text style={styles.logoutModalTitle}>Confirm Duty Log Out</Text>
            <Text style={styles.logoutModalSub}>
              End active shift and calculate total working hours
            </Text>

            <View style={styles.logoutSummaryCard}>
              <View style={styles.logoutSummaryRow}>
                <Text style={styles.logoutSummaryLabel}>Guard Name:</Text>
                <Text style={styles.logoutSummaryVal}>
                  {String(storedAuthUser?.name || storedAuthUser?.fullName || 'Main Gate Guard')}
                </Text>
              </View>
              <View style={styles.logoutSummaryRow}>
                <Text style={styles.logoutSummaryLabel}>Shift Login Time:</Text>
                <Text style={styles.logoutSummaryVal}>
                  {new Date(dutyState.startTime).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true,
                  })}
                </Text>
              </View>
              <View style={styles.logoutSummaryRow}>
                <Text style={styles.logoutSummaryLabel}>Calculated Duration:</Text>
                <Text style={[styles.logoutSummaryVal, { color: '#2563EB', fontWeight: '800' }]}>
                  {formatDuration(shiftDurationSeconds)}
                </Text>
              </View>
            </View>

            <View style={styles.logoutBtnGroup}>
              <TouchableOpacity
                style={styles.logoutConfirmBtn}
                onPress={handleConfirmLogout}
                activeOpacity={0.85}
              >
                <Text style={styles.logoutConfirmBtnText}>Log Out & Return to Login</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutCancelBtn}
                onPress={() => setLogoutModalOpen(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.logoutCancelBtnText}>Cancel / Stay On Duty</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* =========================================================================
          MODAL: EMERGENCY SOS
         ========================================================================= */}
      <Modal visible={sosModalOpen} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.sosCard}>
            <TriangleAlert size={42} color="#DC2626" strokeWidth={2} />
            <Text style={styles.sosTitle}>EMERGENCY ALERT</Text>
            <Text style={styles.sosSub}>Notify Central Security & Society Management</Text>

            <View style={styles.sosBtnGroup}>
              <TouchableOpacity 
                style={styles.sosConfirmBtn}
                onPress={() => {
                  setSosModalOpen(false);
                  Alert.alert('Emergency Broadcasted', 'All towers and central police have been alerted.');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.sosConfirmBtnText}>TRIGGER PANIC ALARM</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.sosCancelBtn}
                onPress={() => setSosModalOpen(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.sosCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Floating Live Resident-Approved Gate Pass Banner (One-Tap Allow In) */}
      {residentPassAlert && (
        <View style={[styles.livePassAlertCard, isDesktop && { maxWidth: 420, right: 24, left: 'auto' as any }]}>
          <View style={styles.livePassAlertRow}>
            <View style={styles.livePassAlertIcon}>
              <Bell size={18} color="#FFFFFF" strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.livePassAlertTitle}>RESIDENT ALLOWED GATE PASS</Text>
              <Text style={styles.livePassAlertName} numberOfLines={1}>
                {residentPassAlert.name}{residentPassAlert.flat ? ` • Flat ${residentPassAlert.flat}` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setResidentPassAlert(null)} style={{ padding: 4 }}>
              <X size={16} color="#64748B" />
            </TouchableOpacity>
          </View>
          <View style={styles.livePassAlertActions}>
            <TouchableOpacity
              style={styles.livePassAllowBtn}
              onPress={async () => {
                const targetId = residentPassAlert.id;
                setResidentPassAlert(null);
                await handleAllowIn(targetId);
              }}
              activeOpacity={0.85}
            >
              <Check size={15} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.livePassAllowBtnText}>Allow In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.livePassViewBtn}
              onPress={() => {
                setResidentPassAlert(null);
                handleSelectQueue('pending');
                setCurrentScreen('visitors');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.livePassViewBtnText}>View Queue</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      </SafeAreaView>
    </LinearGradient>
  );
};

// =============================================================================
// STYLES: FROSTED GLASSMORPHISM UI SYSTEM (WHITE & BLUE)
// =============================================================================
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  mainShell: {
    flex: 1,
    minWidth: 0,
  },
  livePassAlertCard: {
    position: 'absolute',
    bottom: 88,
    left: 14,
    right: 14,
    borderRadius: 24,
    padding: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.50)',
    zIndex: 90,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  livePassAlertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  livePassAlertIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePassAlertTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.6,
  },
  livePassAlertName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
  },
  livePassAlertActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 11,
  },
  livePassAllowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 10,
  },
  livePassAllowBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  livePassViewBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 246, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePassViewBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  header: {
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.floatingHeader,
      } as any,
    }),
  },
  headerDesktop: {
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  backButton: {
    padding: 4,
    marginRight: 2,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.90)',
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3B82F6',
    letterSpacing: 1.0,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  classicIconButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      } as any,
    }),
  },

  // Ambient Glow Spheres for Frosted Glass Depth
  ambientGlowTop: {
    position: 'absolute',
    top: -60,
    left: -50,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(96, 165, 250, 0.28)',
    ...Platform.select({ web: { filter: 'blur(75px)', pointerEvents: 'none' } as any }),
  },
  ambientGlowBottom: {
    position: 'absolute',
    bottom: 60,
    left: '25%' as any,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(129, 140, 248, 0.18)',
    ...Platform.select({ web: { filter: 'blur(75px)', pointerEvents: 'none' } as any }),
  },
  ambientGlowCenter: {
    position: 'absolute',
    top: '28%' as any,
    right: -60,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(56, 189, 248, 0.20)',
    ...Platform.select({ web: { filter: 'blur(80px)', pointerEvents: 'none' } as any }),
  },

  // Main Scroll
  mainScrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  // ---------------------------------------------------------------------------
  // FIRST SCREEN: FIXED NON-SCROLL OTP VIEWPORT
  // ---------------------------------------------------------------------------
  otpFixedViewport: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  otpScreenContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  otpMainCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  cardGradientInner: {
    padding: 22,
    borderRadius: 28,
  },
  otpHeaderBox: {
    alignItems: 'center',
    marginBottom: 16,
  },
  keyIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.98)',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1)',
      } as any,
    }),
  },
  otpHeading: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  otpSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 3,
  },
  otpBoxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginVertical: 14,
  },
  otpBoxCell: {
    flex: 1,
    maxWidth: 48,
    height: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      } as any,
    }),
  },
  otpBoxCellActive: {
    borderColor: '#2563EB',
    backgroundColor: 'rgba(239, 246, 255, 0.95)',
    ...Platform.select({
      web: {
        boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.22), 0 4px 14px rgba(37, 99, 235, 0.15)',
      } as any,
    }),
  },
  otpBoxCellFilled: {
    borderColor: 'rgba(37, 99, 235, 0.50)',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.08), inset 0 1px 0 #FFFFFF',
      } as any,
    }),
  },
  otpBoxCellText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },

  // Small Scan & Submit Button Row
  otpActionControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    marginBottom: 16,
  },
  smallScanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 16,
    gap: 6,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.08), inset 0 1px 0 rgba(255, 255, 255, 1)',
      } as any,
    }),
  },
  smallScanButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
  },
  submitOtpButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 7,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 4,
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
        boxShadow: '0 6px 18px 0 rgba(37, 99, 235, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.30)',
      } as any,
    }),
  },
  submitOtpButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  otpInputTouchArea: {
    position: 'relative',
    width: '100%',
  },
  hiddenOtpTextInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 22,
    opacity: 0,
    zIndex: 3,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
        cursor: 'text',
      } as any,
    }),
  },
  otpKeyboardHint: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
    marginTop: -6,
    marginBottom: 12,
  },
  verificationPopupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      } as any,
    }),
  },
  verificationPopupCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    position: 'relative',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  verificationPopupCardSuccess: {
    borderColor: '#A7F3D0',
  },
  verificationPopupCardError: {
    borderColor: '#FECACA',
  },
  verificationPopupCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verificationPopupIconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  verificationPopupIconSuccess: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  verificationPopupIconError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  verificationPopupTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  verificationPopupTitleSuccess: {
    color: '#065F46',
  },
  verificationPopupTitleError: {
    color: '#B91C1C',
  },
  verificationPopupSubtitle: {
    fontSize: 13.5,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 14,
  },
  verificationPopupCodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  verificationPopupCodeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.8,
  },
  verificationPopupDetailsBox: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  verificationDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  verificationDetailLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
  },
  verificationDetailValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#064E3B',
    textAlign: 'right',
    flexShrink: 1,
  },
  verificationPopupActions: {
    width: '100%',
    gap: 10,
  },
  verificationAllowBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  verificationAllowBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  verificationSecondaryBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verificationSecondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  verificationRetryBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verificationRetryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // Verified Pass Display
  verifiedPassCard: {
    backgroundColor: 'rgba(236, 253, 245, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.85)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    gap: 6,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 2,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      } as any,
    }),
  },
  verifiedPassHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifiedPassTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  verifiedPassFlat: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  verifiedPassResident: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.75)',
  },
  allowVerifiedBtn: {
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20,
    shadowRadius: 10,
    elevation: 2,
  },
  allowVerifiedBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // Dialpad
  dialpadGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  dialKey: {
    width: '31%',
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.98)',
        cursor: 'pointer',
      } as any,
    }),
  },
  dialKeySpecial: {
    backgroundColor: 'rgba(239, 246, 255, 0.85)',
    borderColor: 'rgba(191, 219, 254, 0.85)',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      } as any,
    }),
  },
  dialKeyDelete: {
    backgroundColor: 'rgba(254, 242, 242, 0.85)',
    borderColor: 'rgba(254, 202, 202, 0.85)',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(239, 68, 68, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      } as any,
    }),
  },
  dialKeyText: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
  },
  dialKeySpecialText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  dialKeyDeleteText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#EF4444',
  },

  // Transition Banner Button
  nextScreenBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 20,
    padding: 14,
    marginTop: 14,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  nextScreenBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nextScreenBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000000',
  },
  nextScreenBannerSub: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
    marginTop: 2,
  },

  // ---------------------------------------------------------------------------
  // NEXT SCREEN: VISITORS & VEHICLES VIEW (VERY SIMPLE UI)
  // ---------------------------------------------------------------------------
  visitorsScreenContainer: {
    padding: 16,
    paddingBottom: 90,
  },
  visitorsScreenContainerDesktop: {
    padding: 20,
    paddingBottom: 40,
    maxWidth: 980,
    width: '100%',
    alignSelf: 'center',
  },
  simpleActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  primaryVisitorCard: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 3,
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
        boxShadow: '0 8px 24px -4px rgba(37, 99, 235, 0.25)',
      } as any,
    }),
  },
  primaryVisitorIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(29, 78, 216, 0.60)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  primaryVisitorTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  primaryVisitorSub: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  secondaryVehicleCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderRadius: 22,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  secondaryVehicleIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(240, 253, 244, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(187, 247, 208, 0.80)',
  },
  secondaryVehicleTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#000000',
  },
  secondaryVehicleSub: {
    fontSize: 10,
    color: 'rgba(0, 0, 0, 0.50)',
    marginTop: 2,
  },

  // Queues Section
  queuesSection: {
    marginTop: 2,
  },
  queueTabsBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
    borderRadius: 18,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.86)',
    gap: 6,
    marginBottom: 12,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px) saturate(180%)',
        WebkitBackdropFilter: 'blur(16px) saturate(180%)',
        boxShadow: '0 4px 16px -2px rgba(37, 99, 235, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      } as any,
    }),
  },
  queueTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  queueTabActive: {
    backgroundColor: '#2563EB',
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
        boxShadow: '0 4px 12px 0 rgba(37, 99, 235, 0.25)',
      } as any,
    }),
  },
  queueTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(0, 0, 0, 0.75)',
  },
  queueTabTextActive: {
    color: '#FFFFFF',
  },
  queueBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  queueBadgePending: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  queueBadgeIn: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  queueBadgeOut: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
  },
  queueBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  queueBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  queueBadgeTextActive: {
    color: '#FFFFFF',
  },

  // Search
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    marginBottom: 12,
    gap: 8,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px) saturate(180%)',
        WebkitBackdropFilter: 'blur(16px) saturate(180%)',
        boxShadow: '0 4px 14px -2px rgba(37, 99, 235, 0.06)',
      } as any,
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#000000',
    padding: 0,
  },

  // Entry Cards
  entryCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderRadius: 24,
    padding: 15,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    marginBottom: 12,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  entryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  entryAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(239, 246, 255, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.80)',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  entryHeaderDetails: {
    flex: 1,
  },
  entryNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  entryNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000',
  },
  companyBadge: {
    backgroundColor: 'rgba(239, 246, 255, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  companyBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  entrySubTime: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
    marginTop: 2,
  },

  // Destination Box
  entryDestBox: {
    backgroundColor: 'rgba(240, 246, 255, 0.65)',
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(219, 234, 254, 0.70)',
  },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  destText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000000',
  },
  residentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  residentText: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.75)',
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  plateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },

  // Queue Actions
  queueActionArea: {
    marginTop: 10,
  },
  positiveApprovalBox: {
    backgroundColor: 'rgba(236, 253, 245, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.80)',
    borderRadius: 10,
    padding: 8,
    gap: 6,
  },
  approvalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  approvalSuccessText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  allowEntryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.20,
    shadowRadius: 8,
    elevation: 2,
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
      } as any,
    }),
  },
  allowEntryBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  waitingApprovalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 251, 235, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.80)',
    borderRadius: 10,
    padding: 8,
  },
  waitingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  waitingText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D97706',
  },
  manualAllowBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(203, 213, 225, 0.90)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  manualAllowBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000000',
  },
  cardTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardCallHintBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cardCallHintText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#047857',
  },
  waitingBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ringResidentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  ringResidentBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cardDetailPopupCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  cardDetailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    paddingRight: 28,
  },
  cardDetailAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardDetailTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardDetailSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  cardDetailMetaBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginBottom: 12,
  },
  cardDetailMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardDetailMetaLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  cardDetailMetaValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'right',
    flex: 1,
  },
  ownerContactCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  ownerContactHeading: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  ownerContactName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#064E3B',
  },
  ownerContactPhone: {
    fontSize: 14,
    fontWeight: '700',
    color: '#047857',
    marginTop: 3,
    marginBottom: 10,
  },
  ringFeedbackPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 10,
  },
  ringFeedbackText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#92400E',
    flex: 1,
  },
  ownerActionBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  popupRingBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#D97706',
    borderRadius: 12,
    paddingVertical: 11,
  },
  popupRingBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  popupCallOwnerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 11,
  },
  popupCallOwnerBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cardDetailFooterBtns: {
    width: '100%',
    gap: 8,
  },

  // IN Queue Actions
  inActionArea: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#059669',
  },
  inStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  markOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(254, 242, 242, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(254, 202, 202, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  markOutBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#E11D48',
  },

  // OUT Queue Actions
  outActionArea: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  outHistoryText: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
  },
  outPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  outPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(0, 0, 0, 0.75)',
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    gap: 4,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      } as any,
    }),
  },
  emptyStateTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000',
  },
  emptyStateSub: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
  },

  // ---------------------------------------------------------------------------
  // BOTTOM 2-PAGE SWITCHER BAR
  // ---------------------------------------------------------------------------
  bottomTabBar: {
    position: 'absolute',
    bottom: 14,
    left: 16,
    right: 16,
    height: 62,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassDock,
      } as any,
    }),
  },
  bottomTabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 16,
    gap: 8,
  },
  bottomTabItemActive: {
    backgroundColor: 'rgba(239, 246, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.85)',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      } as any,
    }),
  },
  bottomTabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  bottomTabLabelActive: {
    color: '#2563EB',
    fontWeight: '800',
  },

  // Scanner Modal
  scannerCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: 28,
    marginHorizontal: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  scannerViewfinder: {
    width: 200,
    height: 180,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#2563EB',
    backgroundColor: 'rgba(240, 246, 255, 0.50)',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
    gap: 10,
  },
  scannerPrompt: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(0, 0, 0, 0.50)',
  },
  scanSimulateBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 3,
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
      } as any,
    }),
  },
  scanSimulateBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  qrInputField: {
    width: '100%',
    backgroundColor: 'rgba(248, 250, 252, 0.95)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12,
    color: '#0F172A',
    marginBottom: 14,
  },
  rejectedApprovalBox: {
    backgroundColor: 'rgba(254, 226, 226, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.5)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  rejectedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.4,
  },

  // Modal Sheet & Overlay
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 13, 22, 0.40)',
    justifyContent: 'flex-end',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      } as any,
    }),
  },
  modalSheet: {
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
    paddingBottom: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.90)',
  },
  sheetHeaderTitleGroup: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  sheetSub: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  sheetContent: {
    padding: 16,
  },

  typeSwitcher: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.60)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  typeSwitchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  typeSwitchBtnActive: {
    backgroundColor: '#2563EB',
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
        boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)',
      } as any,
    }),
  },
  typeSwitchText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(0, 0, 0, 0.75)',
  },
  typeSwitchTextActive: {
    color: '#FFFFFF',
  },

  formGroup: {
    marginBottom: 12,
  },
  formLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(0, 0, 0, 0.75)',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  formInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#000000',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      } as any,
    }),
  },
  plateInput: {
    fontWeight: '800',
    letterSpacing: 1,
    fontSize: 15,
  },
  formRow: {
    flexDirection: 'row',
  },

  chipsScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  companyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
  },
  companyChipSelected: {
    borderWidth: 1.8,
  },
  companyChipText: {
    fontSize: 11,
    fontWeight: '700',
  },

  photoCaptureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 246, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  cameraBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  photoThumbWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  photoThumb: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#059669',
  },
  photoCapturedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  photoOptionalNote: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
  },

  hierarchyCard: {
    backgroundColor: 'rgba(248, 251, 255, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    gap: 10,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      } as any,
    }),
  },
  hierarchyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  hierarchyTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
    letterSpacing: 0.5,
  },
  hierarchyStep: {
    gap: 4,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(0, 0, 0, 0.75)',
  },
  fixedAptBox: {
    backgroundColor: 'rgba(239, 246, 255, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  fixedAptText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pillBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 6,
  },
  pillBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  pillBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(0, 0, 0, 0.75)',
  },
  pillBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  flatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  flatPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 6,
  },
  horizontalScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  flatPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  flatPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(0, 0, 0, 0.75)',
  },
  flatPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  linkedResidentBox: {
    backgroundColor: 'rgba(236, 253, 245, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.85)',
    borderRadius: 10,
    padding: 8,
    marginTop: 4,
  },
  linkedResidentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkedResidentTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  linkedResidentName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
    marginTop: 2,
  },
  linkedResidentPhone: {
    fontSize: 10,
    color: '#059669',
  },

  submitReqBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 3,
    ...Platform.select({
      web: {
        backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
      } as any,
    }),
  },
  submitReqBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  vehTypeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  vehTypeBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  vehTypeBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  vehTypeBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(0, 0, 0, 0.75)',
  },
  vehTypeBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  supervisorStatsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  superStatCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      } as any,
    }),
  },
  superStatValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  superStatLabel: {
    fontSize: 10,
    color: 'rgba(0, 0, 0, 0.50)',
    marginTop: 2,
    textAlign: 'center',
  },
  supervisorDutyCard: {
    backgroundColor: 'rgba(239, 246, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.80)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 4,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      } as any,
    }),
  },
  dutyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  dutyGuard: {
    fontSize: 11,
    color: '#2563EB',
  },
  dutyNote: {
    fontSize: 10,
    color: 'rgba(0, 0, 0, 0.50)',
  },
  logoutHeaderBtn: {
    backgroundColor: 'rgba(254, 242, 242, 0.80)',
    borderColor: 'rgba(254, 202, 202, 0.80)',
  },
  dutyBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.60)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.85)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(12px) saturate(175%)',
        WebkitBackdropFilter: 'blur(12px) saturate(175%)',
      } as any,
    }),
  },
  dutyBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dutyStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
  },
  dutyStatusPillActive: {
    backgroundColor: 'rgba(236, 253, 245, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.85)',
  },
  dutyStatusPillInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
  },
  dutyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dutyDotActive: {
    backgroundColor: '#059669',
  },
  dutyDotInactive: {
    backgroundColor: '#94A3B8',
  },
  dutyStatusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  dutyStatusTextActive: {
    color: '#059669',
  },
  dutyStatusTextInactive: {
    color: 'rgba(0, 0, 0, 0.50)',
  },
  dutyTimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dutyTimerLabel: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.50)',
    fontWeight: '500',
  },
  dutyTimerVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  dutyToggleActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  dutyLogoutActionBtn: {
    backgroundColor: '#E11D48',
  },
  dutyLoginActionBtn: {
    backgroundColor: '#059669',
  },
  dutyToggleActionBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  supervisorDutyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dutyBadgeModal: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dutyBadgeActive: {
    backgroundColor: 'rgba(220, 252, 231, 0.85)',
  },
  dutyBadgeInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
  },
  dutyBadgeModalText: {
    fontSize: 10,
    fontWeight: '700',
  },
  dutyBadgeActiveText: {
    color: '#059669',
  },
  dutyBadgeInactiveText: {
    color: 'rgba(0, 0, 0, 0.50)',
  },
  modalShiftDurationCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 10,
    padding: 8,
    marginTop: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
  },
  modalShiftDurationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalShiftDurationLabel: {
    fontSize: 11,
    color: 'rgba(0, 0, 0, 0.75)',
    fontWeight: '600',
  },
  modalShiftDurationVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  modalShiftStartTimeNote: {
    fontSize: 10,
    color: 'rgba(0, 0, 0, 0.50)',
    marginTop: 2,
  },
  modalDutyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 8,
    gap: 6,
  },
  modalDutyLogoutBtn: {
    backgroundColor: '#E11D48',
  },
  modalDutyLoginBtn: {
    backgroundColor: '#059669',
  },
  modalDutyBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  logoutModalCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 38 : 28,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  logoutHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    marginBottom: 16,
    alignSelf: 'center',
  },
  logoutIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(254, 226, 226, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoutModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#000000',
  },
  logoutModalSub: {
    fontSize: 12,
    color: 'rgba(0, 0, 0, 0.50)',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  logoutSummaryCard: {
    width: '100%',
    backgroundColor: 'rgba(248, 251, 255, 0.80)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    gap: 8,
    marginBottom: 18,
  },
  logoutSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logoutSummaryLabel: {
    fontSize: 12,
    color: 'rgba(0, 0, 0, 0.50)',
    fontWeight: '600',
  },
  logoutSummaryVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000',
  },
  logoutBtnGroup: {
    width: '100%',
    gap: 8,
  },
  logoutConfirmBtn: {
    backgroundColor: '#E11D48',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutConfirmBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  logoutCancelBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  logoutCancelBtnText: {
    color: 'rgba(0, 0, 0, 0.75)',
    fontSize: 13,
    fontWeight: '600',
  },
  closeSheetBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  closeSheetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(0, 0, 0, 0.75)',
  },

  sosCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderRadius: 28,
    marginHorizontal: 24,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(244, 63, 94, 0.30)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  sosTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#E11D48',
    letterSpacing: 0.5,
  },
  sosSub: {
    fontSize: 12,
    color: 'rgba(0, 0, 0, 0.50)',
    textAlign: 'center',
    marginBottom: 10,
  },
  sosBtnGroup: {
    width: '100%',
    gap: 8,
  },
  sosConfirmBtn: {
    backgroundColor: '#E11D48',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  sosConfirmBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  sosCancelBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  sosCancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(0, 0, 0, 0.50)',
  },

  /* Live DB Cascading Dropdowns & Floor/Flat Row-Column Popup */
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownMenu: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 6,
  },
  dropdownEmptyText: {
    padding: 12,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  dropdownItemActive: {
    backgroundColor: '#EFF6FF',
  },
  dropdownItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownItemTitleActive: {
    color: '#1D4ED8',
  },
  dropdownItemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  floorFlatTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  matrixTriggerIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floorFlatTriggerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  floorFlatTriggerSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  openGridBadge: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  openGridBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },

  matrixOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  matrixDialog: {
    width: '100%',
    maxWidth: 680,
    maxHeight: '88%',
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  matrixHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  matrixTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  matrixSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
    marginTop: 2,
  },
  matrixSearchRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  matrixSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    gap: 8,
  },
  matrixSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
    ...Platform.select({ web: { outlineStyle: 'none' } as any }),
  },
  matrixLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  matrixScrollContent: {
    padding: 14,
    gap: 12,
  },
  floorRowCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  floorRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  floorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  floorBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  floorUnitCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  flatColumnsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  flatGridCell: {
    width: '23%',
    minWidth: 74,
    flexGrow: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  flatGridCellOccupied: {
    borderColor: '#A7F3D0',
    backgroundColor: '#F0FDF4',
  },
  flatGridCellActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  requiredAsterisk: {
    color: '#EF4444',
    fontWeight: '800',
  },
  dropdownTriggerActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  dropdownPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '600',
  },
  floorPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 10,
  },
  floorGridCell: {
    width: '31%',
    minWidth: 84,
    flexGrow: 0,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  floorGridCellActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  floorGridCellTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  floorGridCellTitleActive: {
    color: '#FFFFFF',
  },
  floorGridCellSub: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  floorGridCellSubActive: {
    color: 'rgba(255,255,255,0.85)',
  },
  floorSwitchTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  floorSwitchTabActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  floorSwitchTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  floorSwitchTabTextActive: {
    color: '#FFFFFF',
  },
  flatCellTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  flatCellNumber: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  flatCellNumberActive: {
    color: '#FFFFFF',
  },
  flatCellDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  flatCellResident: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  flatCellResidentActive: {
    color: 'rgba(255, 255, 255, 0.88)',
  },
  deliveryPopupGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    padding: 16,
  },
  deliveryGridCell: {
    width: '31%',
    minWidth: 92,
    flexGrow: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 8,
  },
  deliveryGridCellActive: {
    borderWidth: 2.2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  deliveryGridCellText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
