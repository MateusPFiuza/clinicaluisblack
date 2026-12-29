import { useState } from 'react';
import { store, useCurrentUser } from '@/data/store';
import { useProfessionals } from '@/data/hooks';
import { MODE, requestPasswordReset } from '@/data/session';
import { ROLE_LABEL } from '@/domain/labels';
import { Card, CardHeader, Field, Input, Notice, PageHeader, useToast } from '@/components/ui';

export default function ProfilePage() {
  const user = useCurrentUser();
  const pro = useProfessionals().find((p) => p.id === user?.id);
  const toast = useToast();
  const [name, setName] = useState(pro?.name ?? user?.name ?? '');
  const [crfa, setCrfa] = useState(pro?.crfa ?? '');
  const [spec, setSpec] = useState(pro?.specialties ?? '');
  if (!user) return null;
  return (
    <div className="animate-in mx-auto max-w-2xl">
      <PageHeader title="Meu perfil" />
      <Card>
        <CardHeader title={user.name} subtitle={`${ROLE_LABEL[user.role]} · ${user.email}`} />
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Nome completo"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
          <Field label="CRFa"><Input value={crfa} onChange={(e) => setCrfa(e.target.value)} /></Field>
          <Field label="Especialidades"><Input value={spec} onChange={(e) => setSpec(e.target.value)} /></Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            {MODE === 'supabase' && <button className="btn-outline" onClick={async () => { try { await requestPasswordReset(user.email); toast('Enviamos um link de redefinição para o seu e-mail.'); } catch (e: any) { toast(e.message, 'error'); } }}>Redefinir senha</button>}
            <button className="btn-primary" disabled={!pro || !name.trim()} onClick={async () => { try { const n = name.trim(); await store.save('professionals', { id: user.id, name: n, crfa, specialties: spec }, { system: true }); store.setUser({ ...user, name: n, crfa }); toast('Perfil atualizado.'); } catch (e: any) { toast(e.message, 'error'); } }}>Salvar</button>
          </div>
        </div>
      </Card>
      {MODE === 'demo' && <div className="mt-4"><Notice tone="info">Perfil fictício do modo demonstrativo.</Notice></div>}
    </div>
  );
}
