import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { bootstrap } from './data/session';
import { useCurrentUser } from './data/store';
import { canSee, type Area } from './domain/permissions';
import { Layout } from './components/Layout';
import { FeedbackProvider, Empty } from './components/ui';
import { LoginPage } from './pages/LoginPage';

const Dashboard = lazy(() => import('./pages/DashboardPage'));
const Patients = lazy(() => import('./pages/PatientsPage'));
const PatientForm = lazy(() => import('./pages/PatientFormPage'));
const PatientRecord = lazy(() => import('./pages/PatientRecordPage'));
const NewAssessment = lazy(() => import('./pages/NewAssessmentPage'));
const Assessments = lazy(() => import('./pages/AssessmentsPage'));
const Wizard = lazy(() => import('./pages/assessment/AssessmentWizard'));
const Protocols = lazy(() => import('./pages/ProtocolsPage'));
const ProtocolDetail = lazy(() => import('./pages/ProtocolDetailPage'));
const Library = lazy(() => import('./pages/LibraryPage'));
const Evolution = lazy(() => import('./pages/EvolutionPage'));
const Reports = lazy(() => import('./pages/ReportsPage'));
const ReportEditor = lazy(() => import('./pages/ReportEditorPage'));
const Agenda = lazy(() => import('./pages/AgendaPage'));
const Research = lazy(() => import('./pages/ResearchPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const Respond = lazy(() => import('./pages/RespondPage'));
const Profile = lazy(() => import('./pages/ProfilePage'));

function Spinner() {
  return <div className="grid h-64 place-items-center text-muted"><Loader2 className="h-6 w-6 animate-spin" /></div>;
}

function Guard({ area, children }: { area?: Area; children: ReactNode }) {
  const user = useCurrentUser();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?voltar=${encodeURIComponent(loc.pathname)}`} replace />;
  if (area && !canSee(user.role, area)) return <Empty title="Acesso não autorizado" text="Seu perfil não possui permissão para acessar esta área. O acesso foi bloqueado e registrado." />;
  return <>{children}</>;
}

function Home() {
  const user = useCurrentUser();
  if (user?.role === 'pesquisador') return <Navigate to="/pesquisa" replace />;
  return <Dashboard />;
}

export function App() {
  // página do paciente: não carrega sessão nem dados do sistema
  if (window.location.pathname.replace(/\/$/, '') === '/responder') return <Suspense fallback={<Spinner />}><Respond /></Suspense>;
  return <MainApp />;
}

function MainApp() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    bootstrap().then(() => setReady(true)).catch((e) => { console.error(e); setError(e?.message ?? String(e)); setReady(true); });
  }, []);
  if (!ready) return <Spinner />;
  if (error) return <div className="p-8"><Empty title="Não foi possível iniciar a aplicação" text={error} /></div>;
  return (
    <FeedbackProvider>
      <BrowserRouter>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<Guard><Layout /></Guard>}>
              <Route index element={<Guard><Home /></Guard>} />
              <Route path="pacientes" element={<Guard area="patients"><Patients /></Guard>} />
              <Route path="pacientes/novo" element={<Guard area="patients"><PatientForm /></Guard>} />
              <Route path="pacientes/:id" element={<Guard area="patients"><PatientRecord /></Guard>} />
              <Route path="pacientes/:id/editar" element={<Guard area="patients"><PatientForm /></Guard>} />
              <Route path="avaliacoes" element={<Guard area="assessments"><Assessments /></Guard>} />
              <Route path="avaliacoes/nova" element={<Guard area="assessments"><NewAssessment /></Guard>} />
              <Route path="avaliacoes/:id" element={<Guard area="assessments"><Wizard /></Guard>} />
              <Route path="protocolos" element={<Guard area="protocols"><Protocols /></Guard>} />
              <Route path="protocolos/:id" element={<Guard area="protocols"><ProtocolDetail /></Guard>} />
              <Route path="biblioteca" element={<Guard area="library"><Library /></Guard>} />
              <Route path="evolucao" element={<Guard area="evolution"><Evolution /></Guard>} />
              <Route path="relatorios" element={<Guard area="reports"><Reports /></Guard>} />
              <Route path="relatorios/:id" element={<Guard area="reports"><ReportEditor /></Guard>} />
              <Route path="agenda" element={<Guard area="agenda"><Agenda /></Guard>} />
              <Route path="pesquisa" element={<Guard area="research"><Research /></Guard>} />
              <Route path="configuracoes" element={<Guard area="settings"><SettingsPage /></Guard>} />
              <Route path="perfil" element={<Guard><Profile /></Guard>} />
              <Route path="*" element={<Empty title="Página não encontrada" />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </FeedbackProvider>
  );
}
