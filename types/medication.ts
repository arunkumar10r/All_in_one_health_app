export type MedicationCategory = 'current' | 'firstaid' | 'expired';

export interface Medication {
  id: string;
  name: string;
  composition: string;
  expiryDate: string; // ISO date string YYYY-MM-DD
  manufacturingDate: string; // ISO date string YYYY-MM-DD
  photoUri: string;
  pillCount: number;
  category: MedicationCategory;
  notes: string;
  createdAt: string; // ISO date string
  updatedAt: string; // ISO date string
  aiInsight?: string; // Cached AI insight for composition
  subProfileId?: string; // Which family member this belongs to
}

export interface MedicationFormData {
  name: string;
  composition: string;
  expiryDate: string;
  manufacturingDate: string;
  photoUri: string;
  pillCount: number;
  category: MedicationCategory;
  notes: string;
}

export type ExpiryStatus = 'safe' | 'expiring_soon' | 'expired';

export function getExpiryStatus(expiryDateStr: string): ExpiryStatus {
  if (!expiryDateStr) return 'safe';
  const expiry = new Date(expiryDateStr);
  const now = new Date();
  const oneMonthFromNow = new Date();
  oneMonthFromNow.setMonth(oneMonthFromNow.getMonth() + 1);

  if (expiry < now) return 'expired';
  if (expiry <= oneMonthFromNow) return 'expiring_soon';
  return 'safe';
}

export function getMedicationCategory(expiryDateStr: string, manualCategory?: MedicationCategory): MedicationCategory {
  if (manualCategory === 'firstaid') return 'firstaid';
  const status = getExpiryStatus(expiryDateStr);
  if (status === 'expired') return 'expired';
  return manualCategory ?? 'current';
}

export function formatExpiryDate(dateStr: string): string {
  if (!dateStr) return 'Unknown';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function daysUntilExpiry(expiryDateStr: string): number {
  if (!expiryDateStr) return 9999;
  const expiry = new Date(expiryDateStr);
  const now = new Date();
  const diff = expiry.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}
