import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { Car, X } from 'lucide-react-native';
import securityApi from '../services/securityApi';
import { residentGlassWeb } from '../theme/colors';

interface SecurityVehicleModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitted: () => Promise<void> | void;
}

export const SecurityVehicleModal: React.FC<SecurityVehicleModalProps> = ({
  visible,
  onClose,
  onSubmitted,
}) => {
  const [vehPlate, setVehPlate] = useState('');
  const [serviceOption, setServiceOption] = useState<'RWA' | 'Admin'>('RWA');
  const [vehLocation, setVehLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [defaultProperty, setDefaultProperty] = useState<{ id: string; name: string }>({
    id: '1',
    name: 'Bee Property',
  });

  useEffect(() => {
    if (!visible) return;
    setVehPlate('');
    setServiceOption('RWA');
    setVehLocation('');

    securityApi
      .getProperties({ limit: '5' })
      .then((propsRaw) => {
        if (Array.isArray(propsRaw) && propsRaw.length > 0) {
          const first = propsRaw[0] as any;
          if (first?.id) {
            setDefaultProperty({
              id: String(first.id),
              name: String(first.name || 'Bee Property'),
            });
          }
        }
      })
      .catch(() => { /* fallback to default */ });
  }, [visible]);

  const handleSubmit = async () => {
    if (!vehPlate.trim()) {
      Alert.alert('Required', 'Please enter vehicle registration number.');
      return;
    }
    if (!vehLocation.trim()) {
      Alert.alert('Required', 'Please enter service location.');
      return;
    }

    const plateUpper = vehPlate.trim().toUpperCase();
    const locClean = vehLocation.trim();
    setSubmitting(true);
    try {
      const created: any = await securityApi.createAccessRequest({
        visitorName: `${serviceOption} Vehicle (${plateUpper})`,
        vehicleNumber: plateUpper,
        purpose: `${serviceOption} Service Vehicle • ${locClean}`,
        category: 'SERVICE',
        organization: serviceOption,
        propertyId: defaultProperty.id,
        apartmentName: defaultProperty.name,
        blockName: `${serviceOption} Service`,
        floorName: 'Society Ground',
        flatNumber: locClean,
        residentName: `${serviceOption} Authority`,
        gateId: 'Main Gate',
      });

      const remoteId = created?.publicId || created?._id || created?.id;
      if (remoteId) {
        try {
          await securityApi.checkInVisitor(String(remoteId), {
            gateId: 'Main Gate',
            remarks: `${serviceOption} Service Vehicle Allowed Inside`,
          });
        } catch {
          // If non-supervisor role, pass remains pending approval cleanly
        }
      }

      await onSubmitted();
      onClose();
    } catch (err: any) {
      Alert.alert('Vehicle Log Failed', err?.message || 'Unable to log service vehicle.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalSheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Vehicle Entry Log</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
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
                {(['RWA', 'Admin'] as const).map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.vehTypeBtn, serviceOption === opt && styles.vehTypeBtnActive]}
                    onPress={() => setServiceOption(opt)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.vehTypeBtnText,
                        serviceOption === opt && styles.vehTypeBtnTextActive,
                      ]}
                    >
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
                placeholder="Enter location (e.g. Clubhouse, STP Plant, Gate 2)"
                placeholderTextColor="#94A3B8"
                value={vehLocation}
                onChangeText={setVehLocation}
              />
            </View>

            <TouchableOpacity
              style={[styles.submitReqBtn, submitting && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              <Car size={18} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.submitReqBtnText}>
                {submitting ? 'LOGGING VEHICLE...' : 'ALLOW SERVICE VEHICLE INSIDE'}
              </Text>
            </TouchableOpacity>
          </View>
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
    maxWidth: 480,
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
  formGroup: {
    marginBottom: 13,
  },
  formLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.6,
    marginBottom: 5,
  },
  formInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  plateInput: {
    fontWeight: '800',
    letterSpacing: 1,
  },
  vehTypeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  vehTypeBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    alignItems: 'center',
  },
  vehTypeBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  vehTypeBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#475569',
  },
  vehTypeBtnTextActive: {
    color: '#FFFFFF',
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
