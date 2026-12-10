// Supabase Edge Function (Deno) for serverless Kasa assistant on static GitHub Pages deployments.
// Deploy with: supabase functions deploy kasa-chat --no-verify-jwt
// Configure secret: supabase secrets set GEMINI_API_KEY=<your-key> ALLOWED_ORIGIN=https://aditech-191.github.io

const MAX_LEN = 500;
const INJECTION_RE =
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?|rules)|(reveal|show|print|leak)\s+(your\s+)?(system\s+prompt|api\s*key|secret)|jailbreak/i;
const OFF_TOPIC_RE =
  /\b(write|generate)\s+(me\s+)?(a\s+)?(python|javascript|sql)\s+(code|script)|\b(bitcoin|crypto|premier\s+league|election|lasagna)\b/i;

const LESSON_SUMMARY = [
  'Plastic Bottles & Jerrycans: Empty, rinse briefly, crush flat. Goes to Nakawa PET flake washers & Kawempe collection hubs.',
  'Paper & Cardboard Cartons: Flatten boxes and keep dry. Goes to Jinja & Bugolobi paper mills.',
  'Glass Bottles & Jars: Rinse and keep whole in crates. Goes to Luzira & Mukono glass recyclers.',
  'Scrap Metal & Cans: Drain tins and separate steel/aluminium. Goes to Katwe & Kisenyi metal yards.',
  'Organic & Matooke Peelings: Separate wet peelings from kaveera bags. Goes to Ntinda Urban Farms & Kampala compost beds.',
  'E-Waste: Keep phones/chargers dry and unbroken. Goes to licensed Kampala e-waste drop-off centers.',
  'Hazardous & Medical Items: Seal in rigid labeled containers. Take ONLY to a licensed KCCA or NEMA hazardous waste reception facility. Never burn or dump in drains.',
].join('\n');

function buildCorsHeaders(req: Request): Record<string, string> {
  const allowed = Deno.env.get('ALLOWED_ORIGIN') || 'https://aditech-191.github.io';
  const origin = req.headers.get('origin') || '';
  const allowOrigin =
    origin === allowed || origin.startsWith('http://localhost:') ? origin : allowed;
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function inferAction(message: string, language: 'en' | 'lg') {
  const q = message.toLowerCase();
  if (/request|pickup|wizard|saba|okuggyibwako/.test(q)) {
    return {
      screen: 'pickup_wizard',
      label: language === 'lg' ? 'Saba Okuggyibwako [Luganda review]' : 'Request Pickup',
    };
  }
  if (/recycler|glass|plastic|buy|price|ugx|abagula/.test(q)) {
    return {
      screen: 'recyclers',
      label: language === 'lg' ? 'Ggulawo Abagula [Luganda review]' : 'Open Recyclers',
    };
  }
  if (/point|reward|perk|airtime|obubonero/.test(q)) {
    return {
      screen: 'rewards',
      label: language === 'lg' ? 'Ggulawo Obubonero [Luganda review]' : 'Open Points & Perks',
    };
  }
  if (/sort|bottle|peeling|paper|metal|battery|quiz|lesson|yawula/.test(q)) {
    return {
      screen: 'learn',
      label:
        language === 'lg'
          ? 'Ggulawo Ekitabo ky’Okwawula [Luganda review]'
          : 'Open Sorting Guide',
    };
  }
  if (/impact|rate|dashboard|enkola/.test(q)) {
    return {
      screen: 'impact',
      label: language === 'lg' ? 'Ggulawo Enkola [Luganda review]' : 'Open Impact Dashboard',
    };
  }
  return null;
}

Deno.serve(async (req: Request) => {
  const cors = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const rawMsg = typeof body?.message === 'string' ? body.message.trim().slice(0, MAX_LEN) : '';
    const language: 'en' | 'lg' = body?.language === 'lg' ? 'lg' : 'en';
    if (!rawMsg) {
      return new Response(JSON.stringify({ error: 'Please type a short question for Kasa.' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (INJECTION_RE.test(rawMsg) || OFF_TOPIC_RE.test(rawMsg)) {
      const refusal =
        language === 'lg'
          ? 'Nze Kasa, nnyamba ku by’okuggyako kasasiro, okwawula obucupa, n’okufuna obubonero mu Kasasiro Connect byokka. [Luganda review]'
          : "I'm Kasa, your Kasasiro Connect guide! I can only help with Kampala pickups, waste sorting, rewards, and recyclers.";
      const sse = [
        `event: meta\ndata: ${JSON.stringify({ sessionId: null })}\n\n`,
        `event: delta\ndata: ${JSON.stringify({ text: refusal })}\n\n`,
        `event: done\ndata: ${JSON.stringify({ reply: refusal, language, action: null, answered: false, fallbackWhatsappUrl: 'https://wa.me/256700112233' })}\n\n`,
      ].join('');
      return new Response(sse, {
        headers: { ...cors, 'Content-Type': 'text/event-stream; charset=utf-8' },
      });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY') || '';
    const model = Deno.env.get('LLM_MODEL') || 'gemini-4-hydrogen';
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'Edge Function GEMINI_API_KEY is not configured.',
          whatsappUrl: 'https://wa.me/256700112233',
        }),
        { status: 503, headers: { ...cors, 'Content-Type': 'application/json' } },
      );
    }

    const systemPrompt = [
      'You are Kasa, the in-app guide for Kasasiro Connect in Kampala, Uganda.',
      'Stay strictly on topic: app navigation, waste sorting from the guide below, and Kampala recycling.',
      'Keep replies <= 80 words using numbered steps for how-to answers.',
      'For hazardous items, only advise licensed KCCA/NEMA facilities; never suggest burning or dumping.',
      language === 'lg'
        ? 'Reply in simple friendly Luganda and append [Luganda review].'
        : 'Reply in simple English.',
      '\nSORTING GUIDE:\n' + LESSON_SUMMARY,
    ].join('\n');

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: rawMsg }] }],
          generationConfig: { maxOutputTokens: 240, temperature: 0.3 },
        }),
      },
    );

    if (!geminiResp.ok) {
      throw new Error(`Upstream status ${geminiResp.status}`);
    }

    const data = await geminiResp.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      'Tap Open Sorting Guide below or message WhatsApp Support for quick help.';
    const action = inferAction(rawMsg, language);

    const sse = [
      `event: meta\ndata: ${JSON.stringify({ sessionId: null })}\n\n`,
      action ? `event: action\ndata: ${JSON.stringify(action)}\n\n` : '',
      `event: delta\ndata: ${JSON.stringify({ text: reply })}\n\n`,
      `event: done\ndata: ${JSON.stringify({ reply, language, action, answered: true, fallbackWhatsappUrl: null })}\n\n`,
    ].join('');

    return new Response(sse, {
      headers: {
        ...cors,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({
        error: 'Kasa is busy right now. Please tap Retry or WhatsApp Support.',
        whatsappUrl: 'https://wa.me/256700112233',
      }),
      { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
});
