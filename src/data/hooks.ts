import { useMemo } from 'react';
import type { Settings } from '@/domain/types';
import { store, useCollection, useStoreVersion } from './store';
import { defaultSettings, SETTINGS_ID } from './defaults';

export function useSettings(): Settings {
  useStoreVersion();
  return store.raw('settings').find((s) => s.id === SETTINGS_ID) ?? defaultSettings();
}

export function useProfessionals() {
  useStoreVersion();
  return store.raw('professionals');
}

export function useProfessionalName() {
  const pros = useProfessionals();
  return (id?: string) => pros.find((p) => p.id === id)?.name ?? '—';
}

export function usePatientMap() {
  const patients = useCollection('patients');
  return useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
}

export function useAssessmentsByPatient(patientId?: string) {
  const all = useCollection('assessments');
  return useMemo(
    () => all.filter((a) => a.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date)),
    [all, patientId],
  );
}
