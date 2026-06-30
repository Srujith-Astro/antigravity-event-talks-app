// Application State
const state = {
    releases: [],
    selectedReleaseId: null,
    filters: {
        searchQuery: '',
        type: 'all',
        sortOrder: 'newest'
    }
};

// DOM Elements
const els = {
    feedContainer: document.getElementById('feed-container'),
    btnRefresh: document.getElementById('btn-refresh'),
    syncIcon: document.getElementById('sync-icon'),
    statusText: document.getElementById('status-text'),
    pulseDot: document.getElementById('pulse-dot'),
    
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    categoryFilters: document.getElementById('category-filters'),
    sortOrder: document.getElementById('sort-order'),
    statCount: document.getElementById('stat-count'),
    
    composerPanel: document.getElementById('composer-panel'),
    closeComposerBtn: document.getElementById('close-composer-btn'),
    composerEmptyState: document.getElementById('composer-empty-state'),
    composerContentState: document.getElementById('composer-content-state'),
    composerBadge: document.getElementById('composer-badge'),
    composerDate: document.getElementById('composer-date'),
    composerSnippet: document.getElementById('composer-snippet'),
    
    tweetTextarea: document.getElementById('tweet-textarea'),
    btnResetTweet: document.getElementById('btn-reset-tweet'),
    btnShareTweet: document.getElementById('btn-share-tweet'),
    emojiPickerBtn: document.getElementById('emoji-picker-btn'),
    aiShortenBtn: document.getElementById('ai-shorten-btn'),
    
    charCounter: document.getElementById('char-counter'),
    progressCircle: document.getElementById('char-progress-circle'),
    
    toastContainer: document.getElementById('toast-container'),
    selectionHintBanner: document.getElementById('selection-hint-banner')
};

// SVG Progress Ring Constants
const CIRCLE_RADIUS = 9;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

// Initialize Progress Ring
if (els.progressCircle) {
    els.progressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;
    els.progressCircle.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

function setupEventListeners() {
    // Refresh action
    els.btnRefresh.addEventListener('click', () => fetchReleases(true));
    
    // Search filter
    els.searchInput.addEventListener('input', (e) => {
        state.filters.searchQuery = e.target.value.trim().toLowerCase();
        els.searchClear.style.display = state.filters.searchQuery ? 'block' : 'none';
        renderFeed();
    });
    
    els.searchClear.addEventListener('click', () => {
        els.searchInput.value = '';
        state.filters.searchQuery = '';
        els.searchClear.style.display = 'none';
        renderFeed();
    });
    
    // Category chips filter
    els.categoryFilters.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;
        
        // Toggle active status
        els.categoryFilters.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        
        state.filters.type = chip.dataset.type;
        renderFeed();
    });
    
    // Sort ordering
    els.sortOrder.addEventListener('change', (e) => {
        state.filters.sortOrder = e.target.value;
        renderFeed();
    });
    
    // Composer close for mobile/drawer mode
    els.closeComposerBtn.addEventListener('click', () => {
        els.composerPanel.classList.remove('active');
    });
    
    // Tweet text area actions
    els.tweetTextarea.addEventListener('input', updateCharCount);
    
    // Reset tweet
    els.btnResetTweet.addEventListener('click', () => {
        if (!state.selectedReleaseId) return;
        const release = state.releases.find(r => r.id === state.selectedReleaseId);
        if (release) {
            generateDraftText(release);
            showToast('Draft restored to default!', 'success');
        }
    });
    
    // Share tweet
    els.btnShareTweet.addEventListener('click', () => {
        const text = els.tweetTextarea.value.trim();
        if (!text) return;
        
        const count = getTwitterCharCount(text);
        if (count > 280) {
            showToast('Tweet is too long! Keep it under 280 characters.', 'error');
            return;
        }
        
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
        showToast('Redirecting to X/Twitter...', 'success');
    });
    
    // Emoji insertion helper
    els.emojiPickerBtn.addEventListener('click', () => {
        const emojis = ['🚀', '💻', '⚡', '📊', '🔍', '⚙️', '✨', '🌐', '🛠️'];
        const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
        insertAtCursor(els.tweetTextarea, randomEmoji);
        updateCharCount();
    });
    
    // AI/Smart Shortener
    els.aiShortenBtn.addEventListener('click', () => {
        if (!state.selectedReleaseId) return;
        const release = state.releases.find(r => r.id === state.selectedReleaseId);
        if (release) {
            shortenTweetSmart(release);
        }
    });
}

// Fetch release notes from backend
async function fetchReleases(forceRefresh = false) {
    // Show spinner & disable button
    els.syncIcon.classList.add('spin');
    els.btnRefresh.disabled = true;
    els.statusText.textContent = "Fetching updates...";
    els.pulseDot.className = "pulse-dot";
    
    try {
        const response = await fetch(`/api/releases?refresh=${forceRefresh}`);
        const data = await response.json();
        
        if (data.success) {
            state.releases = data.releases;
            
            // Format Last Updated Text
            const lastUpdatedDate = new Date(data.last_updated);
            const timeStr = lastUpdatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            els.statusText.textContent = `Updated at ${timeStr}`;
            els.pulseDot.className = "pulse-dot";
            
            if (data.refreshed_live) {
                showToast('Release notes updated live!', 'success');
            }
            
            renderFeed();
        } else {
            throw new Error(data.error || "Failed parsing the feed.");
        }
    } catch (err) {
        console.error(err);
        els.statusText.textContent = "Offline / Connection Error";
        els.pulseDot.className = "pulse-dot error";
        showToast(err.message || 'Error updating feed.', 'error');
        
        if (state.releases.length === 0) {
            renderErrorState();
        }
    } finally {
        els.syncIcon.classList.remove('spin');
        els.btnRefresh.disabled = false;
    }
}

// Render feed list
function renderFeed() {
    // Clear feed
    els.feedContainer.innerHTML = '';
    
    // Filter
    let filtered = state.releases.filter(r => {
        // Search filter
        const matchesSearch = !state.filters.searchQuery || 
            r.date.toLowerCase().includes(state.filters.searchQuery) ||
            r.type.toLowerCase().includes(state.filters.searchQuery) ||
            r.text.toLowerCase().includes(state.filters.searchQuery);
            
        // Type filter
        const matchesType = state.filters.type === 'all' || r.type === state.filters.type;
        
        return matchesSearch && matchesType;
    });
    
    // Update count stat
    els.statCount.textContent = filtered.length;
    
    // Sort
    filtered.sort((a, b) => {
        const dateA = new Date(a.updated_raw || 0);
        const dateB = new Date(b.updated_raw || 0);
        return state.filters.sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });
    
    if (filtered.length === 0) {
        renderEmptyState();
        return;
    }
    
    // Render cards
    filtered.forEach(item => {
        const card = document.createElement('div');
        card.className = `release-card ${state.selectedReleaseId === item.id ? 'selected' : ''}`;
        
        // Define theme outline colors based on type
        let borderGlowColor = '#3b82f6';
        let borderGlowShadow = 'rgba(59, 130, 246, 0.15)';
        if (item.type === 'Feature') {
            borderGlowColor = '#10b981';
            borderGlowShadow = 'rgba(16, 185, 129, 0.15)';
        } else if (item.type === 'Change') {
            borderGlowColor = '#f59e0b';
            borderGlowShadow = 'rgba(245, 158, 11, 0.15)';
        } else if (item.type === 'Issue') {
            borderGlowColor = '#f43f5e';
            borderGlowShadow = 'rgba(244, 63, 94, 0.15)';
        } else if (item.type === 'Announcement') {
            borderGlowColor = '#06b6d4';
            borderGlowShadow = 'rgba(6, 182, 212, 0.15)';
        }
        
        card.style.setProperty('--selected-color', borderGlowColor);
        card.style.setProperty('--selected-color-glow', borderGlowShadow);
        
        card.innerHTML = `
            <div class="release-card-header">
                <div class="card-meta">
                    <span class="badge badge-${item.type.toLowerCase()}">${item.type}</span>
                    <span class="card-date">${item.date}</span>
                </div>
                <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="external-link" title="View Source Docs" onclick="event.stopPropagation()">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </a>
            </div>
            <div class="release-card-body">
                ${item.html}
            </div>
        `;
        
        card.addEventListener('click', () => selectRelease(item.id));
        els.feedContainer.appendChild(card);
    });
}

// Select a release card
function selectRelease(id) {
    state.selectedReleaseId = id;
    
    // Toggle active state in list
    const cards = els.feedContainer.querySelectorAll('.release-card');
    const filteredSorted = [...els.feedContainer.children];
    
    // Re-render feed so classes align
    renderFeed();
    
    // Find the item details
    const release = state.releases.find(r => r.id === id);
    if (!release) return;
    
    // Setup composer panel
    els.composerEmptyState.style.display = 'none';
    els.composerContentState.style.display = 'block';
    els.selectionHintBanner.style.display = 'none';
    
    // Set Badge & Metadata
    els.composerBadge.textContent = release.type;
    els.composerBadge.className = `badge badge-${release.type.toLowerCase()}`;
    els.composerDate.textContent = release.date;
    els.composerSnippet.textContent = release.text;
    
    // Auto Draft Tweet Text
    generateDraftText(release);
    
    // Active drawer sidebar on smaller screens
    els.composerPanel.classList.add('active');
}

// Generate the Twitter/X compliant draft
function generateDraftText(release) {
    const typeLabel = release.type.toUpperCase();
    const cleanText = release.text;
    
    // Tweet limits
    const maxTextLength = 280;
    
    // Build constants
    const link = release.link;
    const tags = `#BigQuery #GCP`;
    
    // Header format
    const header = `[BigQuery Release - ${typeLabel}]\n`;
    const linkLabel = `\n\nDocs: ${link}\n${tags}`;
    
    // Calculate remaining chars for main body
    // Note: Twitter URLs count as exactly 23 characters regardless of length
    const twitterLinkCount = 23;
    const bodyCharRemaining = maxTextLength - header.length - twitterLinkCount - 8 - tags.length; // 8 for spacing/newlines
    
    let draftBody = cleanText;
    if (cleanText.length > bodyCharRemaining) {
        // Find safe truncate index at a space
        let truncateIdx = cleanText.lastIndexOf(' ', bodyCharRemaining - 3);
        if (truncateIdx === -1 || truncateIdx < 50) {
            truncateIdx = bodyCharRemaining - 3;
        }
        draftBody = cleanText.substring(0, truncateIdx) + '...';
    }
    
    const draftText = `${header}${draftBody}${linkLabel}`;
    els.tweetTextarea.value = draftText;
    updateCharCount();
}

// Alternate/Shortened tweet composition
function shortenTweetSmart(release) {
    const typeLabel = release.type.toUpperCase();
    const cleanText = release.text;
    const link = release.link;
    const tags = `#BigQuery #Cloud`;
    
    const header = `⚡ BQ ${typeLabel}: `;
    const linkLabel = `\n\nLink: ${link} ${tags}`;
    
    const maxTextLength = 280;
    const twitterLinkCount = 23;
    const bodyCharRemaining = maxTextLength - header.length - twitterLinkCount - 5 - tags.length;
    
    // Synthesize the text into a summary (just get the first sentence)
    const sentences = cleanText.split(/[.!?]+/);
    let summaryText = sentences[0] + '.';
    
    if (summaryText.length > bodyCharRemaining) {
        let truncateIdx = summaryText.lastIndexOf(' ', bodyCharRemaining - 3);
        if (truncateIdx === -1) truncateIdx = bodyCharRemaining - 3;
        summaryText = summaryText.substring(0, truncateIdx) + '...';
    }
    
    const draftText = `${header}${summaryText}${linkLabel}`;
    els.tweetTextarea.value = draftText;
    updateCharCount();
    showToast('Applied ultra-concise draft!', 'success');
}

// Twitter specific char counting (handles URL wrapping rules)
function getTwitterCharCount(str) {
    // Match URLs
    const urlPattern = /https?:\/\/[^\s]+/g;
    let urlMatches = str.match(urlPattern) || [];
    
    // Each URL counts as exactly 23 characters in X/Twitter intent
    let cleanStr = str.replace(urlPattern, '');
    let charCount = cleanStr.length + (urlMatches.length * 23);
    
    return charCount;
}

// Update Twitter Progress Indicators
function updateCharCount() {
    const text = els.tweetTextarea.value;
    const count = getTwitterCharCount(text);
    const remaining = 280 - count;
    
    // Update label
    els.charCounter.textContent = remaining;
    
    // Set color indicators
    if (remaining < 0) {
        els.charCounter.className = "char-counter danger";
        els.btnShareTweet.disabled = true;
    } else if (remaining <= 20) {
        els.charCounter.className = "char-counter warning";
        els.btnShareTweet.disabled = false;
    } else {
        els.charCounter.className = "char-counter";
        els.btnShareTweet.disabled = false;
    }
    
    // SVG Progress circle styling
    if (els.progressCircle) {
        const percent = Math.min(Math.max((count / 280) * 100, 0), 100);
        const offset = CIRCLE_CIRCUMFERENCE - (percent / 100) * CIRCLE_CIRCUMFERENCE;
        els.progressCircle.style.strokeDashoffset = offset;
        
        // Progress colors
        if (remaining < 0) {
            els.progressCircle.style.stroke = '#f43f5e'; // Rose
        } else if (remaining <= 20) {
            els.progressCircle.style.stroke = '#f59e0b'; // Amber
        } else {
            els.progressCircle.style.stroke = '#1d9bf0'; // X Blue
        }
    }
}

// State display templates
function renderEmptyState() {
    els.feedContainer.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-list-check"></i>
            <h4>No Updates Found</h4>
            <p>We couldn't find any release notes matching your current filters.</p>
        </div>
    `;
}

function renderErrorState() {
    els.feedContainer.innerHTML = `
        <div class="error-state">
            <i class="fa-solid fa-triangle-exclamation"></i>
            <h4>Feed Error</h4>
            <p>Could not retrieve BigQuery release notes. Please check your network connection and try again.</p>
            <button class="btn btn-secondary" onclick="fetchReleases(true)" style="margin-top: 14px;">
                <i class="fa-solid fa-arrows-rotate"></i> Try Again
            </button>
        </div>
    `;
}

// Cursor Injection Helper
function insertAtCursor(myField, myValue) {
    if (document.selection) {
        myField.focus();
        const sel = document.selection.createRange();
        sel.text = myValue;
    } else if (myField.selectionStart || myField.selectionStart === 0) {
        const startPos = myField.selectionStart;
        const endPos = myField.selectionEnd;
        myField.value = myField.value.substring(0, startPos) + myValue + myField.value.substring(endPos, myField.value.length);
        myField.selectionStart = startPos + myValue.length;
        myField.selectionEnd = startPos + myValue.length;
    } else {
        myField.value += myValue;
    }
    myField.focus();
}

// Toast Notification Factory
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = '<i class="fa-solid fa-circle-info"></i>';
    if (type === 'success') {
        icon = '<i class="fa-solid fa-circle-check"></i>';
    } else if (type === 'error') {
        icon = '<i class="fa-solid fa-circle-exclamation"></i>';
    }
    
    toast.innerHTML = `${icon}<span>${message}</span>`;
    els.toastContainer.appendChild(toast);
    
    // Remove after 3.5 seconds
    setTimeout(() => {
        toast.style.animation = 'slideInToast 0.3s reverse forwards';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3500);
}
