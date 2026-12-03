// Drive the native thumbs from actual scroll events. Their gutters and hit areas
// stay in place, including when a mouse drag pauses or reverses direction.
(() => {
  if (!window.pathCaption) return;
  const property = '--path-scroll-thumb';
  const hidden = 'transparent';
  const visible = 'rgb(108, 110, 115)';
  CSS.registerProperty({name: property, syntax: '<color>', inherits: true, initialValue: hidden});
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    @media (forced-colors:none) {
      * { --path-scroll-thumb:transparent; scrollbar-color:var(--path-scroll-thumb) transparent !important; }
      html, body { scrollbar-color:auto !important; }
      ::-webkit-scrollbar-thumb { background-color:var(--path-scroll-thumb) !important; }
    }`);
  const states = new WeakMap();
  function paint(node, state, color, duration) {
    const current = getComputedStyle(node).getPropertyValue(property);
    state.animation?.cancel();
    node.style.setProperty(property, color);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.body?.dataset.uiMotion === 'off') return;
    state.animation = node.animate([{[property]:current}, {[property]:color}], {duration, easing:'ease-out'});
  }
  function reveal(node) {
    let state = states.get(node);
    if (!state) {state = {}; states.set(node, state);}
    if (!state.visible) {
      state.visible = true;
      paint(node, state, visible, 140);
    }
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      state.visible = false;
      paint(node, state, hidden, 240);
    }, 550);
  }
  function onScroll(event) {
    if (matchMedia('(forced-colors: active)').matches) return;
    if (event.target === document) {
      reveal(document.documentElement);
      if (document.body) reveal(document.body);
    } else if (event.target instanceof Element) {
      reveal(event.target);
    }
  }
  function attach(root) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    root.addEventListener('scroll', onScroll, {capture:true, passive:true});
  }
  window.pathDesktopScrollRoot = attach;
  attach(document);
})();
