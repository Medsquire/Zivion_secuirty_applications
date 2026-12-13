import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { colors, residentGlassWeb } from '../theme/colors';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalPages,
  totalItems,
  pageSize = 10,
  onPageChange,
}) => {
  if (totalItems <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, page * pageSize);

  const pageNumbers: number[] = [];
  const startPage = Math.max(1, page - 2);
  const endPage = Math.min(safeTotalPages, startPage + 4);
  for (let i = startPage; i <= endPage; i += 1) {
    pageNumbers.push(i);
  }

  return (
    <View style={styles.bar}>
      <Text style={styles.infoText}>
        Showing {startIdx}–{endIdx} of {totalItems}
      </Text>

      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={[styles.navBtn, page <= 1 && styles.navBtnDisabled]}
          disabled={page <= 1}
          onPress={() => onPageChange(Math.max(1, page - 1))}
          activeOpacity={0.8}
        >
          <ChevronLeft size={15} color={page <= 1 ? '#94A3B8' : colors.primaryNavy} />
          <Text style={[styles.navBtnText, page <= 1 && styles.navBtnTextDisabled]}>Prev</Text>
        </TouchableOpacity>

        {pageNumbers.map((num) => {
          const active = num === page;
          return (
            <TouchableOpacity
              key={num}
              style={[styles.numBtn, active && styles.numBtnActive]}
              onPress={() => onPageChange(num)}
              activeOpacity={0.8}
            >
              <Text style={[styles.numBtnText, active && styles.numBtnTextActive]}>{num}</Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[styles.navBtn, page >= safeTotalPages && styles.navBtnDisabled]}
          disabled={page >= safeTotalPages}
          onPress={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          activeOpacity={0.8}
        >
          <Text style={[styles.navBtnText, page >= safeTotalPages && styles.navBtnTextDisabled]}>Next</Text>
          <ChevronRight size={15} color={page >= safeTotalPages ? '#94A3B8' : colors.primaryNavy} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    ...Platform.select({
      web: {
        ...residentGlassWeb.glassCard,
      } as any,
    }),
  },
  infoText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 246, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(191, 219, 254, 0.9)',
  },
  navBtnDisabled: {
    backgroundColor: 'rgba(241, 245, 249, 0.85)',
    borderColor: 'rgba(226, 232, 240, 0.9)',
  },
  navBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  navBtnTextDisabled: {
    color: '#94A3B8',
  },
  numBtn: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.95)',
  },
  numBtnActive: {
    backgroundColor: colors.electricBlue,
    borderColor: colors.electricBlue,
  },
  numBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryNavy,
  },
  numBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
