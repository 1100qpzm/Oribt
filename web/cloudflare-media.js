(() => {
  'use strict';

  const probeTimeoutMs = 8000;
  const searchTimeoutMs = 16000;
  const playbackTimeoutMs = 30000;

  function candidateNames(stem, extensions) {
    return extensions.flatMap(extension => [`${stem}.${extension}`, `${stem}.${extension.toUpperCase()}`]);
  }

  async function findAsset(base, names, probe) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), searchTimeoutMs);
    try {
      for (const name of names) {
        if (controller.signal.aborted) break;
        const url = `${base}/${encodeURIComponent(name)}`;
        if (await probe(url, controller.signal)) return {name, url};
      }
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function testImage(url, signal) {
    return new Promise(resolve => {
      const image = new Image();
      const timer = setTimeout(() => finish(false), probeTimeoutMs);
      let finished = false;

      function finish(loaded) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', fail);
        image.onload = image.onerror = null;
        if (!loaded) image.removeAttribute('src');
        resolve(loaded);
      }

      function fail() {
        finish(false);
      }

      if (signal.aborted) return fail();
      signal.addEventListener('abort', fail, {once:true});
      image.onload = async () => {
        try {
          await image.decode?.();
          finish(image.naturalWidth > 0);
        } catch {
          fail();
        }
      };
      image.onerror = fail;
      image.src = url;
    });
  }

  function loadElement(element, url, {preload, readyState, timeoutMs, signal}) {
    return new Promise((resolve, reject) => {
      const events = ['loadedmetadata', 'loadeddata', 'canplay', 'seeked', 'error'];
      const timer = setTimeout(() => finish(Error('미디어 재생 준비 시간 초과')), timeoutMs);

      function finish(error) {
        clearTimeout(timer);
        for (const event of events) element.removeEventListener(event, check);
        signal?.removeEventListener('abort', abort);
        if (error) reject(error);
        else resolve();
      }

      function abort() {
        finish(new DOMException('Cancelled', 'AbortError'));
      }

      function check() {
        if (element.error) finish(Error('미디어 읽기 또는 디코딩 오류'));
        else if (element.readyState >= readyState && !element.seeking) finish();
      }

      if (signal?.aborted) return abort();
      signal?.addEventListener('abort', abort, {once:true});
      for (const event of events) element.addEventListener(event, check);
      element.preload = preload;
      element.src = url;
      element.load();
    });
  }

  async function testMedia(kind, url, signal) {
    const element = document.createElement(kind);
    try {
      await loadElement(element, url, {preload:'metadata', readyState:1, timeoutMs:probeTimeoutMs, signal});
      return Number.isFinite(element.duration) && element.duration > 0;
    } catch {
      return false;
    } finally {
      element.removeAttribute('src');
      element.load();
    }
  }

  const audioNames = candidateNames('track', ['mp3', 'ogg', 'wav', 'm4a', 'flac', 'opus', 'aac']);
  const imageNames = candidateNames('bg', ['jpg', 'png', 'jpeg', 'webp', 'avif', 'gif', 'bmp']);
  const videoNames = candidateNames('bg', ['mp4', 'webm']);

  window.OrbitCloudflareMedia = Object.freeze({
    findAudio: base => findAsset(base, audioNames, (url, signal) => testMedia('audio', url, signal)),
    findImage: base => findAsset(base, imageNames, testImage),
    findVideo: base => findAsset(base, videoNames, (url, signal) => testMedia('video', url, signal)),
    prepareElement: (element, url, {signal} = {}) => loadElement(element, url, {
      preload:'auto', readyState:3, timeoutMs:playbackTimeoutMs, signal
    })
  });
})();
