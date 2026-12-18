import { expect, it } from 'vitest';
import { can, canSee } from './permissions';

it('secretaria não acessa dados clínicos', () => {
  expect(can('secretaria', 'read', 'assessments')).toBe(false);
  expect(can('secretaria', 'read', 'recordings')).toBe(false);
  expect(can('secretaria', 'write', 'appointments')).toBe(true);
  expect(canSee('secretaria', 'clinical')).toBe(false);
});
it('pesquisador não lê pacientes identificados', () => {
  expect(can('pesquisador', 'read', 'patients')).toBe(false);
  expect(canSee('pesquisador', 'research')).toBe(true);
});
it('administrador sem acesso clínico por padrão', () => {
  expect(can('admin', 'read', 'assessments')).toBe(false);
  expect(can('admin', 'write', 'customProtocols')).toBe(true);
  expect(can('admin', 'write', 'patients')).toBe(true);
  expect(can('admin', 'delete', 'patients')).toBe(false);
  expect(can('admin', 'write', 'classifications')).toBe(false);
});
it('fonoaudiólogo registra avaliações e não altera configurações', () => {
  expect(can('fono', 'write', 'assessments')).toBe(true);
  expect(can('fono', 'write', 'settings')).toBe(false);
});
it('paciente sem acesso à área profissional', () => {
  expect(can('paciente', 'read', 'patients')).toBe(false);
  expect(canSee('paciente', 'dashboard')).toBe(false);
});
it('sem perfil, nada', () => {
  expect(can(undefined, 'read', 'patients')).toBe(false);
});

it('fonoaudiólogo responsável soma clínica e gestão', () => {
  expect(can('fono_admin', 'write', 'assessments')).toBe(true);
  expect(can('fono_admin', 'write', 'settings')).toBe(true);
  expect(can('fono_admin', 'write', 'customProtocols')).toBe(true);
  expect(can('fono_admin', 'delete', 'patients')).toBe(true);
  expect(canSee('fono_admin', 'clinical')).toBe(true);
  expect(canSee('fono_admin', 'audit')).toBe(true);
  expect(canSee('fono_admin', 'protocolAdmin')).toBe(true);
});
