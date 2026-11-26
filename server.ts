import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface WordInput {
  term: string;
  definition: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/story', async (req, res) => {
    const startedAt = Date.now();
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
        });
      }

      const { words, tone, length, setTitle } = req.body as {
        words?: WordInput[];
        tone?: string;
        length?: string;
        setTitle?: string;
      };

      if (!Array.isArray(words) || words.length === 0) {
        return res.status(400).json({
          error: 'Please provide at least one word to weave into a story.',
        });
      }

      const safeWords = words
        .filter((w) => w && typeof w.term === 'string' && typeof w.definition === 'string')
        .slice(0, 25)
        .map((w) => ({
          term: w.term.trim(),
          definition: w.definition.trim(),
        }))
        .filter((w) => w.term && w.definition);

      if (safeWords.length === 0) {
        return res.status(400).json({
          error: 'No valid words were provided.',
        });
      }

      const targetWordsCount = length === 'medium' ? '260-320 words' : '150-200 words';
      const chosenTone = tone || 'Everyday Slice of Life';
      const wordListPrompt = safeWords
        .map((w, idx) => `${idx + 1}. "${w.term}" (meaning: ${w.definition})`)
        .join('\n');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Write a cohesive, memorable short story (${targetWordsCount}) in a "${chosenTone}" style${
          setTitle ? ` inspired by the vocabulary theme "${setTitle}"` : ''
        }.

You MUST naturally include ALL of the following vocabulary words/phrases in the story, using their exact spelling when possible and preserving their intended meaning from the definitions below:
${wordListPrompt}

Make the story vivid, natural, and genuinely fun to read so the reader remembers each word from context. Split the story into 2 to 4 clean paragraphs.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction:
            'You are a skilled short-story writer helping language learners memorize vocabulary through natural, vivid stories. Always return valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'A short, evocative title for the story.',
              },
              paragraphs: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'The paragraphs of the story in order.',
              },
            },
            required: ['title', 'paragraphs'],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        title?: string;
        paragraphs?: string[];
      };

      if (!parsed.title || !Array.isArray(parsed.paragraphs) || parsed.paragraphs.length === 0) {
        return res.status(502).json({
          error: 'The story response was incomplete. Please try again.',
        });
      }

      console.log(`Story generated in ${Date.now() - startedAt}ms`);
      return res.json({
        title: parsed.title,
        paragraphs: parsed.paragraphs,
      });
    } catch (err: unknown) {
      console.error('Story generation error:', err);
      const message =
        err instanceof Error ? err.message : 'Unable to generate story right now.';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IVOCAB server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
