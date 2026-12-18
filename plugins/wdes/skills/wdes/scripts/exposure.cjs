// Serialized by Playwright for first-screen audits and post-interaction checks.
async function geometry(element) {
  const box = element.getBoundingClientRect();
  const entry = await new Promise(resolve => {
    const observer = new IntersectionObserver(([value]) => {
      observer.disconnect();
      resolve(value);
    });
    observer.observe(element);
  });
  const r = entry.intersectionRect;
  const painted = element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  let hits = 0;
  if (painted && r.width > 0 && r.height > 0) {
    for (const x of [.15, .5, .85]) {
      for (const y of [.15, .5, .85]) {
        const top = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
        if (top && (element.contains(top) ||
            (top.contains(element) && getComputedStyle(element).pointerEvents === 'none'))) hits++;
      }
    }
  }
  let state = 'full';
  if (!painted || !box.height || !box.width) state = 'hidden';
  else if (r.width <= 0 || r.height <= 0) state = 'outside';
  else if (!hits) state = 'covered';
  else if (entry.intersectionRatio < .999 || hits < 9) state = 'partial';
  return {
    state, top_px: Math.round(box.top), bottom_px: Math.round(box.bottom),
    distance_below_px: Math.max(0, Math.round(box.top - document.documentElement.clientHeight)),
    intersection_ratio: Math.round(entry.intersectionRatio * 1000) / 1000, exposed_samples: hits,
  };
}
