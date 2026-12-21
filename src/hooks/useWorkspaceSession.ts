import { useCallback, useState } from 'react';
import { DEFAULT_WORKSPACE_ID } from './useWorkspaces';
import type { MobileViewMode, StatsScope } from '../types/card';

/**
 * Manages active workspace, selected card, sidebar/search, and mobile view navigation state.
 */
export function useWorkspaceSession() {
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(DEFAULT_WORKSPACE_ID);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statsScope, setStatsScope] = useState<StatsScope>('all');
  const [mobileView, setMobileView] = useState<MobileViewMode>('list');
  const [mobileParentId, setMobileParentId] = useState<string | null>(null);

  const selectWorkspace = useCallback((wsId: string) => {
    setActiveWorkspaceId(wsId);
    setSelectedCardId(null);
    setMobileParentId(null);
  }, []);

  const toggleSidebar = useCallback(() => setSidebarOpen((v) => !v), []);
  const toggleStatsScope = useCallback(
    () => setStatsScope((s) => (s === 'all' ? 'branch' : 'all')),
    [],
  );

  return {
    activeWorkspaceId,
    setActiveWorkspaceId,
    selectedCardId,
    setSelectedCardId,
    sidebarOpen,
    toggleSidebar,
    searchQuery,
    setSearchQuery,
    statsScope,
    toggleStatsScope,
    mobileView,
    setMobileView,
    mobileParentId,
    setMobileParentId,
    selectWorkspace,
  };
}
