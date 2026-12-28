import { useLayoutEffect, useRef } from 'react';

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
 * Classifies the detected viewport and selects an adaptive root font percentage.
 *
 * IMPORTANT: For portrait phones and portrait tablets, `rootFontPercent` is
 * derived strictly from `width` (not `height`) so browser address-bar
 * show/hide during scrolling never resizes the page mid-scroll.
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
    if (orientation === 'landscape' || safeWidth <= 375) {
      rootFontPercent = 87.5; // 14px on a 16px browser default
    } else {
      rootFontPercent = 93.75; // 15px on a 16px browser default
    }
  } else if (viewportClass === 'tablet-portrait') {
    if (safeWidth < 740) {
      // Compact 7"-8" portrait tablets (e.g., 600x960, 600x1024)
      rootFontPercent = 87.5; // 14px
    } else if (safeWidth < 820) {
      // Standard portrait tablets (e.g., 744x1133 iPad Mini, 768x1024 iPad, 800x1280 Galaxy Tab)
      rootFontPercent = 90.625; // 14.5px
    } else {
      // Larger portrait tablets (e.g., 820x1180 iPad Air, 834x1194, 1024x1366)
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

/**
 * Returns true only when viewport width or orientation genuinely changed.
 * Height-only changes at the same width (caused by mobile/tablet browser
 * toolbars hiding or showing during a scroll, or soft keyboard toggling)
 * are ignored so the UI never jumps mid-scroll.
 */
export function shouldResyncViewport(
  prev: ViewportProfile,
  nextWidth: number,
  nextHeight: number
): boolean {
  const safeWidth = Math.max(240, Math.round(nextWidth || 0));
  const safeHeight = Math.max(240, Math.round(nextHeight || 0));
  const nextOrientation: Orientation = safeHeight >= safeWidth ? 'portrait' : 'landscape';

  if (safeWidth !== prev.width) return true;
  if (nextOrientation !== prev.orientation) return true;
  return false;
}

export function readWindowViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 768, height: 1024 };
  }
  const width = window.innerWidth || document.documentElement.clientWidth || 768;
  const height = window.innerHeight || document.documentElement.clientHeight || 1024;
  return { width, height };
}

export function applyViewportProfile(profile: ViewportProfile): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const nextFontSize = `${profile.rootFontPercent}%`;
  if (root.style.fontSize !== nextFontSize) {
    root.style.fontSize = nextFontSize;
  }
  if (root.dataset.viewportClass !== profile.viewportClass) {
    root.dataset.viewportClass = profile.viewportClass;
  }
  if (root.dataset.orientation !== profile.orientation) {
    root.dataset.orientation = profile.orientation;
  }
  const nextCompact = profile.isCompactHeight ? 'true' : 'false';
  if (root.dataset.compactHeight !== nextCompact) {
    root.dataset.compactHeight = nextCompact;
  }
}

/**
 * Synchronizes root font scaling and viewport data attributes directly on
 * `document.documentElement` without holding React state (avoids full-app
 * re-renders on resize/orientation changes).
 */
export function useViewportProfile(): void {
  const profileRef = useRef<ViewportProfile | null>(null);

  useLayoutEffect(() => {
    let orientTimer: number | null = null;

    const sync = (force = false) => {
      const { width, height } = readWindowViewport();
      if (!force && profileRef.current && !shouldResyncViewport(profileRef.current, width, height)) {
        return;
      }
      const next = detectViewportProfile(width, height);
      applyViewportProfile(next);
      profileRef.current = next;
    };

    sync(true);

    const handleResize = () => sync(false);
    const handleOrientationChange = () => {
      sync(true);
      // iOS Safari may update innerWidth/innerHeight slightly after orientationchange fires
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(() => {
        orientTimer = null;
        sync(true);
      }, 120);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);

    return () => {
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);
}
