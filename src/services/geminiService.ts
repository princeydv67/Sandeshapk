// Sandesh AI Client Service

function getSmartFallbackResponse(prompt: string): string {
  const p = (prompt || '').trim().toLowerCase();

  if (p.includes('anbarul')) {
    return 'Anbarul is son of Prince.';
  }
  if (
    p.includes('developer') ||
    p.includes('creator') ||
    p.includes('founder') ||
    p.includes('who made') ||
    p.includes('who built') ||
    p.includes('who created') ||
    p.includes('who developed') ||
    p.includes('who owns') ||
    p.includes('made by') ||
    p.includes('built by') ||
    p.includes('developed by') ||
    p.includes('created by') ||
    p.includes('kisne banaya')
  ) {
    return 'The developer of the Sandesh app is **Prince**! 💚';
  }
  if (p.includes('hi') || p.includes('hello') || p.includes('hey') || p.includes('namaste')) {
    return 'Namaste! 👋 I am Sandesh AI, your personal messaging assistant. How can I assist you today? Ask me anything, or let me help you draft a message!';
  }
  if (p.includes('who are you') || p.includes('what can you do')) {
    return "I'm Sandesh AI 🤖, your smart assistant in the Sandesh messaging app (developed by Prince)! I can help you compose messages, answer questions, translate languages, tell jokes, or brainstorm ideas.";
  }
  if (p.includes('sandesh')) {
    return 'Sandesh is a modern, secure messaging app developed by Prince! Features include instant end-to-end encrypted messaging, disappearing 24h statuses, group chats, audio/video calls, and smart AI assistance. 💚';
  }
  if (p.includes('status')) {
    return 'You can post disappearing text or image updates in the Status tab! Tap the Camera or Pencil icon in the Status section to share an update with your contacts that vanishes after 24 hours. ⏱️✨';
  }
  if (p.includes('joke')) {
    return 'Why do Java programmers wear glasses? Because they do not C#! 🤓😂';
  }

  return `I understand you're asking about "${prompt}". As Sandesh AI, I'm here to keep your conversations productive and lively! Let me know if you need help drafting a reply, translating text, or explaining a topic. 🚀`;
}

export async function getGeminiResponse(
  prompt: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[] = [],
  imageBase64?: string
): Promise<string> {
  try {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        history,
        imageBase64,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.reply) {
        return data.reply;
      }
    }
  } catch (error) {
    console.warn('Backend Sandesh AI route unavailable, using smart responder:', error);
  }

  return getSmartFallbackResponse(prompt);
}
