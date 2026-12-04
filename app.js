/*
  Programme, abstracts, panel and organizers as four views, with one page per
  study. Every view has its own link (#programme, #abstracts, #room-1,
  #room-2, #panel, #organizers, and #<study> for each abstract), so the
  browser's Back button and shared links work. Without JavaScript all of it
  is shown on one long page.
*/
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const hero = $('.hero');
  const tabs = $$('.tabs a');
  const views = {
    programme: $('#programme'),
    abstracts: $('#abstracts'),
    panel: $('#panel'),
    organizers: $('#organizers'),
  };
  const studies = new Map($$('.study').map((el) => [el.id, el]));
  const announcer = $('#announcer');
  const siteTitle = document.title;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function announce(message) {
    announcer.textContent = '';
    window.setTimeout(() => {
      announcer.textContent = message;
    }, 60);
  }

  /* ---------- Matching and highlighting ---------- */

  // Case- and accent-insensitive ("la vina" finds "La Viña"), with a map from
  // each folded character back to its position in the original text.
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
    return { text, folded, map };
  }

  function part(node) {
    return { node, marked: false, ...foldWithMap(node.textContent) };
  }

  function ranges(p, terms) {
    const found = [];
    terms.forEach((term) => {
      let at = p.folded.indexOf(term);
      while (at !== -1) {
        found.push([p.map[at], p.map[at + term.length - 1] + 1]);
        at = p.folded.indexOf(term, at + term.length);
      }
    });
    found.sort((x, y) => x[0] - y[0]);
    const merged = [];
    found.forEach((r) => {
      const last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else merged.push(r.slice());
    });
    return merged;
  }

  function marked(text, list) {
    const fragment = document.createDocumentFragment();
    let pos = 0;
    list.forEach(([start, end]) => {
      if (start > pos) fragment.append(text.slice(pos, start));
      const mark = document.createElement('mark');
      mark.textContent = text.slice(start, end);
      fragment.append(mark);
      pos = end;
    });
    if (pos < text.length) fragment.append(text.slice(pos));
    return fragment;
  }

  function highlight(p, terms) {
    const list = terms.length ? ranges(p, terms) : [];
    if (!list.length) {
      if (p.marked) {
        p.node.textContent = p.text;
        p.marked = false;
      }
      return;
    }
    p.node.replaceChildren(marked(p.text, list));
    p.marked = true;
  }

  /* ---------- Abstracts list ---------- */

  const finder = $('#finder');
  const input = $('#q');
  const roomInputs = $$('input[name="room"]');
  const countEl = $('#count');
  const emptyEl = $('#empty');
  const emptyText = $('#empty-text');
  const groups = $$('.group');

  const rows = $$('.row').map((el) => {
    const study = studies.get(el.dataset.slug);
    const text = $('.study__text', study).textContent.replace(/\s+/g, ' ').trim();
    const keywords = $('.study__keywords span', study).textContent;
    const names = $$('.people li', study).map((li) => li.textContent).join(' ');
    const rowParts = $$('[data-hl]', el).map(part);
    return {
      el,
      study,
      room: study.dataset.room,
      title: $('.study__title', study).textContent,
      rowParts,
      studyParts: $$('[data-hl]', study).map(part),
      snippet: $('.row__snippet', el),
      // what is shown in the row, and everything that can be searched
      shown: fold(rowParts.map((p) => p.text).join(' ') + ' ' + names),
      all: fold([rowParts.map((p) => p.text).join(' '), names, keywords, text].join(' ')),
      body: foldWithMap(`${text} Keywords: ${keywords}`),
    };
  });
  const total = rows.length;

  const terms = () => fold(input.value.trim()).split(/\s+/).filter(Boolean);
  const currentRoom = () => (roomInputs.find((r) => r.checked) || {}).value || 'all';

  function setRoom(room) {
    roomInputs.forEach((r) => {
      r.checked = r.value === room;
    });
  }

  // A short extract around the first match that is only in the abstract text
  function showSnippet(row, ts) {
    const missing = ts.filter((t) => !row.shown.includes(t));
    if (!missing.length) {
      row.snippet.hidden = true;
      return;
    }
    const at = row.body.folded.indexOf(missing[0]);
    const startF = Math.max(0, at - 60);
    const endF = Math.min(row.body.folded.length, at + missing[0].length + 80);
    let start = row.body.map[startF];
    let end = row.body.map[endF - 1] + 1;
    const src = row.body.text;
    if (start > 0) start = src.indexOf(' ', start) + 1 || start;
    if (end < src.length) end = src.lastIndexOf(' ', end) > start ? src.lastIndexOf(' ', end) : end;
    const piece = src.slice(start, end);
    const p = foldWithMap(piece);
    const frag = document.createDocumentFragment();
    if (start > 0) frag.append('…\u00a0');
    frag.append(marked(piece, ranges(p, ts)));
    if (end < src.length) frag.append('\u00a0…');
    row.snippet.replaceChildren(frag);
    row.snippet.hidden = false;
  }

  function apply() {
    const ts = terms();
    const room = currentRoom();
    let shown = 0;

    rows.forEach((row) => {
      const match = (room === 'all' || row.room === room) && ts.every((t) => row.all.includes(t));
      row.el.hidden = !match;
      if (match) shown += 1;
      row.rowParts.forEach((p) => highlight(p, match ? ts : []));
      if (match && ts.length) showSnippet(row, ts);
      else row.snippet.hidden = true;
    });

    groups.forEach((g) => {
      g.hidden = !$$('.row', g).some((r) => !r.hidden);
    });

    const filtered = ts.length > 0 || room !== 'all';
    countEl.textContent = filtered ? `${shown} of ${total} abstracts` : `${total} abstracts`;
    emptyEl.hidden = shown > 0;
    if (!shown) {
      const q = input.value.trim();
      emptyText.textContent = q
        ? `No abstracts match “${q}”${room !== 'all' ? ` in Room #${room}` : ''}.`
        : 'No abstracts in this room.';
    }
  }

  let applyTimer;
  let announceTimer;
  input.addEventListener('input', () => {
    window.clearTimeout(applyTimer);
    applyTimer = window.setTimeout(apply, 90);
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => announce(countEl.textContent), 800);
  });

  finder.addEventListener('submit', (event) => {
    event.preventDefault();
    input.blur();
  });

  roomInputs.forEach((radio) =>
    radio.addEventListener('change', () => {
      const room = currentRoom();
      const hash = room === 'all' ? '#abstracts' : `#room-${room}`;
      history.replaceState(null, '', hash);
      state = { view: 'abstracts', room };
      lastList = hash;
      apply();
      announce(countEl.textContent);
    })
  );

  $('#clear').addEventListener('click', () => {
    input.value = '';
    apply();
    input.focus();
  });

  finder.hidden = false;

  /* ---------- Sharing a study ---------- */

  const canShare =
    typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

  studies.forEach((study) => {
    const holder = $('.study__share', study);
    const button = $('.share', holder);
    const label = canShare ? 'Share' : 'Copy link';
    button.textContent = label;
    holder.hidden = false;
    button.addEventListener('click', async () => {
      const url = `${window.location.href.split('#')[0]}#${study.id}`;
      const title = $('.study__title', study).textContent;
      if (canShare) {
        try {
          await navigator.share({ title, url });
          return;
        } catch (error) {
          if (error && error.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        button.textContent = 'Link copied';
        announce('Link copied');
        window.setTimeout(() => {
          button.textContent = label;
        }, 1800);
      } catch (error) {
        window.prompt('Copy this link:', url);
      }
    });
  });

  /* ---------- Views ---------- */

  let state = {};
  let lastList = '#abstracts'; // the list the reader came from, for "All abstracts"
  let listY = null; // where the list was scrolled to before opening a study
  let backIsHistory = false; // the study was opened from the list, so Back can return to it

  function parse(hash) {
    const id = decodeURIComponent((hash || '').replace(/^#/, ''));
    if (!id || id === 'programme') return { view: 'programme' };
    if (id === 'abstracts') return { view: 'abstracts', room: 'all' };
    const m = /^room-([12])$/.exec(id);
    if (m) return { view: 'abstracts', room: m[1] };
    if (id === 'panel' || id === 'organizers') return { view: id };
    if (studies.has(id)) return { view: 'study', id };
    return null; // an ordinary in-page link (skip link, back to top)
  }

  const same = (x, y) => x.view === y.view && x.id === y.id && x.room === y.room;
  const contentTop = () => hero.offsetTop + hero.offsetHeight;

  function render(route, { initial = false, pop = false } = {}) {
    if (!route || same(route, state)) return;
    const prev = state;
    const target = route.view === 'study' ? studies.get(route.id) : views[route.view];

    if (prev.view === 'abstracts' && route.view !== 'abstracts') listY = window.scrollY;
    backIsHistory = route.view === 'study' && prev.view === 'abstracts' && !pop;

    [...Object.values(views), ...studies.values()].forEach((v) => {
      v.classList.toggle('is-active', v === target);
    });
    const tab = route.view === 'study' ? 'abstracts' : route.view;
    tabs.forEach((t) => {
      if (t.dataset.view === tab) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });

    if (route.view === 'abstracts') {
      setRoom(route.room);
      lastList = route.room === 'all' ? '#abstracts' : `#room-${route.room}`;
      apply();
    }
    // From a study, the Abstracts tab and "All abstracts" lead back to the list it came from
    $('.tabs a[data-view="abstracts"]').setAttribute('href', lastList);
    if (route.view === 'study') {
      $('.back', target).setAttribute('href', lastList);
      const ts = terms();
      rows.find((r) => r.study === target).studyParts.forEach((p) => highlight(p, ts));
    }

    const names = { programme: 'Programme', abstracts: 'Abstracts', panel: 'Panel', organizers: 'Organizers' };
    document.title =
      route.view === 'study'
        ? `${$('.study__title', target).textContent} · ${siteTitle}`
        : route.view === 'programme' && initial
          ? siteTitle
          : `${names[route.view]} · ${siteTitle}`;

    state = route;
    if (initial) {
      // A shared link opens at its content, just under the tabs. Repeat once the
      // page has loaded, since the browser also tries to scroll to the anchor.
      if (window.location.hash && window.location.hash !== '#top') {
        const toContent = () => window.scrollTo(0, contentTop());
        toContent();
        window.addEventListener('load', toContent, { once: true });
      }
      return;
    }

    // Keep the tabs in place: start the new view just under them, or where
    // the reader left the list when coming back to it.
    const top = contentTop();
    if (route.view === 'abstracts' && prev.view === 'study' && listY !== null) {
      window.scrollTo(0, listY);
    } else if (window.scrollY > top) {
      window.scrollTo(0, top);
    }

    const focusTarget =
      route.view === 'abstracts' && prev.view === 'study'
        ? $(`.row[data-slug="${prev.id}"] a`) || $('.view__title', target)
        : $('.view__title, .study__title', target);
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');

    if (hash === '#top') {
      event.preventDefault();
      window.scrollTo(0, 0);
      return;
    }

    const route = parse(hash);
    if (!route) return;
    event.preventDefault();

    // "All abstracts" right after opening a study from the list: go back in
    // history, so the list keeps its place and Back does not loop.
    if (link.classList.contains('back') && backIsHistory) {
      history.back();
      return;
    }
    if (hash !== window.location.hash) history.pushState(null, '', hash);
    render(route);
  });

  const onNavigate = () => render(parse(window.location.hash), { pop: true });
  window.addEventListener('popstate', onNavigate);
  window.addEventListener('hashchange', onNavigate);

  render(parse(window.location.hash) || { view: 'programme' }, { initial: true });
})();
