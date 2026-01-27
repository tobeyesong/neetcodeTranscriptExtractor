// content.js - Extracts transcript from Udemy page

function waitForTranscriptContent(maxAttempts = 10) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    
    const checkInterval = setInterval(() => {
      attempts++;
      
      const transcriptPanel = document.querySelector('.transcript--transcript-panel--JLceZ');
      if (!transcriptPanel) {
        if (attempts >= maxAttempts) {
          clearInterval(checkInterval);
          reject(new Error('Transcript panel not found'));
        }
        return;
      }
      
      const cues = transcriptPanel.querySelectorAll('[data-purpose="cue-text"]');
      const hasContent = Array.from(cues).some(cue => {
        const text = cue.textContent.trim();
        return text && text !== '...' && text.length > 5;
      });
      
      if (hasContent || attempts >= maxAttempts) {
        clearInterval(checkInterval);
        resolve(hasContent);
      }
    }, 500);
  });
}

function extractTranscript() {
  const transcriptPanel = document.querySelector('.transcript--transcript-panel--JLceZ');
  
  if (!transcriptPanel) {
    console.log('Transcript panel not found');
    return '';
  }
  
  const cueContainers = transcriptPanel.querySelectorAll('.transcript--cue-container--Vuwj6');
  
  if (cueContainers.length === 0) {
    console.log('No cue containers found');
    return '';
  }
  
  const seenTexts = new Set();
  const transcriptParts = [];
  
  cueContainers.forEach(container => {
    const cueText = container.querySelector('[data-purpose="cue-text"]');
    if (cueText) {
      const text = cueText.textContent.trim();
      if (text && text !== '...' && !seenTexts.has(text)) {
        seenTexts.add(text);
        transcriptParts.push(text);
      }
    }
  });
  
  console.log('Extracted', transcriptParts.length, 'unique cues');
  return transcriptParts.join(' ');
}

function getVideoTitle() {
  const titleSelectors = [
    '.video-viewer--title-overlay--YZQuH',
    'div[class*="video-viewer--title-overlay"]',
    'li[aria-current="true"] [data-purpose="item-title"]'
  ];
  
  for (const selector of titleSelectors) {
    const titleElement = document.querySelector(selector);
    if (titleElement && titleElement.textContent.trim()) {
      const title = titleElement.textContent.trim();
      console.log(`Found title with selector "${selector}":`, title);
      return title;
    }
  }
  
  return null; // Return null instead of fallback
}

// Auto-capture title when page loads or video changes
function autoCaptureTitle() {
  const title = getVideoTitle();
  if (title) {
    chrome.storage.local.set({ savedVideoTitle: title }, () => {
      console.log('Auto-captured title:', title);
    });
  }
}

// Run on load
autoCaptureTitle();

// Also watch for video changes
const observer = new MutationObserver(() => {
  autoCaptureTitle();
});
observer.observe(document.body, { childList: true, subtree: true });

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractTranscript') {
    console.log('Extracting transcript...');
    
    waitForTranscriptContent()
      .then(hasContent => {
        if (!hasContent) {
          console.warn('Transcript content may not be fully loaded');
        }
        
        const transcript = extractTranscript();
        
        // Try to get title now, or fall back to saved
        const currentTitle = getVideoTitle();
        
        if (currentTitle) {
          console.log('Transcript length:', transcript.length);
          console.log('Video title:', currentTitle);
          
          sendResponse({
            transcript: transcript,
            title: currentTitle,
            success: transcript.length > 0
          });
        } else {
          // Use saved title from storage
          chrome.storage.local.get(['savedVideoTitle'], (result) => {
            const videoTitle = result.savedVideoTitle || 'Untitled Video';
            
            console.log('Transcript length:', transcript.length);
            console.log('Video title (from storage):', videoTitle);
            
            sendResponse({
              transcript: transcript,
              title: videoTitle,
              success: transcript.length > 0
            });
          });
        }
      })
      .catch(error => {
        console.error('Error waiting for transcript:', error);
        sendResponse({
          transcript: '',
          title: '',
          success: false
        });
      });
    
    return true;
  }
});

console.log('Udemy transcript extractor content script loaded');