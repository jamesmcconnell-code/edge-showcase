/*
 * Stats block
 * A row of big numbers that count up when they scroll into view.
 *
 * Authoring (Google Doc / Word table):
 * | Stats    |                                   |
 * | 2 weeks  | from first idea to App Store review |
 * | 1        | person: design, code and website  |
 * | 0        | bank logins required              |
 *
 * Column 1 is the figure (any text; the first number in it animates).
 * Column 2 is the caption.
 */

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function countUp(node, prefix, target, suffix, decimals) {
  const duration = 1100;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 4;
    node.textContent = `${prefix}${(target * eased).toFixed(decimals)}${suffix}`;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export default function decorate(block) {
  const list = el('ul', 'stats-list');
  const animated = [];

  [...block.children].forEach((row) => {
    const [figCell, capCell] = row.children;
    if (!figCell) return;
    const figure = figCell.textContent.trim();
    const caption = capCell ? capCell.textContent.trim() : '';
    if (!figure && !caption) return;

    const item = el('li', 'stats-item');
    const value = el('span', 'stats-value', figure);
    item.append(value, el('span', 'stats-caption', caption));
    list.append(item);

    const match = figure.match(/^(\D*?)(\d+(?:\.\d+)?)(.*)$/);
    if (match) {
      const [, prefix, num, suffix] = match;
      const decimals = (num.split('.')[1] || '').length;
      animated.push(() => countUp(value, prefix, parseFloat(num), suffix, decimals));
      value.setAttribute('aria-label', figure);
    }
  });

  block.replaceChildren(list);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window) || !animated.length) return;

  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      block.classList.add('is-in');
      animated.forEach((run) => run());
      io.disconnect();
    }
  }, { threshold: 0.4 });
  io.observe(block);
}
