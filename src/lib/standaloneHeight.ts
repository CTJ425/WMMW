// iOS home-screen apps (viewport-fit=cover, black-translucent status bar) draw on the
// whole screen, but WebKit sizes the layout viewport one status bar (~50pt) short:
// innerHeight, 100dvh and `position: fixed; bottom: 0` all stop above the home
// indicator and leave a blank band. In that mode the app owns the full screen, so
// size the shell from the screen instead. Sets on <html>:
//   --app-h    full height for `.app`
//   --app-gap  how far that reaches past the layout viewport (for bottom-pinned layers)
// Only for iOS standalone (`navigator.standalone`), and only when the window spans
// the screen's width (not iPad Split View); everything else keeps the CSS fallbacks.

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
    if (Math.abs(window.innerWidth - screenW) > 1) {
      root.style.removeProperty('--app-h');
      root.style.removeProperty('--app-gap');
      return;
    }
    const height = Math.max(window.innerHeight, screenH);
    root.style.setProperty('--app-h', `${height}px`);
    root.style.setProperty('--app-gap', `${height - window.innerHeight}px`);
  };

  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
