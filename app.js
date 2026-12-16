const CATEGORIES = ['World', 'India', 'AI & Technology', 'Business', 'Science'];
const CATEGORY_ICONS = { 'World': '◎', 'India': '⌖', 'AI & Technology': '✳', 'Business': '↗', 'Science': '✧' };
const DEFAULT_PREFS = { categories: [...CATEGORIES], followed: ['Artificial intelligence', 'Startups', 'Indian economy'], excluded: [], region: 'Global', time: '07:00', saved: [] };
let prefs = loadPrefs();
let stories = [];
let activeCategory = 'All stories';
let activeTopic = '';
let activeView = 'today';
let scheduledTimeout;
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loadPrefs() {
  try {
    const stored = JSON.parse(localStorage.getItem('daily-briefing-prefs') || '{}');
    const allowedRegions = ['Global', 'India', 'Asia', 'Europe', 'Americas'];
    const storedCategories = Array.isArray(stored.categories) ? stored.categories.filter(category => CATEGORIES.includes(category)) : [...DEFAULT_PREFS.categories];
    return {
      ...DEFAULT_PREFS,
      ...stored,
      categories: storedCategories.length ? storedCategories : [...DEFAULT_PREFS.categories],
      followed: Array.isArray(stored.followed) ? stored.followed.filter(topic => typeof topic === 'string') : [...DEFAULT_PREFS.followed],
      excluded: Array.isArray(stored.excluded) ? stored.excluded.filter(topic => typeof topic === 'string') : [],
      saved: Array.isArray(stored.saved) ? stored.saved.filter(url => typeof url === 'string') : [],
      region: allowedRegions.includes(stored.region) ? stored.region : DEFAULT_PREFS.region,
      time: typeof stored.time === 'string' && /^\d{2}:\d{2}$/.test(stored.time) ? stored.time : DEFAULT_PREFS.time,
    };
  } catch { return { ...DEFAULT_PREFS, categories: [...DEFAULT_PREFS.categories], followed: [...DEFAULT_PREFS.followed], excluded: [], saved: [] }; }
}
function savePrefs() { localStorage.setItem('daily-briefing-prefs', JSON.stringify(prefs)); }
function formatDate(date = new Date()) { return new Intl.DateTimeFormat('en-IN', { weekday: 'long', month: 'long', day: 'numeric' }).format(date); }
function dateStamp(date = new Date()) { return new Intl.DateTimeFormat('en-IN', { weekday: 'long', month: 'long', day: 'numeric' }).format(date).toUpperCase(); }
function timeAgo(raw) {
  const date = new Date(raw);
  if (!raw || Number.isNaN(date.getTime())) return 'TODAY';
  const hours = Math.max(0, (Date.now() - date.getTime()) / 3600000);
  if (hours < 1) return `${Math.max(1, Math.floor(hours * 60))} MIN AGO`;
  if (hours < 24) return `${Math.floor(hours)} HR${Math.floor(hours) === 1 ? '' : 'S'} AGO`;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date).toUpperCase();
}
function normal(text) { return String(text || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
function topicMatches(text, topic) {
  const source = ` ${normal(text)} `;
  const phrase = normal(topic);
  if (!phrase) return false;
  const candidates = [phrase];
  const aliases = {
    'artificial intelligence': ['ai'],
    startups: ['startup', 'start up'],
    startup: ['startups', 'start up'],
    'indian economy': ['india economy', 'india s economy', 'indian economic'],
  };
  candidates.push(...(aliases[phrase] || []));
  const words = phrase.split(' ');
  const last = words.at(-1);
  if (last.length > 3 && last.endsWith('s')) candidates.push([...words.slice(0, -1), last.slice(0, -1)].join(' '));
  return candidates.some(candidate => source.includes(` ${normal(candidate)} `));
}
function terms(text) { return String(text || '').split(',').map(s => s.trim()).filter(Boolean); }
function storyText(story) { return `${story.title || ''} ${story.excerpt || ''} ${story.publisher || ''}`.toLowerCase(); }

function rankAndFilter({ personalized = true } = {}) {
  const followed = personalized ? (prefs.followed || []).filter(term => typeof term === 'string' && term.trim()) : [];
  const excluded = prefs.excluded || [];
  return stories.filter(story => {
    if (personalized && !(prefs.categories || []).includes(story.category)) return false;
    if (personalized && excluded.some(term => storyText(story).includes(term.toLowerCase()))) return false;
    return true;
  }).map(story => {
    const text = storyText(story);
    const matching = followed.filter(term => topicMatches(text, term));
    const age = Math.max(0, (Date.now() - new Date(story.publishedAt || Date.now()).getTime()) / 3600000);
    return { ...story, matching, score: matching.length * 12 + Math.max(0, 6 - age / 5) };
  }).filter(story => followed.length === 0 || story.matching.length > 0)
    .sort((a, b) => b.score - a.score || new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
}

function renderTopics() {
  const topics = prefs.followed || [];
  const markup = topics.map((topic, i) => `<button type="button" class="topic-chip ${normal(activeTopic) === normal(topic) ? 'selected' : ''}" data-topic="${esc(topic)}" aria-pressed="${normal(activeTopic) === normal(topic)}"><span class="topic-dot dot-${i % 5}" aria-hidden="true"></span>${esc(topic)}</button>`).join('') || '<p class="no-topics">Add a few topics to follow.</p>';
  $('#sidebarTopics').innerHTML = markup;
  $('#mobileTopics').innerHTML = markup;
}

function renderTabs() {
  const categories = ['All stories', ...CATEGORIES.filter(category => prefs.categories.includes(category))];
  $('#categoryTabs').innerHTML = categories.map(category => `<button type="button" role="tab" aria-controls="storyGrid" aria-selected="${activeCategory === category}" tabindex="${activeCategory === category ? '0' : '-1'}" class="category-tab ${activeCategory === category ? 'selected' : ''}" data-category="${esc(category)}">${category === 'All stories' ? 'All stories' : `<span aria-hidden="true">${CATEGORY_ICONS[category]}</span> ${esc(category)}`}</button>`).join('');
}

function renderStories() {
  const savedOnly = activeView === 'saved';
  let visible = savedOnly ? rankAndFilter({ personalized: false }) : rankAndFilter();
  if (savedOnly) visible = visible.filter(story => (prefs.saved || []).includes(story.url));
  else {
    if (activeCategory !== 'All stories') visible = visible.filter(story => story.category === activeCategory);
    if (activeTopic) visible = visible.filter(story => story.matching.some(topic => normal(topic) === normal(activeTopic)));
  }
  const grid = $('#storyGrid');
  $('#storyCount').textContent = `${visible.length} ${visible.length === 1 ? 'STORY' : 'STORIES'} ${savedOnly ? 'SAVED' : 'FOR YOU'}`;
  $('#todayCount').textContent = String(activeTopic ? rankAndFilter().filter(story => story.matching.some(topic => normal(topic) === normal(activeTopic))).length : rankAndFilter().length);
  $('#emptyState').classList.toggle('hidden', visible.length > 0);
  grid.classList.toggle('hidden', visible.length === 0);
  if (!visible.length) {
    $('#emptyState h3').textContent = savedOnly ? 'Nothing saved yet' : activeTopic ? `No stories for ${activeTopic} yet` : prefs.followed.length ? 'No stories match your followed topics yet' : 'No stories in this orbit yet';
    const selectedCategories = activeCategory === 'All stories' ? prefs.categories : [activeCategory];
    $('#emptyState p').textContent = savedOnly ? 'Save a story with the star button and it will be ready here.' : activeTopic ? `No stories match ${activeTopic} in your selected categories right now. Try another topic or category.` : prefs.followed.length ? `Your topics (${prefs.followed.slice(0, 3).join(', ')}) have no matches in ${selectedCategories.join(', ')} today. Add a category or update your topics.` : 'Try another category or widen your followed topics.';
    $('#emptyManage').classList.toggle('hidden', savedOnly);
  } else {
    $('#emptyManage').classList.remove('hidden');
  }
  grid.innerHTML = visible.map((story, index) => {
    const saved = (prefs.saved || []).includes(story.url);
    const excerpt = story.excerpt || 'Open the original story for the full report and context.';
    return `<article class="story-card ${index === 0 ? 'story-featured' : ''}">
      <div class="story-meta"><span class="category-pill cat-${CATEGORIES.indexOf(story.category)}">${CATEGORY_ICONS[story.category] || '·'} ${esc(story.category || 'News')}</span><span class="story-time">${timeAgo(story.publishedAt)}</span><button class="save-story ${saved ? 'is-saved' : ''}" data-save="${esc(story.url)}" aria-label="${saved ? 'Remove saved story' : 'Save story'}">${saved ? '★' : '☆'}</button></div>
      <h3><a href="${esc(story.url)}" target="_blank" rel="noopener noreferrer">${esc(story.title)} <span class="external-arrow">↗</span></a></h3>
      <p class="story-excerpt">${esc(excerpt)}</p>
      ${story.matching?.length ? `<div class="matched-topics">${story.matching.slice(0, 2).map(term => `<span>↳ ${esc(term)}</span>`).join('')}</div>` : ''}
      <div class="story-source"><span class="publisher-mark">${esc((story.publisher || 'N').slice(0, 1).toUpperCase())}</span><span>${esc(story.publisher || 'Original publisher')}</span><span class="source-divider">·</span><span>Source report</span><a href="${esc(story.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open original source">↗</a></div>
    </article>`;
  }).join('');
  $('#bannerTitle').textContent = visible.length ? savedOnly ? `${visible.length} saved ${visible.length === 1 ? 'story' : 'stories'}.` : `A fresh look at ${visible.length} ${visible.length === 1 ? 'story' : 'stories'}.` : savedOnly ? 'Your reading list is waiting.' : stories.length && prefs.followed.length ? 'No matching stories today.' : 'Your briefing is ready to take shape.';
  $('#bannerSummary').textContent = savedOnly ? 'Your saved stories stay here, ready when you want to read them.' : activeTopic && visible.length ? `${visible.length} stories matching ${activeTopic}, from your selected categories.` : visible.length ? `${visible.length} stories matching your selected categories${prefs.followed.length ? ` and followed topics ${prefs.followed.slice(0, 3).join(', ')}` : ''}.` : activeTopic ? `Showing stories that match ${activeTopic}.` : stories.length && prefs.followed.length ? 'Only stories matching your followed topics appear here.' : 'Curated around what matters to you, with original sources just one click away.';
}

function updateDate() {
  const now = new Date();
  $('#dateLabel').textContent = formatDate(now);
  $('#bannerDate').textContent = dateStamp(now);
  $('#greeting').textContent = `${now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'}.`;
  $('#editionLabel').innerHTML = `<span class="sun-mark" aria-hidden="true">✳</span> ${esc(dateStamp(now))} · YOUR DAILY EDITION`;
  $('#editionShort').textContent = `${new Intl.DateTimeFormat('en-IN', { weekday: 'long' }).format(now).toUpperCase()} EDITION`;
}

function renderPreferences() {
  $('#categoryChoices').innerHTML = CATEGORIES.map(category => `<label class="choice-card"><input type="checkbox" name="category" value="${esc(category)}" ${prefs.categories.includes(category) ? 'checked' : ''}><span class="choice-check">✓</span><span class="choice-icon">${CATEGORY_ICONS[category]}</span><span>${esc(category)}</span></label>`).join('');
  $('#followedTopics').value = (prefs.followed || []).join(', ');
  $('#excludedTopics').value = (prefs.excluded || []).join(', ');
  $('#regionSelect').value = prefs.region || 'Global';
  $('#briefingTime').value = prefs.time || '07:00';
  renderNotificationControls();
}

function renderNotificationControls() {
  const button = $('#enableNotifications');
  const status = $('#notificationStatus');
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    button.disabled = true;
    button.textContent = 'Notifications unavailable';
    status.textContent = 'This browser does not support device notifications.';
  } else if (Notification.permission === 'granted') {
    button.disabled = false;
    button.textContent = 'Send a test notification';
    status.textContent = `Notifications are enabled. Daily reminder: ${prefs.time}. Keep this site open for the reminder.`;
  } else if (Notification.permission === 'denied') {
    button.disabled = true;
    button.textContent = 'Notifications blocked';
    status.textContent = 'Allow notifications for this site in your browser settings to turn reminders on.';
  } else {
    button.disabled = false;
    button.textContent = 'Enable notifications';
    status.textContent = 'A reminder is sent at your chosen time while this site is open.';
  }
}

function openPreferences() { renderPreferences(); $('#preferencesDialog').showModal(); }
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('visible'), 2600); }

async function fetchBriefing() {
  const button = $('#refreshButton'); button.classList.add('loading'); button.disabled = true;
  $('#bannerTitle').textContent = 'The stories shaping your world.';
  try {
    const response = await fetch(`/api/briefing?region=${encodeURIComponent(prefs.region || 'Global')}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not reach the briefing service.');
    const data = await response.json();
    stories = data.stories || [];
    $('#sourceCount').textContent = `${data.feedCount - data.failedFeeds} of ${data.feedCount} source groups checked · ${new Date(data.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    if (!stories.length) {
      $('#bannerTitle').textContent = 'Your briefing is ready to take shape.';
      $('#bannerSummary').textContent = data.failedFeeds === data.feedCount ? 'News feeds could not be reached. Try refreshing when you are online.' : 'No stories came back from the selected sources right now.';
    }
    renderStories();
  } catch (error) {
    stories = [];
    $('#sourceCount').textContent = 'Unable to reach news sources';
    $('#bannerTitle').textContent = 'Your briefing is ready to take shape.';
    $('#bannerSummary').textContent = 'Start the local server and make sure you are online to pull stories from the selected feeds.';
    $('#storyGrid').innerHTML = '';
    $('#storyGrid').classList.add('hidden');
    $('#emptyState').classList.remove('hidden');
    $('#emptyState h3').textContent = 'No live stories available';
    $('#emptyState p').textContent = error.message;
    $('#storyCount').textContent = '0 STORIES';
  } finally { button.disabled = false; button.classList.remove('loading'); }
}

function setView(view) {
  activeView = view;
  document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === view));
  $('#topbarSection').textContent = view === 'saved' ? 'SAVED' : 'TODAY';
  $('.section-heading h2').innerHTML = view === 'saved' ? 'Saved for later <span class="heading-star">☆</span>' : 'In your orbit <span class="heading-star">✳</span>';
  renderStories();
}

function scheduleLocalReminder() {
  clearTimeout(scheduledTimeout);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const [hours, minutes] = (prefs.time || '07:00').split(':').map(Number);
  const next = new Date(); next.setHours(hours, minutes, 0, 0); if (next <= new Date()) next.setDate(next.getDate() + 1);
  scheduledTimeout = setTimeout(() => {
    const topStories = rankAndFilter().slice(0, 2);
    const body = topStories.length ? topStories.map(story => story.title).join(' · ') : 'Your personalized news briefing is ready.';
    navigator.serviceWorker?.ready.then(reg => reg.showNotification('Your Daily Briefing', { body: body.slice(0, 220), icon: '/icon.svg', badge: '/icon.svg', data: { url: '/' } }));
    scheduleLocalReminder();
  }, Math.min(next.getTime() - Date.now(), 2147480000));
}

document.addEventListener('click', event => {
  const category = event.target.closest('[data-category]');
  if (category) { activeCategory = category.dataset.category; renderTabs(); renderStories(); $('#categoryTabs [aria-selected="true"]')?.focus({ preventScroll: true }); }
  const topic = event.target.closest('[data-topic]');
  if (topic) { activeTopic = normal(activeTopic) === normal(topic.dataset.topic) ? '' : topic.dataset.topic; activeCategory = 'All stories'; renderTopics(); renderTabs(); renderStories(); }
  const nav = event.target.closest('[data-view]');
  if (nav) setView(nav.dataset.view);
  const save = event.target.closest('[data-save]');
  if (save) { event.preventDefault(); const url = save.dataset.save; prefs.saved = prefs.saved.includes(url) ? prefs.saved.filter(item => item !== url) : [...prefs.saved, url]; savePrefs(); renderStories(); toast(prefs.saved.includes(url) ? 'Saved to your reading list' : 'Removed from saved stories'); }
  const add = event.target.closest('[data-add]');
  if (add) { const topics = terms($('#followedTopics').value); if (!topics.some(t => normal(t) === normal(add.dataset.add))) topics.push(add.dataset.add); $('#followedTopics').value = topics.join(', '); }
  if (event.target.closest('#openPreferences, #editTopics, #manageInterests, #emptyManage')) openPreferences();
  if (event.target.closest('#refreshButton')) fetchBriefing();
});

$('#categoryTabs').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...$('#categoryTabs').querySelectorAll('[role="tab"]')];
  const current = tabs.indexOf(document.activeElement);
  if (current < 0 || !tabs.length) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
  tabs[next].focus();
  tabs[next].click();
});

$('#preferencesForm').addEventListener('submit', event => {
  event.preventDefault();
  prefs.categories = [...document.querySelectorAll('input[name="category"]:checked')].map(input => input.value);
  if (!prefs.categories.length) { toast('Choose at least one category'); return; }
  prefs.followed = terms($('#followedTopics').value);
  prefs.excluded = terms($('#excludedTopics').value);
  prefs.region = $('#regionSelect').value;
  prefs.time = $('#briefingTime').value || '07:00';
  if (activeTopic && !prefs.followed.some(topic => normal(topic) === normal(activeTopic))) activeTopic = '';
  if (activeCategory !== 'All stories' && !prefs.categories.includes(activeCategory)) activeCategory = 'All stories';
  savePrefs(); $('#preferencesDialog').close(); renderTopics(); renderTabs(); renderStories(); scheduleLocalReminder(); toast('Your briefing has been updated'); fetchBriefing();
});

$('#enableNotifications').addEventListener('click', async () => {
  const status = $('#notificationStatus');
  if (!('Notification' in window)) { status.textContent = 'This browser does not support notifications.'; return; }
  if (!('serviceWorker' in navigator)) { status.textContent = 'This browser does not support service workers.'; return; }
  try {
    await navigator.serviceWorker.register('/sw.js');
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission === 'granted') {
      scheduleLocalReminder();
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification('Daily Briefing is ready', { body: `Test notification sent. Your personalized reminder is set for ${prefs.time}. Keep this site open.`, icon: '/icon.svg', badge: '/icon.svg', data: { url: '/' } });
      renderNotificationControls();
      status.textContent = `Test notification sent. Daily reminder: ${prefs.time}. Keep this site open.`;
      return;
    }
    renderNotificationControls();
  } catch { status.textContent = 'Could not set up notifications on this browser.'; }
});

updateDate(); renderTopics(); renderTabs(); renderPreferences();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
scheduleLocalReminder();
fetchBriefing();

