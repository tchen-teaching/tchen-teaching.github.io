const banner = document.querySelector('.intro');
const currents = document.querySelector('.currents');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const desktop = matchMedia('(min-width: 741px)');

// Stagger soft swaths of light over the street map, keeping the roads fixed.
const branches = Array.from(currents.children, (path, i) => {
  const length = path.getTotalLength();
  const width = [102, 68, 130, 87, 105, 82][i];
  path.setAttribute('stroke-dasharray', width + ' 1200');
  return { path, length, width, delay: [0, .07, .05, .14, .02, .16][i] };
});

function updateMap() {
  const bottom = banner.getBoundingClientRect().bottom;
  const y = Math.max(0, window.scrollY);
  if (!desktop.matches || !motion.matches || bottom <= 0 || y === 0) {
    currents.style.visibility = 'hidden';
    return;
  }
  currents.style.visibility = 'visible';
  const progress = y / (y + bottom);
  for (const { path, length, width, delay } of branches) {
    const t = Math.max(0, (progress - delay) / (0.92 - delay));
    path.setAttribute('stroke-dashoffset', width + 60 - t * (length + width + 120));
  }
}

window.addEventListener('scroll', updateMap, { passive: true });
window.addEventListener('resize', updateMap);
motion.addEventListener('change', updateMap);
updateMap();
