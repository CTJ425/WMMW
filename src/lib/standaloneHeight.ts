// iOS home-screen apps (viewport-fit=cover, black-translucent status bar) can get a layout
// viewport one status bar (~50pt) shorter than the screen. WebKit clips everything to that
// viewport, so a taller shell is cut off (tried in 0.7.2) and the strip under it cannot be
// painted. The viewport then already ends above the home indicator, so reserving
// env(safe-area-inset-bottom) as well doubles the blank band. In that case set
// --safe-bottom to 0 on <html>; otherwise leave the CSS default (the inset).
// Only for iOS standalone (`navigator.standalone`) and a window as wide as the screen
// (not iPad Split View).

const SHORT_BY = 20;

const isIosStandalone = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function trackStandaloneHeight() {
  if (!isIosStandalone()) return;
  const root = document.documentElement;

  const update = () => {
    const landscape = window.innerWidth > window.innerHeight;
    const long = Math.max(screen.width, screen.height);
    const short = Math.min(screen.width, screen.height);
    const screenW = landscape ? long : short;
    const screenH = landscape ? short : long;
    const fullWidth = Math.abs(window.innerWidth - screenW) <= 1;
    if (fullWidth && screenH - window.innerHeight >= SHORT_BY) {
      root.style.setProperty('--safe-bottom', '0px');
    } else {
      root.style.removeProperty('--safe-bottom');
    }
  };

  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
