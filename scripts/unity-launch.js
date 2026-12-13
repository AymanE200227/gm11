(() => {
  const canvas = document.querySelector('#unity-canvas');
  const loader = document.createElement('script');
  const loading = document.querySelector('#unity-loading-container');
  const bar = document.querySelector('#unity-progress-bar-full');
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
  const percentLabel = document.createElement('output');
  percentLabel.style.cssText = 'display:block;text-align:center;color:#ffdf91;font:bold 18px system-ui;margin-top:12px';
  document.querySelector('#unity-loading-bar').appendChild(percentLabel);
  let lastPercent = -1;
  let failed = false;

  function notify(type, fields = {}) {
    if (parent !== window) parent.postMessage({type, ...fields}, '*');
  }

  function fail(error) {
    if (failed) return;
    failed = true;
    console.error(error);
    loading.style.display = 'none';
    const warning = document.querySelector('#unity-warning');
    warning.textContent = 'ما قدرناش نحمّلو اللعبة. عاود جرّب.';
    warning.style.display = 'block';
    notify('game11-arcade-error', {reason: 'assets'});
  }

  function progress(value) {
    const percent = Math.floor(value * 100);
    if (failed || percent <= lastPercent) return;
    lastPercent = percent;
    percentLabel.textContent = percent + '%';
    bar.style.width = percent + '%';
    notify('game11-arcade-progress', {value});
  }

  if (mobile) {
    const viewport = document.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
    document.head.appendChild(viewport);
    document.querySelector('#unity-container').className = 'unity-mobile';
    canvas.className = 'unity-mobile';
  }

  const config = {
    dataUrl: 'Build/SaleTram.data',
    frameworkUrl: 'Build/SaleTram.framework.js',
    codeUrl: 'Build/SaleTram.wasm',
    streamingAssetsUrl: 'StreamingAssets',
    fullscreenElementID: 'unity-fullscreen-container',
    companyName: 'DefaultCompany',
    productName: 'MoroccanRailRunner_Unity',
    productVersion: '0.1.0',
    showBanner(message, type) {
      if (type === 'error') fail(message);
      else console.warn(message);
    }
  };

  loading.style.display = 'block';
  loader.src = 'Build/SaleTram.loader.js';
  loader.onerror = fail;
  loader.onload = async () => {
    try {
      const instance = await createUnityInstance(canvas, config, progress);
      if (failed) return;
      window.game11Unity = instance;
      loading.style.display = 'none';
      document.querySelector('#unity-fullscreen-button').onclick = () => instance.SetFullscreen(1);
      notify('game11-arcade-ready');
      canvas.focus();
    } catch (error) {
      fail(error);
    }
  };
  document.body.appendChild(loader);
})();
