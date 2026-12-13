import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Image,
  Platform,
} from 'react-native';
import {
  Building,
  Camera,
  Check,
  ChevronDown,
  Grid3x3,
  Package,
  Search,
  Send,
  User,
  X,
} from 'lucide-react-native';
import securityApi from '../services/securityApi';
import { ShimmerBox } from './ShimmerSkeleton';
import { residentGlassWeb } from '../theme/colors';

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

function resolveFlatOccupants(
  flatId: string,
  flatNo: string,
  residentsRaw: any[],
  tenanciesRaw: any[],
  fallbackName = '',
  fallbackPhone = ''
): { primaryName: string; primaryPhone: string; primaryType: string; occupants: FlatOccupantInfo[] } {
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
        isActiveTenant: true,
      };
      return {
        primaryName: syntheticTenant.name,
        primaryPhone: syntheticTenant.phone,
        primaryType: syntheticTenant.residentType,
        occupants: [syntheticTenant],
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
    residentType:
      activeTenancy && String(r.residentType || '').toLowerCase() === 'tenant'
        ? 'Tenant (Temporary Owner)'
        : (r.residentType || 'Owner'),
    isActiveTenant: Boolean(activeTenancy),
  }));

  if (occupants.length > 0) {
    return {
      primaryName: occupants[0].name,
      primaryPhone: occupants[0].phone,
      primaryType: occupants[0].residentType,
      occupants,
    };
  }

  if (fallbackName || fallbackPhone) {
    return {
      primaryName: fallbackName || 'Resident',
      primaryPhone: fallbackPhone || '',
      primaryType: activeTenancy ? 'Tenant (Temporary Owner)' : 'Owner',
      occupants: [
        {
          name: fallbackName || 'Resident',
          phone: fallbackPhone || '',
          residentType: activeTenancy ? 'Tenant (Temporary Owner)' : 'Owner',
          isActiveTenant: Boolean(activeTenancy),
        },
      ],
    };
  }

  return { primaryName: '', primaryPhone: '', primaryType: '', occupants: [] };
}

interface SecurityEntryModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitted: () => Promise<void> | void;
}

export const SecurityEntryModal: React.FC<SecurityEntryModalProps> = ({
  visible,
  onClose,
  onSubmitted,
}) => {
  const [entryKind, setEntryKind] = useState<'delivery' | 'visitor'>('delivery');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [deliveryPopupOpen, setDeliveryPopupOpen] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [propertiesList, setPropertiesList] = useState<PropertySummary[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [selectedPropertyNameModal, setSelectedPropertyNameModal] = useState('');
  const [propertyHierarchy, setPropertyHierarchy] = useState<BlockItem[]>([]);
  const [loadingProperties, setLoadingProperties] = useState(false);
  const [loadingHierarchy, setLoadingHierarchy] = useState(false);
  const [loadingFloorResidents, setLoadingFloorResidents] = useState(false);

  const [selectedBlock, setSelectedBlock] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('');
  const [selectedFlat, setSelectedFlat] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState<'apartment' | 'tower' | 'floor' | null>('apartment');
  const [floorFlatPopupOpen, setFloorFlatPopupOpen] = useState(false);
  const [flatSearchQuery, setFlatSearchQuery] = useState('');

  useEffect(() => {
    if (!visible) return;
    setEntryKind('delivery');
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

    setLoadingProperties(true);
    securityApi
      .getProperties({ limit: '50' })
      .then((propsRaw) => {
        if (Array.isArray(propsRaw)) {
          const cleanProps: PropertySummary[] = (propsRaw as any[]).map((p) => ({
            id: String(p.id),
            name: String(p.name || 'Property'),
            city: p.city || '',
            totalBlocks: p.totalBlocks || 0,
            totalFlats: p.totalFlats || 0,
          }));
          setPropertiesList(cleanProps);
        }
      })
      .catch(() => { /* ignore */ })
      .finally(() => {
        setLoadingProperties(false);
      });
  }, [visible]);

  const loadPropertyHierarchy = async (propId: string) => {
    if (!propId) return;
    setLoadingHierarchy(true);
    try {
      const [detailRaw, residentsRaw, tenanciesRaw] = await Promise.all([
        securityApi.getPropertyById(propId).catch(() => null),
        securityApi.getResidents(propId).catch(() => []),
        securityApi.getFlatTenancies(propId, undefined, 'Approved').catch(() => []),
      ]);

      const detail = (detailRaw || {}) as any;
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
            return {
              id: flatIdStr,
              number: flatNo,
              status: flt.status || (resolved.primaryName ? 'Occupied' : 'Vacant'),
              residentName: resolved.primaryName,
              phone: resolved.primaryPhone,
              residentType: resolved.primaryType,
              occupants: resolved.occupants,
            };
          });

          return {
            id: String(f.id || `${bIdx}-${fIdx}`),
            floorNumber: Number(f.floorNumber ?? fIdx + 1),
            name: f.name || `Floor ${f.floorNumber ?? fIdx + 1}`,
            flats,
          };
        });

        return {
          id: String(b.id || bIdx),
          code: b.code || '',
          name: b.name || b.code || `Block ${bIdx + 1}`,
          floors,
        };
      });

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
        securityApi.getFlatTenancies(propId, undefined, 'Approved').catch(() => []),
      ]);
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
              return {
                ...flt,
                status: resolved.primaryName ? 'Occupied' : (flt.status || 'Vacant'),
                residentName: resolved.primaryName,
                phone: resolved.primaryPhone,
                residentType: resolved.primaryType,
                occupants: resolved.occupants,
              };
            }),
          })),
        }))
      );
    } finally {
      setLoadingFloorResidents(false);
    }
  };

  const currentBlockObj = propertyHierarchy.find((b) => b.name === selectedBlock) || null;
  const currentFloors = currentBlockObj?.floors || [];
  const currentFloorObj = currentFloors.find((flr) => flr.name === selectedFloor) || null;
  const selectedFlatObj = (currentFloorObj?.flats || []).find((flt) => flt.number === selectedFlat);
  const selectedResident = selectedFlatObj?.residentName
    ? {
        resident: selectedFlatObj.residentName,
        phone: selectedFlatObj.phone || '',
        residentType: selectedFlatObj.residentType || 'Owner',
      }
    : null;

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
          if (typeof window !== 'undefined' && typeof window.Image !== 'undefined') {
            const img = new window.Image();
            img.onload = () => {
              const maxSide = 320;
              const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
              const w = Math.max(1, Math.round((img.width || maxSide) * scale));
              const h = Math.max(1, Math.round((img.height || maxSide) * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0, w, h);
                setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.65));
                return;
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

  const handleSubmit = async () => {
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
    if (visitorPhone.replace(/\D/g, '').length < 10) {
      Alert.alert('Phone Number Required *', 'Please enter a valid 10-digit mobile phone number.');
      return;
    }
    if (!capturedPhoto) {
      Alert.alert('Visitor Photo Required *', 'Please capture or upload a live visitor photo.');
      return;
    }

    const displayName = entryKind === 'delivery' ? `${selectedCompany} Partner` : visitorName.trim();
    setSubmitting(true);
    try {
      await securityApi.createAccessRequest({
        visitorName: displayName,
        phone: visitorPhone.trim(),
        vehicleNumber: vehicleNumber.trim() ? vehicleNumber.toUpperCase() : undefined,
        purpose: entryKind === 'delivery' ? `${selectedCompany} Delivery` : 'Visitor Arrival',
        category: entryKind === 'delivery' ? 'DELIVERY' : 'VISITOR',
        organization: entryKind === 'delivery' ? selectedCompany : undefined,
        propertyId: selectedPropertyId,
        householdId: selectedFlatObj?.id && /^\d+$/.test(String(selectedFlatObj.id)) ? `flat-${selectedFlatObj.id}` : undefined,
        apartmentName: selectedPropertyNameModal,
        blockName: selectedBlock,
        floorName: selectedFloor,
        flatNumber: selectedFlat,
        residentName: selectedResident?.resident || '',
        residentPhone: selectedResident?.phone || '',
        photoUrl: capturedPhoto,
        gateId: 'Main Gate',
      });
      await onSubmitted();
      onClose();
    } catch (err: any) {
      Alert.alert('Request Failed', err?.message || 'Unable to send gate entry request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalSheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>New Entry Request</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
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

            {/* 4-Step Live DB Cascading Flow */}
            <View style={styles.hierarchyCard}>
              <View style={styles.hierarchyTitleRow}>
                <Building size={16} color="#2563EB" strokeWidth={1.75} />
                <Text style={styles.hierarchyTitle}>DESTINATION FLAT HIERARCHY</Text>
              </View>

              {/* Step 1: Apartment */}
              <View style={styles.hierarchyStep}>
                <Text style={styles.stepLabel}>
                  1. Apartment <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[styles.dropdownTrigger, dropdownOpen === 'apartment' && styles.dropdownTriggerActive]}
                  onPress={() => setDropdownOpen(dropdownOpen === 'apartment' ? null : 'apartment')}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.dropdownTriggerText, !selectedPropertyNameModal && styles.dropdownPlaceholderText]}
                    numberOfLines={1}
                  >
                    {selectedPropertyNameModal || 'Select Apartment...'}
                  </Text>
                  <ChevronDown size={17} color="#2563EB" />
                </TouchableOpacity>
                {dropdownOpen === 'apartment' && (
                  <View style={styles.dropdownMenu}>
                    <ScrollView style={{ maxHeight: 165 }} nestedScrollEnabled>
                      {loadingProperties && propertiesList.length === 0 ? (
                        <View style={{ padding: 6, gap: 8 }}>
                          <ShimmerBox height={38} borderRadius={10} />
                          <ShimmerBox height={38} borderRadius={10} />
                          <ShimmerBox height={38} borderRadius={10} />
                        </View>
                      ) : propertiesList.length === 0 ? (
                        <Text style={styles.dropdownEmptyText}>No apartments found.</Text>
                      ) : (
                        propertiesList.map((prop) => {
                          const active = prop.id === selectedPropertyId;
                          return (
                            <TouchableOpacity
                              key={prop.id}
                              style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
                              onPress={async () => {
                                setSelectedPropertyId(prop.id);
                                setSelectedPropertyNameModal(prop.name);
                                setSelectedBlock('');
                                setSelectedFloor('');
                                setSelectedFlat('');
                                setDropdownOpen('tower');
                                await loadPropertyHierarchy(prop.id);
                              }}
                              activeOpacity={0.75}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.dropdownOptionTitle, active && styles.dropdownOptionTitleActive]}>
                                  {prop.name}
                                </Text>
                                <Text style={styles.dropdownOptionSub}>
                                  {prop.city ? `${prop.city} • ` : ''}{prop.totalBlocks || 0} Towers • {prop.totalFlats || 0} Flats
                                </Text>
                              </View>
                              {active && <Check size={16} color="#2563EB" strokeWidth={2.5} />}
                            </TouchableOpacity>
                          );
                        })
                      )}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Step 2: Block / Tower */}
              <View style={styles.hierarchyStep}>
                <Text style={styles.stepLabel}>
                  2. Block / Tower <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[
                    styles.dropdownTrigger,
                    dropdownOpen === 'tower' && styles.dropdownTriggerActive,
                    !selectedPropertyId && { opacity: 0.55 },
                  ]}
                  disabled={!selectedPropertyId}
                  onPress={() => setDropdownOpen(dropdownOpen === 'tower' ? null : 'tower')}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.dropdownTriggerText, !selectedBlock && styles.dropdownPlaceholderText]}
                    numberOfLines={1}
                  >
                    {loadingHierarchy
                      ? 'Loading Towers...'
                      : selectedBlock || (selectedPropertyId ? 'Select Block / Tower...' : 'Select Apartment first')}
                  </Text>
                  <ChevronDown size={17} color="#2563EB" />
                </TouchableOpacity>
                {dropdownOpen === 'tower' && (
                  <View style={styles.dropdownMenu}>
                    <ScrollView style={{ maxHeight: 165 }} nestedScrollEnabled>
                      {loadingHierarchy && propertyHierarchy.length === 0 ? (
                        <View style={{ padding: 6, gap: 8 }}>
                          <ShimmerBox height={38} borderRadius={10} />
                          <ShimmerBox height={38} borderRadius={10} />
                        </View>
                      ) : propertyHierarchy.length === 0 ? (
                        <Text style={styles.dropdownEmptyText}>
                          No blocks found for this apartment.
                        </Text>
                      ) : (
                        propertyHierarchy.map((blk) => {
                          const active = blk.name === selectedBlock;
                          return (
                            <TouchableOpacity
                              key={blk.id}
                              style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
                              onPress={() => {
                                setSelectedBlock(blk.name);
                                setSelectedFloor('');
                                setSelectedFlat('');
                                setDropdownOpen('floor');
                              }}
                              activeOpacity={0.75}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.dropdownOptionTitle, active && styles.dropdownOptionTitleActive]}>
                                  {blk.name}
                                </Text>
                                <Text style={styles.dropdownOptionSub}>
                                  {blk.floors.length} Floors • {blk.floors.reduce((s, f) => s + f.flats.length, 0)} Flats
                                </Text>
                              </View>
                              {active && <Check size={16} color="#2563EB" strokeWidth={2.5} />}
                            </TouchableOpacity>
                          );
                        })
                      )}
                    </ScrollView>
                  </View>
                )}
              </View>

              {/* Step 3: Floor */}
              <View style={styles.hierarchyStep}>
                <Text style={styles.stepLabel}>
                  3. Floor <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[
                    styles.dropdownTrigger,
                    dropdownOpen === 'floor' && styles.dropdownTriggerActive,
                    !selectedBlock && { opacity: 0.55 },
                  ]}
                  disabled={!selectedBlock}
                  onPress={() => setDropdownOpen(dropdownOpen === 'floor' ? null : 'floor')}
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
                                onPress={() => {
                                  setSelectedFloor(flr.name);
                                  setSelectedFlat('');
                                  setDropdownOpen(null);
                                  setFlatSearchQuery('');
                                  setFloorFlatPopupOpen(true);
                                  if (selectedPropertyId) refreshLiveFloorResidents(selectedPropertyId);
                                }}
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

              {/* Step 4: Flat Selector */}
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
                    if (selectedPropertyId) refreshLiveFloorResidents(selectedPropertyId);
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
                    <Text style={styles.linkedResidentPhone}>Phone : {selectedResident.phone}</Text>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Step 4 Flat Matrix Popup */}
            <Modal visible={floorFlatPopupOpen} animationType="fade" transparent>
              <View style={styles.matrixOverlay}>
                <View style={styles.matrixDialog}>
                  <View style={styles.matrixHeader}>
                    <Text style={styles.matrixTitle}>Select Flat — {selectedFloor || 'Floor'}</Text>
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

                  <View style={styles.matrixSearchBox}>
                    <Search size={15} color="#64748B" />
                    <TextInput
                      style={styles.matrixSearchInput}
                      placeholder="Filter flat number or resident..."
                      placeholderTextColor="#94A3B8"
                      value={flatSearchQuery}
                      onChangeText={setFlatSearchQuery}
                    />
                  </View>

                  <ScrollView style={styles.matrixScroll} showsVerticalScrollIndicator={false}>
                    {loadingFloorResidents ? (
                      <View style={{ gap: 8, marginBottom: 10 }}>
                        <ShimmerBox width="55%" height={12} borderRadius={6} />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <ShimmerBox width="31%" height={42} borderRadius={10} />
                          <ShimmerBox width="31%" height={42} borderRadius={10} />
                          <ShimmerBox width="31%" height={42} borderRadius={10} />
                        </View>
                      </View>
                    ) : null}
                    {currentFloorObj ? (
                      <View style={styles.flatMatrixGrid}>
                        {currentFloorObj.flats
                          .filter((flt) => {
                            if (!flatSearchQuery.trim()) return true;
                            const q = flatSearchQuery.toLowerCase();
                            return (
                              flt.number.toLowerCase().includes(q) ||
                              (flt.residentName && flt.residentName.toLowerCase().includes(q))
                            );
                          })
                          .map((flt) => {
                            const isSelected = flt.number === selectedFlat;
                            return (
                              <TouchableOpacity
                                key={flt.id}
                                style={[
                                  styles.flatMatrixCell,
                                  flt.residentName ? styles.flatCellOccupied : styles.flatCellVacant,
                                  isSelected && styles.flatMatrixCellSelected,
                                ]}
                                onPress={() => {
                                  setSelectedFlat(flt.number);
                                  setFloorFlatPopupOpen(false);
                                  setFlatSearchQuery('');
                                }}
                                activeOpacity={0.8}
                              >
                                <Text style={[styles.flatCellNumber, isSelected && styles.flatCellNumberActive]}>
                                  {flt.number}
                                </Text>
                                <Text style={[styles.flatCellResident, isSelected && styles.flatCellResidentActive]} numberOfLines={1}>
                                  {flt.residentName || 'Vacant'}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                      </View>
                    ) : null}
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

            {/* Delivery Company Matrix Popup */}
            <Modal visible={deliveryPopupOpen} animationType="fade" transparent>
              <View style={styles.matrixOverlay}>
                <View style={[styles.matrixDialog, { maxWidth: 460 }]}>
                  <View style={styles.matrixHeader}>
                    <Text style={styles.matrixTitle}>Select Delivery Company</Text>
                    <TouchableOpacity onPress={() => setDeliveryPopupOpen(false)} style={styles.closeBtn}>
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
                            active && styles.deliveryGridCellActive,
                          ]}
                          onPress={() => {
                            setSelectedCompany(comp.name);
                            setVisitorName(`${comp.name} Partner`);
                            setDeliveryPopupOpen(false);
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.deliveryGridCellText, { color: comp.color }]} numberOfLines={1}>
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
                <TouchableOpacity style={styles.cameraBtn} onPress={handleSnapPhoto} activeOpacity={0.8}>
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
              style={[styles.submitReqBtn, submitting && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              <Send size={18} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.submitReqBtnText}>
                {submitting ? 'SENDING REQUEST...' : 'SEND REQUEST TO RESIDENCE APP'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      } as any,
    }),
  },
  modalSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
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
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 232, 240, 0.65)',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetContent: {
    padding: 18,
  },
  typeSwitcher: {
    flexDirection: 'row',
    backgroundColor: 'rgba(226, 240, 255, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    padding: 4,
    gap: 6,
    marginBottom: 14,
  },
  typeSwitchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 11,
  },
  typeSwitchBtnActive: {
    backgroundColor: '#2563EB',
  },
  typeSwitchText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  typeSwitchTextActive: {
    color: '#FFFFFF',
  },
  hierarchyCard: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    gap: 10,
  },
  hierarchyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  hierarchyTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.7,
  },
  hierarchyStep: {
    gap: 5,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  requiredAsterisk: {
    color: '#EF4444',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTriggerActive: {
    borderColor: '#2563EB',
  },
  dropdownTriggerText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  dropdownPlaceholderText: {
    color: '#94A3B8',
    fontWeight: '500',
  },
  dropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 6,
    marginTop: 4,
  },
  dropdownEmptyText: {
    fontSize: 12,
    color: '#64748B',
    padding: 10,
    textAlign: 'center',
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 9,
  },
  dropdownOptionActive: {
    backgroundColor: '#EFF6FF',
  },
  dropdownOptionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownOptionTitleActive: {
    color: '#2563EB',
  },
  dropdownOptionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  floorPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 4,
  },
  floorGridCell: {
    width: '31%',
    minWidth: 90,
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  floorGridCellActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  floorGridCellTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  floorGridCellTitleActive: {
    color: '#2563EB',
  },
  floorGridCellSub: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
  floorGridCellSubActive: {
    color: '#1D4ED8',
  },
  floorFlatTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 10,
  },
  matrixTriggerIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floorFlatTriggerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  floorFlatTriggerSub: {
    fontSize: 11,
    color: '#64748B',
  },
  openGridBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  openGridBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2563EB',
  },
  linkedResidentBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 11,
    padding: 10,
  },
  linkedResidentName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
  },
  linkedResidentPhone: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
    marginTop: 2,
  },
  matrixOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      } as any,
    }),
  },
  matrixDialog: {
    width: '100%',
    maxWidth: 600,
    maxHeight: '85%',
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    padding: 16,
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
    marginBottom: 10,
  },
  matrixTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  matrixSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  matrixSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  matrixScroll: {
    maxHeight: 380,
  },
  flatMatrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  flatMatrixCell: {
    width: '23%',
    minWidth: 96,
    padding: 9,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  flatCellOccupied: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  flatCellVacant: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  flatMatrixCellSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  flatCellNumber: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  flatCellNumberActive: {
    color: '#FFFFFF',
  },
  flatCellResident: {
    fontSize: 10.5,
    color: '#475569',
    marginTop: 2,
  },
  flatCellResidentActive: {
    color: '#DBEAFE',
  },
  deliveryPopupGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  deliveryGridCell: {
    width: '31%',
    minWidth: 108,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deliveryGridCellActive: {
    borderWidth: 2,
  },
  deliveryGridCellText: {
    fontSize: 13,
    fontWeight: '800',
  },
  formGroup: {
    marginBottom: 12,
  },
  formRow: {
    flexDirection: 'row',
  },
  formLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.6,
    marginBottom: 5,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  photoCaptureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  cameraBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  photoThumbWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  photoThumb: {
    width: 38,
    height: 38,
    borderRadius: 9,
  },
  photoCapturedLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
  },
  photoOptionalNote: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  submitReqBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 4,
  },
  submitReqBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
