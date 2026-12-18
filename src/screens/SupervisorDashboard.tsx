import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  SafeAreaView, 
  TouchableOpacity, 
  Alert, 
  Image, 
  TextInput, 
  useWindowDimensions, 
  Platform 
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, residentGlassWeb } from '../theme/colors';
import { Card } from '../components/Card';
import { SecuritySidebar, SecuritySidebarNavItem } from '../components/SecuritySidebar';
import { SecurityProfileView } from '../components/SecurityProfileView';
import { SecurityEntryModal } from '../components/SecurityEntryModal';
import { SecurityVehicleModal } from '../components/SecurityVehicleModal';
import { PaginationBar } from '../components/PaginationBar';
import {
  ShimmerKpiGrid,
  ShimmerTableOrCards,
  ShimmerProfileCards,
} from '../components/ShimmerSkeleton';
import securityApi from '../services/securityApi';
import { createSecurityGateSocket } from '../services/securitySocket';
import {
  initSecurityAudioUnlock,
  playSecurityGateRing,
  getSecurityPushPermission,
  requestSecurityPushPermission,
  sendSecurityPushNotification,
  registerSecurityPushServiceWorker,
  subscribeSecurityWebPush,
} from '../utils/securityNotifications';
import { 
  Users,
  Bell, 
  Clock, 
  MapPin, 
  Phone, 
  ArrowLeft, 
  LogOut, 
  Radio, 
  Search, 
  LayoutGrid, 
  Table as TableIcon, 
  Car, 
  ShieldCheck, 
  ShieldAlert, 
  KeyRound, 
  Laptop, 
  Smartphone, 
  Eye, 
  X, 
  Activity,
  Truck,
  UserCheck,
  ChevronRight,
  LayoutDashboard,
  Ticket,
  CheckCircle2,
  User,
  Plus,
  Filter,
  ChevronDown,
  Check,
  Calendar
} from 'lucide-react-native';

interface SupervisorDashboardProps {
  navigation?: any;
}

type TabType = 'passes' | 'vehicles' | 'logins' | 'employees';
type MobilePageType = 'overview' | TabType | 'profile';

interface GatePassRecord {
  id: string;
  requestId?: string;
  passType: string;
  visitorName: string;
  visitorPhone: string;
  purpose: string;
  destination: string;
  gate: string;
  vehicleNumber: string;
  issuedBySource: 'Security Guard' | 'Security Supervisor' | 'Resident' | 'RWA' | 'Agency / Tech';
  issuedByName: string;
  allowedByName: string;
  exitedByName: string;
  entryTime: string;
  exitTime: string;
  createdAtText: string;
  dateKey: string;
  dateLabel: string;
  status: 'pending' | 'active' | 'inside' | 'exited' | 'rejected' | 'expired';
  statusLabel: string;
}

// --- DATA STRUCTURES ---

interface LoginRecord {
  id: string;
  guardName: string;
  staffId: string;
  role: string;
  postName: string;
  loginTime: string;
  sessionDuration: string;
  status: 'active' | 'break' | 'logged_out';
  device: string;
  deviceType: 'tablet' | 'desktop' | 'mobile';
  ipAddress: string;
  battery: string;
  phone: string;
  radioChannel: string;
  lastActivity: string;
}

interface VehicleRecord {
  id: string;
  plateNumber: string;
  vehicleType: string;
  category: 'Resident' | 'Visitor' | 'Delivery' | 'Cab' | 'Commercial' | 'Staff';
  driverOrResident: string;
  unitOrDestination: string;
  entryGate: string;
  exitGate: string;
  entryTime: string;
  exitTime: string;
  durationInside: string;
  parkingSlot: string;
  status: 'inside' | 'overstay' | 'exited';
  passNumber: string;
  guardOnDuty: string;
  issuedByDisplay?: string;
  allowedByDisplay?: string;
  phone: string;
  actionPassId?: string;
}

interface EmployeeRecord {
  id: string;
  name: string;
  staffId: string;
  role: string;
  assignedZone: string;
  phone: string;
  shift: string;
  radioChannel: string;
  status: 'on_duty' | 'patrolling' | 'break' | 'off_duty';
  attendance: string;
  bodyCam: string;
  emergencyContact: string;
}

// Live datasets hydrated from SQL SecurityOps & Property/Vehicles + Mongo GatePasses
const LOGIN_RECORDS: LoginRecord[] = [];
const VEHICLE_RECORDS: VehicleRecord[] = [];
const EMPLOYEE_RECORDS: EmployeeRecord[] = [];

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const isSmallPhone = width < 380;
  const isDesktop = width >= 768;
  const isWide = width >= 1150;
  const sidebarWidth = width >= 1024 ? 264 : 238;
  const [storedUser, setStoredUser] = useState<Record<string, unknown> | null>(() => securityApi.getStoredUser());

  const [mobilePage, setMobilePage] = useState<MobilePageType>(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('bee_security_supervisor_page') : null;
      if (saved === 'passes' || saved === 'logins' || saved === 'vehicles' || saved === 'employees' || saved === 'overview' || saved === 'profile') {
        return saved;
      }
    } catch { /* ignore */ }
    return 'overview';
  });
  const [activeTab, setActiveTab] = useState<TabType>('passes');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [pushPerm, setPushPerm] = useState(() => getSecurityPushPermission());
  const [supPassAlert, setSupPassAlert] = useState<GatePassRecord | null>(null);
  const seenSupApprovedRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    initSecurityAudioUnlock();
    registerSecurityPushServiceWorker();
    const token = securityApi.getAccessToken();
    const userObj = securityApi.getStoredUser();
    if (token) {
      subscribeSecurityWebPush({
        restBase: securityApi.REST_API_BASE,
        token,
        propertyId: String(userObj?.propertyId || ''),
      });
    }
  }, []);

  const handleEnableSupPushAlerts = async () => {
    const userObj = securityApi.getStoredUser();
    const res = await requestSecurityPushPermission({
      restBase: securityApi.REST_API_BASE,
      token: securityApi.getAccessToken(),
      propertyId: String(userObj?.propertyId || ''),
    });
    setPushPerm(res);
    if (res === 'granted') {
      Alert.alert('Push & Ring Enabled', 'Supervisor notifications and gate approval rings are active (even in background).');
    } else if (res === 'denied') {
      Alert.alert('Notifications Blocked', 'Please allow notifications in your browser site settings.');
    } else {
      playSecurityGateRing('approved');
    }
  };

  const detectSupervisorPassAlerts = (mapped: GatePassRecord[]) => {
    const readyToAllow = mapped.filter(
      (gp) =>
        gp.status === 'active' &&
        !gp.id.startsWith('GP-') &&
        (gp.issuedBySource === 'Resident' || gp.issuedBySource === 'RWA')
    );
    if (seenSupApprovedRef.current === null) {
      seenSupApprovedRef.current = new Set(readyToAllow.map((gp) => gp.id));
      return;
    }
    let freshPass: GatePassRecord | null = null;
    for (const gp of readyToAllow) {
      if (!seenSupApprovedRef.current.has(gp.id)) {
        seenSupApprovedRef.current.add(gp.id);
        freshPass = gp;
      }
    }
    if (freshPass) {
      playSecurityGateRing('approved');
      setSupPassAlert(freshPass);
      sendSecurityPushNotification({
        title: `Gate Pass Allowed — ${freshPass.visitorName}`,
        body: `${freshPass.issuedBySource}: ${freshPass.issuedByName} • ${freshPass.destination}`,
        tag: `sup-pass-${freshPass.id}`,
        onClick: () => setMobilePage('passes'),
      });
    }
    setSupPassAlert((prev) => {
      if (!prev) return null;
      const latest = mapped.find((gp) => gp.id === prev.id);
      if (latest && latest.status !== 'active' && latest.status !== 'pending') return null;
      return prev;
    });
  };
  const [initialLoading, setInitialLoading] = useState(true);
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
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [passesPagination, setPassesPagination] = useState({ total: 0, totalPages: 1 });
  const [counts, setCounts] = useState({
    totalPasses: 0,
    openPending: 0,
    insideCount: 0,
    exitedCount: 0,
    securityIssued: 0,
    residentRwaIssued: 0,
    gateVehiclesTotal: 0,
    gateVehiclesInside: 0,
    gateVehiclesExited: 0,
    gateVehiclesOverstay: 0,
    registeredVehicles: 0,
    vehiclesInside: 0,
    vehiclesExited: 0,
    guardsOnDuty: 0,
    activeGuards: 0,
  });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 220);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [mobilePage, statusFilter, debouncedSearch, selectedDate]);

  useEffect(() => {
    securityApi.setSavedRoute('SupervisorDashboard');
    const cachedUser = securityApi.getStoredUser();
    if (cachedUser) {
      setLoadingProfile(false);
      return;
    }
    securityApi.getMe().then((me) => {
      if (me && typeof me === 'object') {
        const merged = { ...(securityApi.getStoredUser() ?? {}), ...(me as Record<string, unknown>) };
        securityApi.setStoredUser(merged);
        setStoredUser(merged);
      }
    }).catch(() => { /* ignore */ }).finally(() => {
      setLoadingProfile(false);
    });
  }, []);

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bee_security_supervisor_page', mobilePage);
      }
    } catch { /* ignore */ }
    if (mobilePage !== 'overview' && mobilePage !== 'profile') {
      setActiveTab(mobilePage);
    }
  }, [mobilePage]);

  const openSupervisorSection = (tab: TabType, filter = 'all') => {
    setActiveTab(tab);
    setStatusFilter(filter);
    setFilterDropdownOpen(false);
    setSearchQuery('');
    setCurrentPage(1);
    setMobilePage(tab);
  };

  const handleSupervisorLogout = async () => {
    await securityApi.logout();
    if (navigation?.reset) navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    else if (navigation?.navigate) navigation.navigate('Login');
  };
  const [loginRecords, setLoginRecords] = useState<LoginRecord[]>(LOGIN_RECORDS);
  const [vehicleRecords, setVehicleRecords] = useState<VehicleRecord[]>(VEHICLE_RECORDS);
  const [employeeRecords, setEmployeeRecords] = useState<EmployeeRecord[]>(EMPLOYEE_RECORDS);
  const [gatePassRecords, setGatePassRecords] = useState<GatePassRecord[]>([]);

  const getLocalYmd = (dateInput?: Date | string | null) => {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const formatDateHeading = (ymd: string) => {
    if (!ymd) return 'Recent Activity';
    const todayYmd = getLocalYmd(new Date());
    const yestDate = new Date();
    yestDate.setDate(yestDate.getDate() - 1);
    const yestYmd = getLocalYmd(yestDate);
    const [y, m, d] = ymd.split('-').map(Number);
    const pretty = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    if (ymd === todayYmd) return `Today • ${pretty}`;
    if (ymd === yestYmd) return `Yesterday • ${pretty}`;
    return pretty;
  };

  const formatShortDateAndTime = (rawDate?: string | Date | null) => {
    if (!rawDate) return '-';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return '-';
    const dt = d.toLocaleDateString([], { day: '2-digit', month: 'short' });
    const tm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${dt}, ${tm}`;
  };

  const resolveIssuedBy = (sourceAppRaw: any, roleRaw: any, actorNameRaw: any, fallbackResident?: string): { source: GatePassRecord['issuedBySource']; name: string } => {
    const src = String(sourceAppRaw || '').toUpperCase();
    const role = String(roleRaw || '').toUpperCase();
    const actor = String(actorNameRaw || '').trim();
    if (role.includes('SUPERVISOR')) {
      return { source: 'Security Supervisor', name: actor || 'Security Supervisor' };
    }
    if (src === 'SECURITY' || role.includes('SECURITY_GUARD') || role === 'GUARD') {
      return { source: 'Security Guard', name: actor || 'Gate Security Guard' };
    }
    if (src === 'RWA' || role.startsWith('RWA')) {
      return { source: 'RWA', name: actor || 'RWA Committee' };
    }
    if (src === 'AGENCY' || role.includes('AGENCY') || role.includes('TECHNICIAN')) {
      return { source: 'Agency / Tech', name: actor || 'Service Agency' };
    }
    return { source: 'Resident', name: actor || fallbackResident || 'Flat Resident' };
  };

  const mapUnifiedItemToGatePass = (entry: any, idx: number): GatePassRecord => {
    if (entry?.kind === 'PASS' && entry?.pass) {
      const p = entry.pass;
      const reqDoc = p.requestId && typeof p.requestId === 'object' ? p.requestId : null;
      const issuer = resolveIssuedBy(
        p.sourceApplication || reqDoc?.source?.application,
        p.issuedByRole || reqDoc?.requestedBy?.role,
        p.issuedByName || reqDoc?.requestedBy?.name,
        reqDoc?.residentName
      );
      const rawStatus = String(p.status || 'ACTIVE').toUpperCase();
      const hasCheckedOut = Boolean(p.checkedOutAt);
      const hasCheckedIn = Boolean(p.checkedInAt || rawStatus === 'USED');
      let normStatus: GatePassRecord['status'] = 'active';
      let statusLabel = 'READY / APPROVED';
      if (rawStatus === 'REVOKED') {
        normStatus = 'rejected';
        statusLabel = 'REVOKED';
      } else if (rawStatus === 'EXPIRED') {
        normStatus = 'expired';
        statusLabel = 'EXPIRED';
      } else if (hasCheckedOut) {
        normStatus = 'exited';
        statusLabel = 'OUTSIDE (EXITED)';
      } else if (hasCheckedIn) {
        normStatus = 'inside';
        statusLabel = 'INSIDE';
      }

      const createdRaw = p.issuedAt || p.createdAt;
      const dKey = getLocalYmd(createdRaw);
      return {
        id: String(p.publicId || p._id || `GP-${idx + 1}`),
        requestId: reqDoc?.publicId ? String(reqDoc.publicId) : undefined,
        passType: String(p.passType || 'GUEST'),
        visitorName: p.visitor?.name || 'Visitor',
        visitorPhone: p.visitor?.phoneSnapshot || reqDoc?.visitor?.phone || '',
        purpose: p.visitor?.purpose || p.visitor?.organization || 'Gate Visit',
        destination: `${p.apartmentName ? p.apartmentName + ' • ' : ''}Flat ${p.flatNumber || 'Gate'}`,
        gate: p.accessGate || 'Main Gate',
        vehicleNumber: p.visitor?.vehicleNumber || '',
        issuedBySource: issuer.source,
        issuedByName: issuer.name,
        allowedByName: p.checkedInByName || (hasCheckedIn ? 'Gate Staff' : 'Pending'),
        exitedByName: p.checkedOutByName || (hasCheckedOut ? 'Gate Staff' : '-'),
        entryTime: p.checkedInAt ? new Date(p.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-',
        exitTime: p.checkedOutAt ? new Date(p.checkedOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (hasCheckedIn ? 'Still Inside' : '-'),
        createdAtText: formatShortDateAndTime(createdRaw),
        dateKey: dKey,
        dateLabel: formatDateHeading(dKey),
        status: normStatus,
        statusLabel,
      };
    }

    const ar = entry?.request || entry || {};
    const issuer = resolveIssuedBy(
      ar.source?.application || 'SECURITY',
      ar.requestedBy?.role || 'SECURITY_GUARD',
      ar.requestedBy?.name,
      ar.residentName
    );
    const rawStatus = String(ar.status || 'PENDING_APPROVAL').toUpperCase();
    let normStatus: GatePassRecord['status'] = 'pending';
    let statusLabel = 'PENDING APPROVAL';
    if (rawStatus === 'REJECTED') {
      normStatus = 'rejected';
      statusLabel = 'DENIED';
    } else if (rawStatus === 'EXPIRED') {
      normStatus = 'expired';
      statusLabel = 'EXPIRED';
    } else if (rawStatus === 'APPROVED' || rawStatus === 'ISSUED') {
      normStatus = 'active';
      statusLabel = 'APPROVED';
    }

    const arCreatedRaw = ar.createdAt;
    const arDateKey = getLocalYmd(arCreatedRaw);
    return {
      id: String(ar.publicId || ar._id || `GPR-${idx + 1}`),
      requestId: ar.publicId ? String(ar.publicId) : undefined,
      passType: String(ar.visitor?.category || ar.requestType || 'SECURITY_ARRIVAL'),
      visitorName: ar.visitor?.name || 'Visitor',
      visitorPhone: ar.visitor?.phone || '',
      purpose: ar.visitor?.purpose || ar.visitor?.organization || 'Gate Arrival',
      destination: `${ar.apartmentName ? ar.apartmentName + ' • ' : ''}${ar.blockName ? ar.blockName + ' • ' : ''}Flat ${ar.flatNumber || 'Gate'}`,
      gate: ar.accessGate || 'Main Gate',
      vehicleNumber: ar.visitor?.vehicleNumber || '',
      issuedBySource: issuer.source,
      issuedByName: issuer.name,
      allowedByName: normStatus === 'active' ? (ar.residentName || 'Resident Approved') : 'Waiting',
      exitedByName: '-',
      entryTime: '-',
      exitTime: '-',
      createdAtText: formatShortDateAndTime(arCreatedRaw),
      dateKey: arDateKey,
      dateLabel: formatDateHeading(arDateKey),
      status: normStatus,
      statusLabel,
    };
  };

  const countsLoadedRef = useRef(false);
  const pageFetchInFlightRef = useRef(false);

  // Dedicated Count API call (separate from list/table APIs)
  const loadCounts = async () => {
    countsLoadedRef.current = true;
    try {
      const [restCounts, sqlCounts] = await Promise.all([
        securityApi.getSecurityCounts().catch(() => ({} as Record<string, number>)),
        securityApi.getSqlSecurityCounts().catch(() => ({} as Record<string, number>))
      ]);
      setCounts({
        totalPasses: Number(restCounts.totalPasses || 0),
        openPending: Number(restCounts.openPending || 0),
        insideCount: Number(restCounts.insideCount || 0),
        exitedCount: Number(restCounts.exitedCount || 0),
        securityIssued: Number(restCounts.securityIssued || 0),
        residentRwaIssued: Number(restCounts.residentRwaIssued || 0),
        gateVehiclesTotal: Number(restCounts.gateVehiclesTotal || 0),
        gateVehiclesInside: Number(restCounts.gateVehiclesInside || 0),
        gateVehiclesExited: Number(restCounts.gateVehiclesExited || 0),
        gateVehiclesOverstay: Number(restCounts.gateVehiclesOverstay || 0),
        registeredVehicles: Number(sqlCounts.registeredVehicles || 0),
        vehiclesInside: Number(sqlCounts.vehiclesInside || 0),
        vehiclesExited: Number(sqlCounts.vehiclesExited || 0),
        guardsOnDuty: Number(sqlCounts.guardsOnDuty || 0),
        activeGuards: Number(sqlCounts.activeGuards || 0),
      });
    } catch {
      // ignore count fetch failures
    }
  };

  // Fetch ONLY the APIs needed for the currently visible page
  const loadActivePageData = async (showShimmer = false, refreshCounts = false) => {
    if (!showShimmer && pageFetchInFlightRef.current) return;
    if (mobilePage === 'profile') {
      setInitialLoading(false);
      return;
    }
    pageFetchInFlightRef.current = true;
    if (showShimmer) setInitialLoading(true);
    try {
      if (refreshCounts) {
        await loadCounts();
      }

      if (mobilePage === 'overview') {
        if (isDesktop) {
          const res = await securityApi.getUnifiedSecurityPasses({ page: '1', limit: '5' }).catch(() => ({
            items: [],
            pagination: { total: 0, totalPages: 1 }
          }));
          const mapped = (res.items || []).map(mapUnifiedItemToGatePass);
          detectSupervisorPassAlerts(mapped);
          setGatePassRecords(mapped);
        }
        return;
      }

      if (mobilePage === 'passes') {
        const res = await securityApi.getUnifiedSecurityPasses({
          page: String(currentPage),
          limit: String(PAGE_SIZE),
          filter: statusFilter,
          search: debouncedSearch,
          ...(selectedDate
            ? {
                date: selectedDate,
                tzOffsetMinutes: String(new Date().getTimezoneOffset()),
              }
            : {}),
        });
        const mapped = (res.items || []).map(mapUnifiedItemToGatePass);
        detectSupervisorPassAlerts(mapped);
        setGatePassRecords(mapped);
        setPassesPagination({
          total: Number(res.pagination?.total || 0),
          totalPages: Math.max(1, Number(res.pagination?.totalPages || 1)),
        });
        return;
      }

      if (mobilePage === 'vehicles') {
        const [vehicles, gateVehicleRes] = await Promise.all([
          securityApi.getVehicles().catch(() => []),
          securityApi.getUnifiedSecurityPasses({
            hasVehicle: 'true',
            page: '1',
            limit: '100',
            ...(selectedDate
              ? {
                  date: selectedDate,
                  tzOffsetMinutes: String(new Date().getTimezoneOffset()),
                }
              : {}),
          }).catch(() => ({
            items: [],
            pagination: { total: 0, totalPages: 1 }
          }))
        ]);

        const mappedVehicles: VehicleRecord[] = [];
        // Gate pass vehicles already sorted newest-first at top
        (gateVehicleRes.items || [])
          .map(mapUnifiedItemToGatePass)
          .filter((gp) => Boolean(gp.vehicleNumber))
          .forEach((gp, idx) => {
            const vehStatus: VehicleRecord['status'] =
              gp.status === 'exited' ? 'exited' : gp.status === 'expired' ? 'overstay' : 'inside';
            mappedVehicles.push({
              id: `GP-VEH-${gp.id}-${idx}`,
              plateNumber: gp.vehicleNumber,
              vehicleType: gp.passType === 'DELIVERY' ? 'Delivery Vehicle' : 'Visitor / Gate Vehicle',
              category: gp.passType === 'DELIVERY' ? 'Delivery' : 'Visitor',
              driverOrResident: gp.visitorName,
              unitOrDestination: gp.destination,
              entryGate: gp.gate,
              exitGate: gp.status === 'exited' ? gp.gate : '-',
              entryTime: gp.entryTime !== '-' ? gp.entryTime : gp.createdAtText,
              exitTime: gp.status === 'exited' ? `Exited (${gp.exitTime})` : gp.status === 'inside' ? 'Inside Now' : gp.statusLabel,
              durationInside: gp.status === 'inside' ? 'Currently Inside' : gp.status === 'exited' ? 'Outside (Exited)' : gp.statusLabel,
              parkingSlot: 'Visitor Bay',
              status: vehStatus,
              passNumber: gp.id,
              guardOnDuty: gp.issuedByName,
              issuedByDisplay: `${gp.issuedBySource}: ${gp.issuedByName}`,
              allowedByDisplay: gp.allowedByName,
              phone: gp.visitorPhone,
              actionPassId: gp.id,
            });
          });

        if (Array.isArray(vehicles)) {
          const sortedSql = [...(vehicles as any[])].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
          sortedSql.forEach((v, idx) => {
            mappedVehicles.push({
              id: `SQL-VEH-${v.id || idx + 1}`,
              plateNumber: v.vehicleNumber || v.plateNumber || 'N/A',
              vehicleType: `${v.makeModel || v.vehicleType || 'Vehicle'} (${v.color || 'Std'})`,
              category: 'Resident',
              driverOrResident: v.ownerName || 'Resident',
              unitOrDestination: `${v.propertyName || 'Property'} - ${v.flatNumber || ''}`,
              entryGate: 'Gate 1 (Main)',
              exitGate: '-',
              entryTime: 'Registered',
              exitTime: v.isActive ? 'Inside (Permit)' : 'Outside / Inactive',
              durationInside: 'SQL Resident Sticker',
              parkingSlot: v.parkingSlot || 'Assigned Bay',
              status: v.isActive ? 'inside' : 'exited',
              passNumber: v.stickerNumber || `RES-${idx + 1}`,
              guardOnDuty: 'Resident SQL',
              issuedByDisplay: `Resident: ${v.ownerName || 'Flat Owner'}`,
              allowedByDisplay: 'Permanent Resident Permit',
              phone: ''
            });
          });
        }
        setVehicleRecords(mappedVehicles);
        return;
      }

      if (mobilePage === 'employees' || mobilePage === 'logins') {
        const deployments = await securityApi.getSecurityDeployments().catch(() => []);
        const derivedLogins: LoginRecord[] = [];
        const derivedEmployees: EmployeeRecord[] = [];
        if (Array.isArray(deployments)) {
          const newestFirst = [...(deployments as any[])].reverse();
          newestFirst.forEach((dep, dIdx) => {
            const rawAssigned = Array.isArray(dep.assignedPersonnel) ? dep.assignedPersonnel : [];
            const rawNames = Array.isArray(dep.personnelNames) ? dep.personnelNames : [];
            const personnel =
              rawAssigned.length > 0
                ? rawAssigned
                : rawNames.map((nm: string, idx: number) => ({
                    id: `${dep.id || dIdx}-${idx}`,
                    name: nm,
                    role: 'Gate Security Guard',
                  }));
            const propLabel = dep.apartmentName || dep.propertyName || dep.gateName || 'Main Gate';
            if (personnel.length === 0) {
              derivedLogins.push({
                id: String(dep.id || `DEP-${dIdx + 1}`),
                guardName: dep.supervisorName || dep.agencyName || `Guard Lead #${dIdx + 1}`,
                staffId: `SEC-${100 + dIdx}`,
                role: 'Site Security Lead',
                postName: propLabel,
                loginTime: '06:00 AM',
                sessionDuration: 'Active',
                status: 'active',
                device: 'Gate Terminal',
                deviceType: 'tablet',
                ipAddress: 'SQL Live',
                battery: '100%',
                phone: dep.contactPhone || '',
                radioChannel: `CH-0${(dIdx % 5) + 1}`,
                lastActivity: 'Synced'
              });
            }
            personnel.forEach((p: any, pIdx: number) => {
              const id = String(p.id || `${dIdx}-${pIdx}`);
              derivedLogins.push({
                id: `LOG-${id}`,
                guardName: p.name || p.fullName || 'Security Officer',
                staffId: p.code || `SEC-${100 + dIdx * 10 + pIdx}`,
                role: p.role || 'Gate Marshal',
                postName: `${propLabel} (${dep.shift || 'Day Shift'})`,
                loginTime: '06:00 AM',
                sessionDuration: 'Live Shift',
                status: 'active',
                device: 'Gate Terminal',
                deviceType: 'tablet',
                ipAddress: 'SQL Live',
                battery: '95%',
                phone: p.phone || '',
                radioChannel: `CH-0${(pIdx % 5) + 1}`,
                lastActivity: 'Online'
              });
              derivedEmployees.push({
                id: `EMP-${id}`,
                name: p.name || p.fullName || 'Security Officer',
                staffId: p.code || `SEC-${100 + dIdx * 10 + pIdx}`,
                role: p.role || 'Gate Marshal',
                assignedZone: `${propLabel}${dep.blockName ? ' • ' + dep.blockName : ''}`,
                phone: p.phone || '',
                shift: dep.shift || 'Morning Shift',
                radioChannel: `CH-0${(pIdx % 5) + 1}`,
                status: 'on_duty',
                attendance: 'Active Deployment',
                bodyCam: 'Synced',
                emergencyContact: dep.contactPhone || ''
              });
            });
          });
        }
        setLoginRecords(derivedLogins);
        setEmployeeRecords(derivedEmployees);
      }
    } catch {
      // ignore fetch failures
    } finally {
      pageFetchInFlightRef.current = false;
      setInitialLoading(false);
    }
  };

  const latestSupSyncRef = useRef({
    loadActivePageData,
    detectSupervisorPassAlerts,
    mapUnifiedItemToGatePass,
  });
  latestSupSyncRef.current = {
    loadActivePageData,
    detectSupervisorPassAlerts,
    mapUnifiedItemToGatePass,
  };

  useEffect(() => {
    loadActivePageData(true, !countsLoadedRef.current || mobilePage === 'overview');
  }, [mobilePage, currentPage, statusFilter, debouncedSearch, selectedDate, isDesktop]);

  // Real-time Socket.IO listener for Supervisor passes & counts (replaces 10s polling)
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

    const handleConnect = () => {
      if (hasConnectedOnce && wasDisconnected) {
        latestSupSyncRef.current.loadActivePageData(false, true);
      }
      hasConnectedOnce = true;
      wasDisconnected = false;
    };

    const handleDisconnect = () => {
      wasDisconnected = true;
    };

    const handleRealtimeEvent = (payload: any = {}) => {
      const ctx = latestSupSyncRef.current;
      if (payload.event === 'gatePassApproved' && (payload.issuedPass || payload.request)) {
        const mapped = ctx.mapUnifiedItemToGatePass(
          {
            kind: payload.issuedPass ? 'pass' : 'request',
            pass: payload.issuedPass || null,
            request: payload.request || null,
          },
          0
        );
        ctx.detectSupervisorPassAlerts([mapped]);
      }
      ctx.loadActivePageData(false, true);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('gatePassApproved', handleRealtimeEvent);
    socket.on('gatePassRejected', handleRealtimeEvent);
    socket.on('securityGatePassCreated', handleRealtimeEvent);
    socket.on('gatePassCheckedIn', handleRealtimeEvent);
    socket.on('gatePassCheckedOut', handleRealtimeEvent);

    return () => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('gatePassApproved', handleRealtimeEvent);
      socket.off('gatePassRejected', handleRealtimeEvent);
      socket.off('securityGatePassCreated', handleRealtimeEvent);
      socket.off('gatePassCheckedIn', handleRealtimeEvent);
      socket.off('gatePassCheckedOut', handleRealtimeEvent);
      socket.disconnect();
    };
  }, []);

  const handleSupervisorAllowPass = async (passId: string) => {
    setActionBusyId(passId);
    try {
      await securityApi.checkInVisitor(passId, { gateId: 'Main Gate', remarks: 'Allowed by Security Supervisor' });
      await loadActivePageData(false, true);
      Alert.alert('Entry Permitted', `Pass ${passId} allowed inside successfully.`);
    } catch (err: any) {
      Alert.alert('Allow Failed', err?.message || 'Unable to allow entry for this pass.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSupervisorMarkOut = async (passId: string) => {
    setActionBusyId(passId);
    try {
      await securityApi.checkOutVisitor(passId, { gateId: 'Main Gate', remarks: 'Checked out by Security Supervisor' });
      await loadActivePageData(false, true);
      Alert.alert('Checked Out', `Pass ${passId} marked outside/exited.`);
    } catch (err: any) {
      Alert.alert('Mark Out Failed', err?.message || 'Unable to record departure.');
    } finally {
      setActionBusyId(null);
    }
  };

  // Quick Action Alerts
  const handleCall = (name: string, phone: string) => {
    Alert.alert('Phone Call', `Dialing ${name} (${phone})...`);
  };

  const handleRadioPing = (name: string, channel: string) => {
    Alert.alert('Radio Intercom Call', `Broadcasting to ${name} on Radio ${channel}...`);
  };

  const handleViewDetails = (title: string, details: string) => {
    Alert.alert(title, details);
  };

  const filteredPasses = useMemo(() => {
    return gatePassRecords.filter((item) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.visitorName.toLowerCase().includes(q) ||
        item.destination.toLowerCase().includes(q) ||
        item.issuedByName.toLowerCase().includes(q) ||
        item.issuedBySource.toLowerCase().includes(q) ||
        item.vehicleNumber.toLowerCase().includes(q);
      const matchesFilter =
        statusFilter === 'all' ||
        (statusFilter === 'open' && (item.status === 'pending' || item.status === 'active')) ||
        (statusFilter === 'inside' && item.status === 'inside') ||
        (statusFilter === 'exited' && item.status === 'exited') ||
        (statusFilter === 'security' && (item.issuedBySource === 'Security Guard' || item.issuedBySource === 'Security Supervisor')) ||
        (statusFilter === 'resident_rwa' && (item.issuedBySource === 'Resident' || item.issuedBySource === 'RWA' || item.issuedBySource === 'Agency / Tech'));
      return matchesSearch && matchesFilter;
    });
  }, [gatePassRecords, searchQuery, statusFilter]);

  // Filtered Datasets
  const filteredLogins = useMemo(() => {
    return loginRecords.filter(item => {
      const matchesSearch = 
        item.guardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.staffId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.postName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.device.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.ipAddress.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesFilter = 
        statusFilter === 'all' || 
        (statusFilter === 'active' && item.status === 'active') ||
        (statusFilter === 'break' && item.status === 'break') ||
        (statusFilter === 'logged_out' && item.status === 'logged_out');

      return matchesSearch && matchesFilter;
    });
  }, [loginRecords, searchQuery, statusFilter]);

  const filteredVehicles = useMemo(() => {
    return vehicleRecords.filter(item => {
      const matchesSearch = 
        item.plateNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.driverOrResident.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.unitOrDestination.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.entryGate.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.passNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFilter = 
        statusFilter === 'all' ||
        (statusFilter === 'inside' && item.status === 'inside') ||
        (statusFilter === 'overstay' && item.status === 'overstay') ||
        (statusFilter === 'exited' && item.status === 'exited');

      return matchesSearch && matchesFilter;
    });
  }, [vehicleRecords, searchQuery, statusFilter]);

  const filteredEmployees = useMemo(() => {
    return employeeRecords.filter(item => {
      const matchesSearch = 
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.staffId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.assignedZone.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.radioChannel.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFilter = 
        statusFilter === 'all' ||
        (statusFilter === 'on_duty' && item.status === 'on_duty') ||
        (statusFilter === 'patrolling' && item.status === 'patrolling') ||
        (statusFilter === 'break' && item.status === 'break');

      return matchesSearch && matchesFilter;
    });
  }, [employeeRecords, searchQuery, statusFilter]);

  const renderNoDataState = (IconComp: React.ComponentType<{ size?: number; color?: string }>) => (
    <Card style={styles.emptyStateCard}>
      <View style={styles.emptyIconCircle}>
        <IconComp size={26} color={colors.electricBlue} />
      </View>
      <Text style={styles.emptyStateTitle}>No data available</Text>
      <Text style={styles.emptyStateSub}>
        {searchQuery.trim() || statusFilter !== 'all'
          ? 'Try clearing search or changing the filter.'
          : 'Records will appear here once created.'}
      </Text>
    </Card>
  );

  // Status Styling Helpers
  const renderStatusBadge = (status: string, label?: string) => {
    let bg = colors.successBg;
    let text = colors.success;
    let displayText = label || status.toUpperCase();

    if (status === 'overstay' || status === 'danger') {
      bg = colors.dangerBg;
      text = colors.danger;
      displayText = label || 'OVERSTAY ⚠️';
    } else if (status === 'break' || status === 'patrolling' || status === 'warning') {
      bg = colors.warningBg;
      text = colors.warning;
      displayText = label || (status === 'break' ? 'ON BREAK' : 'PATROLLING');
    } else if (status === 'exited' || status === 'logged_out' || status === 'off_duty') {
      bg = 'rgba(100, 116, 139, 0.12)';
      text = '#475569';
      displayText = label || (status === 'exited' ? 'EXITED' : 'OFFLINE');
    }

    return (
      <View style={[styles.statusBadge, { backgroundColor: bg }]}>
        <Text style={[styles.statusBadgeText, { color: text }]}>{displayText}</Text>
      </View>
    );
  };

  const totalVehiclesCombined = counts.registeredVehicles + counts.gateVehiclesTotal;
  const totalVehiclesInside = counts.vehiclesInside + counts.gateVehiclesInside;
  const totalVehiclesExited = counts.vehiclesExited + counts.gateVehiclesExited;

  const pagedPasses = useMemo(() => gatePassRecords.slice(0, PAGE_SIZE), [gatePassRecords]);
  const pagedVehicles = useMemo(
    () => filteredVehicles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredVehicles, currentPage]
  );
  const pagedLogins = useMemo(
    () => filteredLogins.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredLogins, currentPage]
  );
  const pagedEmployees = useMemo(
    () => filteredEmployees.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredEmployees, currentPage]
  );

  const activeTotalForPagination =
    activeTab === 'passes'
      ? passesPagination.total
      : activeTab === 'vehicles'
        ? filteredVehicles.length
        : activeTab === 'logins'
          ? filteredLogins.length
          : filteredEmployees.length;

  const activeTotalPages =
    activeTab === 'passes'
      ? passesPagination.totalPages
      : Math.max(1, Math.ceil(activeTotalForPagination / PAGE_SIZE));

  const sidebarNavItems: SecuritySidebarNavItem[] = [
    {
      key: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      active: mobilePage === 'overview',
      onPress: () => {
        setMobilePage('overview');
        setSearchQuery('');
        setStatusFilter('all');
        setCurrentPage(1);
      },
    },
    {
      key: 'passes',
      label: 'Visitors & Passes',
      icon: Ticket,
      active: mobilePage === 'passes',
      badge: counts.totalPasses,
      onPress: () => openSupervisorSection('passes', 'all'),
    },
    {
      key: 'vehicles',
      label: 'Vehicles',
      icon: Car,
      active: mobilePage === 'vehicles',
      badge: totalVehiclesCombined,
      onPress: () => openSupervisorSection('vehicles', 'all'),
    },
    {
      key: 'employees',
      label: 'Guards - On Duty',
      icon: Users,
      active: mobilePage === 'employees',
      badge: counts.guardsOnDuty,
      onPress: () => openSupervisorSection('employees', 'all'),
    },
    {
      key: 'logins',
      label: 'Active Guards',
      icon: KeyRound,
      active: mobilePage === 'logins',
      badge: counts.activeGuards,
      onPress: () => openSupervisorSection('logins', 'all'),
    },
    {
      key: 'profile',
      label: 'My Profile',
      icon: User,
      active: mobilePage === 'profile',
      onPress: () => setMobilePage('profile'),
    },
  ];

  const activeFilterOptions = useMemo(() => {
    const base = [{ key: 'all', label: 'All' }];
    if (activeTab === 'passes') {
      return [
        ...base,
        { key: 'open', label: `Open / Pending (${counts.openPending})` },
        { key: 'inside', label: `Inside (${counts.insideCount})` },
        { key: 'exited', label: `Exited (${counts.exitedCount})` },
        { key: 'security', label: `Security Guard (${counts.securityIssued})` },
        { key: 'resident_rwa', label: `Resident / RWA (${counts.residentRwaIssued})` },
      ];
    }
    if (activeTab === 'logins') {
      return [
        ...base,
        { key: 'active', label: `Active Now (${counts.activeGuards})` },
        { key: 'break', label: `On Break (0)` },
      ];
    }
    if (activeTab === 'vehicles') {
      return [
        ...base,
        { key: 'inside', label: `Inside (${totalVehiclesInside})` },
        { key: 'overstay', label: `Overstay (${counts.gateVehiclesOverstay})` },
        { key: 'exited', label: `Exited (${totalVehiclesExited})` },
      ];
    }
    return [
      ...base,
      { key: 'on_duty', label: `On Duty (${counts.guardsOnDuty})` },
      { key: 'patrolling', label: `Patrolling (0)` },
      { key: 'break', label: `On Break (0)` },
    ];
  }, [activeTab, counts, totalVehiclesInside, totalVehiclesExited]);

  const selectedFilterLabel =
    activeFilterOptions.find((opt) => opt.key === statusFilter)?.label || 'All';

  const activePageMeta =
    mobilePage === 'passes'
      ? { title: 'Visitors Gate Passes', sub: '', count: counts.totalPasses }
      : mobilePage === 'vehicles'
        ? { title: 'Vehicles List', sub: '', count: totalVehiclesCombined }
        : mobilePage === 'employees'
          ? { title: 'On Duty Guards', sub: '', count: counts.guardsOnDuty }
          : { title: 'Active Guards', sub: '', count: counts.activeGuards };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={gradients.lightBackground}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient Glassmorphism Refraction Orbs (Matched to Resident Portal) */}
      <View style={styles.ambientOrbTopLeft} pointerEvents="none" />
      <View style={styles.ambientOrbRight} pointerEvents="none" />
      <View style={styles.ambientOrbBottom} pointerEvents="none" />

      {/* Resident-style Floating Glass Sidebar on Laptop / Desktop */}
      {isDesktop && (
        <SecuritySidebar
          width={sidebarWidth}
          items={sidebarNavItems}
          contextTitle="Supervisor Console"
          contextSubtitle="Live Gate & Patrol Ops"
          userName={String(storedUser?.name || storedUser?.fullName || 'Security Supervisor')}
          userRoleLabel="SUPERVISOR"
          onUserPress={() => setMobilePage('profile')}
          onLogout={handleSupervisorLogout}
        />
      )}

      <View style={[styles.mainShell, isDesktop && { paddingLeft: sidebarWidth + 16 }]}>
      {/* Floating Frosted Glass Pill Header (Matched to Resident Portal) */}
      <View style={[styles.topHeader, isDesktop && styles.topHeaderDesktop]}>
        <View style={styles.headerLeft}>
          <View style={styles.logoBadge}>
            <Image 
              source={require('../assets/logo.jpg')} 
              style={styles.logoImage} 
              resizeMode="cover" 
            />
          </View>
          <View style={styles.headerTitleGroup}>
            <Text style={styles.brandTitle} numberOfLines={1}>Bee Property</Text>
            <Text style={styles.subDutyText} numberOfLines={1}>SECURITY PORTAL</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={handleEnableSupPushAlerts}
            style={[
              styles.exitBtn,
              pushPerm === 'granted' && { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.45)' }
            ]}
            activeOpacity={0.8}
            accessibilityLabel="Enable Push Notifications & Gate Ring"
          >
            <Bell size={16} color={pushPerm === 'granted' ? '#059669' : colors.electricBlue} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMobilePage(mobilePage === 'profile' ? 'overview' : 'profile')}
            style={[
              styles.exitBtn,
              mobilePage === 'profile' && { backgroundColor: colors.electricBlue, borderColor: colors.electricBlue }
            ]}
            activeOpacity={0.8}
            accessibilityLabel="My Profile"
          >
            <User size={16} color={mobilePage === 'profile' ? colors.white : colors.primaryNavy} />
          </TouchableOpacity>
        </View>
      </View>

      {mobilePage === 'profile' ? (
        loadingProfile ? (
          <ShimmerProfileCards isDesktop={isDesktop} />
        ) : (
        <SecurityProfileView
          user={storedUser}
          roleLabel="SECURITY SUPERVISOR"
          isDesktop={isDesktop}
          onProfileSaved={(updated) => setStoredUser(updated)}
          onLogout={handleSupervisorLogout}
        />
        )
      ) : (
      <ScrollView 
        contentContainerStyle={[
          styles.scrollContent,
          !isDesktop && styles.scrollContentMobileWithDock,
          isDesktop && styles.scrollContentDesktop
        ]} 
        showsVerticalScrollIndicator={false}
      >
        
        {/* Mobile Sub-Page Top Bar when viewing Logins / Vehicles / Staff page */}
        {!isDesktop && mobilePage !== 'overview' && (
          <View style={styles.mobileSubHeader}>
            <TouchableOpacity
              style={styles.mobileBackBtn}
              onPress={() => {
                setMobilePage('overview');
                setSearchQuery('');
                setStatusFilter('all');
              }}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={colors.primaryNavy} />
              <Text style={styles.mobileBackBtnText}>Overview</Text>
            </TouchableOpacity>
            <View style={styles.mobileSubTitleWrap}>
              <Text style={styles.mobileSubTitle} numberOfLines={1}>
                {mobilePage === 'passes'
                  ? 'Visitors & Gate Passes'
                  : mobilePage === 'logins'
                    ? 'Active Guards'
                    : mobilePage === 'vehicles'
                      ? 'Vehicles Inside & Out'
                      : 'Guards - On Duty'}
              </Text>
              <View style={[styles.countBadge, styles.activeCountBadge]}>
                <Text style={[styles.countBadgeText, styles.activeCountBadgeText]}>
                  {mobilePage === 'passes'
                    ? counts.totalPasses
                    : mobilePage === 'logins'
                      ? counts.activeGuards
                      : mobilePage === 'vehicles'
                        ? totalVehiclesCombined
                        : counts.guardsOnDuty}
                </Text>
              </View>
              {mobilePage === 'passes' && (
                <TouchableOpacity
                  style={styles.pageAddBtn}
                  onPress={() => setEntryModalOpen(true)}
                  activeOpacity={0.85}
                >
                  <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                  <Text style={styles.pageAddBtnText}>Add</Text>
                </TouchableOpacity>
              )}
              {mobilePage === 'vehicles' && (
                <TouchableOpacity
                  style={[styles.pageAddBtn, { backgroundColor: '#059669' }]}
                  onPress={() => setVehicleModalOpen(true)}
                  activeOpacity={0.85}
                >
                  <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                  <Text style={styles.pageAddBtnText}>Vehicle</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Overview Page: Top Glass KPI Cards (Same Overview Page on Mobile & Laptop) */}
        {mobilePage === 'overview' && (
          initialLoading ? (
            <ShimmerKpiGrid isDesktop={isDesktop} />
          ) : (
          <View style={styles.metricsGrid}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => openSupervisorSection('passes', 'all')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <View style={[styles.glassKpiCard, styles.glassKpiCardBlue]}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(37, 99, 235, 0.14)' }]}>
                    <Ticket size={18} color={colors.electricBlue} />
                  </View>
                  <View style={styles.glassNavPill}>
                    <ChevronRight size={14} color={colors.electricBlue} />
                  </View>
                </View>
                <Text style={styles.glassKpiNumber}>{counts.totalPasses}</Text>
                <Text style={styles.glassKpiTitle}>Visitors Count</Text>
                <Text style={styles.glassKpiSub} numberOfLines={1}>
                  Inside: {counts.insideCount} • Open: {counts.openPending}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => openSupervisorSection('vehicles', 'all')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <View style={[styles.glassKpiCard, styles.glassKpiCardBlue]}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                    <Car size={18} color={colors.success} />
                  </View>
                  <View style={[styles.glassNavPill, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
                    <ChevronRight size={14} color={colors.success} />
                  </View>
                </View>
                <Text style={styles.glassKpiNumber}>{totalVehiclesCombined}</Text>
                <Text style={styles.glassKpiTitle}>Vehicle Count</Text>
                <Text style={styles.glassKpiSub} numberOfLines={1}>
                  Inside: {totalVehiclesInside} • Out: {totalVehiclesExited}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => openSupervisorSection('employees', 'on_duty')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <View style={[styles.glassKpiCard, styles.glassKpiCardBlue]}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(217, 119, 6, 0.14)' }]}>
                    <Users size={18} color={colors.warning} />
                  </View>
                  <View style={[styles.glassNavPill, { backgroundColor: 'rgba(217, 119, 6, 0.12)' }]}>
                    <ChevronRight size={14} color={colors.warning} />
                  </View>
                </View>
                <Text style={styles.glassKpiNumber}>
                  {counts.guardsOnDuty}
                </Text>
                <Text style={styles.glassKpiTitle}>Guards - On Duty</Text>
                <Text style={styles.glassKpiSub} numberOfLines={1}>
                  Total Roster: {counts.guardsOnDuty} Staff
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => openSupervisorSection('logins', 'active')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <View style={[styles.glassKpiCard, styles.glassKpiCardBlue]}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(14, 165, 233, 0.14)' }]}>
                    <KeyRound size={18} color="#0284C7" />
                  </View>
                  <View style={[styles.glassNavPill, { backgroundColor: 'rgba(14, 165, 233, 0.12)' }]}>
                    <ChevronRight size={14} color="#0284C7" />
                  </View>
                </View>
                <Text style={styles.glassKpiNumber}>{counts.activeGuards}</Text>
                <Text style={styles.glassKpiTitle}>Active Guards</Text>
                <Text style={styles.glassKpiSub} numberOfLines={1}>
                  Online Gate Terminals: {counts.activeGuards}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
          )
        )}

        {/* Laptop Overview Summary Section: Recent Gate Passes */}
        {isDesktop && mobilePage === 'overview' && (
          initialLoading ? (
            <ShimmerTableOrCards isDesktop={true} rows={3} />
          ) : (
          <View style={styles.desktopOverviewLower}>
            <Card style={styles.desktopRecentCard}>
              <View style={styles.desktopRecentHeader}>
                <View>
                  <Text style={styles.desktopRecentTitle}>Recent Gate Passes</Text>
                  
                </View>
                <TouchableOpacity
                  style={styles.viewAllPillBtn}
                  onPress={() => openSupervisorSection('passes', 'all')}
                  activeOpacity={0.82}
                >
                  <Text style={styles.viewAllPillText}>View All ({counts.totalPasses})</Text>
                  <ChevronRight size={14} color={colors.electricBlue} />
                </TouchableOpacity>
              </View>

              {gatePassRecords.length === 0 ? (
                <Text style={styles.emptyPreviewText}>No data available</Text>
              ) : (
                <View style={styles.previewList}>
                  {gatePassRecords.slice(0, 5).map((gp) => {
                    const badgeKind =
                      gp.status === 'inside'
                        ? 'active'
                        : gp.status === 'exited'
                          ? 'exited'
                          : gp.status === 'rejected' || gp.status === 'expired'
                            ? 'danger'
                            : 'warning';
                    const canAllow = gp.status === 'pending' || (gp.status === 'active' && !gp.id.startsWith('GP-'));
                    const canMarkOut = gp.status === 'inside';
                    return (
                      <View key={gp.id} style={styles.previewRow}>
                        <View style={styles.previewRowLeft}>
                          <View style={styles.previewIconBox}>
                            <Ticket size={15} color={colors.electricBlue} />
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.previewName} numberOfLines={1}>
                              {gp.visitorName} • {gp.passType}
                            </Text>
                            <Text style={styles.previewMeta} numberOfLines={1}>
                              {gp.destination} • Issued by {gp.issuedBySource}: {gp.issuedByName}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.previewRowRight}>
                          {renderStatusBadge(badgeKind, gp.statusLabel)}
                          {canAllow && (
                            <TouchableOpacity
                              style={[styles.tbIconBtn, { backgroundColor: '#059669', borderColor: '#059669', width: 'auto', paddingHorizontal: 10 }]}
                              disabled={actionBusyId === gp.id}
                              onPress={() => handleSupervisorAllowPass(gp.id)}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Allow</Text>
                            </TouchableOpacity>
                          )}
                          {canMarkOut && (
                            <TouchableOpacity
                              style={[styles.tbIconBtn, { backgroundColor: '#DC2626', borderColor: '#DC2626', width: 'auto', paddingHorizontal: 10 }]}
                              disabled={actionBusyId === gp.id}
                              onPress={() => handleSupervisorMarkOut(gp.id)}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Mark Out</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>
          </View>
          )
        )}

        {/* Dedicated Sidebar Page Content (Desktop Table Console OR Mobile Cards Page) */}
        {mobilePage !== 'overview' && (
          <>
        {/* Resident-style Frosted Page Header on Laptop */}
        {isDesktop && (
          <View style={styles.desktopPageHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.desktopPageTitleRow}>
                <Text style={styles.desktopPageTitle}>{activePageMeta.title}</Text>
                <View style={[styles.countBadge, styles.activeCountBadge]}>
                  <Text style={[styles.countBadgeText, styles.activeCountBadgeText]}>{activePageMeta.count}</Text>
                </View>
              </View>
              <Text style={styles.desktopPageSub}>{activePageMeta.sub}</Text>
            </View>
            {mobilePage === 'passes' && (
              <TouchableOpacity
                style={styles.desktopPageAddBtn}
                onPress={() => setEntryModalOpen(true)}
                activeOpacity={0.85}
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.desktopPageAddBtnText}>Add Visitor / Delivery</Text>
              </TouchableOpacity>
            )}
            {mobilePage === 'vehicles' && (
              <TouchableOpacity
                style={[styles.desktopPageAddBtn, { backgroundColor: '#059669' }]}
                onPress={() => setVehicleModalOpen(true)}
                activeOpacity={0.85}
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.desktopPageAddBtnText}>Add Vehicle</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Search & Filter Toolbar */}
        <View style={[styles.toolbarRow, !isDesktop && styles.toolbarRowMobile]}>
          <View style={[styles.searchBarWrapper, !isDesktop && styles.searchBarWrapperMobile]}>
            <Search size={16} color={colors.secondaryText} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder={
                activeTab === 'passes' ? "Search visitor, pass ID, flat, vehicle or issuer (guard/resident/RWA)..." :
                activeTab === 'logins' ? "Search officer, staff ID, post or device..." :
                activeTab === 'vehicles' ? "Search license plate, driver, unit, pass or issuer..." :
                "Search employee name, staff ID, role, zone..."
              }
              placeholderTextColor="rgba(0,0,0,0.4)"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
                <X size={14} color={colors.secondaryText} />
              </TouchableOpacity>
            )}
          </View>

          {/* Single Filter Dropdown Across All Pages */}
          <View style={[styles.filterDropdownWrap, !isDesktop && styles.filterDropdownWrapMobile]}>
            <TouchableOpacity
              style={styles.filterDropdownBtn}
              onPress={() => setFilterDropdownOpen((prev) => !prev)}
              activeOpacity={0.82}
            >
              <Filter size={15} color={colors.electricBlue} />
              <Text style={styles.filterDropdownBtnText} numberOfLines={1}>
                Filter: {selectedFilterLabel}
              </Text>
              <ChevronDown size={16} color={colors.secondaryText} />
            </TouchableOpacity>

            {filterDropdownOpen && (
              <View style={[styles.filterDropdownMenu, !isDesktop && styles.filterDropdownMenuMobile]}>
                {activeFilterOptions.map((opt) => {
                  const selected = opt.key === statusFilter;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[styles.filterDropdownItem, selected && styles.filterDropdownItemActive]}
                      onPress={() => {
                        setStatusFilter(opt.key);
                        setFilterDropdownOpen(false);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.filterDropdownItemText,
                          selected && styles.filterDropdownItemTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                      {selected && <Check size={14} color={colors.electricBlue} strokeWidth={2.5} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Date-Wise Filter for Supervisor Passes & Vehicles */}
          {(activeTab === 'passes' || activeTab === 'vehicles') && (
            <View style={[styles.dateFilterBar, !isDesktop && styles.dateFilterBarMobile]}>
              <TouchableOpacity
                style={[styles.dateChipBtn, selectedDate === '' && styles.dateChipBtnActive]}
                onPress={() => setSelectedDate('')}
                activeOpacity={0.8}
              >
                <Text style={[styles.dateChipText, selectedDate === '' && styles.dateChipTextActive]}>
                  All Dates
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.dateChipBtn,
                  selectedDate === getLocalYmd(new Date()) && styles.dateChipBtnActive,
                ]}
                onPress={() => setSelectedDate(getLocalYmd(new Date()))}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    selectedDate === getLocalYmd(new Date()) && styles.dateChipTextActive,
                  ]}
                >
                  Today
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <View style={styles.webDateInputWrap}>
                  <Calendar size={14} color={colors.electricBlue} />
                  {React.createElement('input', {
                    type: 'date',
                    value: selectedDate,
                    onChange: (e: any) => setSelectedDate(e?.target?.value || ''),
                    style: {
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: '#0F172A',
                      fontSize: '12px',
                      fontWeight: '700',
                      outline: 'none',
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                    },
                  })}
                </View>
              )}
            </View>
          )}
        </View>

        {/* MAIN CONTENT AREA */}
        {initialLoading ? (
          <ShimmerTableOrCards isDesktop={isDesktop} rows={5} />
        ) : (
        <>
        
        {/* =============================================================== */}
        {/* 0. ALL GATE PASSES TAB (GUARD / RESIDENT / RWA / ALLOW ENTRY) */}
        {/* =============================================================== */}
        {activeTab === 'passes' && (
          pagedPasses.length === 0 ? (
            renderNoDataState(Ticket)
          ) : !isDesktop ? (
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {pagedPasses.map((gp, idx) => {
                const badgeKind =
                  gp.status === 'inside'
                    ? 'active'
                    : gp.status === 'exited'
                      ? 'exited'
                      : gp.status === 'rejected' || gp.status === 'expired'
                        ? 'danger'
                        : 'warning';
                const canAllow = gp.status === 'pending' || (gp.status === 'active' && !gp.id.startsWith('GP-'));
                const canMarkOut = gp.status === 'inside';
                const showDateHeader = idx === 0 || pagedPasses[idx - 1].dateKey !== gp.dateKey;
                return (
                  <React.Fragment key={gp.id}>
                    {showDateHeader && (
                      <View style={styles.dateGroupHeadingCard}>
                        <Calendar size={13} color={colors.electricBlue} />
                        <Text style={styles.dateGroupHeadingText}>{gp.dateLabel}</Text>
                      </View>
                    )}
                    <View
                      style={[
                        styles.cardColumn,
                        isWide ? styles.cardColWide : isDesktop ? styles.cardColDesktop : styles.cardColMobile
                      ]}
                    >
                    <Card style={styles.dataCard}>
                      <View style={styles.cardHeaderRow}>
                        <View style={styles.cardAvatarBox}>
                          <Ticket size={18} color={colors.electricBlue} />
                        </View>
                        <View style={styles.cardHeaderInfo}>
                          <Text style={styles.cardMainTitle} numberOfLines={1}>{gp.visitorName}</Text>
                          <Text style={styles.cardMonoBadge} numberOfLines={1}>{gp.id} • {gp.passType}</Text>
                        </View>
                        <View style={styles.badgeWrapper}>
                          {renderStatusBadge(badgeKind, gp.statusLabel)}
                        </View>
                      </View>

                      <View style={styles.detailHighlightRow}>
                        <MapPin size={14} color={colors.primaryNavy} />
                        <Text style={styles.detailHighlightText}>{gp.destination}</Text>
                        {gp.vehicleNumber ? <Text style={styles.detailHighlightSub}>• {gp.vehicleNumber}</Text> : null}
                      </View>

                      <View style={styles.microGrid}>
                        <View style={styles.microCell}>
                          <Text style={styles.microLabel}>ISSUED BY ({gp.issuedBySource.toUpperCase()})</Text>
                          <Text style={[styles.microValue, { color: colors.electricBlue }]} numberOfLines={1}>
                            {gp.issuedByName}
                          </Text>
                          <Text style={styles.microSubText}>At {gp.createdAtText}</Text>
                        </View>

                        <View style={styles.microCell}>
                          <Text style={styles.microLabel}>ALLOWED / ENTRY BY</Text>
                          <Text style={styles.microValue} numberOfLines={1}>{gp.allowedByName}</Text>
                          <Text style={styles.microMonoValue}>In: {gp.entryTime}</Text>
                        </View>

                        <View style={styles.microCell}>
                          <Text style={styles.microLabel}>PURPOSE / GATE</Text>
                          <Text style={styles.microValue} numberOfLines={1}>{gp.purpose}</Text>
                          <Text style={styles.microSubText}>{gp.gate}</Text>
                        </View>

                        <View style={styles.microCell}>
                          <Text style={styles.microLabel}>EXIT STATUS</Text>
                          <Text style={styles.microValue} numberOfLines={1}>{gp.exitTime}</Text>
                          <Text style={styles.microSubText}>Out by: {gp.exitedByName}</Text>
                        </View>
                      </View>

                      <View style={styles.cardActionsRow}>
                        {canAllow && (
                          <TouchableOpacity
                            style={[styles.actionAlertBtn, { backgroundColor: '#059669' }]}
                            disabled={actionBusyId === gp.id}
                            onPress={() => handleSupervisorAllowPass(gp.id)}
                          >
                            <CheckCircle2 size={14} color={colors.white} />
                            <Text style={styles.actionAlertBtnText}>
                              {actionBusyId === gp.id ? 'Allowing...' : 'Allow Entry'}
                            </Text>
                          </TouchableOpacity>
                        )}
                        {canMarkOut && (
                          <TouchableOpacity
                            style={[styles.actionAlertBtn, { backgroundColor: '#DC2626' }]}
                            disabled={actionBusyId === gp.id}
                            onPress={() => handleSupervisorMarkOut(gp.id)}
                          >
                            <LogOut size={14} color={colors.white} />
                            <Text style={styles.actionAlertBtnText}>
                              {actionBusyId === gp.id ? 'Updating...' : 'Mark Out'}
                            </Text>
                          </TouchableOpacity>
                        )}
                        {gp.visitorPhone ? (
                          <TouchableOpacity
                            style={styles.actionCallBtn}
                            onPress={() => handleCall(gp.visitorName, gp.visitorPhone)}
                          >
                            <Phone size={14} color={colors.primaryNavy} />
                            <Text style={styles.actionCallBtnText}>Call</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </Card>
                  </View>
                  </React.Fragment>
                );
              })}
            </View>
          ) : (
            <Card noPadding style={styles.tableCardContainer}>
              <View style={styles.tableWrapper}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { flex: 1.05, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>PASS ID / TYPE</Text>
                  <Text style={[styles.thCell, { flex: 1.15, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>VISITOR &amp; VEHICLE</Text>
                  <Text style={[styles.thCell, { flex: 1.3, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>DESTINATION</Text>
                  <Text style={[styles.thCell, { flex: 1.25, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ISSUED BY</Text>
                  <Text style={[styles.thCell, { flex: 1.25, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ALLOWED BY / ENTRY</Text>
                  <Text style={[styles.thCell, { width: 108, flexShrink: 0, paddingRight: 8 }]}>STATUS</Text>
                  <Text style={[styles.thCell, { width: 82, flexShrink: 0, textAlign: 'right' }]}>ACTION</Text>
                </View>
                {pagedPasses.map((gp, idx) => {
                  const badgeKind =
                    gp.status === 'inside'
                      ? 'active'
                      : gp.status === 'exited'
                        ? 'exited'
                        : gp.status === 'rejected' || gp.status === 'expired'
                          ? 'danger'
                          : 'warning';
                  const canAllow = gp.status === 'pending' || (gp.status === 'active' && !gp.id.startsWith('GP-'));
                  const canMarkOut = gp.status === 'inside';
                  const showDateHeader = idx === 0 || pagedPasses[idx - 1].dateKey !== gp.dateKey;
                  return (
                    <React.Fragment key={gp.id}>
                      {showDateHeader && (
                        <View style={styles.tableDateGroupRow}>
                          <Calendar size={13} color={colors.electricBlue} />
                          <Text style={styles.tableDateGroupText}>{gp.dateLabel}</Text>
                        </View>
                      )}
                      <View style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                      <View style={[styles.tbCell, { flex: 1.05, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                        <Text style={styles.tbPlateMono} numberOfLines={1}>{gp.id}</Text>
                        <Text style={styles.tbSubMono} numberOfLines={1}>{gp.passType}</Text>
                      </View>
                      <View style={[styles.tbCell, { flex: 1.15, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                        <Text style={styles.tbMainText} numberOfLines={1}>{gp.visitorName}</Text>
                        <Text style={styles.tbSubText} numberOfLines={1}>
                          {gp.vehicleNumber ? `Veh: ${gp.vehicleNumber}` : gp.purpose}
                        </Text>
                      </View>
                      <View style={[styles.tbCell, { flex: 1.3, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                        <Text style={styles.tbMainText} numberOfLines={1}>{gp.destination}</Text>
                        <Text style={styles.tbSubText} numberOfLines={1}>{gp.gate}</Text>
                      </View>
                      <View style={[styles.tbCell, { flex: 1.25, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                        <Text style={[styles.tbMainText, { color: colors.electricBlue }]} numberOfLines={1}>
                          {gp.issuedBySource}: {gp.issuedByName}
                        </Text>
                        <Text style={styles.tbSubText} numberOfLines={1}>Issued {gp.createdAtText}</Text>
                      </View>
                      <View style={[styles.tbCell, { flex: 1.25, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                        <Text style={styles.tbMainText} numberOfLines={1}>{gp.allowedByName}</Text>
                        <Text style={styles.tbSubMono} numberOfLines={1}>In: {gp.entryTime} • Out: {gp.exitTime}</Text>
                      </View>
                      <View style={[styles.tbCell, { width: 108, flexShrink: 0, paddingRight: 8 }]}>
                        {renderStatusBadge(badgeKind, gp.statusLabel)}
                      </View>
                      <View style={[styles.tbCell, { width: 82, flexShrink: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                        {canAllow && (
                          <TouchableOpacity
                            style={[styles.tbIconBtn, { backgroundColor: '#059669', borderColor: '#059669', width: 'auto', paddingHorizontal: 10 }]}
                            disabled={actionBusyId === gp.id}
                            onPress={() => handleSupervisorAllowPass(gp.id)}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Allow</Text>
                          </TouchableOpacity>
                        )}
                        {canMarkOut && (
                          <TouchableOpacity
                            style={[styles.tbIconBtn, { backgroundColor: '#DC2626', borderColor: '#DC2626', width: 'auto', paddingHorizontal: 10 }]}
                            disabled={actionBusyId === gp.id}
                            onPress={() => handleSupervisorMarkOut(gp.id)}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Mark Out</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                    </React.Fragment>
                  );
                })}
              </View>
            </Card>
          )
        )}

        {/* =============================================================== */}
        {/* 1. LOGINS TAB */}
        {/* =============================================================== */}
        {activeTab === 'logins' && (
          pagedLogins.length === 0 ? (
            renderNoDataState(KeyRound)
          ) : !isDesktop ? (
            /* Cards View for Logins */
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {pagedLogins.map(login => (
                <View 
                  key={login.id} 
                  style={[
                    styles.cardColumn, 
                    isWide ? styles.cardColWide : isDesktop ? styles.cardColDesktop : styles.cardColMobile
                  ]}
                >
                  <Card style={styles.dataCard}>
                    {/* Top Row */}
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.cardAvatarBox}>
                        <UserCheck size={18} color={colors.electricBlue} />
                      </View>
                      <View style={styles.cardHeaderInfo}>
                        <Text style={styles.cardMainTitle} numberOfLines={1}>{login.guardName}</Text>
                        <Text style={styles.cardMonoBadge} numberOfLines={1}>{login.staffId} • {login.role}</Text>
                      </View>
                      <View style={styles.badgeWrapper}>
                        {renderStatusBadge(login.status)}
                      </View>
                    </View>

                    {/* Post & Gate */}
                    <View style={styles.detailHighlightRow}>
                      <MapPin size={14} color={colors.primaryNavy} />
                      <Text style={styles.detailHighlightText}>{login.postName}</Text>
                    </View>

                    {/* Metadata Grid */}
                    <View style={styles.microGrid}>
                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>DEVICE & TERMINAL</Text>
                        <View style={styles.microValRow}>
                          {login.deviceType === 'desktop' ? (
                            <Laptop size={12} color={colors.electricBlue} />
                          ) : (
                            <Smartphone size={12} color={colors.electricBlue} />
                          )}
                          <Text style={styles.microValue} numberOfLines={1}>{login.device}</Text>
                        </View>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>IP & BATTERY</Text>
                        <Text style={styles.microMonoValue}>{login.ipAddress} • {login.battery}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>LOGIN TIME</Text>
                        <View style={styles.microValRow}>
                          <Clock size={12} color={colors.secondaryText} />
                          <Text style={styles.microValue}>{login.loginTime} ({login.sessionDuration})</Text>
                        </View>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>RADIO INTERCOM</Text>
                        <View style={styles.microValRow}>
                          <Radio size={12} color={colors.primaryNavy} />
                          <Text style={styles.microMonoValue}>{login.radioChannel}</Text>
                        </View>
                      </View>
                    </View>

                    {/* Card Actions */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity 
                        style={styles.actionCallBtn}
                        onPress={() => handleCall(login.guardName, login.phone)}
                      >
                        <Phone size={14} color={colors.primaryNavy} />
                        <Text style={styles.actionCallBtnText}>Call</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.actionRadioBtn}
                        onPress={() => handleRadioPing(login.guardName, login.radioChannel)}
                      >
                        <Radio size={14} color={colors.primaryNavy} />
                        <Text style={styles.actionRadioBtnText}>Radio Ping</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.actionDetailBtn}
                        onPress={() => handleViewDetails(
                          `Terminal Session: ${login.guardName}`,
                          `Staff ID: ${login.staffId}\nPost: ${login.postName}\nDevice: ${login.device}\nIP Address: ${login.ipAddress}\nLogin: ${login.loginTime} (Duration: ${login.sessionDuration})\nBattery: ${login.battery}\nRadio: ${login.radioChannel}`
                        )}
                      >
                        <Eye size={14} color={colors.electricBlue} />
                        <Text style={styles.actionDetailBtnText}>Audit</Text>
                      </TouchableOpacity>
                    </View>
                  </Card>
                </View>
              ))}
            </View>
          ) : (
            /* Table View for Logins */
            <Card noPadding style={styles.tableCardContainer}>
              <View style={styles.tableWrapper}>
                {/* Table Header Row */}
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { flex: 1.5, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>GUARD / OFFICER</Text>
                  <Text style={[styles.thCell, { flex: 1.15, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ASSIGNED POST</Text>
                  <Text style={[styles.thCell, { flex: 1.2, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>DEVICE &amp; IP</Text>
                  <Text style={[styles.thCell, { flex: 1, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>LOGIN TIME</Text>
                  <Text style={[styles.thCell, { width: 82, flexShrink: 0, paddingRight: 8 }]}>CHANNEL</Text>
                  <Text style={[styles.thCell, { width: 96, flexShrink: 0, paddingRight: 8 }]}>STATUS</Text>
                  <Text style={[styles.thCell, { width: 84, flexShrink: 0, textAlign: 'right' }]}>ACTIONS</Text>
                </View>

                {/* Table Body Rows */}
                {pagedLogins.map((login, idx) => (
                  <View 
                    key={login.id} 
                    style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                  >
                    {/* Officer & ID */}
                    <View style={[styles.tbCell, { flex: 1.5, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8, flexDirection: 'row', alignItems: 'center' }]}>
                      <View style={styles.tbAvatar}>
                        <UserCheck size={16} color={colors.electricBlue} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.tbMainText} numberOfLines={1}>{login.guardName}</Text>
                        <Text style={styles.tbSubMono} numberOfLines={1}>{login.staffId} • {login.role}</Text>
                      </View>
                    </View>

                    {/* Post */}
                    <View style={[styles.tbCell, { flex: 1.15, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{login.postName}</Text>
                      <Text style={styles.tbSubText}>Shift Morning</Text>
                    </View>

                    {/* Device & IP */}
                    <View style={[styles.tbCell, { flex: 1.2, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{login.device}</Text>
                      <Text style={styles.tbSubMono} numberOfLines={1}>{login.ipAddress} • {login.battery}</Text>
                    </View>

                    {/* Login Time */}
                    <View style={[styles.tbCell, { flex: 1, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMonoText}>{login.loginTime}</Text>
                      <Text style={styles.tbSubText}>{login.sessionDuration} active</Text>
                    </View>

                    {/* Channel */}
                    <View style={[styles.tbCell, { width: 82, flexShrink: 0, paddingRight: 8 }]}>
                      <Text style={styles.tbMonoText}>{login.radioChannel}</Text>
                      <Text style={styles.tbSubText}>Priority Band</Text>
                    </View>

                    {/* Status */}
                    <View style={[styles.tbCell, { width: 96, flexShrink: 0, paddingRight: 8 }]}>
                      {renderStatusBadge(login.status)}
                    </View>

                    {/* Action Buttons */}
                    <View style={[styles.tbCell, { width: 84, flexShrink: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                        <TouchableOpacity 
                          style={styles.tbIconBtn} 
                          onPress={() => handleCall(login.guardName, login.phone)}
                        >
                          <Phone size={13} color={colors.primaryNavy} />
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={styles.tbIconBtn} 
                          onPress={() => handleRadioPing(login.guardName, login.radioChannel)}
                        >
                          <Radio size={13} color={colors.primaryNavy} />
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={[styles.tbIconBtn, { backgroundColor: 'rgba(37, 99, 235, 0.1)' }]} 
                          onPress={() => handleViewDetails(
                            `Officer Session: ${login.guardName}`,
                            `Staff ID: ${login.staffId}\nPost: ${login.postName}\nDevice: ${login.device}\nIP: ${login.ipAddress}\nLogin: ${login.loginTime}`
                          )}
                        >
                          <Eye size={13} color={colors.electricBlue} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
              </View>
            </Card>
          )
        )}

        {/* =============================================================== */}
        {/* 2. VEHICLES TAB */}
        {/* =============================================================== */}
        {activeTab === 'vehicles' && (
          pagedVehicles.length === 0 ? (
            renderNoDataState(Car)
          ) : !isDesktop ? (
            /* Cards View for Vehicles */
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {pagedVehicles.map(vehicle => (
                <View 
                  key={vehicle.id} 
                  style={[
                    styles.cardColumn, 
                    isWide ? styles.cardColWide : isDesktop ? styles.cardColDesktop : styles.cardColMobile
                  ]}
                >
                  <Card style={[styles.dataCard, vehicle.status === 'overstay' && styles.overstayBorder]}>
                    {/* Header Row */}
                    <View style={styles.cardHeaderRow}>
                      <View style={[
                        styles.cardAvatarBox, 
                        { backgroundColor: vehicle.status === 'overstay' ? colors.dangerBg : 'rgba(37, 99, 235, 0.12)' }
                      ]}>
                        {vehicle.category === 'Delivery' ? (
                          <Truck size={20} color={vehicle.status === 'overstay' ? colors.danger : colors.electricBlue} />
                        ) : (
                          <Car size={20} color={vehicle.status === 'overstay' ? colors.danger : colors.electricBlue} />
                        )}
                      </View>
                      
                      <View style={styles.cardHeaderInfo}>
                        <View style={styles.plateRow}>
                          <Text style={styles.cardPlateNumber}>{vehicle.plateNumber}</Text>
                          <View style={styles.categoryBadge}>
                            <Text style={styles.categoryBadgeText}>{vehicle.category}</Text>
                          </View>
                        </View>
                        <Text style={styles.cardSubText} numberOfLines={1}>{vehicle.vehicleType}</Text>
                      </View>

                      <View style={styles.badgeWrapper}>
                        {renderStatusBadge(vehicle.status)}
                      </View>
                    </View>

                    {/* Destination & Host */}
                    <View style={styles.detailHighlightRow}>
                      <MapPin size={14} color={colors.primaryNavy} />
                      <Text style={styles.detailHighlightText}>{vehicle.unitOrDestination}</Text>
                      <Text style={styles.detailHighlightSub}>• {vehicle.driverOrResident}</Text>
                    </View>

                    {/* Micro Grid */}
                    <View style={styles.microGrid}>
                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>ENTRY GATE & TIME</Text>
                        <Text style={styles.microValue}>{vehicle.entryGate}</Text>
                        <Text style={styles.microMonoValue}>{vehicle.entryTime}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>DURATION & PARKING</Text>
                        <Text style={[styles.microValue, vehicle.status === 'overstay' && { color: colors.danger, fontWeight: '800' }]}>
                          {vehicle.durationInside}
                        </Text>
                        <Text style={styles.microMonoValue}>{vehicle.parkingSlot}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>ISSUED / VERIFIED BY</Text>
                        <Text style={styles.microMonoValue} numberOfLines={1}>{vehicle.passNumber}</Text>
                        <Text style={styles.microSubText} numberOfLines={1}>
                          {vehicle.issuedByDisplay || `By: ${vehicle.guardOnDuty}`}
                        </Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>INSIDE / OUTSIDE</Text>
                        <Text style={styles.microValue} numberOfLines={1}>{vehicle.exitTime}</Text>
                        <Text style={styles.microSubText} numberOfLines={1}>
                          {vehicle.allowedByDisplay ? `Allowed: ${vehicle.allowedByDisplay}` : vehicle.exitGate}
                        </Text>
                      </View>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.cardActionsRow}>
                      {vehicle.actionPassId && vehicle.status !== 'exited' && vehicle.exitTime === 'Inside Now' && (
                        <TouchableOpacity
                          style={[styles.actionAlertBtn, { backgroundColor: '#DC2626' }]}
                          disabled={actionBusyId === vehicle.actionPassId}
                          onPress={() => vehicle.actionPassId && handleSupervisorMarkOut(vehicle.actionPassId)}
                        >
                          <LogOut size={14} color={colors.white} />
                          <Text style={styles.actionAlertBtnText}>Mark Out</Text>
                        </TouchableOpacity>
                      )}
                      {vehicle.actionPassId && (vehicle.exitTime === 'APPROVED' || vehicle.exitTime === 'READY / APPROVED' || vehicle.exitTime === 'PENDING APPROVAL') && (
                        <TouchableOpacity
                          style={[styles.actionAlertBtn, { backgroundColor: '#059669' }]}
                          disabled={actionBusyId === vehicle.actionPassId}
                          onPress={() => vehicle.actionPassId && handleSupervisorAllowPass(vehicle.actionPassId)}
                        >
                          <CheckCircle2 size={14} color={colors.white} />
                          <Text style={styles.actionAlertBtnText}>Allow In</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity 
                        style={styles.actionCallBtn}
                        onPress={() => handleCall(vehicle.driverOrResident, vehicle.phone)}
                      >
                        <Phone size={14} color={colors.primaryNavy} />
                        <Text style={styles.actionCallBtnText}>Call Driver</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.actionDetailBtn}
                        onPress={() => handleViewDetails(
                          `Vehicle Pass: ${vehicle.plateNumber}`,
                          `Pass No: ${vehicle.passNumber}\nCategory: ${vehicle.category}\nType: ${vehicle.vehicleType}\nDriver: ${vehicle.driverOrResident}\nUnit: ${vehicle.unitOrDestination}\nEntry: ${vehicle.entryTime} at ${vehicle.entryGate}\nDuration: ${vehicle.durationInside}\nSlot: ${vehicle.parkingSlot}\nVerified By: ${vehicle.guardOnDuty}`
                        )}
                      >
                        <Eye size={14} color={colors.electricBlue} />
                        <Text style={styles.actionDetailBtnText}>Pass Slip</Text>
                      </TouchableOpacity>

                      {vehicle.status === 'overstay' && (
                        <TouchableOpacity 
                          style={styles.actionAlertBtn}
                          onPress={() => Alert.alert('Overstay Dispatch', `Alerting roving patrol to check ${vehicle.parkingSlot} for vehicle ${vehicle.plateNumber}.`)}
                        >
                          <ShieldAlert size={14} color={colors.white} />
                          <Text style={styles.actionAlertBtnText}>Overstay Alert</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </Card>
                </View>
              ))}
            </View>
          ) : (
            /* Table View for Vehicles */
            <Card noPadding style={styles.tableCardContainer}>
              <View style={styles.tableWrapper}>
                {/* Table Header Row */}
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { flex: 1.15, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>PLATE &amp; PASS</Text>
                  <Text style={[styles.thCell, { flex: 0.95, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>CATEGORY</Text>
                  <Text style={[styles.thCell, { flex: 1.35, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>DESTINATION &amp; DRIVER</Text>
                  <Text style={[styles.thCell, { flex: 1.05, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ENTRY GATE</Text>
                  <Text style={[styles.thCell, { flex: 0.95, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>DURATION</Text>
                  <Text style={[styles.thCell, { flex: 1.05, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ISSUED / SLOT</Text>
                  <Text style={[styles.thCell, { width: 96, flexShrink: 0, paddingRight: 8 }]}>STATUS</Text>
                  <Text style={[styles.thCell, { width: 76, flexShrink: 0, textAlign: 'right' }]}>ACTIONS</Text>
                </View>

                {/* Table Body Rows */}
                {pagedVehicles.map((vehicle, idx) => (
                  <View 
                    key={vehicle.id} 
                    style={[
                      styles.tableRow, 
                      idx % 2 === 1 && styles.tableRowAlt,
                      vehicle.status === 'overstay' && { backgroundColor: 'rgba(225, 29, 72, 0.05)' }
                    ]}
                  >
                    {/* Plate & Pass */}
                    <View style={[styles.tbCell, { flex: 1.15, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbPlateMono} numberOfLines={1}>{vehicle.plateNumber}</Text>
                      <Text style={styles.tbSubMono} numberOfLines={1}>{vehicle.passNumber}</Text>
                    </View>

                    {/* Category & Type */}
                    <View style={[styles.tbCell, { flex: 0.95, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryBadgeText} numberOfLines={1}>{vehicle.category}</Text>
                      </View>
                      <Text style={styles.tbSubText} numberOfLines={1}>{vehicle.vehicleType}</Text>
                    </View>

                    {/* Destination & Driver */}
                    <View style={[styles.tbCell, { flex: 1.35, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{vehicle.unitOrDestination}</Text>
                      <Text style={styles.tbSubText} numberOfLines={1}>{vehicle.driverOrResident}</Text>
                    </View>

                    {/* Entry Gate & Time */}
                    <View style={[styles.tbCell, { flex: 1.05, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMonoText} numberOfLines={1}>{vehicle.entryTime}</Text>
                      <Text style={styles.tbSubText} numberOfLines={1}>{vehicle.entryGate}</Text>
                    </View>

                    {/* Duration Inside */}
                    <View style={[styles.tbCell, { flex: 0.95, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={[
                        styles.tbMonoText, 
                        vehicle.status === 'overstay' && { color: colors.danger, fontWeight: '800' }
                      ]} numberOfLines={1}>
                        {vehicle.durationInside}
                      </Text>
                      <Text style={styles.tbSubText} numberOfLines={1}>Exit: {vehicle.exitTime}</Text>
                    </View>

                    {/* Parking Slot */}
                    <View style={[styles.tbCell, { flex: 1.05, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{vehicle.issuedByDisplay || vehicle.parkingSlot}</Text>
                      <Text style={styles.tbSubText} numberOfLines={1}>
                        {vehicle.allowedByDisplay ? `Allowed: ${vehicle.allowedByDisplay}` : `By: ${vehicle.guardOnDuty}`}
                      </Text>
                    </View>

                    {/* Status Badge */}
                    <View style={[styles.tbCell, { width: 96, flexShrink: 0, paddingRight: 8 }]}>
                      {renderStatusBadge(vehicle.status)}
                    </View>

                    {/* Action Buttons */}
                    <View style={[styles.tbCell, { width: 76, flexShrink: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                        <TouchableOpacity 
                          style={styles.tbIconBtn} 
                          onPress={() => handleCall(vehicle.driverOrResident, vehicle.phone)}
                        >
                          <Phone size={13} color={colors.primaryNavy} />
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={[styles.tbIconBtn, { backgroundColor: 'rgba(37, 99, 235, 0.1)' }]} 
                          onPress={() => handleViewDetails(
                            `Vehicle Record: ${vehicle.plateNumber}`,
                            `Pass: ${vehicle.passNumber}\nUnit: ${vehicle.unitOrDestination}\nDriver: ${vehicle.driverOrResident} (${vehicle.phone})\nSlot: ${vehicle.parkingSlot}`
                          )}
                        >
                          <Eye size={13} color={colors.electricBlue} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
              </View>
            </Card>
          )
        )}

        {/* =============================================================== */}
        {/* 3. EMPLOYEES TAB */}
        {/* =============================================================== */}
        {activeTab === 'employees' && (
          pagedEmployees.length === 0 ? (
            renderNoDataState(Users)
          ) : !isDesktop ? (
            /* Cards View for Employees */
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {pagedEmployees.map(emp => (
                <View 
                  key={emp.id} 
                  style={[
                    styles.cardColumn, 
                    isWide ? styles.cardColWide : isDesktop ? styles.cardColDesktop : styles.cardColMobile
                  ]}
                >
                  <Card style={styles.dataCard}>
                    {/* Header Row */}
                    <View style={styles.cardHeaderRow}>
                      <View style={[styles.cardAvatarBox, { backgroundColor: 'rgba(56, 164, 247, 0.15)' }]}>
                        <Users size={20} color={colors.primaryNavy} />
                      </View>
                      
                      <View style={styles.cardHeaderInfo}>
                        <Text style={styles.cardMainTitle} numberOfLines={1}>{emp.name}</Text>
                        <Text style={styles.cardMonoBadge} numberOfLines={1}>{emp.staffId} • {emp.role}</Text>
                      </View>

                      <View style={styles.badgeWrapper}>
                        {renderStatusBadge(emp.status)}
                      </View>
                    </View>

                    {/* Zone Highlight */}
                    <View style={styles.detailHighlightRow}>
                      <MapPin size={14} color={colors.primaryNavy} />
                      <Text style={styles.detailHighlightText}>{emp.assignedZone}</Text>
                    </View>

                    {/* Micro Grid */}
                    <View style={styles.microGrid}>
                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>SHIFT TIMINGS</Text>
                        <Text style={styles.microValue}>{emp.shift}</Text>
                        <Text style={styles.microSubText}>{emp.attendance}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>RADIO & BODYCAM</Text>
                        <Text style={styles.microMonoValue}>{emp.radioChannel}</Text>
                        <Text style={styles.microSubText}>{emp.bodyCam}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>CONTACT PHONE</Text>
                        <Text style={styles.microMonoValue}>{emp.phone}</Text>
                        <Text style={styles.microSubText}>ICE: {emp.emergencyContact}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>DUTY STATUS</Text>
                        <Text style={styles.microValue}>Active on Post</Text>
                        <Text style={styles.microSubText}>GPS verified</Text>
                      </View>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity 
                        style={styles.actionCallBtn}
                        onPress={() => handleCall(emp.name, emp.phone)}
                      >
                        <Phone size={14} color={colors.primaryNavy} />
                        <Text style={styles.actionCallBtnText}>Call Guard</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.actionRadioBtn}
                        onPress={() => handleRadioPing(emp.name, emp.radioChannel)}
                      >
                        <Radio size={14} color={colors.primaryNavy} />
                        <Text style={styles.actionRadioBtnText}>Radio Intercom</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={styles.actionDetailBtn}
                        onPress={() => handleViewDetails(
                          `Staff Profile: ${emp.name}`,
                          `Staff ID: ${emp.staffId}\nRole: ${emp.role}\nAssigned Zone: ${emp.assignedZone}\nShift: ${emp.shift}\nAttendance: ${emp.attendance}\nRadio: ${emp.radioChannel}\nBodyCam: ${emp.bodyCam}\nPhone: ${emp.phone}\nEmergency ICE: ${emp.emergencyContact}`
                        )}
                      >
                        <Eye size={14} color={colors.electricBlue} />
                        <Text style={styles.actionDetailBtnText}>Profile</Text>
                      </TouchableOpacity>
                    </View>
                  </Card>
                </View>
              ))}
            </View>
          ) : (
            /* Table View for Employees */
            <Card noPadding style={styles.tableCardContainer}>
              <View style={styles.tableWrapper}>
                {/* Table Header Row */}
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.thCell, { flex: 1.45, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>OFFICER &amp; STAFF ID</Text>
                  <Text style={[styles.thCell, { flex: 1.1, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ROLE &amp; DESIGNATION</Text>
                  <Text style={[styles.thCell, { flex: 1.25, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>ASSIGNED ZONE / POST</Text>
                  <Text style={[styles.thCell, { flex: 1.1, flexBasis: 0, minWidth: 0, paddingRight: 8 }]}>SHIFT &amp; ATTENDANCE</Text>
                  <Text style={[styles.thCell, { width: 88, flexShrink: 0, paddingRight: 8 }]}>RADIO &amp; CAM</Text>
                  <Text style={[styles.thCell, { width: 96, flexShrink: 0, paddingRight: 8 }]}>STATUS</Text>
                  <Text style={[styles.thCell, { width: 104, flexShrink: 0, textAlign: 'right' }]}>ACTIONS</Text>
                </View>

                {/* Table Body Rows */}
                {pagedEmployees.map((emp, idx) => (
                  <View 
                    key={emp.id} 
                    style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                  >
                    {/* Name & ID */}
                    <View style={[styles.tbCell, { flex: 1.45, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8, flexDirection: 'row', alignItems: 'center' }]}>
                      <View style={[styles.tbAvatar, { backgroundColor: 'rgba(56, 164, 247, 0.15)' }]}>
                        <Users size={16} color={colors.primaryNavy} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.tbMainText} numberOfLines={1}>{emp.name}</Text>
                        <Text style={styles.tbSubMono} numberOfLines={1}>{emp.staffId} • {emp.phone}</Text>
                      </View>
                    </View>

                    {/* Role */}
                    <View style={[styles.tbCell, { flex: 1.1, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{emp.role}</Text>
                      <Text style={styles.tbSubText}>Security Dept</Text>
                    </View>

                    {/* Zone */}
                    <View style={[styles.tbCell, { flex: 1.25, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{emp.assignedZone}</Text>
                      <Text style={styles.tbSubText}>Manning checkpoint</Text>
                    </View>

                    {/* Shift & Attendance */}
                    <View style={[styles.tbCell, { flex: 1.1, flexBasis: 0, minWidth: 0, overflow: 'hidden', paddingRight: 8 }]}>
                      <Text style={styles.tbMainText} numberOfLines={1}>{emp.shift}</Text>
                      <Text style={styles.tbSubText} numberOfLines={1}>{emp.attendance}</Text>
                    </View>

                    {/* Radio & BodyCam */}
                    <View style={[styles.tbCell, { width: 88, flexShrink: 0, paddingRight: 8 }]}>
                      <Text style={styles.tbMonoText}>{emp.radioChannel}</Text>
                      <Text style={styles.tbSubText}>{emp.bodyCam}</Text>
                    </View>

                    {/* Status */}
                    <View style={[styles.tbCell, { width: 96, flexShrink: 0, paddingRight: 8 }]}>
                      {renderStatusBadge(emp.status)}
                    </View>

                    {/* Actions */}
                    <View style={[styles.tbCell, { width: 104, flexShrink: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
                        <TouchableOpacity 
                          style={styles.tbIconBtn} 
                          onPress={() => handleCall(emp.name, emp.phone)}
                        >
                          <Phone size={13} color={colors.primaryNavy} />
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={styles.tbIconBtn} 
                          onPress={() => handleRadioPing(emp.name, emp.radioChannel)}
                        >
                          <Radio size={13} color={colors.primaryNavy} />
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={[styles.tbIconBtn, { backgroundColor: 'rgba(37, 99, 235, 0.1)' }]} 
                          onPress={() => handleViewDetails(
                            `Staff Details: ${emp.name}`,
                            `Staff ID: ${emp.staffId}\nRole: ${emp.role}\nZone: ${emp.assignedZone}\nShift: ${emp.shift}\nAttendance: ${emp.attendance}\nPhone: ${emp.phone}`
                          )}
                        >
                          <Eye size={13} color={colors.electricBlue} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
              </View>
            </Card>
          )
        )}

        <PaginationBar
          page={currentPage}
          totalPages={activeTotalPages}
          totalItems={activeTotalForPagination}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
        />
        </>
        )}

          </>
        )}

      </ScrollView>
      )}
      </View>

      {/* Direct Supervisor Modals (+ Add Visitor/Delivery & + Add Vehicle) */}
      <SecurityEntryModal
        visible={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        onSubmitted={() => loadActivePageData(false, true)}
      />
      <SecurityVehicleModal
        visible={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        onSubmitted={() => loadActivePageData(false, true)}
      />

      {/* Live Gate Pass Approval Notification Banner */}
      {supPassAlert && (
        <View style={[styles.supLiveAlertCard, isDesktop && { maxWidth: 420, right: 24, left: 'auto' as any }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.supLiveAlertIcon}>
              <Bell size={18} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.supLiveAlertTitle}>RESIDENT GATE PASS APPROVED</Text>
              <Text style={styles.supLiveAlertName} numberOfLines={1}>
                {supPassAlert.visitorName} • {supPassAlert.destination}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setSupPassAlert(null)} style={{ padding: 4 }}>
              <X size={16} color={colors.secondaryText} />
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <TouchableOpacity
              style={styles.supLiveAllowBtn}
              disabled={actionBusyId === supPassAlert.id}
              onPress={async () => {
                const targetId = supPassAlert.id;
                setSupPassAlert(null);
                await handleSupervisorAllowPass(targetId);
              }}
              activeOpacity={0.85}
            >
              <Check size={15} color="#FFFFFF" />
              <Text style={styles.supLiveAllowBtnText}>Allow In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.supLiveViewBtn}
              onPress={() => {
                setSupPassAlert(null);
                setMobilePage('passes');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.supLiveViewBtnText}>Open Passes</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Mobile Bottom Navigation Bar (Dedicated Pages Across All Mobile Resolutions) */}
      {!isDesktop && (
        <View style={styles.mobileBottomBar}>
          {[
            { key: 'overview' as MobilePageType, label: 'Home', icon: LayoutDashboard },
            { key: 'passes' as MobilePageType, label: 'Passes', icon: Ticket, count: counts.totalPasses },
            { key: 'vehicles' as MobilePageType, label: 'Veh.', icon: Car, count: totalVehiclesCombined },
            { key: 'logins' as MobilePageType, label: 'Logins', icon: KeyRound, count: counts.activeGuards },
            { key: 'employees' as MobilePageType, label: 'Staff', icon: Users, count: counts.guardsOnDuty },
          ].map((item) => {
            const active = mobilePage === item.key;
            const IconComp = item.icon;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.mobileBottomItem, active && styles.mobileBottomItemActive]}
                onPress={() => {
                  setMobilePage(item.key);
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                activeOpacity={0.8}
              >
                <IconComp size={15} color={active ? colors.electricBlue : colors.secondaryText} />
                <Text style={[styles.mobileBottomText, active && styles.mobileBottomTextActive]} numberOfLines={1}>
                  {item.label}{item.count !== undefined ? `(${item.count})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  ambientOrbTopLeft: {
    position: 'absolute',
    top: -110,
    left: -90,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(96, 165, 250, 0.22)',
    ...Platform.select({ web: { filter: 'blur(72px)', pointerEvents: 'none' } as any }),
  },
  ambientOrbRight: {
    position: 'absolute',
    top: '28%' as any,
    right: -120,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: 'rgba(125, 211, 252, 0.26)',
    ...Platform.select({ web: { filter: 'blur(80px)', pointerEvents: 'none' } as any }),
  },
  ambientOrbBottom: {
    position: 'absolute',
    bottom: -110,
    left: '26%' as any,
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(165, 180, 252, 0.22)',
    ...Platform.select({ web: { filter: 'blur(80px)', pointerEvents: 'none' } as any }),
  },
  mainShell: {
    flex: 1,
    minWidth: 0,
  },
  supLiveAlertCard: {
    position: 'absolute',
    bottom: 84,
    left: 14,
    right: 14,
    borderRadius: 24,
    padding: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    zIndex: 90,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  supLiveAlertIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  supLiveAlertTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.6,
  },
  supLiveAlertName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
  },
  supLiveAllowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 10,
  },
  supLiveAllowBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  supLiveViewBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 246, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  supLiveViewBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  
  // Floating Glass Pill Header
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 4,
    ...Platform.select({
      web: {
        ...residentGlassWeb.floatingHeader,
      } as any,
    }),
  },
  topHeaderDesktop: {
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  backBtn: {
    padding: 6,
    marginRight: 4,
    flexShrink: 0,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.9)',
    flexShrink: 0,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  headerTitleGroup: {
    flex: 1,
    minWidth: 0,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  supervisorPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.20)',
    flexShrink: 0,
  },
  supervisorPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.electricBlue,
    letterSpacing: 0.5,
  },
  subDutyText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3B82F6',
    letterSpacing: 1.0,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  livePulseBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    flexShrink: 0,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  livePulseText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.success,
  },
  switchGateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.electricBlue,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    flexShrink: 0,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.28)',
      } as any,
    }),
  },
  switchGateBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.white,
  },
  exitBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.98)',
    flexShrink: 0,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.08)',
      } as any,
    }),
  },

  // Main Scroll Content
  scrollContent: {
    padding: 12,
    paddingBottom: 40,
  },
  scrollContentMobileWithDock: {
    paddingBottom: 88,
  },
  scrollContentDesktop: {
    padding: 20,
    width: '100%',
    paddingBottom: 48,
  },
  desktopOverviewLower: {
    marginTop: 4,
  },
  desktopRecentCard: {
    padding: 18,
  },
  desktopRecentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  desktopRecentTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  desktopRecentSub: {
    fontSize: 12,
    color: colors.secondaryText,
    marginTop: 2,
  },
  viewAllPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(239, 246, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.9)',
  },
  viewAllPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.electricBlue,
  },
  emptyPreviewText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryText,
    paddingVertical: 18,
    textAlign: 'center',
  },
  emptyStateCard: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  emptyStateSub: {
    fontSize: 12.5,
    color: colors.secondaryText,
    marginTop: 4,
    textAlign: 'center',
  },
  previewList: {
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  previewRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  previewIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  previewMeta: {
    fontSize: 11.5,
    color: colors.secondaryText,
    marginTop: 1,
  },
  previewRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  desktopPageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    marginBottom: 14,
    ...Platform.select({
      web: {
        ...residentGlassWeb.pageBanner,
      } as any,
    }),
  },
  desktopPageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  desktopPageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primaryNavy,
    letterSpacing: -0.3,
  },
  desktopPageSub: {
    fontSize: 12.5,
    color: colors.secondaryText,
    marginTop: 2,
  },
  desktopPageAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.electricBlue,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 14,
    flexShrink: 0,
    ...Platform.select({
      web: {
        boxShadow: '0 6px 16px -4px rgba(37, 99, 235, 0.32)',
      } as any,
    }),
  },
  desktopPageAddBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.white,
  },
  pageAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.electricBlue,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 4,
  },
  pageAddBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.white,
  },

  // Mobile Sub-Page Header & Overview Directory
  mobileSubHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  mobileBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.95)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  mobileBackBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  mobileSubTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  mobileSubTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  mobileDirectoryList: {
    gap: 10,
    marginTop: 4,
  },
  mobileSectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondaryText,
    letterSpacing: 0.6,
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  mobileDirectoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    padding: 14,
    ...Platform.select({
      web: {
        boxShadow: '0 6px 18px -4px rgba(37, 99, 235, 0.10)',
      } as any,
    }),
  },
  mobileDirIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  mobileDirText: {
    flex: 1,
    minWidth: 0,
  },
  mobileDirTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  mobileDirSub: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 2,
  },
  mobileDirRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  mobileDirBadge: {
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  mobileDirBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.electricBlue,
  },
  mobileBottomBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
    borderRadius: 26,
    padding: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.86)',
    gap: 4,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassDock,
      } as any,
    }),
  },
  mobileBottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderRadius: 12,
    gap: 3,
  },
  mobileBottomItemActive: {
    backgroundColor: 'rgba(239, 246, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.9)',
  },
  mobileBottomText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  mobileBottomTextActive: {
    color: colors.electricBlue,
    fontWeight: '800',
  },

  // KPI Metrics Grid
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  metricCardTouch: {
    flexGrow: 1,
  },
  metricCardMobile: {
    flexBasis: '47%',
    minWidth: 145,
  },
  metricCardSmall: {
    flexBasis: '46%',
    minWidth: 132,
  },
  metricCardDesktop: {
    flexBasis: '23%',
    minWidth: 170,
  },
  metricCardInner: {
    padding: 12,
    marginBottom: 0,
    height: '100%',
  },
  glassKpiCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.60)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    padding: 16,
    height: '100%',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassStatWhite,
      } as any,
    }),
  },
  glassKpiCardBlue: {
    backgroundColor: 'rgba(226, 240, 255, 0.56)',
    borderColor: 'rgba(191, 219, 254, 0.85)',
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassStatBlue,
      } as any,
    }),
  },
  glassNavPill: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassKpiNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.primaryNavy,
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  glassKpiTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  glassKpiSub: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryText,
    marginTop: 3,
  },
  glassGateCtaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(191, 219, 254, 0.95)',
    borderRadius: 18,
    padding: 14,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(22px) saturate(180%)',
        WebkitBackdropFilter: 'blur(22px) saturate(180%)',
        boxShadow: '0 8px 24px -6px rgba(37, 99, 235, 0.16), inset 0 1px 0 #FFFFFF',
      } as any,
    }),
  },
  metricCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  metricIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiTag: {
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    flexShrink: 0,
  },
  kpiTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.electricBlue,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primaryNavy,
    marginBottom: 1,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  metricSub: {
    fontSize: 10,
    color: colors.secondaryText,
    marginTop: 1,
  },

  // Control Dock Bar
  controlDock: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    padding: 8,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        boxShadow: '0 8px 24px -6px rgba(37, 99, 235, 0.08)',
      } as any,
    }),
  },
  controlDockMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  entityTabsScroll: {
    flexGrow: 0,
  },
  entityTabsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  entityTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'transparent',
    flexShrink: 0,
  },
  activeEntityTab: {
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.25)',
  },
  entityTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  activeEntityTabText: {
    color: colors.electricBlue,
    fontWeight: '800',
  },
  countBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  activeCountBadge: {
    backgroundColor: colors.electricBlue,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  activeCountBadgeText: {
    color: colors.white,
  },
  viewModeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(241, 245, 249, 0.8)',
    borderRadius: 11,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    flexShrink: 0,
  },
  viewModeContainerMobile: {
    width: '100%',
  },
  viewModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  viewModeBtnMobile: {
    flex: 1,
  },
  activeViewModeBtn: {
    backgroundColor: colors.electricBlue,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.3)',
      } as any,
    }),
  },
  viewModeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  activeViewModeBtnText: {
    color: colors.white,
    fontWeight: '700',
  },
  badgeWrapper: {
    flexShrink: 0,
  },

  // Toolbar (Search & Filter)
  toolbarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    marginBottom: 16,
    zIndex: 60,
  },
  toolbarRowMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  searchBarWrapper: {
    width: 310,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 16,
    paddingHorizontal: 13,
    height: 40,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(18px) saturate(180%)',
        WebkitBackdropFilter: 'blur(18px) saturate(180%)',
        boxShadow: '0 6px 18px rgba(37, 99, 235, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
      } as any,
    }),
  },
  searchBarWrapperMobile: {
    width: '100%',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.primaryNavy,
    paddingVertical: 0,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      } as any,
    }),
  },
  clearBtn: {
    padding: 4,
  },
  filterDropdownWrap: {
    position: 'relative',
    zIndex: 80,
  },
  filterDropdownWrapMobile: {
    width: '100%',
  },
  filterDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(18px) saturate(180%)',
        WebkitBackdropFilter: 'blur(18px) saturate(180%)',
        boxShadow: '0 6px 18px rgba(37, 99, 235, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
      } as any,
    }),
  },
  filterDropdownBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryNavy,
    flexShrink: 1,
  },
  dateFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateFilterBarMobile: {
    width: '100%',
  },
  dateChipBtn: {
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateChipBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  dateChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  dateChipTextActive: {
    color: '#FFFFFF',
  },
  webDateInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
  },
  dateGroupHeadingCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(226, 240, 255, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    marginTop: 4,
  },
  dateGroupHeadingText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  tableDateGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(226, 240, 255, 0.36)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.72)',
  },
  tableDateGroupText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.electricBlue,
    letterSpacing: 0.3,
  },
  filterDropdownMenu: {
    position: 'absolute',
    top: 46,
    left: 0,
    minWidth: 230,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.94)',
    padding: 6,
    zIndex: 90,
    elevation: 10,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassModal,
      } as any,
    }),
  },
  filterDropdownMenuMobile: {
    left: 0,
    right: 0,
  },
  filterDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 11,
  },
  filterDropdownItemActive: {
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
  },
  filterDropdownItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryNavy,
    flex: 1,
  },
  filterDropdownItemTextActive: {
    color: colors.electricBlue,
    fontWeight: '800',
  },

  // Cards View Layout
  cardsGrid: {
    flexDirection: 'column',
    gap: 14,
  },
  cardsGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  cardColumn: {
    width: '100%',
  },
  cardColMobile: {
    width: '100%',
  },
  cardColDesktop: {
    width: '48.8%',
  },
  cardColWide: {
    width: '32.1%',
  },
  dataCard: {
    padding: 16,
    marginBottom: 0,
  },
  overstayBorder: {
    borderColor: colors.danger,
    borderWidth: 1.5,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardAvatarBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    flexShrink: 0,
  },
  cardHeaderInfo: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  cardMainTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  cardMonoBadge: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: colors.secondaryText,
    marginTop: 2,
  },
  cardPlateNumber: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: colors.primaryNavy,
    letterSpacing: 0.5,
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardSubText: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 2,
  },
  categoryBadge: {
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.electricBlue,
  },

  // Highlight Box
  detailHighlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(37, 99, 235, 0.05)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    marginVertical: 10,
  },
  detailHighlightText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  detailHighlightSub: {
    fontSize: 12,
    color: colors.secondaryText,
  },

  // Micro Grid in Cards
  microGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  microCell: {
    width: '48%',
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
    borderRadius: 14,
    padding: 9,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  microLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.secondaryText,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  microValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  microValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  microMonoValue: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '600',
    color: colors.primaryNavy,
  },
  microSubText: {
    fontSize: 10,
    color: colors.secondaryText,
    marginTop: 1,
  },

  // Card Actions Footer
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226, 232, 240, 0.6)',
    paddingTop: 12,
  },
  actionCallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 7,
    borderRadius: 9,
  },
  actionCallBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  actionRadioBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingVertical: 7,
    borderRadius: 9,
  },
  actionRadioBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  actionDetailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.20)',
  },
  actionDetailBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.electricBlue,
  },
  actionAlertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  actionAlertBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },

  // Table View Layout
  tableCardContainer: {
    padding: 0,
    overflow: 'hidden',
  },
  tableHorizontalScroll: {
    width: '100%',
  },
  tableWrapper: {
    width: '100%',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(226, 240, 255, 0.45)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.80)',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  thCell: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondaryText,
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.58)',
  },
  tableRowAlt: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  tbCell: {
    justifyContent: 'center',
  },
  tbAvatar: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  tbMainText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  tbSubText: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 1,
  },
  tbSubMono: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: colors.secondaryText,
    marginTop: 1,
  },
  tbMonoText: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  tbPlateMono: {
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '800',
    color: colors.primaryNavy,
  },
  tbIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Status Badge
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    alignSelf: 'flex-start',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
