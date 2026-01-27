document.addEventListener('DOMContentLoaded', async () => {
  // Extract transcript button
  document.getElementById('extractBtn').addEventListener('click', async () => {
    showStatus('Extracting transcript...', 'info');
    
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    chrome.tabs.sendMessage(tab.id, { action: 'extractTranscript' }, async (response) => {
      if (!response || !response.success) {
        showStatus('Failed to extract transcript. Make sure transcript panel is open.', 'error');
        return;
      }
      
      showStatus('Transcript extracted! Downloading...', 'success');
      downloadTranscript(response.transcript, response.title);
      displayTranscript(response.transcript, response.title);
    });
  });
});

function showStatus(message, type) {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = message;
  statusDiv.className = type;
}

function downloadTranscript(transcript, title) {
  const blob = new Blob([transcript], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(title)}_transcript.txt`;
  a.click();
  URL.revokeObjectURL(url);
  
  showStatus('Transcript downloaded successfully!', 'success');
}

function displayTranscript(transcript, title) {
  const outputDiv = document.getElementById('output');
  outputDiv.innerHTML = `
    <h3>Transcript (Auto-Downloaded):</h3>
    <pre>${transcript}</pre>
    <button id="copyBtn">Copy to Clipboard</button>
    <button id="downloadAgainBtn">Download Again</button>
  `;
  
  document.getElementById('copyBtn').addEventListener('click', () => {
    navigator.clipboard.writeText(transcript);
    showStatus('Copied to clipboard!', 'success');
  });
  
  document.getElementById('downloadAgainBtn').addEventListener('click', () => {
    downloadTranscript(transcript, title);
  });
}

function sanitizeFilename(filename) {
  return filename.replace(/[^a-z0-9]/gi, '_').toLowerCase();
}