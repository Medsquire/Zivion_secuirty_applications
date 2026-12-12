import React, { useState, useMemo, useEffect } from 'react';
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
import { colors, gradients } from '../theme/colors';
import { Card } from '../components/Card';
import securityApi from '../services/securityApi';
import { 
  Users, 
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
  LayoutDashboard
} from 'lucide-react-native';

interface SupervisorDashboardProps {
  navigation?: any;
}

type TabType = 'logins' | 'vehicles' | 'employees';
type MobilePageType = 'overview' | TabType;
type ViewMode = 'cards' | 'table';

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
  phone: string;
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

  const [mobilePage, setMobilePage] = useState<MobilePageType>(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('bee_security_supervisor_page') : null;
      if (saved === 'logins' || saved === 'vehicles' || saved === 'employees' || saved === 'overview') {
        return saved;
      }
    } catch { /* ignore */ }
    return 'overview';
  });
  const [activeTab, setActiveTab] = useState<TabType>('logins');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    securityApi.setSavedRoute('SupervisorDashboard');
  }, []);

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bee_security_supervisor_page', mobilePage);
      }
    } catch { /* ignore */ }
    if (mobilePage !== 'overview') {
      setActiveTab(mobilePage);
    }
  }, [mobilePage]);

  const openSupervisorSection = (tab: TabType, filter = 'all') => {
    setActiveTab(tab);
    setStatusFilter(filter);
    setSearchQuery('');
    if (!isDesktop) {
      setMobilePage(tab);
    }
  };
  const [loginRecords, setLoginRecords] = useState<LoginRecord[]>(LOGIN_RECORDS);
  const [vehicleRecords, setVehicleRecords] = useState<VehicleRecord[]>(VEHICLE_RECORDS);
  const [employeeRecords, setEmployeeRecords] = useState<EmployeeRecord[]>(EMPLOYEE_RECORDS);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [deployments, vehicles, passes] = await Promise.all([
          securityApi.getSecurityDeployments().catch(() => []),
          securityApi.getVehicles().catch(() => []),
          securityApi.getGatePasses().catch(() => [])
        ]);
        if (cancelled) return;

        if (Array.isArray(deployments) && deployments.length > 0) {
          const derivedLogins: LoginRecord[] = [];
          const derivedEmployees: EmployeeRecord[] = [];
          (deployments as any[]).forEach((dep, dIdx) => {
            const personnel = Array.isArray(dep.assignedPersonnel) ? dep.assignedPersonnel : [];
            if (personnel.length === 0) {
              derivedLogins.push({
                id: String(dep.id || `DEP-${dIdx + 1}`),
                guardName: dep.supervisorName || dep.agencyName || `Guard Lead #${dIdx + 1}`,
                staffId: `SEC-${100 + dIdx}`,
                role: 'Site Security Lead',
                postName: dep.propertyName || dep.gateName || 'Main Gate',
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
                postName: `${dep.propertyName || 'Property'} (${dep.shift || 'Day Shift'})`,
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
                assignedZone: dep.propertyName || 'Main Gate',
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
          setLoginRecords(derivedLogins);
          if (derivedEmployees.length > 0) setEmployeeRecords(derivedEmployees);
        }

        const mappedVehicles: VehicleRecord[] = [];
        if (Array.isArray(vehicles)) {
          (vehicles as any[]).forEach((v, idx) => {
            mappedVehicles.push({
              id: String(v.id || `VEH-${idx + 1}`),
              plateNumber: v.vehicleNumber || v.plateNumber || 'N/A',
              vehicleType: `${v.makeModel || v.vehicleType || 'Vehicle'} (${v.color || 'Std'})`,
              category: 'Resident',
              driverOrResident: v.ownerName || 'Resident',
              unitOrDestination: `${v.propertyName || 'Property'} - ${v.flatNumber || ''}`,
              entryGate: 'Gate 1 (Main)',
              exitGate: '-',
              entryTime: 'Registered',
              exitTime: v.isActive ? 'Inside' : 'Exited',
              durationInside: 'Active Sticker',
              parkingSlot: v.parkingSlot || 'Assigned Bay',
              status: v.isActive ? 'inside' : 'exited',
              passNumber: v.stickerNumber || `RES-${idx + 1}`,
              guardOnDuty: 'Command Sync',
              phone: ''
            });
          });
        }
        if (Array.isArray(passes)) {
          (passes as any[]).filter(p => p.visitor?.vehicleNumber).forEach((p, idx) => {
            mappedVehicles.push({
              id: String(p.publicId || p._id || `GPV-${idx}`),
              plateNumber: p.visitor.vehicleNumber,
              vehicleType: p.visitor.organization || 'Visitor Vehicle',
              category: 'Visitor',
              driverOrResident: p.visitor.name || 'Visitor',
              unitOrDestination: `Flat ${p.flatNumber || 'Gate'}`,
              entryGate: p.accessGate || 'Main Gate',
              exitGate: '-',
              entryTime: p.validFrom ? new Date(p.validFrom).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-',
              exitTime: p.status === 'ACTIVE' ? 'Inside' : p.status,
              durationInside: p.status,
              parkingSlot: 'Visitor Bay',
              status: p.status === 'EXPIRED' ? 'overstay' : p.status === 'USED' ? 'exited' : 'inside',
              passNumber: p.publicId || 'GP',
              guardOnDuty: 'Gate Pass',
              phone: p.visitor.phone || ''
            });
          });
        }
        if (mappedVehicles.length > 0) setVehicleRecords(mappedVehicles);
      } catch {
        // ignore fetch failures
      }
    })();
    return () => { cancelled = true; };
  }, []);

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

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={gradients.lightBackground}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Floating Frosted Top Header */}
      <View style={styles.topHeader}>
        <View style={styles.headerLeft}>
          {navigation && (
            <TouchableOpacity 
              onPress={async () => {
                await securityApi.logout();
                if (navigation.reset) navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
                else navigation.navigate('Login');
              }}
              style={styles.backBtn}
              activeOpacity={0.7}
            >
              <ArrowLeft size={18} color={colors.primaryNavy} />
            </TouchableOpacity>
          )}
          <View style={styles.logoBadge}>
            <Image 
              source={require('../assets/logo.jpg')} 
              style={styles.logoImage} 
              resizeMode="cover" 
            />
          </View>
          <View style={styles.headerTitleGroup}>
            <View style={styles.brandTitleRow}>
              <Text style={styles.brandTitle}>ZIVION</Text>
              <View style={styles.supervisorPill}>
                <Text style={styles.supervisorPillText}>SUPERVISOR</Text>
              </View>
            </View>
            <Text style={styles.subDutyText} numberOfLines={1} ellipsizeMode="tail">
              {isDesktop ? "Shift Command • Live Gate & Perimeter Surveillance" : "Live Gate & Patrol Command"}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View style={styles.livePulseBox}>
            <View style={styles.pulseDot} />
            <Text style={styles.livePulseText}>LIVE</Text>
          </View>

          {navigation && (
            <TouchableOpacity 
              onPress={() => navigation.navigate('GuardDashboard')}
              style={styles.switchGateBtn}
              activeOpacity={0.8}
            >
              <ShieldCheck size={14} color={colors.white} />
              {isDesktop && <Text style={styles.switchGateBtnText}>Guard View</Text>}
            </TouchableOpacity>
          )}

          {navigation && (
            <TouchableOpacity 
              onPress={async () => {
                await securityApi.logout();
                if (navigation.reset) navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
                else navigation.navigate('Login');
              }}
              style={styles.exitBtn}
              activeOpacity={0.7}
            >
              <LogOut size={15} color={colors.secondaryText} />
            </TouchableOpacity>
          )}
        </View>
      </View>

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
                {mobilePage === 'logins' ? 'Guard Logins' : mobilePage === 'vehicles' ? 'Vehicles On-Site' : 'Security Staff'}
              </Text>
              <View style={[styles.countBadge, styles.activeCountBadge]}>
                <Text style={[styles.countBadgeText, styles.activeCountBadgeText]}>
                  {mobilePage === 'logins' ? loginRecords.length : mobilePage === 'vehicles' ? vehicleRecords.length : employeeRecords.length}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Top KPI Metric Cards (Overview Page on Mobile, Always Visible on Desktop) */}
        {(isDesktop || mobilePage === 'overview') && (
          <View style={styles.metricsGrid}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('logins', 'all')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <Card style={styles.metricCardInner}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(37, 99, 235, 0.12)' }]}>
                    <KeyRound size={18} color={colors.electricBlue} />
                  </View>
                  <View style={styles.kpiTag}>
                    <Text style={styles.kpiTagText}>LIVE SQL</Text>
                  </View>
                </View>
                <Text style={styles.metricValue}>{loginRecords.filter(l => l.status === 'active').length} / {loginRecords.length}</Text>
                <Text style={styles.metricLabel}>Active Gate Logins</Text>
                <Text style={styles.metricSub} numberOfLines={1}>Live deployment sessions</Text>
              </Card>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('vehicles', 'all')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <Card style={styles.metricCardInner}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
                    <Car size={18} color={colors.success} />
                  </View>
                  <View style={[styles.kpiTag, { backgroundColor: colors.dangerBg }]}>
                    <Text style={[styles.kpiTagText, { color: colors.danger }]}>{vehicleRecords.filter(v => v.status === 'overstay').length} OVERSTAY</Text>
                  </View>
                </View>
                <Text style={styles.metricValue}>{vehicleRecords.filter(v => v.status === 'inside').length} Inside</Text>
                <Text style={styles.metricLabel}>Vehicles On-Site</Text>
                <Text style={styles.metricSub} numberOfLines={1}>SQL + Gate Pass vehicles</Text>
              </Card>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('employees', 'all')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <Card style={styles.metricCardInner}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(56, 164, 247, 0.15)' }]}>
                    <Users size={18} color={colors.primaryNavy} />
                  </View>
                  <View style={styles.kpiTag}>
                    <Text style={styles.kpiTagText}>{employeeRecords.filter(e => e.status === 'on_duty').length} ON DUTY</Text>
                  </View>
                </View>
                <Text style={styles.metricValue}>{employeeRecords.length} Staff</Text>
                <Text style={styles.metricLabel}>Security Personnel</Text>
                <Text style={styles.metricSub} numberOfLines={1}>SQL deployment roster</Text>
              </Card>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('vehicles', 'overstay')}
              style={[styles.metricCardTouch, isDesktop ? styles.metricCardDesktop : styles.metricCardMobile, isSmallPhone && styles.metricCardSmall]}
            >
              <Card style={styles.metricCardInner}>
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: 'rgba(217, 119, 6, 0.12)' }]}>
                    <Activity size={18} color={colors.warning} />
                  </View>
                  <View style={styles.kpiTag}>
                    <Text style={styles.kpiTagText}>
                      {vehicleRecords.filter(v => v.status === 'overstay').length > 0 ? 'ALERT' : 'STABLE'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.metricValue}>{vehicleRecords.filter(v => v.status === 'overstay').length} Critical</Text>
                <Text style={styles.metricLabel}>Security Alerts</Text>
                <Text style={styles.metricSub} numberOfLines={1}>All perimeters audited</Text>
              </Card>
            </TouchableOpacity>
          </View>
        )}

        {/* Mobile Overview Page: Clean Operations Directory Cards (Separate Pages Navigation) */}
        {!isDesktop && mobilePage === 'overview' && (
          <View style={styles.mobileDirectoryList}>
            <Text style={styles.mobileSectionHeading}>COMMAND TABLES &amp; REGISTERS</Text>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('logins', 'all')}
              style={styles.mobileDirectoryCard}
            >
              <View style={[styles.mobileDirIcon, { backgroundColor: 'rgba(37, 99, 235, 0.12)' }]}>
                <KeyRound size={20} color={colors.electricBlue} />
              </View>
              <View style={styles.mobileDirText}>
                <Text style={styles.mobileDirTitle}>Guard Logins &amp; Gate Terminals</Text>
                <Text style={styles.mobileDirSub}>
                  {loginRecords.filter(l => l.status === 'active').length} active sessions • Open table &amp; cards view
                </Text>
              </View>
              <View style={styles.mobileDirRight}>
                <View style={styles.mobileDirBadge}>
                  <Text style={styles.mobileDirBadgeText}>{loginRecords.length}</Text>
                </View>
                <ChevronRight size={18} color={colors.secondaryText} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('vehicles', 'all')}
              style={styles.mobileDirectoryCard}
            >
              <View style={[styles.mobileDirIcon, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
                <Car size={20} color={colors.success} />
              </View>
              <View style={styles.mobileDirText}>
                <Text style={styles.mobileDirTitle}>Vehicles On-Site Register</Text>
                <Text style={styles.mobileDirSub}>
                  {vehicleRecords.filter(v => v.status === 'inside').length} inside • {vehicleRecords.filter(v => v.status === 'overstay').length} overstay
                </Text>
              </View>
              <View style={styles.mobileDirRight}>
                <View style={styles.mobileDirBadge}>
                  <Text style={styles.mobileDirBadgeText}>{vehicleRecords.length}</Text>
                </View>
                <ChevronRight size={18} color={colors.secondaryText} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openSupervisorSection('employees', 'all')}
              style={styles.mobileDirectoryCard}
            >
              <View style={[styles.mobileDirIcon, { backgroundColor: 'rgba(56, 164, 247, 0.15)' }]}>
                <Users size={20} color={colors.primaryNavy} />
              </View>
              <View style={styles.mobileDirText}>
                <Text style={styles.mobileDirTitle}>Security Employees &amp; Duty Roster</Text>
                <Text style={styles.mobileDirSub}>
                  {employeeRecords.filter(e => e.status === 'on_duty').length} on duty • Call &amp; radio intercom
                </Text>
              </View>
              <View style={styles.mobileDirRight}>
                <View style={styles.mobileDirBadge}>
                  <Text style={styles.mobileDirBadgeText}>{employeeRecords.length}</Text>
                </View>
                <ChevronRight size={18} color={colors.secondaryText} />
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Desktop Unified Dock OR Mobile Sub-Page Controls + Table/Cards */}
        {(isDesktop || mobilePage !== 'overview') && (
          <>
        {/* Floating Dock Control Bar */}
        <View style={[styles.controlDock, !isDesktop && styles.controlDockMobile]}>
          {/* Entity Tabs visible on Desktop/Tablet (on Mobile, user switches via sub-page / bottom bar cleanly without clipping) */}
          {isDesktop && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.entityTabsScrollContent}
            style={styles.entityTabsScroll}
          >
            <TouchableOpacity
              style={[styles.entityTab, activeTab === 'logins' && styles.activeEntityTab]}
              onPress={() => { setActiveTab('logins'); setStatusFilter('all'); }}
              activeOpacity={0.8}
            >
              <KeyRound size={15} color={activeTab === 'logins' ? colors.electricBlue : colors.secondaryText} />
              <Text style={[styles.entityTabText, activeTab === 'logins' && styles.activeEntityTabText]}>
                Guard Logins
              </Text>
              <View style={[styles.countBadge, activeTab === 'logins' && styles.activeCountBadge]}>
                <Text style={[styles.countBadgeText, activeTab === 'logins' && styles.activeCountBadgeText]}>
                  {loginRecords.length}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.entityTab, activeTab === 'vehicles' && styles.activeEntityTab]}
              onPress={() => { setActiveTab('vehicles'); setStatusFilter('all'); }}
              activeOpacity={0.8}
            >
              <Car size={15} color={activeTab === 'vehicles' ? colors.electricBlue : colors.secondaryText} />
              <Text style={[styles.entityTabText, activeTab === 'vehicles' && styles.activeEntityTabText]}>
                Vehicles
              </Text>
              <View style={[styles.countBadge, activeTab === 'vehicles' && styles.activeCountBadge]}>
                <Text style={[styles.countBadgeText, activeTab === 'vehicles' && styles.activeCountBadgeText]}>
                  {vehicleRecords.length}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.entityTab, activeTab === 'employees' && styles.activeEntityTab]}
              onPress={() => { setActiveTab('employees'); setStatusFilter('all'); }}
              activeOpacity={0.8}
            >
              <Users size={15} color={activeTab === 'employees' ? colors.electricBlue : colors.secondaryText} />
              <Text style={[styles.entityTabText, activeTab === 'employees' && styles.activeEntityTabText]}>
                Employees
              </Text>
              <View style={[styles.countBadge, activeTab === 'employees' && styles.activeCountBadge]}>
                <Text style={[styles.countBadgeText, activeTab === 'employees' && styles.activeCountBadgeText]}>
                  {employeeRecords.length}
                </Text>
              </View>
            </TouchableOpacity>
          </ScrollView>
          )}

          {/* View Mode Switcher: Cards View vs Table View */}
          <View style={[styles.viewModeContainer, !isDesktop && styles.viewModeContainerMobile]}>
            <TouchableOpacity
              style={[styles.viewModeBtn, !isDesktop && styles.viewModeBtnMobile, viewMode === 'cards' && styles.activeViewModeBtn]}
              onPress={() => setViewMode('cards')}
              activeOpacity={0.8}
            >
              <LayoutGrid size={15} color={viewMode === 'cards' ? colors.white : colors.secondaryText} />
              <Text style={[styles.viewModeBtnText, viewMode === 'cards' && styles.activeViewModeBtnText]}>
                Cards View
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.viewModeBtn, !isDesktop && styles.viewModeBtnMobile, viewMode === 'table' && styles.activeViewModeBtn]}
              onPress={() => setViewMode('table')}
              activeOpacity={0.8}
            >
              <TableIcon size={15} color={viewMode === 'table' ? colors.white : colors.secondaryText} />
              <Text style={[styles.viewModeBtnText, viewMode === 'table' && styles.activeViewModeBtnText]}>
                Table View
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search & Filter Toolbar */}
        <View style={[styles.toolbarRow, !isDesktop && styles.toolbarRowMobile]}>
          <View style={[styles.searchBarWrapper, !isDesktop && styles.searchBarWrapperMobile]}>
            <Search size={16} color={colors.secondaryText} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder={
                activeTab === 'logins' ? "Search officer, staff ID, post or device..." :
                activeTab === 'vehicles' ? "Search license plate, driver, unit or pass..." :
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

          {/* Quick Filter Pills */}
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.filterPillsContainer}
          >
            <TouchableOpacity
              style={[styles.filterPill, statusFilter === 'all' && styles.activeFilterPill]}
              onPress={() => setStatusFilter('all')}
            >
              <Text style={[styles.filterPillText, statusFilter === 'all' && styles.activeFilterPillText]}>
                All
              </Text>
            </TouchableOpacity>

            {activeTab === 'logins' && (
              <>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'active' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('active')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'active' && styles.activeFilterPillText]}>
                    Active Now ({loginRecords.filter(l => l.status === 'active').length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'break' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('break')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'break' && styles.activeFilterPillText]}>
                    On Break ({loginRecords.filter(l => l.status === 'break').length})
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {activeTab === 'vehicles' && (
              <>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'inside' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('inside')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'inside' && styles.activeFilterPillText]}>
                    Inside ({vehicleRecords.filter(v => v.status === 'inside').length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'overstay' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('overstay')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'overstay' && styles.activeFilterPillText]}>
                    Overstay ({vehicleRecords.filter(v => v.status === 'overstay').length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'exited' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('exited')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'exited' && styles.activeFilterPillText]}>
                    Exited ({vehicleRecords.filter(v => v.status === 'exited').length})
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {activeTab === 'employees' && (
              <>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'on_duty' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('on_duty')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'on_duty' && styles.activeFilterPillText]}>
                    On Duty ({employeeRecords.filter(e => e.status === 'on_duty').length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'patrolling' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('patrolling')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'patrolling' && styles.activeFilterPillText]}>
                    Patrolling ({employeeRecords.filter(e => e.status === 'patrolling').length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.filterPill, statusFilter === 'break' && styles.activeFilterPill]}
                  onPress={() => setStatusFilter('break')}
                >
                  <Text style={[styles.filterPillText, statusFilter === 'break' && styles.activeFilterPillText]}>
                    On Break ({employeeRecords.filter(e => e.status === 'break').length})
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>

        {/* MAIN CONTENT AREA */}
        
        {/* =============================================================== */}
        {/* 1. LOGINS TAB */}
        {/* =============================================================== */}
        {activeTab === 'logins' && (
          viewMode === 'cards' ? (
            /* Cards View for Logins */
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {filteredLogins.map(login => (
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
            <Card style={styles.tableCardContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableHorizontalScroll}>
                <View style={[styles.tableWrapper, { minWidth: 960 }]}>
                  {/* Table Header Row */}
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thCell, { width: 220 }]}>GUARD / OFFICER</Text>
                    <Text style={[styles.thCell, { width: 170 }]}>ASSIGNED POST</Text>
                    <Text style={[styles.thCell, { width: 180 }]}>DEVICE & IP</Text>
                    <Text style={[styles.thCell, { width: 140 }]}>LOGIN TIME</Text>
                    <Text style={[styles.thCell, { width: 110 }]}>CHANNEL</Text>
                    <Text style={[styles.thCell, { width: 110 }]}>STATUS</Text>
                    <Text style={[styles.thCell, { width: 130, textAlign: 'right' }]}>ACTIONS</Text>
                  </View>

                  {/* Table Body Rows */}
                  {filteredLogins.map((login, idx) => (
                    <View 
                      key={login.id} 
                      style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                    >
                      {/* Officer & ID */}
                      <View style={[styles.tbCell, { width: 220, flexDirection: 'row', alignItems: 'center' }]}>
                        <View style={styles.tbAvatar}>
                          <UserCheck size={16} color={colors.electricBlue} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.tbMainText}>{login.guardName}</Text>
                          <Text style={styles.tbSubMono}>{login.staffId} • {login.role}</Text>
                        </View>
                      </View>

                      {/* Post */}
                      <View style={[styles.tbCell, { width: 170 }]}>
                        <Text style={styles.tbMainText}>{login.postName}</Text>
                        <Text style={styles.tbSubText}>Shift Morning</Text>
                      </View>

                      {/* Device & IP */}
                      <View style={[styles.tbCell, { width: 180 }]}>
                        <Text style={styles.tbMainText} numberOfLines={1}>{login.device}</Text>
                        <Text style={styles.tbSubMono}>{login.ipAddress} • {login.battery}</Text>
                      </View>

                      {/* Login Time */}
                      <View style={[styles.tbCell, { width: 140 }]}>
                        <Text style={styles.tbMonoText}>{login.loginTime}</Text>
                        <Text style={styles.tbSubText}>{login.sessionDuration} active</Text>
                      </View>

                      {/* Channel */}
                      <View style={[styles.tbCell, { width: 110 }]}>
                        <Text style={styles.tbMonoText}>{login.radioChannel}</Text>
                        <Text style={styles.tbSubText}>Priority Band</Text>
                      </View>

                      {/* Status */}
                      <View style={[styles.tbCell, { width: 110 }]}>
                        {renderStatusBadge(login.status)}
                      </View>

                      {/* Action Buttons */}
                      <View style={[styles.tbCell, { width: 130, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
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
              </ScrollView>
            </Card>
          )
        )}

        {/* =============================================================== */}
        {/* 2. VEHICLES TAB */}
        {/* =============================================================== */}
        {activeTab === 'vehicles' && (
          viewMode === 'cards' ? (
            /* Cards View for Vehicles */
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {filteredVehicles.map(vehicle => (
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
                        <Text style={styles.microLabel}>GATE PASS NUMBER</Text>
                        <Text style={styles.microMonoValue}>{vehicle.passNumber}</Text>
                        <Text style={styles.microSubText}>Verified by {vehicle.guardOnDuty}</Text>
                      </View>

                      <View style={styles.microCell}>
                        <Text style={styles.microLabel}>EXIT GATE</Text>
                        <Text style={styles.microValue}>{vehicle.exitTime}</Text>
                        <Text style={styles.microSubText}>{vehicle.exitGate}</Text>
                      </View>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.cardActionsRow}>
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
            <Card style={styles.tableCardContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableHorizontalScroll}>
                <View style={[styles.tableWrapper, { minWidth: 1050 }]}>
                  {/* Table Header Row */}
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thCell, { width: 170 }]}>PLATE & PASS</Text>
                    <Text style={[styles.thCell, { width: 130 }]}>CATEGORY / TYPE</Text>
                    <Text style={[styles.thCell, { width: 210 }]}>DESTINATION & DRIVER</Text>
                    <Text style={[styles.thCell, { width: 140 }]}>ENTRY GATE & TIME</Text>
                    <Text style={[styles.thCell, { width: 130 }]}>DURATION INSIDE</Text>
                    <Text style={[styles.thCell, { width: 130 }]}>PARKING SLOT</Text>
                    <Text style={[styles.thCell, { width: 110 }]}>STATUS</Text>
                    <Text style={[styles.thCell, { width: 110, textAlign: 'right' }]}>ACTIONS</Text>
                  </View>

                  {/* Table Body Rows */}
                  {filteredVehicles.map((vehicle, idx) => (
                    <View 
                      key={vehicle.id} 
                      style={[
                        styles.tableRow, 
                        idx % 2 === 1 && styles.tableRowAlt,
                        vehicle.status === 'overstay' && { backgroundColor: 'rgba(225, 29, 72, 0.05)' }
                      ]}
                    >
                      {/* Plate & Pass */}
                      <View style={[styles.tbCell, { width: 170 }]}>
                        <Text style={styles.tbPlateMono}>{vehicle.plateNumber}</Text>
                        <Text style={styles.tbSubMono}>{vehicle.passNumber}</Text>
                      </View>

                      {/* Category & Type */}
                      <View style={[styles.tbCell, { width: 130 }]}>
                        <View style={styles.categoryBadge}>
                          <Text style={styles.categoryBadgeText}>{vehicle.category}</Text>
                        </View>
                        <Text style={styles.tbSubText} numberOfLines={1}>{vehicle.vehicleType}</Text>
                      </View>

                      {/* Destination & Driver */}
                      <View style={[styles.tbCell, { width: 210 }]}>
                        <Text style={styles.tbMainText}>{vehicle.unitOrDestination}</Text>
                        <Text style={styles.tbSubText} numberOfLines={1}>{vehicle.driverOrResident}</Text>
                      </View>

                      {/* Entry Gate & Time */}
                      <View style={[styles.tbCell, { width: 140 }]}>
                        <Text style={styles.tbMonoText}>{vehicle.entryTime}</Text>
                        <Text style={styles.tbSubText}>{vehicle.entryGate}</Text>
                      </View>

                      {/* Duration Inside */}
                      <View style={[styles.tbCell, { width: 130 }]}>
                        <Text style={[
                          styles.tbMonoText, 
                          vehicle.status === 'overstay' && { color: colors.danger, fontWeight: '800' }
                        ]}>
                          {vehicle.durationInside}
                        </Text>
                        <Text style={styles.tbSubText}>Exit: {vehicle.exitTime}</Text>
                      </View>

                      {/* Parking Slot */}
                      <View style={[styles.tbCell, { width: 130 }]}>
                        <Text style={styles.tbMainText}>{vehicle.parkingSlot}</Text>
                        <Text style={styles.tbSubText}>Guard: {vehicle.guardOnDuty}</Text>
                      </View>

                      {/* Status Badge */}
                      <View style={[styles.tbCell, { width: 110 }]}>
                        {renderStatusBadge(vehicle.status)}
                      </View>

                      {/* Action Buttons */}
                      <View style={[styles.tbCell, { width: 110, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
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
              </ScrollView>
            </Card>
          )
        )}

        {/* =============================================================== */}
        {/* 3. EMPLOYEES TAB */}
        {/* =============================================================== */}
        {activeTab === 'employees' && (
          viewMode === 'cards' ? (
            /* Cards View for Employees */
            <View style={[styles.cardsGrid, isDesktop && styles.cardsGridDesktop]}>
              {filteredEmployees.map(emp => (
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
            <Card style={styles.tableCardContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableHorizontalScroll}>
                <View style={[styles.tableWrapper, { minWidth: 1000 }]}>
                  {/* Table Header Row */}
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.thCell, { width: 220 }]}>OFFICER & STAFF ID</Text>
                    <Text style={[styles.thCell, { width: 170 }]}>ROLE & DESIGNATION</Text>
                    <Text style={[styles.thCell, { width: 200 }]}>ASSIGNED ZONE / POST</Text>
                    <Text style={[styles.thCell, { width: 160 }]}>SHIFT & ATTENDANCE</Text>
                    <Text style={[styles.thCell, { width: 120 }]}>RADIO & CAM</Text>
                    <Text style={[styles.thCell, { width: 110 }]}>STATUS</Text>
                    <Text style={[styles.thCell, { width: 120, textAlign: 'right' }]}>ACTIONS</Text>
                  </View>

                  {/* Table Body Rows */}
                  {filteredEmployees.map((emp, idx) => (
                    <View 
                      key={emp.id} 
                      style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                    >
                      {/* Name & ID */}
                      <View style={[styles.tbCell, { width: 220, flexDirection: 'row', alignItems: 'center' }]}>
                        <View style={[styles.tbAvatar, { backgroundColor: 'rgba(56, 164, 247, 0.15)' }]}>
                          <Users size={16} color={colors.primaryNavy} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.tbMainText}>{emp.name}</Text>
                          <Text style={styles.tbSubMono}>{emp.staffId} • {emp.phone}</Text>
                        </View>
                      </View>

                      {/* Role */}
                      <View style={[styles.tbCell, { width: 170 }]}>
                        <Text style={styles.tbMainText}>{emp.role}</Text>
                        <Text style={styles.tbSubText}>Security Dept</Text>
                      </View>

                      {/* Zone */}
                      <View style={[styles.tbCell, { width: 200 }]}>
                        <Text style={styles.tbMainText}>{emp.assignedZone}</Text>
                        <Text style={styles.tbSubText}>Manning checkpoint</Text>
                      </View>

                      {/* Shift & Attendance */}
                      <View style={[styles.tbCell, { width: 160 }]}>
                        <Text style={styles.tbMainText}>{emp.shift}</Text>
                        <Text style={styles.tbSubText}>{emp.attendance}</Text>
                      </View>

                      {/* Radio & BodyCam */}
                      <View style={[styles.tbCell, { width: 120 }]}>
                        <Text style={styles.tbMonoText}>{emp.radioChannel}</Text>
                        <Text style={styles.tbSubText}>{emp.bodyCam}</Text>
                      </View>

                      {/* Status */}
                      <View style={[styles.tbCell, { width: 110 }]}>
                        {renderStatusBadge(emp.status)}
                      </View>

                      {/* Actions */}
                      <View style={[styles.tbCell, { width: 120, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }]}>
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
              </ScrollView>
            </Card>
          )
        )}

          </>
        )}

      </ScrollView>

      {/* Mobile Bottom Navigation Bar (Dedicated Pages Across All Mobile Resolutions) */}
      {!isDesktop && (
        <View style={styles.mobileBottomBar}>
          {[
            { key: 'overview' as MobilePageType, label: 'Overview', icon: LayoutDashboard },
            { key: 'logins' as MobilePageType, label: 'Logins', icon: KeyRound, count: loginRecords.length },
            { key: 'vehicles' as MobilePageType, label: 'Vehicles', icon: Car, count: vehicleRecords.length },
            { key: 'employees' as MobilePageType, label: 'Staff', icon: Users, count: employeeRecords.length },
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
                <IconComp size={16} color={active ? colors.electricBlue : colors.secondaryText} />
                <Text style={[styles.mobileBottomText, active && styles.mobileBottomTextActive]} numberOfLines={1}>
                  {item.label}{item.count !== undefined ? ` (${item.count})` : ''}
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
  },
  
  // Header
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.95)',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        boxShadow: '0 4px 20px -4px rgba(37, 99, 235, 0.08)',
      } as any,
    }),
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
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    flexShrink: 0,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 9,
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
    fontSize: 15,
    fontWeight: '800',
    color: colors.primaryNavy,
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
    color: colors.secondaryText,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
    flexShrink: 0,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
      } as any,
    }),
  },
  switchGateBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },
  exitBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    flexShrink: 0,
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
    padding: 24,
    maxWidth: 1440,
    alignSelf: 'center',
    width: '100%',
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
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 18,
    padding: 5,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.95)',
    gap: 4,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        boxShadow: '0 10px 28px -4px rgba(15, 23, 42, 0.16)',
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
    gap: 10,
    marginBottom: 16,
  },
  toolbarRowMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  searchBarWrapper: {
    flex: 1,
    minWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.05)',
      } as any,
    }),
  },
  searchBarWrapperMobile: {
    flex: 0,
    minWidth: 0,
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
  filterPillsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
  },
  activeFilterPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
    borderColor: colors.electricBlue,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  activeFilterPillText: {
    color: colors.electricBlue,
    fontWeight: '700',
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
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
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
    backgroundColor: 'rgba(241, 245, 249, 0.85)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 12,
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
    borderBottomColor: 'rgba(226, 232, 240, 0.5)',
  },
  tableRowAlt: {
    backgroundColor: 'rgba(248, 250, 252, 0.4)',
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
