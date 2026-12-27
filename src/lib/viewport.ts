import { useEffect, useState } from 'react';

export type ViewportClass = 'phone' | 'tablet-portrait' | 'tablet-landscape' | 'desktop';
export type Orientation = 'portrait' | 'landscape';

export interface ViewportProfile {
  width: number;
  height: number;
  orientation: Orientation;
  viewportClass: ViewportClass;
  rootFontPercent: number;
  isCompactHeight: boolean;
}

/**
 * Classifies the detected viewport and selects an adaptive root font percentage
 * so the UI stays legible on phones while fitting cleanly on portrait/landscape
 * tablets and desktops without feeling oversized.
 */
export function detectViewportProfile(width: number, height: number): ViewportProfile {
  const safeWidth = Math.max(240, Math.round(width || 0));
  const safeHeight = Math.max(240, Math.round(height || 0));
  const orientation: Orientation = safeHeight >= safeWidth ? 'portrait' : 'landscape';

  let viewportClass: ViewportClass;
  if (orientation === 'portrait') {
    if (safeWidth < 600) {
      viewportClass = 'phone';
    } else if (safeWidth <= 1080) {
      viewportClass = 'tablet-portrait';
    } else {
      viewportClass = 'desktop';
    }
  } else {
    if (safeHeight < 500) {
      viewportClass = 'phone';
    } else if (safeWidth <= 1280 && safeHeight <= 900) {
      viewportClass = 'tablet-landscape';
    } else {
      viewportClass = 'desktop';
    }
  }

  let rootFontPercent: number;
  if (viewportClass === 'phone') {
    if (orientation === 'landscape' || safeWidth <= 375 || safeHeight <= 680) {
      rootFontPercent = 87.5; // 14px on a 16px browser default
    } else {
      rootFontPercent = 93.75; // 15px on a 16px browser default
    }
  } else if (viewportClass === 'tablet-portrait') {
    if (safeWidth < 740 || safeHeight < 960) {
      // Compact 7"-8" portrait tablets (e.g., 600x960, 600x1024)
      rootFontPercent = 87.5; // 14px
    } else if (safeHeight <= 1120) {
      // Standard portrait tablets (e.g., 768x1024 iPad)
      rootFontPercent = 90.625; // 14.5px
    } else {
      // Larger/taller portrait tablets (e.g., 800x1280, 820x1180, 1024x1366)
      rootFontPercent = 93.75; // 15px
    }
  } else if (viewportClass === 'tablet-landscape') {
    if (safeHeight <= 680) {
      rootFontPercent = 81.25; // 13px
    } else if (safeHeight <= 840) {
      rootFontPercent = 87.5; // 14px
    } else {
      rootFontPercent = 93.75; // 15px
    }
  } else {
    rootFontPercent = safeHeight <= 760 ? 93.75 : 100;
  }

  const isCompactHeight = safeHeight <= 740;

  return {
    width: safeWidth,
    height: safeHeight,
    orientation,
    viewportClass,
    rootFontPercent,
    isCompactHeight,
  };
}

export function readWindowViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 768, height: 1024 };
  }
  const vv = window.visualViewport;
  const width = window.innerWidth || document.documentElement.clientWidth || vv?.width || 768;
  const height = window.innerHeight || document.documentElement.clientHeight || vv?.height || 1024;
  return { width, height };
}

export function applyViewportProfile(profile: ViewportProfile): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.fontSize = `${profile.rootFontPercent}%`;
  root.dataset.viewportClass = profile.viewportClass;
  root.dataset.orientation = profile.orientation;
  root.dataset.compactHeight = profile.isCompactHeight ? 'true' : 'false';
}

export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => {
    const { width, height } = readWindowViewport();
    const initial = detectViewportProfile(width, height);
    applyViewportProfile(initial);
    return initial;
  });

  useEffect(() => {
    const sync = () => {
      const { width, height } = readWindowViewport();
      const next = detectViewportProfile(width, height);
      applyViewportProfile(next);
      setProfile((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.viewportClass === next.viewportClass &&
        prev.rootFontPercent === next.rootFontPercent
          ? prev
          : next
      );
    };

    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    window.visualViewport?.addEventListener('resize', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      window.visualViewport?.removeEventListener('resize', sync);
    };
  }, []);

  return profile;
}
