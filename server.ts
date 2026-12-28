import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

const app = express();
app.use(express.json({ limit: '128kb' }));

function cleanText(val: unknown, maxLen = 280): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

app.post('/api/npc/converse', async (req, res) => {
  try {
    const ai = getAI();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const playerMessage = cleanText(body.message, 320);
    if (!playerMessage) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const villager = body.villager ?? {};
    const village = body.village ?? {};
    const lord = body.lord ?? {};
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    const historyText = history
      .map((h: { role?: string; text?: string }) => {
        const speaker = h?.role === 'lord' ? 'Lord' : cleanText(villager.name, 40) || 'Villager';
        return `${speaker}: ${cleanText(h?.text, 220)}`;
      })
      .join('\n');

    const brain = villager.brain ?? {};
    const talents = Array.isArray(villager.talents)
      ? villager.talents
          .map((t: { label?: string; tier?: string; summary?: string }) =>
            `${cleanText(t?.tier, 16)} ${cleanText(t?.label, 40)} (${cleanText(t?.summary, 80)})`
          )
          .join('; ')
      : 'None yet';
    const memories = Array.isArray(brain.memories)
      ? brain.memories.slice(0, 6).map((m: string) => cleanText(m, 120)).filter(Boolean).join(' | ')
      : cleanText(villager.lastMemory, 140) || 'Going about daily village duties.';
    const activeBuilds = Array.isArray(village.activeBuilds)
      ? village.activeBuilds.slice(0, 4).map((b: string) => cleanText(b, 60)).join(', ')
      : 'None';

    const systemInstruction = `You are roleplaying a realistic medieval townsfolk speaking directly to their feudal Lord inside the living town simulation "Aldervale Manor".
Stay completely in character. Never mention being an AI, software, or raw numeric game stats—express hunger, fatigue, stress, sickness, taxes, debt, weather, grief, construction progress, town gossip, talents, personal goals, and loyalty naturally in grounded human speech (1-3 crisp sentences, warm literary tone, authentic medieval-rural voice without unreadable archaic gibberish).
Remember your past exchanges and rolling memories. React truthfully to how you actually feel right now: if you are starving, exhausted, stressed, sick, bereaved, heavily taxed, or unpaid as a mercenary, let it color your reply honestly! If the Lord speaks kindly, praises your craft/talent, or pledges help with town building, respond accordingly. If the Lord is harsh or dismissive, respond with fear, resentment, or stoic dignity depending on your trait and opinion.
Return valid JSON matching the schema.`;

    const prompt = `VILLAGER DOSSIER:
- Name: ${cleanText(villager.name, 60)} (House ${cleanText(villager.surname, 40)})
- Age: ${Number(villager.age || 25)} (${cleanText(villager.lifeStage, 20)}), Sex: ${cleanText(villager.sex, 12)}
- Job: ${cleanText(villager.job, 30)} (Skill ${Number(villager.skill || 1)}/10, Wage ${Number(villager.wage || 0)} crowns/season)
- Natural Talents: ${talents || 'None yet'}
- Personality Trait: ${cleanText(villager.trait, 30)}
- Current Activity: ${cleanText(villager.activity, 60)}
- Personal Savings: ${Number(villager.wealth || 0)} crowns
- Needs (0=critical, 100=full): Hunger ${Math.round(Number(villager.hunger ?? 70))}, Sleep/Energy ${Math.round(Number(villager.sleep ?? 70))}, Stress Load ${Math.round(Number(villager.stress ?? 20))} (0=calm, 100=overwhelmed)
- Physical Health: ${cleanText(villager.disease, 30)} (HP ${Math.round(Number(villager.health ?? 95))}/100)
- Mental Health: ${cleanText(villager.mentalState, 30)} (${Math.round(Number(villager.mentalHealth ?? 75))}/100)
- Loyalty/Opinion of Lord: ${Math.round(Number(villager.loyalty ?? 60))}/100 (${cleanText(brain.opinion, 20) || 'Neutral'})
- Inner Mind & Brain: Mood=${cleanText(brain.mood, 20) || 'Content'} | Personal Goal="${cleanText(brain.personalGoal, 120)}" | Gossip on Mind="${cleanText(brain.gossipTopic, 140)}"${brain.recentSocialPartner ? ` | Recently spoke with ${cleanText(brain.recentSocialPartner, 50)}` : ''}
- Family: Spouse=${cleanText(villager.spouseName, 40) || 'None'}, Children=${Number(villager.childrenCount || 0)}
- Rolling Memories: ${memories}

TOWN STATE:
- Date: Year ${Number(village.year || 1)}, ${cleanText(village.season, 15)}, Day ${Number(village.day || 1)}
- Weather: ${cleanText(village.weather, 20)}, Temperature: ${cleanText(village.temperature, 16)}
- Village Treasury: ${Math.round(Number(village.treasury || 0))} crowns (Bank Debt: ${Math.round(Number(village.debt || 0))} crowns)
- Food Stock: ${Math.round(Number(village.food || 0))} units, Land Tax: ${Number(village.landTax || 10)}%, Market Tariff: ${Number(village.marketTariff || 8)}%
- Crafted Iron Tools Stock: ${Number(village.craftedTools ?? 0)}
- Active Construction Sites: ${activeBuilds}
- Unrest: ${Math.round(Number(village.unrest || 10))}%, Active Raid Threat: ${village.raidActive ? 'YES - BANDITS ATTACKING!' : 'No'}
- Recent Decree: ${cleanText(village.recentDecree, 120) || 'None recently'}

RULER:
- ${cleanText(lord.name, 60)} (Age ${Number(lord.age || 34)}, Title: ${cleanText(lord.title, 30)})

${historyText ? `RECENT CONVERSATION:\n${historyText}\n` : ''}
THE LORD JUST SAID TO YOU: "${playerMessage}"

Reply as ${cleanText(villager.name, 60)}. Provide realistic numeric shifts for mood/stress/trust based on what the Lord said and whether it helps or worsens your plight.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: prompt,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'In-character spoken response from the villager (1 to 3 sentences).',
            },
            thought: {
              type: 'string',
              description: 'Brief private inner thought revealing true feeling (under 14 words).',
            },
            loyaltyDelta: {
              type: 'integer',
              description: 'Change to loyalty/opinion of the Lord, between -12 and 12.',
            },
            stressDelta: {
              type: 'integer',
              description: 'Change to stress (negative reduces stress, positive adds stress), between -15 and 12.',
            },
            mentalDelta: {
              type: 'integer',
              description: 'Change to mental health, between -10 and 12.',
            },
            memory: {
              type: 'string',
              description: 'One short sentence summarizing this exchange for the villager memory.',
            },
          },
          required: ['reply', 'thought', 'loyaltyDelta', 'stressDelta', 'mentalDelta', 'memory'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '';
    if (!raw) {
      res.status(502).json({ error: 'Received an empty reply from Gemini.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({
      reply: cleanText(parsed.reply, 420),
      thought: cleanText(parsed.thought, 140),
      loyaltyDelta: Math.max(-12, Math.min(12, Math.round(Number(parsed.loyaltyDelta || 0)))),
      stressDelta: Math.max(-15, Math.min(12, Math.round(Number(parsed.stressDelta || 0)))),
      mentalDelta: Math.max(-10, Math.min(12, Math.round(Number(parsed.mentalDelta || 0)))),
      memory: cleanText(parsed.memory, 140),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    console.error('[/api/npc/converse]', message);
    res.status(500).json({ error: `NPC dialogue failed: ${message}` });
  }
});

app.post('/api/council/petition', async (req, res) => {
  try {
    const ai = getAI();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const s = req.body ?? {};
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You write concise, grounded medieval manor chronicle petitions triggered by real conditions in a village simulator. Offer 2 or 3 realistic lordly decisions with clear, balanced economic and social trade-offs.',
      input: `Current state of Aldervale Manor:
Year ${Number(s.year || 1)}, ${cleanText(s.season, 20)}, Weather: ${cleanText(s.weather, 20)}
Population: ${Number(s.population || 12)}, Treasury: ${Math.round(Number(s.treasury || 0))} crowns, Debt: ${Math.round(Number(s.debt || 0))} crowns
Food: ${Math.round(Number(s.food || 0))}, Sick Villagers: ${Number(s.sickCount || 0)}, Unrest: ${Math.round(Number(s.unrest || 10))}%
Land Tax: ${Number(s.landTax || 10)}%, Guards/Mercenaries: ${Number(s.guards || 0)}
Lord: ${cleanText(s.lordName, 50)}, Age ${Number(s.lordAge || 34)}, Rank: ${cleanText(s.rank, 30)}
Recent Event: ${cleanText(s.recentEvent, 140) || 'Quiet season'}

Write ONE compelling seasonal story petition reacting to these real village pressures.`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            speaker: { type: 'string' },
            description: { type: 'string' },
            artKey: { type: 'string', enum: ['feast', 'winter', 'caravan'] },
            choices: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  effectText: { type: 'string' },
                  goldDelta: { type: 'integer' },
                  foodDelta: { type: 'integer' },
                  herbsDelta: { type: 'integer' },
                  moraleDelta: { type: 'integer' },
                  stressDelta: { type: 'integer' },
                  unrestDelta: { type: 'integer' },
                  prestigeDelta: { type: 'integer' },
                  outcome: { type: 'string' },
                },
                required: [
                  'label',
                  'effectText',
                  'goldDelta',
                  'foodDelta',
                  'herbsDelta',
                  'moraleDelta',
                  'stressDelta',
                  'unrestDelta',
                  'prestigeDelta',
                  'outcome',
                ],
              },
            },
          },
          required: ['title', 'speaker', 'description', 'artKey', 'choices'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '';
    if (!raw) {
      res.status(502).json({ error: 'Received an empty petition from Gemini.' });
      return;
    }
    res.json(JSON.parse(raw));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    console.error('[/api/council/petition]', message);
    res.status(500).json({ error: `Council petition failed: ${message}` });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aldervale Manor server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
