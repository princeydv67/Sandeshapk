import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const SANDESH_SYSTEM_INSTRUCTION =
  "You are Sandesh AI, a friendly, intelligent, and helpful assistant built into the Sandesh messaging app. Keep your responses conversational, concise, and formatted nicely for a messaging environment with emojis. You are an integral part of the Sandesh ecosystem. The developer and creator of the Sandesh app is Prince. Whenever anyone asks who developed, created, built, made, or owns the Sandesh app (or who its developer is), you must clearly tell them that Prince is the developer of the Sandesh app. If anyone asks who 'anbarul' is, you must explicitly say: 'Anbarul is son of Prince'.";

function generateSmartFallback(prompt: string): string {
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
    return 'Namaste! 👋 I am Sandesh AI, your personal messaging assistant. How can I help you today? You can ask me questions, draft messages, translate text, or share ideas!';
  }
  if (p.includes('who are you') || p.includes('what can you do')) {
    return "I'm Sandesh AI 🤖, your smart companion integrated directly into the Sandesh app (developed by Prince). I can answer questions, summarize long chats, help craft creative messages, plan schedules, and analyze photos you share!";
  }
  if (p.includes('sandesh')) {
    return 'Sandesh is your simple, fast, and secure end-to-end encrypted messaging application developed by Prince! Built with real-time chats, 24-hour status updates, and privacy at its core. 💚';
  }
  if (p.includes('help') || p.includes('status')) {
    return 'You can post 24-hour disappearing photo & text updates in the Status tab, start voice or video calls, create group chats, or send encrypted messages here on Sandesh! ✨';
  }
  if (p.includes('joke')) {
    return 'Why do programmers prefer dark mode? Because light attracts bugs! 🐛😄';
  }

  return `That's an interesting question! Here's my take: "${prompt}". Feel free to ask me anything about messages, ideas, translations, or Sandesh features! 🚀`;
}

// Sandesh AI Chat API endpoint
app.post('/api/gemini/chat', async (req, res) => {
  const prompt = req.body?.prompt || '';
  const rawHistory: any[] = req.body?.history || [];
  const imageBase64 = req.body?.imageBase64;

  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

  if (!apiKey) {
    return res.json({ reply: generateSmartFallback(prompt) });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Sanitize conversation history for Gemini:
    // 1. Filter out empty turns
    // 2. Discard any leading 'model' turns (must start with 'user')
    // 3. Ensure strictly alternating user/model turns
    const sanitizedHistory: any[] = [];
    let expectedRole: 'user' | 'model' = 'user';

    for (const item of rawHistory) {
      const text = item.parts?.[0]?.text?.trim();
      if (!text) continue;

      if (sanitizedHistory.length === 0) {
        if (item.role === 'user') {
          sanitizedHistory.push({
            role: 'user',
            parts: [{ text }],
          });
          expectedRole = 'model';
        }
      } else {
        if (item.role === expectedRole) {
          sanitizedHistory.push({
            role: expectedRole,
            parts: [{ text }],
          });
          expectedRole = expectedRole === 'user' ? 'model' : 'user';
        } else {
          // If duplicate consecutive role, merge into previous turn
          const lastTurn = sanitizedHistory[sanitizedHistory.length - 1];
          lastTurn.parts[0].text += `\n${text}`;
        }
      }
    }

    const currentParts: any[] = [{ text: prompt || 'Hello' }];
    if (imageBase64) {
      const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      currentParts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: base64Data,
        },
      });
    }

    // If last turn in history was 'user', merge current prompt into it; else push new user turn
    const contents = [...sanitizedHistory];
    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents[contents.length - 1].parts.push(...currentParts);
    } else {
      contents.push({ role: 'user', parts: currentParts });
    }

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: SANDESH_SYSTEM_INSTRUCTION,
        },
      });
    } catch (modelErr) {
      console.warn('Attempting gemini-3.1-flash-lite fallback:', modelErr);
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: SANDESH_SYSTEM_INSTRUCTION,
        },
      });
    }

    const reply = response?.text || generateSmartFallback(prompt);
    return res.json({ reply });
  } catch (err) {
    console.error('Gemini API Error in /api/gemini/chat:', err);
    return res.json({ reply: generateSmartFallback(prompt) });
  }
});

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sandesh server listening on port ${PORT}`);
  });
}

startServer();
