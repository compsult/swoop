import { describe, expect, it } from 'vitest';
import { detectViewportProfile, shouldResyncViewport } from './viewport';

describe('viewport detection & adaptive root scale', () => {
  it('classifies compact and standard phones in portrait', () => {
    const se = detectViewportProfile(375, 667);
    expect(se.viewportClass).toBe('phone');
    expect(se.orientation).toBe('portrait');
    expect(se.rootFontPercent).toBe(87.5);
    expect(se.isCompactHeight).toBe(true);

    const iphone14 = detectViewportProfile(390, 844);
    expect(iphone14.viewportClass).toBe('phone');
    expect(iphone14.orientation).toBe('portrait');
    expect(iphone14.rootFontPercent).toBe(93.75);
    expect(iphone14.isCompactHeight).toBe(false);
  });

  it('classifies portrait tablets by width so height changes during scroll never shift scale', () => {
    const compactTab = detectViewportProfile(600, 960);
    expect(compactTab.viewportClass).toBe('tablet-portrait');
    expect(compactTab.orientation).toBe('portrait');
    expect(compactTab.rootFontPercent).toBe(87.5);

    const ipadToolbarOpen = detectViewportProfile(768, 920);
    const ipadToolbarHidden = detectViewportProfile(768, 1024);
    expect(ipadToolbarOpen.viewportClass).toBe('tablet-portrait');
    expect(ipadToolbarOpen.rootFontPercent).toBe(90.625);
    expect(ipadToolbarHidden.rootFontPercent).toBe(90.625);

    const galaxyTab = detectViewportProfile(800, 1280);
    expect(galaxyTab.viewportClass).toBe('tablet-portrait');
    expect(galaxyTab.rootFontPercent).toBe(90.625);

    const ipadAirToolbarOpen = detectViewportProfile(820, 1080);
    const ipadAirToolbarHidden = detectViewportProfile(820, 1180);
    expect(ipadAirToolbarOpen.viewportClass).toBe('tablet-portrait');
    expect(ipadAirToolbarOpen.rootFontPercent).toBe(93.75);
    expect(ipadAirToolbarHidden.rootFontPercent).toBe(93.75);

    const ipadPro12 = detectViewportProfile(1024, 1366);
    expect(ipadPro12.viewportClass).toBe('tablet-portrait');
    expect(ipadPro12.rootFontPercent).toBe(93.75);
  });

  it('ignores height-only resize events (browser toolbar hide/show during scroll) but resyncs on width or orientation change', () => {
    const ipad = detectViewportProfile(768, 940);
    // Browser address bar hides during scroll -> height increases at same width
    expect(shouldResyncViewport(ipad, 768, 1024)).toBe(false);
    // Browser address bar shows again -> height decreases at same width
    expect(shouldResyncViewport(ipad, 768, 900)).toBe(false);

    // Split-screen width change -> must resync
    expect(shouldResyncViewport(ipad, 600, 940)).toBe(true);
    // Rotation to landscape -> must resync
    expect(shouldResyncViewport(ipad, 1024, 768)).toBe(true);
  });

  it('classifies landscape tablets and adapts to shorter viewport heights', () => {
    const compactLandscape = detectViewportProfile(960, 600);
    expect(compactLandscape.viewportClass).toBe('tablet-landscape');
    expect(compactLandscape.orientation).toBe('landscape');
    expect(compactLandscape.rootFontPercent).toBe(81.25);

    const ipadLandscape = detectViewportProfile(1024, 768);
    expect(ipadLandscape.viewportClass).toBe('tablet-landscape');
    expect(ipadLandscape.orientation).toBe('landscape');
    expect(ipadLandscape.rootFontPercent).toBe(87.5);
  });

  it('classifies desktop screens and never inflates above 100%', () => {
    const desktop = detectViewportProfile(1440, 900);
    expect(desktop.viewportClass).toBe('desktop');
    expect(desktop.orientation).toBe('landscape');
    expect(desktop.rootFontPercent).toBe(100);

    const shortDesktop = detectViewportProfile(1440, 720);
    expect(shortDesktop.viewportClass).toBe('desktop');
    expect(shortDesktop.rootFontPercent).toBe(93.75);
  });
});
