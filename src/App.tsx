import { AuthGate } from './components/layout/AuthGate';
import { MindCardsShell } from './components/layout/MindCardsShell';
import { PwaUpdateBanner } from './components/layout/PwaUpdateBanner';
import { useAuth } from './hooks/useAuth';

export default function App() {
  const {
    user,
    loading: authLoading,
    authError,
    signingIn,
    isFirebaseConfigured,
    signInWithGoogle,
    logout,
  } = useAuth();

  const banner = <PwaUpdateBanner />;

  if (isFirebaseConfigured && authLoading) {
    return (
      <div
        role="status"
        aria-label="Перевірка авторизації"
        className="app-aurora relative flex h-screen items-center justify-center overflow-hidden bg-[#102025]"
      >
        <div className="aurora-detail" aria-hidden="true" />
        <span className="relative z-10 h-9 w-9 animate-spin rounded-full border-2 border-teal-400/25 border-t-teal-300" />
      </div>
    );
  }

  if (isFirebaseConfigured && !user) {
    return (
      <>
        <AuthGate onSignIn={signInWithGoogle} signingIn={signingIn} error={authError} />
        {banner}
      </>
    );
  }

  return (
    <>
      <MindCardsShell
        user={user}
        isFirebaseConfigured={isFirebaseConfigured}
        onSignIn={signInWithGoogle}
        onLogout={logout}
      />
    {banner}
    </>
  );
}
