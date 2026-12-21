import { useCallback, useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    __kestrelHandleBack?: () => 'handled' | 'exit';
  }
}

function isAndroidTvApp(): boolean {
  return typeof navigator !== 'undefined' && /KestrelTVApp/i.test(navigator.userAgent);
}

export function useTvFullscreen(onBackFallback?: () => boolean) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const exitFullscreen = useCallback(() => {
    setDrawerOpen(false);
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
      return;
    }

    setIsFullscreen(true);
    setDrawerOpen(false);

    // No APK Android TV o app já roda em IMMERSIVE_STICKY 1080p nativo — usa fixed inset-0 sem piscar SurfaceView
    if (!isAndroidTvApp() && stageRef.current && !document.fullscreenElement) {
      stageRef.current.requestFullscreen().catch(() => {});
    }
  }, [exitFullscreen, isFullscreen]);

  // Sincroniza saída via ESC no navegador desktop
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && !isAndroidTvApp()) {
        setIsFullscreen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ESC fecha o drawer ou sai da tela cheia cinema
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !drawerOpen) {
        e.preventDefault();
        exitFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, drawerOpen, exitFullscreen]);

  // Integração nativa com o botão VOLTAR do controle remoto da Mi Box 3 (MainActivity.java)
  useEffect(() => {
    window.__kestrelHandleBack = () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return 'handled';
      }
      if (isFullscreen) {
        exitFullscreen();
        return 'handled';
      }
      if (onBackFallback && onBackFallback()) {
        return 'handled';
      }
      return 'exit';
    };

    return () => {
      delete window.__kestrelHandleBack;
    };
  }, [drawerOpen, isFullscreen, exitFullscreen, onBackFallback]);

  return {
    stageRef,
    isFullscreen,
    drawerOpen,
    setDrawerOpen,
    toggleFullscreen,
    exitFullscreen,
  };
}
