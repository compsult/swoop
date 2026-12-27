import { useEffect, useRef, useState } from 'react';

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

  const profileRef = useRef<ViewportProfile>(profile);
  profileRef.current = profile;

  useEffect(() => {
    const sync = (force = false) => {
      const { width, height } = readWindowViewport();
      if (!force && !shouldResyncViewport(profileRef.current, width, height)) {
        return;
      }
      const next = detectViewportProfile(width, height);
      applyViewportProfile(next);
      profileRef.current = next;
      setProfile((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.viewportClass === next.viewportClass &&
        prev.rootFontPercent === next.rootFontPercent
          ? prev
          : next
      );
    };

    const handleResize = () => sync(false);
    const handleOrientationChange = () => sync(true);

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, []);

  return profile;
}
