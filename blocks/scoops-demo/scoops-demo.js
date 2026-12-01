/*
 * Scoops Demo block
 * A pretend iPhone running a miniature Scoops. Visitors log a fake scoop
 * (amount -> category -> save) and watch the cash flow update, then get
 * nudged to download the real app. Nothing is stored.
 *
 * Authoring (Google Doc / Word table):
 * | Scoops Demo                                         |                    |
 * | (app icon image)                                    |                    |
 * | Eyebrow line, H1, intro paragraph                   |                    |
 * | **_Download on the App Store_** (link)              |                    |
 * | _Visit the Scoops site_ (link)                      |                    |
 * | Starting cash                                       | $1,740.00          |
 * | Paycheck                                            | $950.00            |
 * | App Store                                           | (App Store link)   |
 *
 * Every row is optional. Rows whose first cell is a known setting
 * (Starting cash, Paycheck, App Store) configure the phone; everything
 * else is content for the text column. The first image becomes the app icon.
 *
 * DOM is built with createElement only (the site's CSP requires Trusted
 * Types, so no innerHTML).
 */

const DEFAULT_APP_STORE = 'https://apps.apple.com/us/app/scoops-spending/id6833195091';

const SETTINGS = {
  'starting cash': 'cash',
  'available cash': 'cash',
  paycheck: 'paycheck',
  'app store': 'appStore',
  'app store link': 'appStore',
};

const CATEGORIES = [
  {
    id: 'restaurants', label: 'Restaurants', emoji: '🍕', color: '#f59e0b', hint: 'Pizza',
  },
  {
    id: 'groceries', label: 'Groceries', emoji: '🛒', color: '#34c759', hint: 'Weekly groceries',
  },
  {
    id: 'transportation', label: 'Transportation', emoji: '🚗', color: '#1a8cff', hint: 'Gas',
  },
  {
    id: 'shopping', label: 'Shopping', emoji: '🛍️', color: '#af52de', hint: 'New sneakers',
  },
  {
    id: 'fun', label: 'Fun', emoji: '🎬', color: '#ff375f', hint: 'Movie night',
  },
  {
    id: 'bills', label: 'Bills', emoji: '💡', color: '#5e6b85', hint: 'Phone bill',
  },
];

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const fmt = (cents) => money.format(cents / 100);
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- tiny DOM helpers ---------- */

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  });
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  el.append(...children);
  return el;
}

function icon(name) {
  const paths = {
    overview: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    activity: 'M5 5h14v14H5zM8 9h8M8 12h8M8 15h5',
    scoops: 'M12 3a9 9 0 1 0 9 9h-9z M14 1.5v8.5h8.5A8.5 8.5 0 0 0 14 1.5z',
    periods: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    settings: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
    back: 'M14 6H9.5a1 1 0 0 0-.7.3L4 12l4.8 5.7a1 1 0 0 0 .7.3H20V6zM11 9.5l5 5M16 9.5l-5 5',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    reset: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4',
  };
  const filled = ['overview', 'scoops'].includes(name);
  return s('svg', {
    viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: `sd-icon sd-icon-${name}`,
  }, s('path', {
    d: paths[name],
    fill: filled ? 'currentColor' : 'none',
    stroke: filled ? 'none' : 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  }));
}

function animateNumber(el, from, to, duration = 700) {
  if (from === to || reducedMotion()) {
    el.textContent = fmt(to);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    el.textContent = fmt(Math.round(from + (to - from) * eased));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  el.classList.remove('sd-bump');
  // restart the bump animation
  // eslint-disable-next-line no-void
  void el.offsetWidth;
  el.classList.add('sd-bump');
}

function parseCents(text, fallback) {
  const n = parseFloat(String(text || '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : fallback;
}

/* ---------- authored content ---------- */

function readAuthoring(block) {
  const config = {};
  const content = h('div', { class: 'scoops-demo-content' });
  let appIcon = null;

  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (!cells.length) return;
    const key = cells[0].textContent.trim().toLowerCase().replace(/:$/, '');
    if (cells.length > 1 && SETTINGS[key] && !cells[0].querySelector('h1,h2,h3,picture')) {
      const link = cells[1].querySelector('a');
      config[SETTINGS[key]] = link ? link.href : cells[1].textContent.trim();
      return;
    }
    cells.forEach((cell) => {
      // bare text cells have no element children
      if (!cell.children.length && cell.textContent.trim()) {
        content.append(h('p', { text: cell.textContent.trim() }));
        return;
      }
      [...cell.children].forEach((el) => {
        const pic = el.tagName === 'PICTURE' ? el : el.querySelector('picture');
        if (pic && !appIcon && el.textContent.trim() === '') {
          appIcon = pic;
          return;
        }
        content.append(el);
      });
    });
  });

  const storeLink = content.querySelector('a[href*="apps.apple.com"]');
  const appStore = config.appStore || (storeLink && storeLink.href) || DEFAULT_APP_STORE;

  return {
    content,
    appIcon,
    appStore,
    cash: parseCents(config.cash, 174000),
    paycheck: parseCents(config.paycheck, 95000),
  };
}

/* ---------- the demo ---------- */

export default function decorate(block) {
  const authored = readAuthoring(block);
  const { content, appIcon, appStore } = authored;

  const state = {
    cash: authored.cash,
    paycheck: authored.paycheck,
    extra: 0,
    entries: [{
      type: 'income', name: 'Paycheck', category: 'Paycheck', cents: authored.paycheck, date: new Date(),
    }],
    sheetMode: null, // 'scoop' | 'income'
    amount: '',
    category: null,
    openedAt: 0,
    saves: 0,
    seenChart: false,
  };

  const scoopsOut = () => state.entries
    .filter((e) => e.type === 'scoop').reduce((sum, e) => sum + e.cents, 0);
  const totals = () => {
    const out = scoopsOut();
    const income = state.paycheck + state.extra;
    return {
      available: state.cash + state.extra - out,
      income,
      out,
      net: income - out,
    };
  };

  /* --- text column --- */
  if (appIcon) {
    const img = appIcon.querySelector('img');
    if (img) img.loading = 'eager';
    content.prepend(h('div', { class: 'scoops-demo-appicon' }, appIcon));
  }
  const heading = content.querySelector(':scope > h1, :scope > h2');
  const before = heading && heading.previousElementSibling;
  if (before && before.tagName === 'P' && !before.querySelector('a, picture')) {
    before.classList.add('scoops-demo-eyebrow');
  }

  const buttons = [...content.querySelectorAll(':scope > .button-wrapper')];
  if (buttons.length) {
    const actions = h('div', { class: 'scoops-demo-actions' });
    buttons[0].before(actions);
    actions.append(...buttons);
  }
  content.querySelectorAll('a[href*="apps.apple.com"]').forEach((a) => {
    a.target = '_blank';
    a.rel = 'noopener';
  });

  const nudgeTitle = h('p', { class: 'scoops-demo-nudge-title' });
  const nudgeText = h('p', { class: 'scoops-demo-nudge-text' });
  const nudge = h(
    'div',
    { class: 'scoops-demo-nudge', hidden: true, 'aria-live': 'polite' },
    nudgeTitle,
    nudgeText,
    h(
      'div',
      { class: 'scoops-demo-nudge-actions' },
      h('a', {
        class: 'button accent', href: appStore, target: '_blank', rel: 'noopener', text: 'Get Scoops on the App Store',
      }),
      h('button', {
        type: 'button', class: 'scoops-demo-reset', text: 'Start over', onclick: () => reset(), // eslint-disable-line no-use-before-define
      }),
    ),
  );

  /* --- phone chrome --- */
  const now = new Date();
  const clock = h('span', {
    class: 'sd-clock',
    text: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/, ''),
  });
  const statusBar = h(
    'div',
    { class: 'sd-status', 'aria-hidden': 'true' },
    clock,
    h('span', { class: 'sd-island' }),
    h('span', { class: 'sd-status-icons' }, h('i', { class: 'sd-signal' }), h('i', { class: 'sd-battery' })),
  );
  const live = h('div', { class: 'sd-sr', 'aria-live': 'polite' });
  const toast = h('div', { class: 'sd-toast', role: 'status' });
  let toastTimer;
  function showToast(...parts) {
    toast.replaceChildren(...parts);
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 3200);
  }

  /* --- overview screen --- */
  const availableEl = h('span', { class: 'sd-cash-amount', text: fmt(totals().available) });
  const tile = (label, cents, glyph, extraClass = '') => {
    const value = h('span', { class: 'sd-tile-value', text: fmt(cents) });
    const el = h(
      'div',
      { class: `sd-tile ${extraClass}` },
      h('span', { class: 'sd-tile-label' }, h('span', { class: 'sd-tile-glyph', 'aria-hidden': 'true', text: glyph }), label),
      value,
    );
    return { el, value };
  };
  const tPay = tile('Paycheck', state.paycheck, '💼');
  const tExtra = tile('Extra income', 0, '＋');
  const tIncome = tile('Total income', state.paycheck, '↙');
  const tOut = tile('Scoops out', 0, '↗');
  const tNet = tile('Net remaining', state.paycheck, '◉', 'sd-tile-wide');

  const coach = h('span', { class: 'sd-coach', 'aria-hidden': 'true', text: 'Try it! Tap here' });
  const addScoopBtn = h(
    'button',
    {
      type: 'button', class: 'sd-quick sd-quick-scoop', onclick: () => openSheet('scoop'), // eslint-disable-line no-use-before-define
    },
    icon('minus'),
    'Add a scoop',
    coach,
  );
  const addIncomeBtn = h('button', {
    type: 'button', class: 'sd-quick', onclick: () => openSheet('income'), // eslint-disable-line no-use-before-define
  }, icon('plus'), 'Add income');
  const newPeriodBtn = h('button', {
    type: 'button',
    class: 'sd-quick sd-quick-wide',
    onclick: () => showToast(
      'New pay periods carry your balance forward. ',
      h('a', {
        href: appStore, target: '_blank', rel: 'noopener', text: 'Try it in the app →',
      }),
    ),
  }, icon('reset'), 'Start a new pay period');

  const recentList = h('ul', { class: 'sd-activity' });
  const periodDate = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const overview = h(
    'section',
    { class: 'sd-view is-active', dataset: { view: 'overview' }, 'aria-label': 'Overview' },
    h('h3', { class: 'sd-title', text: 'Scoops Cash Flow' }),
    h(
      'div',
      { class: 'sd-cash' },
      h('span', { class: 'sd-cash-label', text: 'Available cash' }),
      availableEl,
      h('span', { class: 'sd-cash-sub' }, icon('arrow'), 'Scoop money out, carry the rest forward'),
    ),
    h('div', { class: 'sd-section-head' }, h('h4', { text: 'This pay period' }), h('span', { text: periodDate })),
    h('div', { class: 'sd-tiles' }, tPay.el, tExtra.el, tIncome.el, tOut.el, tNet.el),
    h('h4', { class: 'sd-h4', text: 'Quick actions' }),
    h('div', { class: 'sd-quicks' }, addScoopBtn, addIncomeBtn, newPeriodBtn),
    h('div', { class: 'sd-section-head' }, h('h4', { text: 'Recent activity' })),
    recentList,
  );

  /* --- activity screen --- */
  const allList = h('ul', { class: 'sd-activity' });
  const activity = h(
    'section',
    { class: 'sd-view', dataset: { view: 'activity' }, 'aria-label': 'Activity' },
    h('h3', { class: 'sd-title', text: 'Activity' }),
    allList,
  );

  /* --- scoops (chart) screen --- */
  const chartTotal = h('span', { class: 'sd-chart-total', text: fmt(0) });
  const donut = s('svg', { viewBox: '0 0 120 120', class: 'sd-donut', role: 'img' });
  const legend = h('ul', { class: 'sd-legend' });
  const catList = h('ul', { class: 'sd-catlist' });
  const chartEmpty = h('p', { class: 'sd-empty', text: 'Log a scoop and your chart appears here.' });
  const scoopsView = h(
    'section',
    { class: 'sd-view', dataset: { view: 'scoops' }, 'aria-label': 'Scoops chart' },
    h('h3', { class: 'sd-title', text: 'Scoops' }),
    h(
      'div',
      { class: 'sd-segmented', 'aria-hidden': 'true' },
      h('span', { class: 'sd-seg is-on', text: 'This period' }),
      h('span', { class: 'sd-seg', text: 'All history' }),
    ),
    h('div', { class: 'sd-card' }, h('span', { class: 'sd-muted', text: 'All scoops' }), chartTotal),
    h('div', { class: 'sd-card sd-chart' }, donut, legend, chartEmpty),
    catList,
  );

  const views = h('div', { class: 'sd-views' }, overview, activity, scoopsView);

  /* --- tab bar --- */
  const tabs = [
    ['overview', 'Overview'], ['activity', 'Activity'], ['scoops', 'Scoops'],
    ['periods', 'Periods'], ['settings', 'Settings'],
  ];
  const tabCoach = h('span', { class: 'sd-coach sd-coach-tab', 'aria-hidden': 'true', text: 'See where it went' });
  const tabBar = h('nav', { class: 'sd-tabbar', 'aria-label': 'Demo app tabs' }, tabs.map(([id, label]) => h(
    'button',
    {
      type: 'button',
      class: `sd-tab${id === 'overview' ? ' is-active' : ''}`,
      dataset: { tab: id },
      'aria-pressed': id === 'overview' ? 'true' : 'false',
      onclick: () => switchTab(id), // eslint-disable-line no-use-before-define
    },
    icon(id),
    h('span', { text: label }),
    id === 'scoops' ? tabCoach : null,
  )));

  /* --- add sheet --- */
  const sheetTitle = h('h3', { class: 'sd-sheet-title', id: `sd-sheet-title-${Math.random().toString(36).slice(2, 7)}` });
  const amountEl = h('output', { class: 'sd-amount', text: '$0' });
  const nameInput = h('input', {
    class: 'sd-name', type: 'text', maxlength: '24', 'aria-label': 'What was it for?', placeholder: 'What for? (optional)',
  });
  const saveBtn = h('button', {
    type: 'button', class: 'sd-save', disabled: true, text: 'Save', onclick: () => save(), // eslint-disable-line no-use-before-define
  });
  const catGrid = h('div', { class: 'sd-cats', role: 'radiogroup', 'aria-label': 'Category' }, CATEGORIES.map((c) => h(
    'button',
    {
      type: 'button',
      class: 'sd-cat',
      role: 'radio',
      'aria-checked': 'false',
      dataset: { cat: c.id },
      style: `--cat:${c.color}`,
      onclick: () => pickCategory(c.id), // eslint-disable-line no-use-before-define
    },
    h('span', { class: 'sd-cat-emoji', 'aria-hidden': 'true', text: c.emoji }),
    h('span', { text: c.label }),
  )));
  const catLabel = h('p', { class: 'sd-sheet-label', text: 'Category' });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];
  const keypad = h('div', { class: 'sd-keypad' }, keys.map((k) => h(
    'button',
    {
      type: 'button',
      class: 'sd-key',
      dataset: { key: k },
      'aria-label': k === 'back' ? 'Delete' : k,
      onclick: () => press(k), // eslint-disable-line no-use-before-define
    },
    k === 'back' ? icon('back') : k,
  )));

  const sheet = h(
    'div',
    {
      class: 'sd-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': sheetTitle.id, hidden: true,
    },
    h(
      'div',
      { class: 'sd-sheet-bar' },
      h('button', {
        type: 'button', class: 'sd-link', text: 'Cancel', onclick: () => closeSheet(), // eslint-disable-line no-use-before-define
      }),
      sheetTitle,
      saveBtn,
    ),
    amountEl,
    nameInput,
    catLabel,
    catGrid,
    keypad,
  );
  const scrim = h('div', { class: 'sd-scrim', onclick: () => closeSheet() }); // eslint-disable-line no-use-before-define

  const screen = h('div', { class: 'sd-screen' }, statusBar, views, tabBar, toast, scrim, sheet, live);
  const phone = h(
    'div',
    { class: 'sd-phone', role: 'region', 'aria-label': 'Interactive Scoops demo. Nothing you enter is saved.' },
    h('span', { class: 'sd-btn sd-btn-action', 'aria-hidden': 'true' }),
    h('span', { class: 'sd-btn sd-btn-up', 'aria-hidden': 'true' }),
    h('span', { class: 'sd-btn sd-btn-down', 'aria-hidden': 'true' }),
    h('span', { class: 'sd-btn sd-btn-power', 'aria-hidden': 'true' }),
    screen,
  );
  const stage = h(
    'div',
    { class: 'scoops-demo-stage' },
    h('div', { class: 'scoops-demo-glow', 'aria-hidden': 'true' }),
    phone,
    h('p', { class: 'scoops-demo-caption', text: 'Interactive demo · nothing you enter is saved' }),
  );

  /* ---------- rendering ---------- */

  const catById = (id) => CATEGORIES.find((c) => c.id === id);

  function entryRow(e) {
    const cat = catById(e.category);
    const isIncome = e.type === 'income';
    return h(
      'li',
      { class: `sd-entry${isIncome ? ' is-income' : ''}`, style: cat ? `--cat:${cat.color}` : null },
      h('span', { class: 'sd-entry-icon', 'aria-hidden': 'true', text: isIncome ? '💼' : cat.emoji }),
      h(
        'span',
        { class: 'sd-entry-main' },
        h('span', { class: 'sd-entry-name', text: e.name }),
        h('span', { class: 'sd-entry-cat', text: isIncome ? e.category : cat.label }),
      ),
      h(
        'span',
        { class: 'sd-entry-amt' },
        h('span', { class: 'sd-entry-value', text: `${isIncome ? '+' : '-'}${fmt(e.cents)}` }),
        h('span', { class: 'sd-entry-date', text: e.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }),
      ),
    );
  }

  function renderLists(highlightFirst) {
    const sorted = [...state.entries].reverse();
    recentList.replaceChildren(...sorted.slice(0, 3).map(entryRow));
    allList.replaceChildren(...sorted.map(entryRow));
    if (highlightFirst && recentList.firstChild) recentList.firstChild.classList.add('is-new');
  }

  function renderChart() {
    const scoops = state.entries.filter((e) => e.type === 'scoop');
    const total = scoopsOut();
    chartTotal.textContent = fmt(total);
    const byCat = CATEGORIES
      .map((c) => ({
        ...c,
        cents: scoops.filter((e) => e.category === c.id).reduce((a, e) => a + e.cents, 0),
      }))
      .filter((c) => c.cents > 0)
      .sort((a, b) => b.cents - a.cents);

    chartEmpty.hidden = byCat.length > 0;
    const r = 44;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const rings = [s('circle', {
      cx: 60, cy: 60, r, fill: 'none', stroke: '#ece6d6', 'stroke-width': 16,
    })];
    byCat.forEach((c) => {
      const len = (c.cents / total) * circ;
      rings.push(s('circle', {
        cx: 60,
        cy: 60,
        r,
        fill: 'none',
        stroke: c.color,
        'stroke-width': 16,
        'stroke-dasharray': `${Math.max(len - (byCat.length > 1 ? 1.5 : 0), 0.01)} ${circ}`,
        'stroke-dashoffset': `${-offset}`,
        transform: 'rotate(-90 60 60)',
        class: 'sd-arc',
      }));
      offset += len;
    });
    donut.replaceChildren(...rings);
    donut.setAttribute('aria-label', byCat.length
      ? `Spending by category: ${byCat.map((c) => `${c.label} ${fmt(c.cents)}`).join(', ')}`
      : 'No scoops yet');

    legend.replaceChildren(...byCat.map((c) => h('li', { style: `--cat:${c.color}`, text: c.label })));
    catList.replaceChildren(...byCat.map((c) => h(
      'li',
      { style: `--cat:${c.color}` },
      h('span', { class: 'sd-entry-icon', 'aria-hidden': 'true', text: c.emoji }),
      h('span', { class: 'sd-catlist-name', text: c.label }),
      h(
        'span',
        { class: 'sd-entry-amt' },
        h('span', { class: 'sd-entry-value', text: fmt(c.cents) }),
        h('span', { class: 'sd-entry-date', text: `${Math.round((c.cents / total) * 100)}%` }),
      ),
    )));
  }

  let prev = totals();
  function renderTotals() {
    const t = totals();
    animateNumber(availableEl, prev.available, t.available);
    animateNumber(tExtra.value, prev.income - state.paycheck, state.extra);
    animateNumber(tIncome.value, prev.income, t.income);
    animateNumber(tOut.value, prev.out, t.out);
    animateNumber(tNet.value, prev.net, t.net);
    tNet.el.classList.toggle('is-negative', t.net < 0);
    prev = t;
  }

  /* ---------- behaviour ---------- */

  function switchTab(id) {
    if (!views.querySelector(`[data-view="${id}"]`)) {
      showToast(
        `${id === 'periods' ? 'Pay period history' : 'Face ID lock, iCloud sync and backups'} live in the real app. `,
        h('a', {
          href: appStore, target: '_blank', rel: 'noopener', text: 'Get Scoops →',
        }),
      );
      return;
    }
    [...views.children].forEach((v) => v.classList.toggle('is-active', v.dataset.view === id));
    tabBar.querySelectorAll('.sd-tab').forEach((t) => {
      const on = t.dataset.tab === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    views.scrollTop = 0;
    if (id === 'scoops') {
      renderChart();
      if (state.saves && !state.seenChart) {
        state.seenChart = true;
        phone.classList.remove('coach-tab');
      }
    }
  }

  function amountCents() {
    const n = parseFloat(state.amount || '0');
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  }

  function refreshSheet() {
    amountEl.textContent = `$${state.amount || '0'}`;
    amountEl.classList.toggle('is-empty', !state.amount);
    const ready = amountCents() > 0 && (state.sheetMode === 'income' || state.category);
    saveBtn.disabled = !ready;
    catGrid.querySelectorAll('.sd-cat').forEach((b) => {
      const on = b.dataset.cat === state.category;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    const cat = catById(state.category);
    nameInput.placeholder = state.sheetMode === 'income'
      ? 'What for? e.g. Bonus'
      : `What for? e.g. ${cat ? cat.hint : 'Pizza'}`;
  }

  function press(k) {
    let a = state.amount;
    if (k === 'back') a = a.slice(0, -1);
    else if (k === '.') {
      if (!a.includes('.')) a = `${a || '0'}.`;
    } else {
      const [whole, dec] = a.split('.');
      if (dec !== undefined && dec.length >= 2) return;
      if (dec === undefined && whole.length >= 5) return;
      a = a === '0' ? k : a + k;
    }
    state.amount = a;
    const key = keypad.querySelector(`[data-key="${k}"]`);
    if (key) {
      key.classList.remove('is-pressed');
      // eslint-disable-next-line no-void
      void key.offsetWidth;
      key.classList.add('is-pressed');
    }
    refreshSheet();
  }

  function pickCategory(id) {
    state.category = id;
    refreshSheet();
  }

  function openSheet(mode) {
    state.sheetMode = mode;
    state.amount = '';
    state.category = null;
    state.openedAt = performance.now();
    nameInput.value = '';
    sheetTitle.textContent = mode === 'income' ? 'Add income' : 'New scoop';
    catLabel.hidden = mode === 'income';
    catGrid.hidden = mode === 'income';
    sheet.hidden = false;
    phone.classList.add('sheet-open');
    phone.classList.remove('coach-add');
    refreshSheet();
    requestAnimationFrame(() => keypad.querySelector('.sd-key').focus({ preventScroll: true }));
  }

  function closeSheet() {
    if (sheet.hidden) return;
    phone.classList.remove('sheet-open');
    const done = () => { sheet.hidden = true; };
    if (reducedMotion()) done();
    else setTimeout(done, 280);
    (state.sheetMode === 'income' ? addIncomeBtn : addScoopBtn).focus({ preventScroll: true });
  }

  function save() {
    const cents = amountCents();
    if (!cents) return;
    const seconds = Math.max(1, Math.round((performance.now() - state.openedAt) / 1000));
    const isIncome = state.sheetMode === 'income';
    const cat = catById(state.category);
    if (!isIncome && !cat) return;
    const name = nameInput.value.trim() || (isIncome ? 'Extra income' : cat.label);

    state.entries.push({
      type: isIncome ? 'income' : 'scoop',
      name,
      category: isIncome ? 'Extra income' : cat.id,
      cents,
      date: new Date(),
    });
    if (isIncome) state.extra += cents;

    closeSheet();
    switchTab('overview');
    renderTotals();
    renderLists(true);
    renderChart();

    const detail = isIncome ? `+${fmt(cents)} · ${name}` : `${fmt(cents)} · ${cat.label}`;
    live.textContent = `${isIncome ? 'Income added' : 'Scoop saved'}: ${detail}. Available cash is now ${fmt(totals().available)}.`;
    showToast(h('strong', { text: isIncome ? 'Income added  ' : 'Scooped! 🍨  ' }), detail);

    if (isIncome) return;
    state.saves += 1;
    if (!state.seenChart) phone.classList.add('coach-tab');
    nudge.hidden = false;
    if (state.saves === 1) {
      nudgeTitle.textContent = `You just logged a scoop in ${seconds} second${seconds === 1 ? '' : 's'}.`;
      nudgeText.textContent = 'That’s the real Scoops flow: amount, category, saved. Now picture every coffee and gas fill-up adding up for you automatically.';
    } else {
      nudgeTitle.textContent = `${state.saves} scoops, ${fmt(scoopsOut())} tracked.`;
      nudgeText.textContent = 'Tap the Scoops tab to see where it all went. The real app keeps your history, pay periods and charts, privately on your iPhone.';
    }
    nudge.classList.remove('is-pop');
    // eslint-disable-next-line no-void
    void nudge.offsetWidth;
    nudge.classList.add('is-pop');
  }

  function reset() {
    state.extra = 0;
    state.saves = 0;
    state.seenChart = false;
    state.entries = state.entries.slice(0, 1);
    closeSheet();
    switchTab('overview');
    renderTotals();
    renderLists(false);
    renderChart();
    nudge.hidden = true;
    phone.classList.remove('coach-tab');
    phone.classList.add('coach-add');
    addScoopBtn.focus({ preventScroll: true });
  }

  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSheet();
      return;
    }
    if (e.target === nameInput) {
      if (e.key === 'Enter' && !saveBtn.disabled) save();
      return;
    }
    if (/^[0-9.]$/.test(e.key)) {
      e.preventDefault();
      press(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      press('back');
    } else if (e.key === 'Enter' && !saveBtn.disabled && !e.target.closest('.sd-key, .sd-cat, .sd-link')) {
      save();
    }
  });

  renderLists(false);
  renderChart();
  phone.classList.add('coach-add');
  block.replaceChildren(content, stage, nudge);

  // fade the phone in when it scrolls into view
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    block.classList.add('is-waiting');
    const io = new IntersectionObserver((list) => {
      if (list.some((en) => en.isIntersecting)) {
        block.classList.remove('is-waiting');
        block.classList.add('is-in');
        io.disconnect();
      }
    }, { threshold: 0.15 });
    io.observe(block);
  }
}
