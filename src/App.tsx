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
      <div className="flex h-screen items-center justify-center bg-[#0d1017] text-xs text-slate-400">
        Перевірка авторизації...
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
