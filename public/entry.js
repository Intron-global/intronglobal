// Only the unlocalized landing page on static hosting needs a lookup.
(async () => {
  if (window.self !== window.top) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1800);
  let locale = 'en';
  try {
    const result = await fetch('https://intronglobal.dlwnsdn0825.workers.dev/api/language', {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
    });
    if (result.ok) {
      const data = await result.json();
      if (data.locale === 'en-kr') locale = 'en-kr';
    }
  } catch {
    // Keep the previous English default if the Worker is unavailable.
  } finally {
    clearTimeout(timeout);
  }
  location.replace(locale + '/' + location.search + location.hash);
})();
