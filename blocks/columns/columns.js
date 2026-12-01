/**
 * Strips tracking params (utm_*) from an external URL.
 * @param {string} href
 * @returns {string}
 */
function cleanHref(href) {
  try {
    const url = new URL(href, window.location);
    [...url.searchParams.keys()]
      .filter((key) => key.startsWith('utm_'))
      .forEach((key) => url.searchParams.delete(key));
    return url.href;
  } catch {
    return href;
  }
}

/**
 * Returns true when a link points at this site.
 * @param {HTMLAnchorElement} a
 */
function isInternal(a) {
  try {
    return new URL(a.href, window.location).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Showcase variant: turns a simple image + text columns row into a
 * client spotlight card (index, title, tag chips, CTA row).
 * Authors only write: heading, "A · B · C" line, and links.
 * @param {Element} block
 */
function decorateShowcase(block) {
  const all = [...document.querySelectorAll('.columns.showcase')];
  const index = all.indexOf(block) + 1;

  [...block.children].forEach((row) => {
    const cols = [...row.children];
    const media = cols.find((col) => col.classList.contains('columns-img-col'));
    const body = cols.find((col) => col !== media);
    if (!body) return;

    row.classList.add('columns-showcase-row');
    if (media) {
      media.classList.add('columns-showcase-media');
      row.classList.add(cols.indexOf(media) === 0 ? 'media-left' : 'media-right');
    }
    body.classList.add('columns-showcase-body');

    // eyebrow index, e.g. "01"
    if (index > 0) {
      const eyebrow = document.createElement('p');
      eyebrow.className = 'columns-showcase-index';
      eyebrow.textContent = String(index).padStart(2, '0');
      body.prepend(eyebrow);
    }

    // first link-free paragraph with "·" separators -> tag chips
    const meta = [...body.querySelectorAll(':scope > p')]
      .find((p) => !p.querySelector('a') && p.textContent.includes('·'));
    if (meta) {
      const tags = document.createElement('ul');
      tags.className = 'columns-showcase-tags';
      meta.textContent.split('·').map((t) => t.trim()).filter(Boolean).forEach((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        tags.append(li);
      });
      meta.replaceWith(tags);
    }

    // link paragraphs -> one action row
    const linkParas = [...body.querySelectorAll(':scope > p')].filter((p) => p.querySelector('a'));
    if (!linkParas.length) return;
    const actions = document.createElement('div');
    actions.className = 'columns-showcase-actions';

    linkParas.forEach((p) => {
      const links = [...p.querySelectorAll('a')];
      const internal = links.find(isInternal);
      const a = document.createElement('a');
      if (internal) {
        a.href = internal.getAttribute('href');
        a.textContent = p.textContent.trim();
        a.className = 'button primary';
      } else {
        // authors sometimes split "Visit" and "site.com" into two links
        const best = links.find((l) => !l.search) || links[0];
        a.href = cleanHref(best.href);
        a.textContent = p.textContent.replace(/\s+/g, ' ').trim();
        a.className = 'columns-showcase-external';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.title = a.textContent;
      actions.append(a);
      p.remove();
    });

    // primary CTA first
    [...actions.querySelectorAll('.button')].forEach((btn) => actions.prepend(btn));
    body.append(actions);
  });
}

export default function decorate(block) {
  const cols = [...block.firstElementChild.children];
  block.classList.add(`columns-${cols.length}-cols`);

  // setup image columns
  [...block.children].forEach((row) => {
    [...row.children].forEach((col) => {
      const pic = col.querySelector('picture');
      if (pic) {
        const picWrapper = pic.closest('div');
        if (picWrapper && picWrapper.children.length === 1) {
          // picture is only content in column
          picWrapper.classList.add('columns-img-col');
        }
      }
    });
  });

  if (block.classList.contains('showcase')) decorateShowcase(block);
}
