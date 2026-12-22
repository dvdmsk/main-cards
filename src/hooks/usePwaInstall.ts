import { useEffect, useState } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Capture the browser event even if sign-in has not finished yet.
let pendingPrompt: InstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pendingPrompt = event as InstallPromptEvent;
    window.dispatchEvent(new Event('mindcards-install-available'));
  });
  window.addEventListener('appinstalled', () => {
    pendingPrompt = null;
    window.dispatchEvent(new Event('mindcards-install-available'));
  });
}

function isStandalone() {
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone);
}

function isMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function usePwaInstall() {
  const [installed, setInstalled] = useState(isStandalone);
  const [available, setAvailable] = useState(Boolean(pendingPrompt));
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    const update = () => {
      setInstalled(isStandalone());
      setAvailable(Boolean(pendingPrompt));
    };
    const onInstalled = () => { setInstalled(true); setAvailable(false); setHelpOpen(false); };
    window.addEventListener('mindcards-install-available', update);
    window.addEventListener('appinstalled', onInstalled);
    media?.addEventListener('change', update);
    update();
    return () => {
      window.removeEventListener('mindcards-install-available', update);
      window.removeEventListener('appinstalled', onInstalled);
      media?.removeEventListener('change', update);
    };
  }, []);

  async function install() {
    const prompt = pendingPrompt;
    if (!prompt) { setHelpOpen(true); return; }
    pendingPrompt = null;
    setAvailable(false);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
    } catch {
      setHelpOpen(true);
    }
  }

  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return {
    showInstall: !installed && (available || isMobile()),
    install, helpOpen, closeHelp: () => setHelpOpen(false), isAppleMobile,
  };
}
