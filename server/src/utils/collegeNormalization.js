import crypto from 'node:crypto';
import { resolveCanonicalIndianState } from '../data/indianStatesAndUTs.js';

export function normalizeCollegeText(value = '') {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[.'’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCollegeLocation(state = '', city = '') {
  const canonicalState = resolveCanonicalIndianState(state);
  const cleanCity = String(city || '')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    state: canonicalState,
    normalizedState: normalizeCollegeText(canonicalState),
    city: cleanCity,
    normalizedCity: normalizeCollegeText(cleanCity),
  };
}

export function buildCollegeDedupeKey(name = '', state = '', city = '') {
  const loc = normalizeCollegeLocation(state, city);
  return `${normalizeCollegeText(name)}::${loc.normalizedState}::${loc.normalizedCity}`;
}

export function generateUniqueCollegeCode(aisheCode = '') {
  const cleanAishe = String(aisheCode || '').trim().toUpperCase();
  if (cleanAishe) {
    return `AISHE-${cleanAishe}`;
  }
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `EVF-COL-${suffix}`;
}
