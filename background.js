// background.js - Handles OpenAI API calls

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateNotes') {
    generateNotes(request)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep channel open for async response
  }
});

async function generateNotes({ transcript, title, apiKey, systemPrompt }) {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: `Video Title: ${title}\n\nTranscript:\n${transcript}`
          }
        ],
        temperature: 0.7
      })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'API request failed');
    }
    
    const data = await response.json();
    const notes = data.choices[0].message.content;
    
    return {
      success: true,
      notes: notes,
      title: title
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}