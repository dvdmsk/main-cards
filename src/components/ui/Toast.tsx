interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div className="animate-toast-in pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-emerald-500/30 bg-[#161b26] px-4 py-2 text-xs font-medium text-emerald-300 shadow-xl">
      {message}
    </div>
  );
}
