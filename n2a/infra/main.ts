import { marked } from 'marked';
import { pages, strings as s } from './res/strings';
import '../ui/liquidGlass.css';
import './style.css';
import './designGuide.css';
import {mountApiReference} from './apiReference';
import {documents, documentPaths, documentMeta, documentAssets} from './documents';
import {resolveDocumentLink} from './documentLinks';
import {canonicalDocumentPath,localizedDocumentPath,localizedDocumentHref,documentTranslation,translationPaths,documentLocaleFromQuery,type DocumentLocale} from './documentLocale';

const queryParams = new URLSearchParams(location.search);
const requested = queryParams.get('page');
const locale=documentLocaleFromQuery(queryParams);
const requestedSource = queryParams.has('doc')?canonicalDocumentPath(queryParams.get('doc')!):null;
const pageIds = new Map<string,string>(pages.map(page => [page.source,page.id]));
const titleOf = (source:string) => documents.get(localizedDocumentPath(source,locale))?.match(/^#\s+(.+)$/m)?.[1] ?? source.split('/').at(-1)!;
const current = pages.find(page => page.id === requested || page.source === requestedSource)
  ?? (requestedSource && documents.has(requestedSource) ? {id:'document',source:requestedSource,title:titleOf(requestedSource),group:0} : pages[0]);
const displayedSource=localizedDocumentPath(current.source,locale);
const markdown = documents.get(displayedSource)!;
const translation=documentTranslation(current.source);
const languageUrl=(language:DocumentLocale)=>{const url=new URL(location.href);if(language==='en')url.searchParams.set('lang','en');else url.searchParams.delete('lang');return url.search+url.hash;};
const metadata = documentMeta.get(current.source);
const allDocuments = [...documents.keys()].filter(source=>!translationPaths.has(source)).map(source => ({source,title:pages.find(page=>page.source===source)?.title??titleOf(source),url:localizedDocumentHref(pageIds.has(source)?'?page='+pageIds.get(source):'?doc='+encodeURIComponent(source),locale)}));
const escapeHtml = (value:string) => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const groupPages = pages.filter(page => page.group === current.group);
const position = groupPages.findIndex(page => page.id === current.id);
const href = (id: string) => localizedDocumentHref('?page=' + id,locale);
const icon = (name: 'menu' | 'sun' | 'print') => {
  const shapes = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    print: '<path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z"/>',
  };
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">' + shapes[name] + '</svg>';
};
try { document.documentElement.dataset.theme = localStorage.getItem('mobilegym-infra-theme') ?? 'light'; } catch { /* storage is optional */ }
document.title = current.title + ' · ' + s.brand + ' · ' + s.subtitle;
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
<a class="skip-link" href="#article">${s.skip}</a>
<header class="mobile-header"><button id="menu" aria-label="${s.menu}" aria-expanded="false">${icon('menu')}</button><a href="${href('project')}">${s.brand} <span>${s.subtitle}</span></a></header>
<button class="nav-overlay" aria-label="${s.closeMenu}" hidden></button>
<aside class="sidebar">
  <a class="brand" href="${href('project')}"><span class="brand-mark" aria-hidden="true">${s.brandMark}</span><span>${s.brand}<small>${s.subtitle}</small></span></a>
  <div class="version"><span class="version-dot"></span>${s.version}</div>
  <label class="search-box"><span class="sr-only">${s.search}</span><input id="search" type="search" placeholder="${s.searchPlaceholder}" autocomplete="off" aria-label="${s.search}"><kbd>${s.searchHint}</kbd></label>
  <nav aria-label="${s.navigation}">${s.groups.map((group, i) => '<details class="nav-group"'+(current.group===i?' open':'')+'><summary>' + group + '</summary>' + pages.filter(page => page.group === i).map(page => '<a href="' + href(page.id) + '"' + (page.id === current.id ? ' aria-current="page"' : '') + '>' + page.title + '</a>').join('')+'</details>').join('')}</nav>
  <div class="sidebar-bottom"><a href="/infra/meeting-task.zip" download>${s.download} ↓</a><a href="/studio.html">${s.studio}</a><a href="/runtime.html">${s.console}</a><p>${s.status}</p></div>
</aside>
<div class="document-shell">
  <main>
    <div class="page-tools"><div class="breadcrumb"><a href="${href('project')}">${s.subtitle}</a><span>/</span><span>${escapeHtml(current.title)}</span></div><div class="tool-buttons">${translation||current.id==='api'?`<nav class="document-languages" aria-label="${s.documentLanguage}"><a href="${escapeHtml(languageUrl('zh-CN'))}" ${locale==='zh-CN'?'aria-current="true"':''}>${s.chinese}</a><span> / </span><a href="${escapeHtml(languageUrl('en'))}" ${locale==='en'?'aria-current="true"':''}>${translation?.originalLabel??s.english}</a></nav>`:''}<button id="theme" title="${s.theme}" aria-label="${s.theme}">${icon('sun')}</button><button id="print" title="${s.print}" aria-label="${s.print}">${icon('print')}</button></div></div>
    <div class="document-origin"><span class="document-status" data-status="${metadata?.status??'reference'}">${metadata?s.lifecycle[metadata.status as keyof typeof s.lifecycle]:s.reference}</span><span>${s.sourceFile} · <code>${escapeHtml(displayedSource)}</code></span></div>
    ${requestedSource&&!documents.has(requestedSource)?'<p role="status">'+s.invalidDocument+'</p>':''}
    <article id="article" tabindex="-1"></article>
    <section id="search-results" hidden aria-live="polite"></section>
    <nav class="pager" aria-label="章节翻页">${position > 0 ? '<a href="' + href(groupPages[position - 1].id) + '"><small>← ' + s.previous + '</small>' + groupPages[position - 1].title + '</a>' : '<span></span>'}${position >= 0 && position < groupPages.length - 1 ? '<a href="' + href(groupPages[position + 1].id) + '"><small>' + s.next + ' →</small>' + groupPages[position + 1].title + '</a>' : ''}</nav>
    <footer><span>${s.footer}</span><button id="source">${s.source} ↓</button></footer>
  </main>
  <aside class="toc"><p>${s.toc}</p><nav id="toc-links" aria-label="${s.toc}"></nav><a class="back-top" href="#">↑ ${s.top}</a></aside>
</div>`;

const article = document.querySelector<HTMLElement>('#article')!;
article.innerHTML = marked.parse(markdown, { gfm: true, async: false }) as string;
// Preserve source Markdown; resolve links to the same reader or bundled assets.
for (const anchor of article.querySelectorAll<HTMLAnchorElement>('a[href]')) {
  const value = anchor.getAttribute('href')!;
  const resolved = resolveDocumentLink(value,current.source,documentPaths,pageIds,documentAssets);
  if (resolved) {
    anchor.href = localizedDocumentHref(resolved,locale);
    if (resolved.startsWith('data:application/json')) anchor.download = value.split('/').at(-1)!;
  }
  else {
    anchor.removeAttribute('href'); anchor.classList.add('repository-reference');
    anchor.title = s.relatedFile + ' · ' + value;
  }
}
for (const img of article.querySelectorAll<HTMLImageElement>('img')) {
  const src = img.getAttribute('src') ?? '';
  const resolved = resolveDocumentLink(src,current.source,new Set(),pageIds,documentAssets);
  img.loading = 'lazy'; img.decoding = 'async';
  if (resolved) {
    img.src = resolved;
    if (img.closest('a')) continue;
    const link = document.createElement('a');
    link.href = img.src; link.target = '_blank'; link.rel = 'noopener';
    img.before(link); link.append(img);
  }
}
// Stable canonical anchors let existing English section links work in either language.
const canonicalTemplate=document.createElement('template');
if(displayedSource!==current.source)canonicalTemplate.innerHTML=marked.parse(documents.get(current.source)!,{gfm:true,async:false}) as string;
const canonicalHeadings=Array.from(canonicalTemplate.content.querySelectorAll('h2,h3')).map(e=>e.textContent??'');
const headings = Array.from(article.querySelectorAll<HTMLHeadingElement>('h2, h3'));
const usedIds = new Set<string>();
for (const [headingIndex,heading] of headings.entries()) {
  const label = heading.textContent ?? '';
  const baseId = (canonicalHeadings[headingIndex]??label).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  let id = baseId, suffix = 2;
  while (usedIds.has(id)) id = baseId + '-' + suffix++;
  usedIds.add(id); heading.id = id;
  const anchor = document.createElement('a'); anchor.href = '#' + encodeURIComponent(id); anchor.className = 'heading-link';
  anchor.textContent = '#'; anchor.setAttribute('aria-label', label + ' · ' + s.permalink); heading.append(anchor);
  const link = document.createElement('a'); link.href = anchor.href; link.textContent = label; link.dataset.heading = id;
  if (heading.tagName === 'H3') link.className = 'subheading';
  document.querySelector('#toc-links')!.append(link);
}
for (const table of Array.from(article.querySelectorAll('table'))) {
  const wrapper = document.createElement('div'); wrapper.className = 'table-scroll'; wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region'); wrapper.setAttribute('aria-label', '字段表格，可横向滚动');
  table.before(wrapper); wrapper.append(table);
}
for (const block of Array.from(article.querySelectorAll<HTMLPreElement>('pre'))) {
  const code = block.querySelector('code');
  if (!code) continue;
  const raw = code.textContent ?? '';
  const wrapper = document.createElement('div'); wrapper.className = 'code-block';
  const bar = document.createElement('div'); bar.className = 'code-toolbar';
  const label = document.createElement('span'); label.textContent = code.className.replace('language-', '') || 'text';
  const copy = document.createElement('button'); copy.textContent = s.copy;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(raw); copy.textContent = s.copied; }
    catch { copy.textContent = s.copyFailed; }
    setTimeout(() => { copy.textContent = s.copy; }, 2000);
  });
  bar.append(label, copy); block.before(wrapper); wrapper.append(bar, block);
  if (code.classList.contains('language-json')) {
    code.replaceChildren();
    const pattern = /"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?\b/g;
    let cursor = 0;
    for (const match of raw.matchAll(pattern)) {
      code.append(document.createTextNode(raw.slice(cursor, match.index)));
      const token = document.createElement('span');
      token.className = match[0].startsWith('"') ? (/^\s*:/.test(raw.slice(match.index! + match[0].length)) ? 'code-key' : 'code-string') : 'code-value';
      token.textContent = match[0]; code.append(token); cursor = match.index! + match[0].length;
    }
    code.append(document.createTextNode(raw.slice(cursor)));
  }
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    for (const link of Array.from(document.querySelectorAll<HTMLElement>('[data-heading]'))) link.classList.toggle('active', link.dataset.heading === entry.target.id);
  }
}, { rootMargin: '-10% 0px -75% 0px' });
headings.forEach(heading => observer.observe(heading));
if (location.hash) requestAnimationFrame(() => {
  try { document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView(); } catch { /* ignore invalid fragment */ }
});
document.querySelector('#theme')!.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('mobilegym-infra-theme', theme); } catch { /* storage is optional */ }
});
document.querySelector('#print')!.addEventListener('click', () => window.print());
document.querySelector('#source')!.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = displayedSource.split('/').at(-1)!; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
const overlay = document.querySelector<HTMLButtonElement>('.nav-overlay')!;
const menu = document.querySelector<HTMLButtonElement>('#menu')!;
function setMenu(open: boolean) { document.body.classList.toggle('menu-open', open); menu.setAttribute('aria-expanded', String(open)); overlay.hidden = !open; }
menu.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
overlay.addEventListener('click', () => setMenu(false));

const input = document.querySelector<HTMLInputElement>('#search')!;
const results = document.querySelector<HTMLElement>('#search-results')!;
// Search rendered text so illustrated documents do not expose HTML in snippets.
const searchBodies = new Map<string,string>();
const searchableBody = (source:string) => {
  const path = localizedDocumentPath(source,locale);
  if (!searchBodies.has(path)) {
    const template = document.createElement('template');
    template.innerHTML = marked.parse(documents.get(path)!) as string;
    searchBodies.set(path,(template.content.textContent ?? '').replace(/\s+/g,' ').trim());
  }
  return searchBodies.get(path)!;
};
input.addEventListener('input', () => {
  const query = input.value.trim().toLowerCase();
  article.hidden = !!query; results.hidden = !query;
  document.querySelector<HTMLElement>('.pager')!.hidden = !!query;
  document.querySelector<HTMLElement>('.toc')!.hidden = !!query;
  results.replaceChildren();
  if (!query) return;
  const title = document.createElement('h1'); title.textContent = s.searchTitle; results.append(title);
  const ranks: Record<string,number> = {active:0,reference:1,proposed:2,historical:3,superseded:4};
  const matches = allDocuments.filter(page => searchableBody(page.source).toLowerCase().includes(query)).sort((a,b) => (ranks[documentMeta.get(a.source)?.status??'reference']??1)-(ranks[documentMeta.get(b.source)?.status??'reference']??1));
  const count = document.createElement('p'); count.textContent = s.resultsFor(input.value.trim()) + ' · ' + s.searchCount(matches.length); results.append(count);
  for (const page of matches) {
    const item = document.createElement('a'); item.className = 'search-result'; item.href = page.url;
    const heading = document.createElement('h2'); heading.textContent = page.title;
    const plain = searchableBody(page.source);
    const index = plain.toLowerCase().indexOf(query);
    const preview = document.createElement('p'); preview.textContent = '…' + plain.slice(Math.max(0, index - 35), index + query.length + 110) + '…';
    const status = documentMeta.get(page.source)?.status;
    const badge = document.createElement('small'); badge.className = 'document-status'; badge.dataset.status = status??'reference'; badge.textContent = status?s.lifecycle[status as keyof typeof s.lifecycle]:s.reference;
    item.append(badge, heading, preview); results.append(item);
  }
  if (!matches.length) { const empty = document.createElement('p'); empty.textContent = s.noResults; results.append(empty); }
});
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault(); if (matchMedia('(max-width: 800px)').matches) setMenu(true); input.focus();
  }
  if (event.key === 'Escape') { input.value = ''; input.dispatchEvent(new Event('input')); setMenu(false); input.blur(); }
});

const refreshLanguageLinks=()=>{
  for(const anchor of document.querySelectorAll<HTMLAnchorElement>('.document-languages a')){
    const language=new URL(anchor.href).searchParams.get('lang')==='en'?'en':'zh-CN';
    anchor.href=languageUrl(language);
  }
};
window.addEventListener('hashchange',refreshLanguageLinks);
if(current.id==='api'){const target=document.getElementById('api-reference');if(target)void mountApiReference(target,locale,refreshLanguageLinks);}
