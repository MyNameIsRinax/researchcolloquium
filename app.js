/*
  Enhancements for the programme and abstracts page.
  Without JavaScript every abstract is shown in full; with it, abstracts can be
  collapsed, searched, filtered by breakout room, and opened from a link.
*/
(() => {
  'use strict';

  /* ---------- Highlight the section in view in the top navigation ---------- */

  const navLinks = [...document.querySelectorAll('.sitenav a[href^="#"]')];
  const sections = navLinks
    .map((link) => document.getElementById(link.hash.slice(1)))
    .filter(Boolean);

  if (sections.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => {
            if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
          });
        });
      },
      { rootMargin: '-40% 0px -55% 0px' }
    );
    sections.forEach((section) => observer.observe(section));
  }

  /* ---------- Abstracts ---------- */

  const list = document.getElementById('abstract-list');
  if (!list) return;

  const finder = document.getElementById('finder');
  const input = document.getElementById('q');
  const roomInputs = [...document.querySelectorAll('input[name="room"]')];
  const countEl = document.getElementById('count');
  const emptyEl = document.getElementById('empty');
  const emptyQuery = document.getElementById('empty-query');
  const clearBtn = document.getElementById('clear');
  const expandAllBtn = document.getElementById('expand-all');
  const announcer = document.getElementById('announcer');

  const canShare =
    typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

  // Case- and accent-insensitive matching ("La Vina" finds "La Viña"), with a
  // map from each folded character back to its position in the original text.
  const fold = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function foldWithMap(text) {
    let folded = '';
    const map = [];
    for (let i = 0; i < text.length; i += 1) {
      const f = fold(text[i]);
      for (let j = 0; j < f.length; j += 1) {
        folded += f[j];
        map.push(i);
      }
    }
    return { folded, map };
  }

  const items = [...list.querySelectorAll('.abstract')].map((el) => ({
    el,
    room: el.dataset.room || '',
    body: el.querySelector('.abstract__text'),
    actions: el.querySelector('.abstract__actions'),
    toggle: el.querySelector('.abstract__toggle'),
    share: el.querySelector('.abstract__share'),
    title: el.querySelector('.abstract__title').textContent.trim(),
    autoOpened: false,
    parts: [...el.querySelectorAll('[data-hl]')].map((node) => {
      const text = node.textContent;
      return { node, text, inBody: node.dataset.hl === 'body', marked: false, ...foldWithMap(text) };
    }),
  }));
  const total = items.length;

  function announce(message) {
    announcer.textContent = '';
    window.setTimeout(() => {
      announcer.textContent = message;
    }, 50);
  }

  function setOpen(item, open) {
    item.body.hidden = !open;
    item.toggle.setAttribute('aria-expanded', String(open));
    item.toggle.textContent = open ? 'Hide abstract' : 'Read abstract';
  }

  function visibleItems() {
    return items.filter((item) => !item.el.hidden);
  }

  function syncExpandAll() {
    const visible = visibleItems();
    const allOpen = visible.length > 0 && visible.every((item) => !item.body.hidden);
    expandAllBtn.textContent = allOpen ? 'Collapse all' : 'Expand all';
    expandAllBtn.hidden = visible.length === 0;
  }

  /* Highlighting: rebuild a text-only element with <mark> around the matches. */
  function highlight(part, terms) {
    const ranges = [];
    terms.forEach((term) => {
      let at = part.folded.indexOf(term);
      while (at !== -1) {
        ranges.push([part.map[at], part.map[at + term.length - 1] + 1]);
        at = part.folded.indexOf(term, at + term.length);
      }
    });

    if (!ranges.length) {
      if (part.marked) {
        part.node.textContent = part.text;
        part.marked = false;
      }
      return;
    }

    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    ranges.forEach((range) => {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range.slice());
    });

    const fragment = document.createDocumentFragment();
    let pos = 0;
    merged.forEach(([start, end]) => {
      if (start > pos) fragment.append(part.text.slice(pos, start));
      const mark = document.createElement('mark');
      mark.textContent = part.text.slice(start, end);
      fragment.append(mark);
      pos = end;
    });
    if (pos < part.text.length) fragment.append(part.text.slice(pos));
    part.node.replaceChildren(fragment);
    part.marked = true;
  }

  function currentRoom() {
    const checked = roomInputs.find((radio) => radio.checked);
    return checked ? checked.value : 'all';
  }

  function apply() {
    const query = input.value.trim();
    const terms = fold(query).split(/\s+/).filter(Boolean);
    const room = currentRoom();
    let shown = 0;

    items.forEach((item) => {
      let matches = room === 'all' || item.room === room;
      let onlyInBody = false;

      if (matches && terms.length) {
        const all = item.parts.map((p) => p.folded).join('\n');
        matches = terms.every((term) => all.includes(term));
        if (matches) {
          const outsideBody = item.parts.filter((p) => !p.inBody).map((p) => p.folded).join('\n');
          onlyInBody = terms.some((term) => !outsideBody.includes(term));
        }
      }

      item.el.hidden = !matches;
      if (matches) shown += 1;
      item.parts.forEach((part) => highlight(part, matches ? terms : []));

      // When a search term is only found in the abstract text, open it so the
      // match can be seen; close it again once the search no longer needs it.
      if (matches && onlyInBody) {
        if (item.body.hidden) {
          setOpen(item, true);
          item.autoOpened = true;
        }
      } else if (item.autoOpened) {
        setOpen(item, false);
        item.autoOpened = false;
      }
    });

    const filtered = terms.length > 0 || room !== 'all';
    countEl.textContent = filtered
      ? `Showing ${shown} of ${total} abstracts`
      : `${total} abstracts`;

    emptyEl.hidden = shown > 0;
    if (shown === 0) {
      emptyQuery.textContent = query
        ? `No abstracts match “${query}”${room !== 'all' ? ' in this room' : ''}.`
        : 'No abstracts in this room.';
    }
    syncExpandAll();
  }

  let applyTimer;
  let announceTimer;
  function scheduleApply() {
    window.clearTimeout(applyTimer);
    applyTimer = window.setTimeout(apply, 120);
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => announce(countEl.textContent), 700);
  }

  function resetFilters() {
    input.value = '';
    roomInputs.forEach((radio) => {
      radio.checked = radio.value === 'all';
    });
    apply();
  }

  async function shareLink(item) {
    const url = `${window.location.href.split('#')[0]}#${item.el.id}`;
    if (canShare) {
      try {
        await navigator.share({ title: item.title, url });
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      item.share.textContent = 'Link copied';
      announce('Link copied');
      window.clearTimeout(item.shareTimer);
      item.shareTimer = window.setTimeout(() => {
        item.share.textContent = item.shareLabel;
      }, 1800);
    } catch (error) {
      window.prompt('Copy this link:', url);
    }
  }

  function openFromLink(id, { scroll = false, focus = false } = {}) {
    const target = items.find((item) => item.el.id === id);
    if (!target) return;
    if (target.el.hidden) resetFilters();
    setOpen(target, true);
    target.autoOpened = false;
    items.forEach((item) => item.el.classList.toggle('is-target', item === target));
    syncExpandAll();
    if (scroll) target.el.scrollIntoView({ block: 'start' });
    if (focus) target.el.focus({ preventScroll: true });
  }

  /* ---------- Wire up ---------- */

  finder.hidden = false;

  items.forEach((item) => {
    item.el.tabIndex = -1;
    item.actions.hidden = false;
    setOpen(item, false);
    item.shareLabel = canShare ? 'Share' : 'Copy link';
    item.share.textContent = item.shareLabel;

    item.toggle.addEventListener('click', () => {
      item.autoOpened = false;
      setOpen(item, item.body.hidden);
      syncExpandAll();
    });
    item.share.addEventListener('click', () => shareLink(item));
  });

  finder.addEventListener('submit', (event) => {
    event.preventDefault();
    input.blur();
  });
  input.addEventListener('input', scheduleApply);
  roomInputs.forEach((radio) =>
    radio.addEventListener('change', () => {
      apply();
      announce(countEl.textContent);
    })
  );

  clearBtn.addEventListener('click', () => {
    resetFilters();
    input.focus();
  });

  expandAllBtn.addEventListener('click', () => {
    const visible = visibleItems();
    const open = visible.some((item) => item.body.hidden);
    visible.forEach((item) => {
      setOpen(item, open);
      item.autoOpened = false;
    });
    syncExpandAll();
  });

  // Links to an abstract (from the programme, or its own title) open it first,
  // so the browser scrolls to the expanded abstract.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute('href').slice(1));
    if (items.some((item) => item.el.id === id)) openFromLink(id);
  });

  window.addEventListener('hashchange', () => {
    openFromLink(decodeURIComponent(window.location.hash.slice(1)), { focus: true });
  });

  apply();

  if (window.location.hash) {
    openFromLink(decodeURIComponent(window.location.hash.slice(1)), { scroll: true, focus: true });
  }
})();
