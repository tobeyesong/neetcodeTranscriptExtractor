// content.js - Extract transcript from virtualized transcript viewer

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findTranscriptList() {
  const selectors = [
    '#transcript-viewer #transcript-list',
    '#transcript-list',
    'ul[data-component-type="loaded-transcript"]'
  ];

  for (const selector of selectors) {
    const list = document.querySelector(selector);
    if (list) return list;
  }

  return null;
}

function isScrollable(node) {
  if (!node) return false;
  return node.scrollHeight > node.clientHeight + 4;
}

function getScrollContainer(list) {
  if (isScrollable(list)) return list;

  let current = list.parentElement;
  for (let i = 0; i < 8 && current; i++) {
    if (isScrollable(current)) return current;
    if (current.id === 'transcript-viewer') break;
    current = current.parentElement;
  }

  return list;
}

async function waitForTranscriptContent(maxAttempts = 24) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const list = findTranscriptList();
    if (!list) {
      await sleep(250);
      continue;
    }

    const cue = list.querySelector('li[role="option"] [class*="cueText"], li[role="option"] span[dir]');
    if (cue && cue.textContent.trim()) return true;

    await sleep(250);
  }

  return false;
}

function readVisibleCues(list, seenCues) {
  const rows = list.querySelectorAll('li[role="option"]');

  rows.forEach((row) => {
    const textNode = row.querySelector('[class*="cueText"], span[dir]');
    const timeNode = row.querySelector('[class*="timestamp"], span[class*="time"]');

    let text = textNode ? textNode.textContent.trim() : '';
    const timestamp = timeNode ? timeNode.textContent.trim() : '';

    if (!text) {
      const full = row.textContent ? row.textContent.trim() : '';
      text = full.replace(/^\d{1,2}:\d{2}\s*/, '').trim();
    }

    if (!text || text === '...') return;

    const key = row.id || `${timestamp}|${text}`;
    if (!seenCues.has(key)) {
      seenCues.set(key, { timestamp, text });
    }
  });
}

async function scrollAndCollectAllCues(list) {
  const seenCues = new Map();
  const scroller = getScrollContainer(list);

  const originalTop = scroller.scrollTop;
  scroller.scrollTop = 0;
  await sleep(160);

  const maxSteps = 350;
  let stableRounds = 0;
  let lastCount = 0;

  for (let step = 0; step < maxSteps; step++) {
    readVisibleCues(list, seenCues);

    const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const delta = Math.max(100, Math.floor(scroller.clientHeight * 0.9));
    const nextTop = Math.min(maxScrollTop, scroller.scrollTop + delta);
    const reachedEnd = nextTop === scroller.scrollTop;

    scroller.scrollTop = nextTop;
    await sleep(170);

    if (seenCues.size === lastCount) stableRounds++;
    else {
      stableRounds = 0;
      lastCount = seenCues.size;
    }

    if ((reachedEnd && stableRounds >= 2) || stableRounds >= 6) break;
  }

  scroller.scrollTop = originalTop;
  return Array.from(seenCues.values());
}

async function extractTranscript() {
  const list = findTranscriptList();
  if (!list) return '';

  const cues = await scrollAndCollectAllCues(list);
  if (cues.length === 0) return '';

  console.log('Extracted', cues.length, 'transcript cues');

  return cues
    .map((cue) => (cue.timestamp ? `${cue.timestamp} ${cue.text}` : cue.text))
    .join('\n');
}

function getVideoTitle() {
  const selectors = ['h1', '[data-component-type="video-title"]', 'title'];
  for (const selector of selectors) {
    const node = document.querySelector(selector);
    const text = node ? node.textContent.trim() : '';
    if (text) return text;
  }
  return 'transcript';
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action !== 'extractTranscript') return undefined;

  // In all_frames mode, only the frame containing transcript should respond.
  if (!findTranscriptList()) return undefined;

  (async () => {
    try {
      await waitForTranscriptContent();
      const transcript = await extractTranscript();

      sendResponse({
        transcript,
        title: getVideoTitle(),
        success: transcript.length > 0
      });
    } catch (error) {
      console.error('Transcript extraction failed:', error);
      sendResponse({ transcript: '', title: '', success: false });
    }
  })();

  return true;
});

console.log('Transcript extractor content script loaded');
