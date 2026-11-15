import React, { lazy } from 'react';
import { AppProvider } from './context/AppContext';
import { useUi } from './context/UiContext';
import { useCamera } from './context/CameraContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthGuard } from './components/auth/AuthGuard';
import { Header } from './components/common/Header';
import { BottomTabBar } from './components/common/BottomTabBar';
import { ToastContainer } from './components/common/ToastContainer';
import { HomeModule } from './components/home/HomeModule';
import { getRolePermissions } from './utils/permissions';
import { useHasOpened } from './hooks/useHasOpened';
import { LazyBoundary, ScreenFallback } from './components/common/LazyBoundary';

// Carregados sob demanda: só a Home e a moldura (header, abas, toasts) entram no bundle inicial.
const CameraModal = lazy(() => import('./components/common/CameraModal').then((m) => ({ default: m.CameraModal })));
const BarcodeScannerModal = lazy(() => import('./components/common/BarcodeScannerModal').then((m) => ({ default: m.BarcodeScannerModal })));
const GlobalSearchModal = lazy(() => import('./components/common/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })));
const WorkbenchModeModal = lazy(() => import('./components/workbench/WorkbenchModeModal').then((m) => ({ default: m.WorkbenchModeModal })));
const NewOrderWizardModal = lazy(() => import('./components/orders/NewOrderWizardModal').then((m) => ({ default: m.NewOrderWizardModal })));
const OrderDetailSheet = lazy(() => import('./components/orders/OrderDetailSheet').then((m) => ({ default: m.OrderDetailSheet })));
const OrdersModule = lazy(() => import('./components/orders/OrdersModule').then((m) => ({ default: m.OrdersModule })));
const ClientsModule = lazy(() => import('./components/clients/ClientsModule').then((m) => ({ default: m.ClientsModule })));
const StockModule = lazy(() => import('./components/stock/StockModule').then((m) => ({ default: m.StockModule })));
const MoreModule = lazy(() => import('./components/more/MoreModule').then((m) => ({ default: m.MoreModule })));
const ClientPortalView = lazy(() => import('./components/client-portal/ClientPortalView').then((m) => ({ default: m.ClientPortalView })));
const ReauthBottomSheet = lazy(() => import('./components/auth/ReauthBottomSheet').then((m) => ({ default: m.ReauthBottomSheet })));
const AccountSettingsModal = lazy(() => import('./components/auth/AccountSettingsModal').then((m) => ({ default: m.AccountSettingsModal })));
const ForgotPasswordModal = lazy(() => import('./components/auth/ForgotPasswordModal').then((m) => ({ default: m.ForgotPasswordModal })));

/** Baixa o código do modal na primeira abertura e o mantém montado (o <dialog> devolve o foco ao fechar). */
const DeferredModal: React.FC<{ open: boolean; children: React.ReactNode }> = ({ open, children }) => {
  const hasOpened = useHasOpened(open);
  return hasOpened ? <LazyBoundary>{children}</LazyBoundary> : null;
};

const MainLayout: React.FC = () => {
  const { activeTab, setActiveTab, currentRole, activeOrderId, isNewOrderWizardOpen, isWorkbenchModeOpen, isSearchOpen } =
    useUi();
  const { isCameraModalOpen, isBarcodeModalOpen } = useCamera();
  const { user, reauthModal, isAccountSettingsOpen, isForgotPasswordOpen } = useAuth();

  // Redirect away from restricted tabs
  React.useEffect(() => {
    if (currentRole === 'atendente' && activeTab === 'estoque') {
      setActiveTab('os');
    }
  }, [currentRole, activeTab, setActiveTab]);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col font-sans transition-colors">
      {/* Top Header */}
      <Header />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 py-4 sm:px-6">
        <LazyBoundary fallback={<ScreenFallback />}>
          {currentRole === 'cliente' ? (
            <ClientPortalView />
          ) : (
            <>
              {activeTab === 'hoje' && <HomeModule />}
              {activeTab === 'os' && <OrdersModule />}
              {activeTab === 'clientes' && <ClientsModule />}
              {currentRole === 'luthier' && activeTab === 'estoque' && <StockModule />}
              {activeTab === 'mais' && <MoreModule />}
            </>
          )}
        </LazyBoundary>
      </main>

      {/* Bottom Tab Bar (Thumb Zone) */}
      <BottomTabBar />

      {/* Global Modals & Sheets */}
      {/* key: abrir outra OS recomeça na aba "Serviços", sem formulários de outra OS */}
      {/* Sempre montado (o <dialog> devolve o foco ao fechar); a key por OS fica no conteúdo. */}
      <DeferredModal open={activeOrderId !== null}>
        <OrderDetailSheet />
      </DeferredModal>
      <DeferredModal open={isNewOrderWizardOpen}>
        <NewOrderWizardModal />
      </DeferredModal>
      <DeferredModal open={isWorkbenchModeOpen}>
        <WorkbenchModeModal />
      </DeferredModal>
      <DeferredModal open={isCameraModalOpen}>
        <CameraModal />
      </DeferredModal>
      <DeferredModal open={isBarcodeModalOpen}>
        <BarcodeScannerModal />
      </DeferredModal>
      <DeferredModal open={isSearchOpen}>
        <GlobalSearchModal />
      </DeferredModal>
      <ToastContainer />
      <DeferredModal open={reauthModal.isOpen}>
        <ReauthBottomSheet />
      </DeferredModal>
      <DeferredModal open={isAccountSettingsOpen}>
        {/* key: os campos da Conta sempre começam com os dados do usuário atual */}
        <AccountSettingsModal key={user?.id ?? 'anon'} />
      </DeferredModal>
      <DeferredModal open={isForgotPasswordOpen}>
        <ForgotPasswordModal />
      </DeferredModal>
    </div>
  );
};

// Remonta o contexto de dados a cada troca de usuário: o estado em memória de um
// usuário (OS aberta, busca, modais, dados após logout) nunca passa para o próximo.
const AppProviderKeyed: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profileSwitchedTo } = useAuth();
  const switchNotice =
    profileSwitchedTo && profileSwitchedTo.id === user?.id
      ? {
          title: 'Perfil alterado com sucesso',
          description: `Sessão ativa: ${profileSwitchedTo.name} (${getRolePermissions(profileSwitchedTo.role).roleLabel})`,
          type: 'success' as const,
        }
      : null;

  return (
    <AppProvider
      key={user?.id ?? 'anon'}
      initialRole={user?.role ?? 'luthier'}
      isPersistenceEnabled={!!user}
      initialNotice={switchNotice}
      currentUserName={user?.name ?? ''}
    >
      {children}
    </AppProvider>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppProviderKeyed>
        <AuthGuard>
          <MainLayout />
        </AuthGuard>
      </AppProviderKeyed>
    </AuthProvider>
  );
}
