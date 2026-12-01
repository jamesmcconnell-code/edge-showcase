/*
 * Skills block
 * Numbered cards: a skill and the evidence for it.
 *
 * Authoring (Google Doc / Word table):
 * | Skills         |                                              |
 * | Creativity     | One or two sentences showing it in action.  |
 * | Resourcefulness| ...                                          |
 *
 * Column 1 is the skill name, column 2 the proof. Extra columns are ignored.
 */

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

export default function decorate(block) {
  const list = el('ol', 'skills-list');

  [...block.children].forEach((row) => {
    const [nameCell, proofCell] = row.children;
    if (!nameCell || !nameCell.textContent.trim()) return;
    const item = el('li', 'skills-item');

    const num = el('span', 'skills-num');
    num.setAttribute('aria-hidden', 'true');
    num.textContent = String(list.children.length + 1).padStart(2, '0');

    const name = el('h3', 'skills-name');
    name.textContent = nameCell.textContent.trim();

    const proof = el('div', 'skills-proof');
    if (proofCell) {
      if (!proofCell.children.length && proofCell.textContent.trim()) {
        const p = el('p');
        p.textContent = proofCell.textContent.trim();
        proof.append(p);
      } else {
        proof.append(...proofCell.childNodes);
      }
    }

    item.style.setProperty('--i', list.children.length);
    item.append(num, name, proof);
    list.append(item);
  });

  block.replaceChildren(list);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  block.classList.add('is-waiting');
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      block.classList.replace('is-waiting', 'is-in');
      io.disconnect();
    }
  }, { threshold: 0.2 });
  io.observe(block);
}
