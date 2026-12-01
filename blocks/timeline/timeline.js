/*
 * Timeline block
 * A vertical story whose line fills in as you scroll. Each row is one step.
 *
 * Authoring (Google Doc / Word table):
 * | Timeline                 |                                         |              |
 * | Day 1                    | ### Heading + paragraph(s)              | (optional img) |
 * | **First test on iPhone** | ### Heading + paragraph(s)              |              |
 *
 * - Column 1: a short label (when / phase). Make it **bold** to mark the
 *   step as a milestone (bigger marker, accent colour).
 * - Column 2: the step's content.
 * - Column 3 (optional): an image.
 * A row with a single cell is treated as content with no label.
 */

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
}

function moveChildren(cell) {
  const frag = document.createDocumentFragment();
  if (!cell) return frag;
  if (!cell.children.length && cell.textContent.trim()) {
    frag.append(el('p', '', cell.textContent.trim()));
  } else {
    frag.append(...cell.childNodes);
  }
  return frag;
}

export default function decorate(block) {
  const list = el('ol', 'timeline-list');

  [...block.children].forEach((row, i) => {
    const cells = [...row.children].filter((c) => c.textContent.trim() || c.querySelector('picture'));
    if (!cells.length) return;

    let labelCell = null;
    let bodyCell;
    let mediaCell = null;
    if (cells.length === 1) {
      [bodyCell] = cells;
    } else {
      [labelCell, bodyCell, mediaCell] = cells;
      // tolerate an image placed in the content column
      if (!mediaCell && bodyCell.querySelector('picture') && !bodyCell.textContent.trim()) {
        mediaCell = bodyCell;
        bodyCell = null;
      }
    }

    const milestone = labelCell && !!labelCell.querySelector('strong, b');
    const item = el('li', `timeline-item${milestone ? ' is-milestone' : ''}`);
    item.style.setProperty('--i', i);

    const marker = el('span', 'timeline-marker');
    marker.setAttribute('aria-hidden', 'true');

    const label = labelCell ? el('p', 'timeline-label', labelCell.textContent.trim()) : null;
    const body = el('div', 'timeline-body', label, moveChildren(bodyCell));
    if (mediaCell) {
      const media = el('div', 'timeline-media', moveChildren(mediaCell));
      body.append(media);
    }
    item.append(marker, body);
    list.append(item);
  });

  const track = el('div', 'timeline-track', el('div', 'timeline-progress'));
  track.setAttribute('aria-hidden', 'true');
  block.replaceChildren(track, list);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = [...list.children];
  if (reduced || !('IntersectionObserver' in window)) {
    block.classList.add('is-static');
    items.forEach((it) => it.classList.add('is-visible', 'is-reached'));
    return;
  }

  // reveal items as they arrive
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add('is-visible');
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  items.forEach((it) => io.observe(it));

  // fill the line up to the middle of the viewport
  const progress = track.firstChild;
  let ticking = false;
  const update = () => {
    ticking = false;
    const rect = list.getBoundingClientRect();
    const focus = window.innerHeight * 0.6;
    const pct = Math.min(1, Math.max(0, (focus - rect.top) / rect.height));
    progress.style.transform = `scaleY(${pct})`;
    items.forEach((it) => {
      const m = it.querySelector('.timeline-marker').getBoundingClientRect();
      it.classList.toggle('is-reached', m.top + m.height / 2 < focus);
    });
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  const active = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      update();
    } else {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      update();
    }
  });
  active.observe(block);
}
