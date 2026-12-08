import { categories, categoryById } from './data.js';

let references = [];
let appMeta = { asOf: 'неизвестно', version: '0.6.0' };
let updateItems = [];
let dataLoadError = false;

async function loadData() {
  try {
    const manifest = await fetch('./data/manifest.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('manifest'); return r.json(); });
    appMeta = { asOf: manifest.asOf || 'неизвестно', version: manifest.appVersion || '0.6.0' };
    const datasets = await Promise.all(manifest.datasets.map((path) => {
      const dataPath = path.startsWith('./data/') ? path : `./data/${path.replace(/^\.\//, '')}`;
      return fetch(dataPath, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(dataPath); return r.json(); });
    }));
    const catalog = datasets.find((d) => Array.isArray(d.references));
    if (catalog) references.push(...catalog.references);
    for (const data of datasets) {
      if (Array.isArray(data.articles)) {
        const isChapter12 = data.dataset === 'koap-chapter-12-index';
        const category = 'koap';
        for (const row of data.articles) {
          const [number, title, status] = row;
          references.push({
            id: `${isChapter12 ? 'koap12' : 'koapproc'}-${number.replaceAll('.', '-')}`,
            title: `Статья ${number}. ${title}`,
            subtitle: isChapter12 ? 'Глава 12 · Административные правонарушения в области дорожного движения' : 'Производство по делам об административных правонарушениях',
            category, kind: 'Статья КоАП РФ', updatedAt: 'ред. 04.08.2026', status: status || 'index-only',
            statusLabel: status === 'repealed' ? 'Утратила силу' : 'Указатель статьи', contentStatus: status === 'repealed' ? 'repealed' : 'index-only',
            sourceName: 'КоАП РФ · справочная редакция для навигации',
            sourceUrl: data.source || 'https://www.consultant.ru/document/cons_doc_LAW_34661/',
            officialSourceName: 'Официальный интернет-портал правовой информации', officialSourceUrl: 'https://pravo.gov.ru/',
            searchText: `${number} ${title} коап административное правонарушение`,
            body: status === 'repealed' ? ['В указателе источника эта статья отмечена как утратившая силу. Не используйте её как действующее основание.'] : ['Это поисковая карточка-указатель: номер и название статьи сверены по оглавлению КоАП РФ. Полный текст, части, санкции, примечания и редакцию на дату события откройте по ссылке на источник.', 'Карточка не содержит полного правового текста и не предназначена для самостоятельной квалификации.'],
            links: [{ label: 'Открыть КоАП РФ и найти статью', url: data.source || 'https://www.consultant.ru/document/cons_doc_LAW_34661/' }]
          });
        }
      }
      if (Array.isArray(data.sections)) {
        for (const row of data.sections) {
          const [number, title] = row;
          references.push({
            id: `pdd-${String(number).toLowerCase().replaceAll(/[^a-zа-я0-9]+/gi, '-')}`,
            title: `${String(number).startsWith('Приложение') || String(number).startsWith('Основные') || String(number).startsWith('Перечень') ? number : `Раздел ${number}`}. ${title}`,
            subtitle: 'ПДД РФ · Постановление Правительства РФ № 1090', category: 'pdd', kind: 'Раздел ПДД',
            updatedAt: 'ред. 28.08.2026', status: 'index-only', statusLabel: 'Указатель раздела', contentStatus: 'index-only',
            sourceName: 'ПДД РФ · справочная редакция для навигации', sourceUrl: data.source || 'https://www.consultant.ru/document/cons_doc_LAW_2709/',
            officialSourceName: 'Официальный интернет-портал правовой информации', officialSourceUrl: 'https://pravo.gov.ru/',
            searchText: `${number} ${title} пдд правила дорожного движения`,
            body: ['Это поисковая карточка-указатель раздела ПДД. Полный текст и применимую редакцию откройте по ссылке на источник.', 'Не смешивайте действующую редакцию от 28.08.2026 с изменениями, которые вступают в силу 01.03.2027.'],
            links: [{ label: 'Открыть ПДД РФ', url: data.source || 'https://www.consultant.ru/document/cons_doc_LAW_2709/' }]
          });
        }
      }
      if (data.article && data.article.referenceId) {
        const detail = data.article;
        const reference = references.find((entry) => entry.id === detail.referenceId);
        if (reference) {
          reference.articleDetail = detail;
          reference.contentStatus = 'detailed-reference';
          reference.status = 'current-detailed';
          reference.statusLabel = 'Части и фабулы';
          reference.subtitle = `Глава 12 · ${detail.parts.length} части · ${detail.parts.reduce((sum, part) => sum + part.fabulas.length, 0)} фабул`;
          reference.updatedAt = `проверено ${detail.reviewedAt}`;
          reference.searchText = `${reference.searchText || ''} ${detail.searchText || ''} ${detail.parts.map((part) => `${part.title} ${part.text} ${part.fabulas.map((item) => `${item.title} ${item.when}`).join(' ')}`).join(' ')}`;
        }
      }
      if (Array.isArray(data.updates)) updateItems = data.updates;
    }
  } catch (error) {
    console.error('Не удалось загрузить нормативный каталог', error);
    dataLoadError = true;
  }
}

const $ = (selector) => document.querySelector(selector);
const state = {
  section: 'home', query: '', category: 'all', selected: null, tool: null, profile: false,
  saved: readStore('gai-saved', []), history: readStore('gai-history', []), showAllCategories: false,
  checklist: [], articleView: 'article', selectedPartId: null, selectedFabulaId: null, fabulaValues: {},
};

function readStore(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return value ?? fallback; } catch { return fallback; }
}
function saveStore() {
  try {
    localStorage.setItem('gai-saved', JSON.stringify(state.saved));
    localStorage.setItem('gai-history', JSON.stringify(state.history));
  } catch (error) { console.warn('Локальное хранилище недоступно', error); }
}
function haptic() { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light'); }
function icon(name, size = 20) {
  const paths = {
    'shield-check': '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    scale: '<path d="m16 16 3-8 3 8a5 5 0 0 1-6 0Z"/><path d="m2 16 3-8 3 8a5 5 0 0 1-6 0Z"/><path d="M12 3v18m-4 0h8M5 8h14"/>',
    'car-front': '<path d="m5 17-1 3m15-3 1 3M5 17h14l1-6-2-5H6l-2 5 1 6Z"/><path d="M4 11h16M7 15h.01M17 15h.01M8 6l1-3h6l1 3"/>',
    ruler: '<path d="m21.3 8.7-6-6a1 1 0 0 0-1.4 0L2.7 13.9a1 1 0 0 0 0 1.4l6 6a1 1 0 0 0 1.4 0L21.3 10.1a1 1 0 0 0 0-1.4Z"/><path d="m7.5 10.5 2 2m1-5 2 2m1-5 2 2m-5 9 2 2"/>',
    landmark: '<path d="m3 10 9-7 9 7M4 10h16M5 10v9m5-9v9m4-9v9m5-9v9M3 21h18"/>',
    'list-checks': '<path d="m3 6 2 2 4-4M3 13l2 2 4-4M3 20l2 2 4-4M12 7h9m-9 7h9m-9 7h9"/>',
    'traffic-cone': '<path d="m9 3-5 18h16L15 3H9Z"/><path d="M7 11h10M6 16h12"/>',
    'file-pen-line': '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/><path d="M4 4h8m-8 5h5m-5 5h2"/>',
    'arrow-right': '<path d="M5 12h14m-7-7 7 7-7 7"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'arrow-left': '<path d="m15 18-6-6 6-6M9 12h11"/>',
    x: '<path d="m18 6-12 12M6 6l12 12"/>',
    'arrow-down': '<path d="M12 5v14m-7-7 7 7 7-7"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',
    bookmark: '<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4Z"/>',
    'bookmark-check': '<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4Z"/><path d="m9 10 2 2 4-4"/>',
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    'sliders-horizontal': '<path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h2m4 0h2m-8 4h2m4 0h2m-8 4h2m4 0h2"/>',
    'brain-circuit': '<path d="M12 18V5m0 13a3 3 0 1 1-6 0 3 3 0 0 1-2-5 4 4 0 0 1 2-7 4 4 0 0 1 8-1m-2 13a3 3 0 1 0 6 0 3 3 0 0 0 2-5 4 4 0 0 0-2-7 4 4 0 0 0-8-1"/><path d="M9 9h.01M15 9h.01M9 14h.01M15 14h.01"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    'calendar-clock': '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h12"/><circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.5 1"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    'cloud-download': '<path d="M20 16.5a4.5 4.5 0 0 0-1.5-8.74A6 6 0 0 0 7 6.5 4.5 4.5 0 0 0 7.5 16H10"/><path d="M12 12v9m-4-4 4 4 4-4"/>',
    'clipboard-check': '<rect x="4" y="4" width="16" height="18" rx="2"/><path d="M9 4.5h6a1 1 0 0 0 1-1v-1H8v1a1 1 0 0 0 1 1ZM8 13l2 2 5-5"/>',
    'file-pen': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h6"/><path d="M14 2v6h6M16.5 18.5l4-4a2.1 2.1 0 0 0-3-3l-4 4-1 4Z"/>',
    'external-link': '<path d="M15 3h6v6m-11 5L21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    'rotate-ccw': '<path d="M3 7v6h6M3.5 13a9 9 0 1 0 2.2-6.1L3 9"/>',
    sparkles: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths['file-text']}</svg>`;
}

function categoryIcon(cat, size = 20) { return icon(cat?.icon || 'file-text', size); }
function escapeHtml(value = '') { return String(value).replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char])); }
function heading(eyebrow, title, description = '') { return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</div></div>`; }
function nav() { return `<nav class="bottom-nav" aria-label="Основная навигация">${[['home','Главная','home'],['search','Поиск','search'],['library','Нормы','layers'],['tools','Инструменты','sliders-horizontal'],['saved','Избранное','bookmark']].map(([id,label,ico]) => `<button class="nav-item ${state.section===id?'active':''}" data-nav="${id}"><span class="nav-icon">${icon(ico,19)}</span><span>${label}</span></button>`).join('')}</nav>`; }
function topbar() { return `<header class="topbar"><div class="brand-lockup" data-nav="home"><div class="brand-mark">${icon('shield-check',21)}</div><div class="brand-copy"><strong>ГАИ Помощник</strong><span>КоАП · ПДД · фабулы</span></div></div><div class="top-actions"><button class="icon-button" data-action="updates" aria-label="Обновления">${icon('bell',19)}<i></i></button><button class="avatar-button" data-action="profile" aria-label="Профиль">${icon('user',18)}</button></div></header>`; }
function sourceNote(text) { return `<div class="source-note">${icon('info',15)}<span>${text}</span></div>`; }
function categoryTile(cat) { return `<button class="category-tile accent-${cat.color}" data-category="${cat.id}"><span class="tile-icon">${categoryIcon(cat,21)}</span><strong>${cat.title}</strong><small>${cat.subtitle}</small><span class="tile-arrow">${icon('arrow-right',15)}</span></button>`; }
function toolFeature(ico, title, desc, tool, tag = '') { return `<button class="tool-feature" data-tool="${tool}"><span class="feature-icon">${icon(ico,21)}</span><span class="feature-copy"><strong>${title}</strong><small>${desc}</small></span>${tag?`<span class="feature-tag">${tag}</span>`:''}${icon('chevron-right',17)}</button>`; }
function referenceRow(item, withSave = false) {
  const cat = categoryById(item.category);
  const label = item.status === 'repealed' ? 'Утратила силу' : (item.statusLabel || item.kind);
  return `<div class="reference-row"><button class="reference-main" data-open="${item.id}"><span class="reference-icon accent-${cat?.color||'slate'}">${categoryIcon(cat,19)}</span><span class="reference-text"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small><span class="reference-meta"><span>${escapeHtml(label)}</span><i></i><span>${escapeHtml(item.updatedAt || '')}</span></span></span></button>${withSave?`<button class="save-mini" data-unsave="${item.id}" aria-label="Убрать из избранного">${icon('bookmark-check',18)}</button>`:''}<button class="row-chevron" data-open="${item.id}">${icon('chevron-right',17)}</button></div>`;
}
function searchbar(placeholder = 'Статья, пункт ПДД, документ...') { return `<label class="searchbar">${icon('search',19)}<input id="global-search" value="${escapeHtml(state.query)}" placeholder="${placeholder}" autocomplete="off"/><button data-action="clear-search" aria-label="Очистить">${state.query?icon('x',17):''}</button></label>`; }
function getFiltered() {
  const q = state.query.trim().toLocaleLowerCase('ru');
  return references.filter((item) => (state.category==='all'||item.category===state.category) && (!q || `${item.title} ${item.subtitle} ${item.kind} ${item.searchText||''} ${(item.tags||[]).join(' ')}`.toLocaleLowerCase('ru').includes(q)));
}
function homeScreen() {
  const recent = state.history.map((id) => references.find((item) => item.id === id)).filter(Boolean).slice(0, 2);
  return `<div class="screen-stack home-screen home-screen--compact">
    <section class="home-intro">
      <div class="eyebrow">РАБОЧАЯ ШПАРГАЛКА</div>
      <h1>Найти норму.<br/><em>Составить фабулу.</em></h1>
      <p>КоАП РФ, ПДД и готовые формулировки — без лишних разделов на главном экране.</p>
    </section>
    ${searchbar('Номер статьи, пункт ПДД или ситуация...')}
    <section class="home-primary">
      <div class="section-title-row"><div><div class="eyebrow">БЫСТРЫЙ ДОСТУП</div><h2>С чего начнём?</h2></div></div>
      <div class="home-primary-grid">
        <button class="home-entry home-entry--koap" data-category="koap">
          <span class="home-entry-icon">${icon('scale',25)}</span>
          <strong>КоАП РФ</strong>
          <small>Статьи, части и фабулы</small>
          <span class="home-entry-arrow">${icon('arrow-right',17)}</span>
        </button>
        <button class="home-entry home-entry--pdd" data-category="pdd">
          <span class="home-entry-icon">${icon('car-front',25)}</span>
          <strong>ПДД РФ</strong>
          <small>Пункты правил и приложения</small>
          <span class="home-entry-arrow">${icon('arrow-right',17)}</span>
        </button>
      </div>
    </section>
    ${recent.length ? `<section class="home-recent">
      <div class="section-title-row"><div><div class="eyebrow">БЫСТРЫЙ ВОЗВРАТ</div><h2>Недавно открывали</h2></div></div>
      <div class="home-recent-list">${recent.map((item) => `<button class="home-recent-item" data-open="${escapeHtml(item.id)}"><span>${icon(item.category === 'pdd' ? 'car-front' : 'scale',18)}</span><strong>${escapeHtml(item.title)}</strong>${icon('chevron-right',16)}</button>`).join('')}</div>
    </section>` : ''}
    <div class="home-secondary-links">
      <button data-nav="library">${icon('layers',17)} Все материалы</button>
      <button data-nav="tools">${icon('sliders-horizontal',17)} Инструменты</button>
      <button data-nav="saved">${icon('bookmark',17)} Избранное</button>
    </div>
    ${dataLoadError ? sourceNote('Не удалось загрузить нормативный реестр. Проверьте подключение к интернету.') : ''}
  </div>`;
}
function searchScreen() {
  const items = getFiltered();
  return `<div class="screen-stack">${heading('ЕДИНАЯ БАЗА','Поиск','Ищите по названию, номеру документа или ключевым словам.')}${searchbar()}<div class="filter-scroll"><button class="filter-chip ${state.category==='all'?'selected':''}" data-filter="all">Все</button>${categories.map(c=>`<button class="filter-chip ${state.category===c.id?'selected':''}" data-filter="${c.id}">${c.title}</button>`).join('')}</div><div class="results-meta"><span>${state.query?`Результаты по запросу «${escapeHtml(state.query)}»`:'Материалы базы'}</span><span>${items.length} записей</span></div>${items.length?`<div class="document-list">${items.map(x=>referenceRow(x)).join('')}</div>`:`<div class="empty-state"><span>${icon('search',25)}</span><strong>Ничего не найдено</strong><p>Попробуйте изменить запрос или выбрать другой раздел.</p></div>`}${sourceNote('Поиск работает по JSON-реестру приложения. Карточки-указатели помогают найти норму, а полный текст и редакцию нужно сверять в источнике.')}</div>`;
}
function libraryScreen() {
  const items = getFiltered();
  return `<div class="screen-stack">${heading('СПРАВОЧНЫЕ МАТЕРИАЛЫ','База знаний','Нормативные документы, стандарты и практические памятки.')}<div class="library-category-grid">${(state.showAllCategories?categories:categories.slice(0,4)).map(categoryTile).join('')}</div><button class="show-more" data-action="toggle-categories">${state.showAllCategories?'Свернуть разделы':'Показать все разделы'} ${icon('arrow-down',15)}</button><div class="section-title-row compact"><div><div class="eyebrow">КАТАЛОГ</div><h2>${state.category==='all'?'Все материалы':categoryById(state.category)?.title||'Все материалы'}</h2></div><span class="count-pill">${items.length}</span></div>${items.length?`<div class="document-list">${items.map(x=>referenceRow(x)).join('')}</div>`:`<div class="empty-state"><span>${icon('file-text',25)}</span><strong>Нет материалов в разделе</strong><p>Данные будут добавлены после проверки источников.</p></div>`}${sourceNote('Карточки содержат реквизиты, поисковые указатели и ссылки. Перед применением проверяйте действующую редакцию и дату вступления нормы в силу.')}</div>`;
}
function articlePartById(item, partId) { return item.articleDetail?.parts.find((part) => part.id === partId); }
function articleFabulaById(part, fabulaId) { return part?.fabulas.find((fabula) => fabula.id === fabulaId); }
function selectedFabulaText(fabula) {
  const values = state.fabulaValues[fabula.id] || {};
  return fabula.template.replace(/\{\{([a-zA-Z0-9_-]+)\}\}/g, (_, key) => {
    const value = String(values[key] || '').trim();
    if (value) return value;
    const field = fabula.fields.find((item) => item.id === key);
    return `[${field?.label || key}]`;
  }).trim();
}
function renderArticleSources(sources = []) {
  return sources.map((source) => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)} ${icon('external-link',14)}</a>`).join('');
}
function renderArticleDetail(item) {
  const article = item.articleDetail;
  const isSaved = state.saved.includes(item.id);
  const totalFabulas = article.parts.reduce((sum, part) => sum + part.fabulas.length, 0);
  const parts = article.parts.map((part) => `
    <button class="law-part-card law-part-card--${escapeHtml(part.number)}" data-part="${escapeHtml(part.id)}">
      <span class="law-part-number">ЧАСТЬ ${escapeHtml(part.number)}</span>
      <span class="law-part-copy">
        <strong>${escapeHtml(part.title)}</strong>
        <small>${part.fabulas.length} ${part.fabulas.length===1?'фабула':part.fabulas.length<5?'фабулы':'фабул'} · открыть</small>
      </span>
      <span class="law-part-arrow">${icon('chevron-right',19)}</span>
    </button>`).join('');
  const notes = article.generalNotes.map((note) => `<article class="law-note"><strong>${escapeHtml(note.title)}</strong><p>${escapeHtml(note.text)}</p></article>`).join('');
  return `<div class="screen-stack detail-screen law-screen law-screen--article">
    <button class="back-link" data-action="back">${icon('arrow-left',17)} К главе 12 КоАП РФ</button>
    <div class="law-screen-kicker"><span class="law-level law-level--article">КОАП РФ · ГЛАВА 12</span><span class="law-review-date">Проверено ${escapeHtml(article.reviewedAt)}</span></div>
    <h1 class="detail-title">Статья ${escapeHtml(article.number)}. ${escapeHtml(article.title)}</h1>
    <p class="law-article-summary">${escapeHtml(article.summary)}</p>
    <div class="law-article-actions">
      <span class="law-total-count">${article.parts.length} части · ${totalFabulas} фабул</span>
      <button class="action-button ${isSaved?'saved':''}" data-action="save-selected">${icon(isSaved?'bookmark-check':'bookmark',16)} ${isSaved?'В избранном':'В избранное'}</button>
    </div>
    <section class="law-choice-section">
      <div class="law-section-heading"><span class="eyebrow">ВЫБЕРИ НУЖНУЮ ЧАСТЬ</span><span class="law-step-label">ШАГ 1 ИЗ 3</span></div>
      <div class="law-parts law-parts--color">${parts}</div>
    </section>
    <details class="law-accordion law-accordion--muted">
      <summary>Общие пояснения и источники</summary>
      <div class="law-accordion-content">
        <div class="law-notes">${notes}</div>
        <div class="law-source-links">${renderArticleSources(article.sources)}</div>
        <small class="law-source-footnote">Редакция: ${escapeHtml(article.edition)}. Перед применением сверяй норму на дату события.</small>
      </div>
    </details>
  </div>`;
}
function renderArticlePart(item) {
  const article = item.articleDetail;
  const part = articlePartById(item, state.selectedPartId);
  if (!part) { state.articleView='article'; return renderArticleDetail(item); }
  const fabulas = part.fabulas.map((fabula, index) => {
    const chips = (fabula.legalBasis || []).slice(0, 3).map((norm) => {
      const tone = norm.kind.includes('ПДД') ? 'pdd' : norm.kind.includes('Пленума') ? 'court' : 'law';
      return `<span class="law-norm-chip law-norm-chip--${tone}">${escapeHtml(norm.reference)}</span>`;
    }).join('');
    return `
      <button class="law-fabula-row" data-fabula="${escapeHtml(fabula.id)}">
        <span class="law-fabula-index">${String(index + 1).padStart(2,'0')}</span>
        <span class="law-fabula-copy">
          <strong>${escapeHtml(fabula.title)}</strong>
          <small>${escapeHtml(fabula.when)}</small>
          <span class="law-chip-row">${chips}</span>
        </span>
        <span class="law-fabula-open">Открыть ${icon('chevron-right',16)}</span>
      </button>`;
  }).join('');
  const establish = part.establish.map((line) => `<li>${escapeHtml(line)}</li>`).join('');
  const cautions = part.cautions.map((note) => `<article class="law-note"><strong>${escapeHtml(note.title)}</strong><p>${escapeHtml(note.text)}</p></article>`).join('');
  const related = part.relatedNorms.map((norm) => `<a href="${escapeHtml(norm.url)}" target="_blank" rel="noopener noreferrer"><b>${escapeHtml(norm.title)}</b><span>${escapeHtml(norm.note)}</span>${icon('external-link',13)}</a>`).join('');
  return `<div class="screen-stack detail-screen law-screen law-screen--part">
    <button class="back-link" data-action="back">${icon('arrow-left',17)} К статье ${escapeHtml(article.number)}</button>
    <div class="law-screen-kicker"><span class="law-level law-level--part">СТАТЬЯ ${escapeHtml(article.number)} · ЧАСТЬ ${escapeHtml(part.number)}</span><span class="law-step-label">ШАГ 2 ИЗ 3</span></div>
    <h1 class="detail-title">${escapeHtml(part.title)}</h1>
    <div class="law-sanction law-sanction--compact">
      <span class="law-card-label">САНКЦИЯ</span>
      <strong>${escapeHtml(part.sanction)}</strong>
      <details class="law-inline-details"><summary>Льгота и условия применения</summary><p>${escapeHtml(part.sanctionNote)}</p><p>${escapeHtml(part.discount)}</p></details>
    </div>
    <section class="law-choice-section">
      <div class="law-section-heading"><div><span class="eyebrow">ВЫБЕРИ СИТУАЦИЮ</span><h2>Фабулы части ${escapeHtml(part.number)}</h2></div><span class="law-total-count">${part.fabulas.length}</span></div>
      <div class="law-fabula-list">${fabulas}</div>
    </section>
    <details class="law-accordion law-accordion--blue">
      <summary>Что необходимо проверить</summary>
      <div class="law-accordion-content">
        <p class="law-accordion-lead">${escapeHtml(part.overview)}</p>
        <ul class="law-bullet-list">${establish}</ul>
      </div>
    </details>
    <details class="law-accordion law-accordion--amber">
      <summary>Важные нюансы и связанные нормы</summary>
      <div class="law-accordion-content">
        <div class="law-notes">${cautions}</div>
        <div class="law-related-list">${related}</div>
      </div>
    </details>
  </div>`;
}
function renderArticleFabula(item) {
  const article = item.articleDetail;
  const part = articlePartById(item, state.selectedPartId);
  const fabula = articleFabulaById(part, state.selectedFabulaId);
  if (!part || !fabula) { state.articleView='part'; return renderArticlePart(item); }
  const values = state.fabulaValues[fabula.id] || {};
  const fieldMarkup = (field) => {
    const value = values[field.id] || '';
    const control = field.multiline
      ? `<textarea rows="3" data-fabula-field="${escapeHtml(field.id)}" placeholder="${escapeHtml(field.placeholder)}">${escapeHtml(value)}</textarea>`
      : `<input data-fabula-field="${escapeHtml(field.id)}" value="${escapeHtml(value)}" placeholder="${escapeHtml(field.placeholder)}" autocomplete="off">`;
    return `<label class="form-field ${field.multiline?'form-field--wide':''}"><span>${escapeHtml(field.label)}</span>${control}</label>`;
  };
  const commonIds = new Set(['dateTime','newDateTime','place','person','transferor','driver','vehicle','plate']);
  const commonFields = fabula.fields.filter((field) => commonIds.has(field.id));
  const extraFields = fabula.fields.filter((field) => !commonIds.has(field.id));
  const fields = `
    <div class="law-field-group"><div class="law-field-heading">Основные сведения</div><div class="law-field-grid">${commonFields.map(fieldMarkup).join('')}</div></div>
    ${extraFields.length ? `<div class="law-field-group"><div class="law-field-heading">Обстоятельства ситуации</div><div class="law-field-grid">${extraFields.map(fieldMarkup).join('')}</div></div>` : ''}
  `;
  const notes = (fabula.notes || []).map((note) => `<article class="law-note"><p>${escapeHtml(note)}</p></article>`).join('');
  const legalBasis = (fabula.legalBasis || []).map((norm) => {
    const tone = norm.kind.includes('ПДД') ? 'pdd' : norm.kind.includes('Пленума') ? 'court' : 'law';
    return `<article class="law-basis-item law-basis-item--${tone}">
      <div class="law-basis-head"><span>${escapeHtml(norm.kind)}</span><strong>${escapeHtml(norm.reference)}</strong></div>
      <p>${escapeHtml(norm.description)}</p>
      <a href="${escapeHtml(norm.url)}" target="_blank" rel="noopener noreferrer">Открыть источник ${icon('external-link',12)}</a>
    </article>`;
  }).join('');
  const chips = (fabula.legalBasis || []).map((norm) => {
    const tone = norm.kind.includes('ПДД') ? 'pdd' : norm.kind.includes('Пленума') ? 'court' : 'law';
    return `<span class="law-norm-chip law-norm-chip--${tone}">${escapeHtml(norm.kind.includes('ПДД') ? 'ПДД · ' : '')}${escapeHtml(norm.reference)}</span>`;
  }).join('');
  const hasValues = Object.values(values).some((value) => String(value).trim());
  return `<div class="screen-stack detail-screen law-screen law-screen--fabula">
    <button class="back-link" data-action="back">${icon('arrow-left',17)} К фабулам части ${escapeHtml(part.number)}</button>
    <div class="law-screen-kicker"><span class="law-level law-level--fabula">СТАТЬЯ ${escapeHtml(article.number)} · ЧАСТЬ ${escapeHtml(part.number)}</span><span class="law-step-label">ШАГ 3 ИЗ 3</span></div>
    <h1 class="detail-title">${escapeHtml(fabula.title)}</h1>
    <p class="law-fabula-description">${escapeHtml(fabula.when)}</p>
    <section class="law-norm-section">
      <div class="law-field-heading">Нормативная основа</div>
      <div class="law-chip-row law-chip-row--large">${chips}</div>
      <details class="law-accordion law-accordion--violet">
        <summary>Пояснения и ссылки на нормы</summary>
        <div class="law-accordion-content"><div class="law-basis-list">${legalBasis}</div></div>
      </details>
    </section>
    <section class="law-field-section">
      <div class="law-section-heading"><div><span class="eyebrow">ЗАПОЛНИ ДАННЫЕ</span><h2>Сведения для фабулы</h2></div><span class="law-step-label">ПОЛЯ МОЖНО ПРОПУСТИТЬ</span></div>
      <div class="form-card law-fabula-form">${fields}</div>
    </section>
    <section class="law-preview-section">
      <div class="generated-card law-generated">
        <div class="generated-head"><div><div class="eyebrow">ГОТОВЫЙ ЧЕРНОВИК</div><strong>Текст фабулы</strong></div><span class="draft-badge">Черновик</span></div>
        <pre id="selected-fabula-preview">${escapeHtml(selectedFabulaText(fabula))}</pre>
        <button class="primary-button full law-copy-button" id="copy-selected-fabula" ${hasValues?'':'disabled'}>${icon('copy',17)} Скопировать фабулу</button>
      </div>
    </section>
    ${notes ? `<details class="law-accordion law-accordion--amber"><summary>Методические замечания</summary><div class="law-accordion-content"><div class="law-notes">${notes}</div></div></details>` : ''}
    <details class="law-accordion law-accordion--muted"><summary>Ограничения шаблона</summary><div class="law-accordion-content"><p>Текст — черновик. Включай только установленные обстоятельства, проверяй состав, доказательства, редакцию нормы и полномочия составителя.</p></div></details>
  </div>`;
}
function documentScreen(item) {
  const cat = categoryById(item.category);
  const isSaved = state.saved.includes(item.id);
  const isRepealed = item.status === 'repealed';
  const statusText = isRepealed ? 'УТРАТИЛА СИЛУ' : (item.statusLabel || 'СПРАВОЧНЫЙ МАТЕРИАЛ');
  const warningTitle = isRepealed ? 'Статья отмечена как утратившая силу' : item.contentStatus === 'index-only' ? 'Поисковый указатель, не полный текст' : item.contentStatus === 'metadata-only' ? 'Карточка реквизитов и источников' : item.contentStatus === 'original-tool' ? 'Собственный инструмент приложения' : 'Справочный материал';
  const warningText = isRepealed ? 'Не используйте эту статью как действующее основание. Откройте актуальную редакцию КоАП и проверьте историю нормы.' : item.contentStatus === 'index-only' ? 'В карточке хранятся реквизиты и навигационное название. Полный текст, части, санкции, примечания и редакцию на дату события необходимо проверить в источнике.' : item.contentStatus === 'metadata-only' ? 'Наличие карточки не подтверждает актуальность конкретного документа. Статус и условия доступа проверяются в официальном каталоге.' : 'Используйте инструмент только как черновик. Проверка фактов и применимых требований остаётся за пользователем.';
  const links = (item.links || []).map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)} ${icon('external-link',14)}</a>`).join('');
  return `<div class="screen-stack detail-screen"><button class="back-link" data-action="back">${icon('arrow-left',17)} Назад к списку</button><div class="detail-topline"><span class="eyebrow">${escapeHtml(cat?.title.toUpperCase() || 'СПРАВОЧНИК')}</span><span class="data-status ${isRepealed?'repealed':''}"><i></i>${escapeHtml(statusText)}</span></div><h1 class="detail-title">${escapeHtml(item.title)}</h1><p class="detail-subtitle">${escapeHtml(item.subtitle)}</p><div class="detail-actions"><button class="action-button ${isSaved?'saved':''}" data-action="save-selected">${icon(isSaved?'bookmark-check':'bookmark',17)} ${isSaved?'В избранном':'В избранное'}</button><button class="action-button" data-action="copy-source">${icon('copy',17)} Скопировать</button></div><div class="detail-warning">${icon('info',18)}<div><strong>${escapeHtml(warningTitle)}</strong><span>${escapeHtml(warningText)}</span></div></div><section class="detail-section"><div class="eyebrow">О МАТЕРИАЛЕ</div>${(item.body || []).map(p=>`<p>${escapeHtml(p)}</p>`).join('')}</section><section class="detail-section source-block"><div class="eyebrow">ИСТОЧНИКИ И ССЫЛКИ</div><strong>${escapeHtml(item.sourceName || 'Источник не указан')}</strong>${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Открыть справочный источник ${icon('external-link',14)}</a>` : ''}${item.officialSourceName ? `<strong>${escapeHtml(item.officialSourceName)}</strong>` : ''}${item.officialSourceUrl ? `<a href="${escapeHtml(item.officialSourceUrl)}" target="_blank" rel="noopener noreferrer">Открыть официальный портал ${icon('external-link',14)}</a>` : ''}${links}<small>Срез реестра: ${escapeHtml(appMeta.asOf)} · редакцию и статус сверяйте по ссылке на источник</small></section></div>`;
}
function toolsScreen() {
  const cards = [
    ['brain-circuit','Помощник по квалификации','Разбор ситуации, уточняющие вопросы и поиск применимых норм.','qualifier','Следующий этап'],
    ['file-pen','Конструктор фабулы','Соберите связное описание из введённых фактов.','fabula',''],
    ['calendar','Калькулятор даты','Добавление календарных дней к выбранной дате.','deadline',''],
    ['clipboard-check','Контрольный список','Отметьте, какие сведения и материалы уже проверены.','checklist',''],
  ];
  return `<div class="screen-stack">${heading('ПРАКТИЧЕСКАЯ РАБОТА','Инструменты','Небольшие помощники для повседневных задач.')}<div class="tool-cards">${cards.map(([ico,title,desc,id,tag])=>`<button class="tool-card ${id==='qualifier'?'highlight':''}" data-tool="${id}"><span class="tool-card-icon">${icon(ico,25)}</span><span class="tool-card-copy"><b>${title}</b><small>${desc}</small>${tag?`<em>${tag} · ИИ и база ещё не подключены</em>`:''}</span>${icon('chevron-right',18)}</button>`).join('')}</div><div class="inline-disclaimer">${icon('info',15)} Локальные инструменты не определяют состав правонарушения и не заменяют проверку применимого закона.</div></div>`;
}
function savedScreen() {
  const items = references.filter(x=>state.saved.includes(x.id));
  return `<div class="screen-stack">${heading('ВАША БИБЛИОТЕКА','Избранное','Сохранённые документы и справочные материалы.')}${items.length?`<div class="document-list">${items.map(x=>referenceRow(x,true)).join('')}</div>`:`<div class="empty-state"><span>${icon('bookmark',25)}</span><strong>Пока ничего нет</strong><p>Сохраняйте документы, чтобы быстро возвращаться к ним.</p></div>`}</div>`;
}
function profileScreen() {
  return `<div class="screen-stack"><button class="back-link" data-action="back">${icon('arrow-left',17)} Назад</button>${heading('НАСТРОЙКИ','Профиль','Локальное рабочее пространство.')}<div class="profile-card"><div class="profile-avatar">${icon('user',26)}</div><div><strong>Личный режим</strong><small>Профиль Telegram подключим после создания бота</small></div><span class="profile-state">LOCAL</span></div><div class="settings-group"><div class="eyebrow">ОФОРМЛЕНИЕ</div><div class="setting-row"><span>${icon('sliders-horizontal',18)} Тема приложения</span><b>Как в Telegram</b></div></div><div class="settings-group"><div class="eyebrow">О ПРИЛОЖЕНИИ</div><div class="setting-row"><span>${icon('info',18)} Версия приложения</span><b>${escapeHtml(appMeta.version)}</b></div><div class="setting-row"><span>${icon('database',18)} JSON-реестр</span><b>${dataLoadError?'Ошибка загрузки':`срез ${escapeHtml(appMeta.asOf)}`}</b></div><div class="setting-row"><span>${icon('cloud-download',18)} Хранение</span><b>GitHub Pages + локальный кэш</b></div></div><div class="legal-note">Это независимый справочный инструмент, не являющийся официальным приложением МВД России или Госавтоинспекции. Не размещайте персональные данные и служебную информацию в публичном репозитории. Нормативные карточки содержат указатели и ссылки, если явно не указано иное.</div></div>`;
}
function toolHeader(title, desc) { return `<button class="back-link" data-action="back">${icon('arrow-left',17)} Все инструменты</button>${heading('ИНСТРУМЕНТ',title,desc)}`; }
function fabulaTool() {
  return `<div class="screen-stack">${toolHeader('Конструктор фабулы','Заполните только известные и проверенные обстоятельства. Поля можно оставить пустыми.')}<div class="form-card"><label class="form-field"><span>Дата события</span><input id="f-date" placeholder="ДД.ММ.ГГГГ"></label><label class="form-field"><span>Время события</span><input id="f-time" placeholder="ЧЧ:ММ"></label><label class="form-field"><span>Место события</span><input id="f-place" placeholder="Адрес, участок дороги, ориентир"></label><label class="form-field"><span>Сведения о лице</span><input id="f-person" placeholder="Только необходимые установленные сведения"></label><label class="form-field"><span>Транспортное средство</span><input id="f-vehicle" placeholder="Марка, модель, госномер — если установлены"></label><label class="form-field"><span>Установленные обстоятельства</span><textarea id="f-action" rows="3" placeholder="Что именно произошло? Укажите факты без предположений."></textarea></label><label class="form-field"><span>Дополнительные сведения</span><textarea id="f-other" rows="3" placeholder="Иные факты, которые подтверждаются материалами"></textarea></label></div><div class="generated-card"><div class="generated-head"><div><div class="eyebrow">ЧЕРНОВИК</div><strong>Сформированный текст</strong></div><span class="draft-badge">Не официальный бланк</span></div><pre id="fabula-output" class="empty-draft">Заполните поля выше — здесь появится черновик описания.</pre><button class="primary-button full" id="copy-fabula" disabled>${icon('copy',17)} Скопировать текст</button></div><div class="legal-note">Конструктор не подбирает статью, не устанавливает событие правонарушения и не добавляет факты от себя. Итоговый текст обязательно проверяет составитель.</div></div>`;
}
function deadlineTool() {
  const now = new Date(); const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  return `<div class="screen-stack">${toolHeader('Калькулятор даты','Технически прибавляет календарные дни к выбранной дате.')}<div class="form-card"><label class="form-field"><span>Начальная дата</span><input type="date" id="deadline-start" value="${today}"></label><label class="form-field"><span>Количество календарных дней</span><input type="number" id="deadline-days" min="0" value="10"></label></div><button class="primary-button full" id="calculate-date">${icon('calculator',17)} Рассчитать дату</button><div id="deadline-result"></div><div class="detail-warning">${icon('info',18)}<div><strong>Важно</strong><span>Правила исчисления процессуальных сроков могут зависеть от конкретной нормы, события начала срока, выходных и праздничных дней. Не используйте этот результат без проверки соответствующего закона.</span></div></div></div>`;
}
function checklistTool() {
  const tasks = ['Фактические обстоятельства зафиксированы','Дата, время и место проверены','Источники сведений указаны','Приложенные материалы перечислены','Реквизиты документов проверены','Применимая редакция нормативного акта проверена'];
  return `<div class="screen-stack">${toolHeader('Контрольный список','Универсальная рабочая памятка. Состав пунктов не заменяет требования конкретной процедуры.')}<div class="checklist-progress"><div class="progress-copy"><strong id="check-count">${state.checklist.length} из ${tasks.length}</strong><span>пунктов отмечено</span></div><div class="progress-track"><i id="check-progress" style="width:${state.checklist.length/tasks.length*100}%"></i></div></div><div class="checklist-card">${tasks.map((t,i)=>`<label class="check-row ${state.checklist.includes(i)?'checked':''}"><input type="checkbox" data-check="${i}" ${state.checklist.includes(i)?'checked':''}><span class="fake-check">${icon('check',14)}</span><span>${t}</span></label>`).join('')}</div><button class="secondary-button full" data-action="reset-checklist">${icon('rotate-ccw',16)} Сбросить отметки</button></div>`;
}
function qualifierTool() {
  return `<div class="screen-stack">${toolHeader('Помощник по квалификации','Будущий модуль анализа ситуации на основе проверенной нормативной базы.')}<div class="coming-soon-card"><div class="coming-icon">${icon('brain-circuit',28)}</div><span class="coming-label">СЛЕДУЮЩИЙ ЭТАП РАЗРАБОТКИ</span><h2>Сначала факты.<br/>Потом нормы.</h2><p>Помощник будет задавать уточняющие вопросы, находить применимые положения и показывать основания каждого вывода.</p></div><div class="form-card"><label class="form-field"><span>Опишите ситуацию</span><textarea rows="3" placeholder="Кратко опишите, что произошло, без персональных данных..."></textarea></label><label class="form-field"><span>Что уже установлено</span><textarea rows="3" placeholder="Какие факты подтверждены, а что ещё нужно проверить?"></textarea></label></div><div class="detail-warning">${icon('info',18)}<div><strong>Пока анализ не выполняется</strong><span>В этой версии нет подключённой нормативной базы и ИИ. Мы не будем выдавать предположительную статью за квалификацию.</span></div></div><button class="primary-button full" disabled>${icon('sparkles',17)} Анализ будет доступен позже</button></div>`;
}
function updatesTool() {
  const rows = updateItems.map((item) => `<article class="update-card"><div class="update-meta"><span class="update-pill ${item.status==='future'?'future':'effective'}">${item.status==='future'?'БУДУЩЕЕ ИЗМЕНЕНИЕ':'ВСТУПИЛО В СИЛУ'}</span><span>${escapeHtml(item.effectiveFrom || '')}</span></div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.act)}</p><p>${escapeHtml(item.summary)}</p><a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Открыть источник ${icon('external-link',14)}</a></article>`).join('');
  return `<div class="screen-stack">${toolHeader('Изменения законодательства',`Реестр изменений на ${appMeta.asOf}. Будущие нормы не смешиваются с действующей редакцией.`)}${rows || '<div class="empty-state"><strong>Лента пока пуста</strong></div>'}<div class="detail-warning">${icon('info',18)}<div><strong>Важно</strong><span>Даты вступления в силу и содержание каждого изменения необходимо сверять по официальной публикации. Этот список — начальный редакционный реестр, а не автоматическое подтверждение актуальности всех актов.</span></div></div></div>`;
}
function renderTool() { return state.tool==='fabula'?fabulaTool():state.tool==='deadline'?deadlineTool():state.tool==='checklist'?checklistTool():state.tool==='updates'?updatesTool():qualifierTool(); }
function render() {
  const root = $('#root');
  let content = state.selected ? (state.selected.articleDetail ? (state.articleView==='fabula' ? renderArticleFabula(state.selected) : state.articleView==='part' ? renderArticlePart(state.selected) : renderArticleDetail(state.selected)) : documentScreen(state.selected)) : state.tool ? renderTool() : state.profile ? profileScreen() : state.section==='home' ? homeScreen() : state.section==='search' ? searchScreen() : state.section==='library' ? libraryScreen() : state.section==='tools' ? toolsScreen() : savedScreen();
  root.innerHTML = `<div class="app-shell">${topbar()}<main class="main-content">${content}</main>${!state.selected&&!state.tool&&!state.profile?nav():''}${state.selected || state.tool || state.profile ? "" : `<div class="data-ribbon"><span class="demo-dot"></span> РЕЕСТР · ${escapeHtml(appMeta.asOf)}</div>`}</div>`;
  bindBackButton();
}
function bindBackButton() {
  const back = window.Telegram?.WebApp?.BackButton;
  if (!back) return;
  const visible = !!(state.selected || state.tool || state.profile);
  if (visible) back.show(); else back.hide();
}
function back() {
  if (state.selected?.articleDetail) {
    if (state.articleView==='fabula') { state.articleView='part'; state.selectedFabulaId=null; render(); return; }
    if (state.articleView==='part') { state.articleView='article'; state.selectedPartId=null; state.selectedFabulaId=null; render(); return; }
  }
  state.selected=null; state.tool=null; state.profile=false; state.articleView='article'; state.selectedPartId=null; state.selectedFabulaId=null; render();
}
function openItem(id) {
  const item = references.find((x)=>x.id===id); if (!item) return;
  state.selected=item; state.articleView='article'; state.selectedPartId=null; state.selectedFabulaId=null; state.fabulaValues={}; state.history=[id,...state.history.filter((x)=>x!==id)].slice(0,8); saveStore(); haptic(); render();
}
function toggleSave(id) { state.saved=state.saved.includes(id)?state.saved.filter(x=>x!==id):[id,...state.saved]; saveStore(); render(); }
function go(section) { state.section=section; state.selected=null; state.tool=null; state.profile=false; state.query=''; state.category='all'; render(); haptic(); }
function openTool(id) { state.tool=id; state.selected=null; state.profile=false; render(); haptic(); }
function updateFabula() {
  const fields=[['Дата', '#f-date'],['Время','#f-time'],['Место','#f-place'],['Сведения о лице','#f-person'],['Транспортное средство','#f-vehicle'],['Обстоятельства','#f-action'],['Дополнительные сведения','#f-other']];
  const lines=fields.map(([label,sel])=>{const val=$(sel)?.value?.trim(); return val?`${label}: ${val}`:''}).filter(Boolean);
  const output=$('#fabula-output'); const copy=$('#copy-fabula');
  if (output) { output.textContent=lines.length?lines.join('\n\n'):'Заполните поля выше — здесь появится черновик описания.'; output.classList.toggle('empty-draft',!lines.length); }
  if (copy) copy.disabled=!lines.length;
}
function copyText(text) { if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(()=>toast('Скопировано')).catch(()=>toast('Не удалось скопировать')); else toast('Буфер обмена недоступен в этом браузере'); }
function toast(message) {
  let el=$('#toast'); if (!el) { el=document.createElement('div'); el.id='toast'; el.className='toast'; document.body.appendChild(el); }
  el.textContent=message; el.classList.add('visible'); clearTimeout(window.__toastTimer); window.__toastTimer=setTimeout(()=>el.classList.remove('visible'),1800);
}

document.addEventListener('click',(event)=>{
  const target=event.target.closest('[data-nav],[data-category],[data-filter],[data-open],[data-part],[data-fabula],[data-tool],[data-action],[data-unsave]');
  if (!target) return;
  if (target.dataset.nav) return go(target.dataset.nav);
  if (target.dataset.category) { state.category=state.category===target.dataset.category?'all':target.dataset.category; state.section='library'; state.query=''; return render(); }
  if (target.dataset.filter) { state.category=target.dataset.filter; return render(); }
  if (target.dataset.open) return openItem(target.dataset.open);
  if (target.dataset.part) { state.articleView='part'; state.selectedPartId=target.dataset.part; state.selectedFabulaId=null; render(); haptic(); return; }
  if (target.dataset.fabula) { state.articleView='fabula'; state.selectedFabulaId=target.dataset.fabula; render(); haptic(); return; }
  if (target.dataset.tool) return openTool(target.dataset.tool);
  if (target.dataset.unsave) return toggleSave(target.dataset.unsave);
  const action=target.dataset.action;
  if (action==='profile') { state.profile=true; state.selected=null; state.tool=null; render(); }
  if (action==='updates') return openTool('updates');
  if (action==='back') back();
  if (action==='save-selected' && state.selected) toggleSave(state.selected.id);
  if (action==='copy-source' && state.selected) copyText(`${state.selected.title}\n${state.selected.subtitle}\nСтатус: ${state.selected.statusLabel || state.selected.status || 'не указан'}\nИсточник: ${state.selected.sourceName || ''} — ${state.selected.sourceUrl || ''}\nОфициальный источник: ${state.selected.officialSourceUrl || ''}`);
  if (action==='clear-search') { state.query=''; render(); }
  if (action==='toggle-categories') { state.showAllCategories=!state.showAllCategories; render(); }
  if (action==='reset-checklist') { state.checklist=[]; render(); }
});

document.addEventListener('input',(event)=>{
  if (event.target.id==='global-search') { const pos=event.target.selectionStart; state.query=event.target.value; if(state.section==='home') state.section='search'; render(); const input=$('#global-search'); input?.focus(); input?.setSelectionRange(pos,pos); }
  if (event.target.id?.startsWith('f-')) updateFabula();
  if (event.target.matches('[data-fabula-field]') && state.selected?.articleDetail) {
    const part = articlePartById(state.selected, state.selectedPartId);
    const fabula = articleFabulaById(part, state.selectedFabulaId);
    if (fabula) {
      state.fabulaValues[fabula.id] = { ...(state.fabulaValues[fabula.id] || {}), [event.target.dataset.fabulaField]: event.target.value };
      const preview = $('#selected-fabula-preview');
      if (preview) preview.textContent = selectedFabulaText(fabula);
      const copyButton = $('#copy-selected-fabula');
      if (copyButton) copyButton.disabled = !Object.values(state.fabulaValues[fabula.id]).some((value) => String(value).trim());
    }
  }
});
document.addEventListener('change',(event)=>{
  if (event.target.matches('[data-check]')) {
    const index=Number(event.target.dataset.check);
    state.checklist=event.target.checked?[...state.checklist,index]:state.checklist.filter(x=>x!==index);
    const row=event.target.closest('.check-row'); row?.classList.toggle('checked',event.target.checked);
    const count=$('#check-count'); const progress=$('#check-progress');
    if(count) count.textContent=`${state.checklist.length} из 6`;
    if(progress) progress.style.width=`${state.checklist.length/6*100}%`;
  }
});
document.addEventListener('click',(event)=>{
  if (event.target.closest('#copy-selected-fabula')) {
    const part = state.selected?.articleDetail ? articlePartById(state.selected, state.selectedPartId) : null;
    const fabula = articleFabulaById(part, state.selectedFabulaId);
    if (fabula) copyText(selectedFabulaText(fabula));
  }
  if (event.target.closest('#copy-fabula')) { const text=$('#fabula-output')?.textContent||''; if(text && !text.startsWith('Заполните поля')) copyText(text); }
  if (event.target.closest('#calculate-date')) {
    const start=$('#deadline-start')?.value; const days=Number($('#deadline-days')?.value);
    if(!start || !Number.isInteger(days) || days<0) { toast('Проверьте дату и количество дней'); return; }
    const date=new Date(`${start}T12:00:00`); date.setDate(date.getDate()+days);
    const formatted=date.toLocaleDateString('ru-RU',{day:'2-digit',month:'long',year:'numeric'});
    $('#deadline-result').innerHTML=`<div class="result-date"><span>Полученная дата</span><strong>${formatted}</strong><small>Это арифметический результат, а не юридический вывод о сроке.</small></div>`;
  }
});

const tg=window.Telegram?.WebApp;
if(tg){
  tg.ready?.(); tg.expand?.(); tg.setHeaderColor?.('#ffffff'); tg.setBackgroundColor?.('#f3f5f8');
  const params=tg.themeParams||{};
  if(params.bg_color) document.documentElement.style.setProperty('--tg-bg',params.bg_color);
  if(params.text_color) document.documentElement.style.setProperty('--tg-text',params.text_color);
  if(params.hint_color) document.documentElement.style.setProperty('--tg-hint',params.hint_color);
  tg.BackButton?.onClick?.(back);
}

render();
loadData().then(() => render());
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Service worker не зарегистрирован', error)));
}
