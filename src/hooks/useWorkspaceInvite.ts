import { useEffect, useRef } from 'react';

interface UseWorkspaceInviteOptions {
  enabled: boolean;
  joinByInvite: (code: string) => Promise<{ workspaceId: string; workspaceName: string }>;
  onJoined: (workspaceId: string, workspaceName: string) => void;
  onError: (message: string) => void;
}

/**
 * Automatically accepts `?invite=<code>` query parameter once the user is signed in.
 */
export function useWorkspaceInvite({
  enabled,
  joinByInvite,
  onJoined,
  onError,
}: UseWorkspaceInviteOptions) {
  const processingRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get('invite');
    if (!code || processingRef.current === code) return;

    processingRef.current = code;
    url.searchParams.delete('invite');
    window.history.replaceState(null, '', url);

    void joinByInvite(code)
      .then(({ workspaceId, workspaceName }) => {
        onJoined(workspaceId, workspaceName);
      })
      .catch((cause: unknown) => {
        onError(cause instanceof Error ? cause.message : 'Не вдалося приєднатися до простору.');
      });
  }, [enabled, joinByInvite, onError, onJoined]);
}
