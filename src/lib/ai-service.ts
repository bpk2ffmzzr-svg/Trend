// ---------------------------------------------------------------------------
// AI Service — OpenAI-powered content generation
// Uses native fetch to call the OpenAI REST API.
// Falls back to mock generation when the API key is missing or a call fails.
// ---------------------------------------------------------------------------

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";
const OPENAI_BASE = "https://api.openai.com/v1";
const OPENAI_MODEL = "gpt-4o-mini";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ScriptSection = {
  heading: string;
  timing: string;
  content: string;
  notes?: string;
};

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function isApiKeyAvailable(): boolean {
  return OPENAI_API_KEY.length > 0;
}

async function callOpenAI(
  systemPrompt: string,
  userPrompt: string,
  responseFormat: "json_object" | "text" = "json_object",
): Promise<string> {
  const res = await fetch(`${OPENAI_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: responseFormat === "json_object" ? { type: "json_object" } : undefined,
      temperature: 0.8,
      max_tokens: 4096,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "no body");
    throw new Error(`OpenAI API error (${res.status}): ${body}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

// ---------------------------------------------------------------------------
// 1. generateVideoIdeas — from trending topics
// ---------------------------------------------------------------------------

export async function generateVideoIdeas(
  trends: { id: string; topic: string }[],
): Promise<{ trendId: string; title: string; description: string }[]> {
  if (!isApiKeyAvailable()) {
    console.warn("[ai-service] No OPENAI_API_KEY — using mock idea generation");
    return generateMockIdeas(trends);
  }

  try {
    const systemPrompt = `You are a creative content strategist for video creators on YouTube, TikTok, and Instagram.
Given a list of trending topics, generate ONE high-quality video idea per topic.
For each idea, provide:
- "title": An engaging, clickable video title (max 80 chars, use numbers and power words)
- "description": A 2-3 sentence description of the video concept

Respond with valid JSON in this exact format:
{ "ideas": [ { "trendId": "<the trend's id>", "title": "...", "description": "..." } ] }`;

    const userPrompt = `Generate a creative video idea for each of these trending topics:\n${trends.map((t) => `- [${t.id}] ${t.topic}`).join("\n")}`;

    const raw = await callOpenAI(systemPrompt, userPrompt, "json_object");
    const parsed = JSON.parse(raw);

    if (!parsed.ideas || !Array.isArray(parsed.ideas)) {
      throw new Error("Unexpected response format from OpenAI");
    }

    // Map by trendId — ensure we have exactly one per input trend
    const byId = new Map<string, { title: string; description: string }>();
    for (const idea of parsed.ideas) {
      if (idea.trendId && idea.title && idea.description) {
        byId.set(idea.trendId, { title: idea.title, description: idea.description });
      }
    }

    return trends.map((t) => {
      const matched = byId.get(t.id);
      if (matched) return { trendId: t.id, ...matched };
      const fallback = getSingleMockIdea(t.topic);
      return { trendId: t.id, ...fallback };
    });
  } catch (err: any) {
    console.warn(`[ai-service] OpenAI call failed, falling back to mock: ${err.message}`);
    return generateMockIdeas(trends);
  }
}

// ---------------------------------------------------------------------------
// 2. generateScript — from an approved video plan
// ---------------------------------------------------------------------------

export async function generateScript(plan: {
  title: string;
  description: string;
  keyPoints: string[];
  targetAudience: string;
}): Promise<ScriptSection[]> {
  if (!isApiKeyAvailable()) {
    console.warn("[ai-service] No OPENAI_API_KEY — using mock script generation");
    return generateMockScript(plan);
  }

  try {
    const systemPrompt = `You are a professional video scriptwriter for content creators.
Given a video plan with a title, description, key points, and target audience, generate a full video script.

The script should be structured as sections. Each section has:
- "heading": A short uppercase heading (e.g. "INTRO", "KEY POINT 1: ...", "OUTRO & CALL TO ACTION")
- "timing": a realistic time range string like "0:00 - 1:30"
- "content": The full spoken script for that section, with natural pacing, line breaks, and [Stage direction] cues
- "notes": A brief production note for the creator (camera angle, b-roll suggestion, energy level, etc.)

Make the total script 5-8 minutes long. Include:
1. INTRO — hook, welcome, what the video covers
2. CONTEXT / OVERVIEW section
3. One section per key point (from the plan)
4. PRACTICAL TIPS section
5. OUTRO & CALL TO ACTION

Respond with valid JSON in this exact format:
{ "sections": [ { "heading": "...", "timing": "...", "content": "...", "notes": "..." } ] }

Make the script sound natural and conversational. Tailor the tone to the target audience.`;

    const userPrompt = `Generate a complete video script for this plan:
Title: ${plan.title}
Description: ${plan.description}
Target Audience: ${plan.targetAudience}
Key Points:
${plan.keyPoints.map((kp, i) => `  ${i + 1}. ${kp}`).join("\n")}`;

    const raw = await callOpenAI(systemPrompt, userPrompt, "json_object");
    const parsed = JSON.parse(raw);

    if (!parsed.sections || !Array.isArray(parsed.sections)) {
      throw new Error("Unexpected response format from OpenAI");
    }

    return parsed.sections.map((s: any) => ({
      heading: s.heading ?? "SECTION",
      timing: s.timing ?? "0:00 - 1:00",
      content: s.content ?? "",
      notes: s.notes ?? undefined,
    }));
  } catch (err: any) {
    console.warn(`[ai-service] OpenAI call failed, falling back to mock: ${err.message}`);
    return generateMockScript(plan);
  }
}

// ---------------------------------------------------------------------------
// 3. generatePlanFromIdea — generates key points and target audience from an idea
// ---------------------------------------------------------------------------

export async function generatePlanFromIdea(idea: {
  title: string;
  description: string;
}): Promise<{ keyPoints: string[]; targetAudience: string }> {
  if (!isApiKeyAvailable()) {
    console.warn("[ai-service] No OPENAI_API_KEY — using mock plan generation");
    return generateMockPlanFromIdea(idea);
  }

  try {
    const systemPrompt = `You are a video content strategist. Given a video idea (title + description), 
generate 5 key talking points and identify the target audience.

- "keyPoints": An array of exactly 5 strings, each a clear talking point or section topic for the video.
- "targetAudience": A short string describing who this video is for (e.g. "Beginner content creators on YouTube")

Respond with valid JSON:
{ "keyPoints": ["...", "...", "...", "...", "..."], "targetAudience": "..." }`;

    const userPrompt = `Generate key points and target audience for this video idea:
Title: ${idea.title}
Description: ${idea.description}`;

    const raw = await callOpenAI(systemPrompt, userPrompt, "json_object");
    const parsed = JSON.parse(raw);

    if (!parsed.keyPoints || !Array.isArray(parsed.keyPoints) || parsed.keyPoints.length === 0) {
      throw new Error("Unexpected response format from OpenAI");
    }

    return {
      keyPoints: parsed.keyPoints.slice(0, 5),
      targetAudience: parsed.targetAudience ?? "Content creators interested in this topic",
    };
  } catch (err: any) {
    console.warn(`[ai-service] OpenAI call failed, falling back to mock: ${err.message}`);
    return generateMockPlanFromIdea(idea);
  }
}

// ---------------------------------------------------------------------------
// Mock fallback — idea generation
// ---------------------------------------------------------------------------

const IDEA_TEMPLATES = [
  (topic: string) => ({
    title: `Why ${topic} Is Taking Over in 2026`,
    description: `An in-depth analysis of the ${topic.toLowerCase()} trend — why it's exploding and what creators need to know to ride the wave.`,
  }),
  (topic: string) => ({
    title: `${topic}: The Complete Beginner's Guide`,
    description: `Everything you need to know about ${topic.toLowerCase()} — a step-by-step guide for creators just getting started.`,
  }),
  (topic: string) => ({
    title: `5 ${topic} Tips That Actually Work`,
    description: `Actionable tips and strategies around ${topic.toLowerCase()} that you can apply to your content today.`,
  }),
  (topic: string) => ({
    title: `I Tried ${topic} for 30 Days — Here's What Happened`,
    description: `A personal experiment diving into ${topic.toLowerCase()} for 30 days, documenting results, lessons, and surprises.`,
  }),
  (topic: string) => ({
    title: `${topic} vs. The Competition — Which Is Better?`,
    description: `Comparing different angles of ${topic.toLowerCase()} to help your audience decide what's right for them.`,
  }),
  (topic: string) => ({
    title: `The Truth About ${topic} Nobody Talks About`,
    description: `An honest take on ${topic.toLowerCase()} — the good, the bad, and what creators should really know.`,
  }),
  (topic: string) => ({
    title: `How to Make Money with ${topic} in 2026`,
    description: `Monetization strategies tied to ${topic.toLowerCase()} — practical advice for creators looking to earn.`,
  }),
];

function getSingleMockIdea(topic: string): { title: string; description: string } {
  const tpl = IDEA_TEMPLATES[Math.floor(Math.random() * IDEA_TEMPLATES.length)];
  return tpl(topic);
}

function generateMockIdeas(
  trends: { id: string; topic: string }[],
): { trendId: string; title: string; description: string }[] {
  return trends.map((trend) => ({
    trendId: trend.id,
    ...getSingleMockIdea(trend.topic),
  }));
}

// ---------------------------------------------------------------------------
// Mock fallback — script generation
// ---------------------------------------------------------------------------

function generateMockScript(plan: {
  title: string;
  description: string;
  keyPoints: string[];
  targetAudience: string;
}): ScriptSection[] {
  const sections: ScriptSection[] = [];

  sections.push({
    heading: "INTRO",
    timing: "0:00 - 0:45",
    content: `[Hook] Start with a compelling question or statement about "${plan.title}".\n\n"Hey everyone, welcome back! Today we're diving into something I've been getting tons of questions about — ${plan.title.toLowerCase()}."\n\nBriefly outline what the video will cover and why it matters to the viewer.`,
    notes: "Keep the intro punchy. Aim for 30-45 seconds max. Use a strong visual hook in the first 3 seconds.",
  });

  sections.push({
    heading: "WHAT YOU NEED TO KNOW",
    timing: "0:45 - 2:30",
    content: `Set the context for ${plan.title.toLowerCase()}.\n\nExplain why this topic is relevant right now. Share any surprising statistics or trends that make this timely.\n\n"Here's the thing — most people don't realize how much this is changing. Let me break it down for you."\n\nCover the fundamentals and establish why the audience should care.`,
    notes: "Use B-roll or screen recordings to illustrate key points. Keep energy high.",
  });

  plan.keyPoints.forEach((point, i) => {
    const startMin = 2.5 + i * 2;
    const endMin = startMin + 1.5;
    const startStr = `${Math.floor(startMin)}:${String(Math.round((startMin % 1) * 60)).padStart(2, "0")}`;
    const endStr = `${Math.floor(endMin)}:${String(Math.round((endMin % 1) * 60)).padStart(2, "0")}`;

    sections.push({
      heading: `KEY POINT ${i + 1}: ${point.toUpperCase().slice(0, 40)}${point.length > 40 ? "..." : ""}`,
      timing: `${startStr} - ${endStr}`,
      content: `Break down this key point:\n\n"Let's talk about ${point.toLowerCase()}."\n\nExplain the concept in simple terms. Share a personal example or case study. Give actionable advice the viewer can use.\n\nProvide specific details, numbers, or steps. Make it memorable.`,
      notes: "Use visuals to reinforce this point. Consider a quick demonstration or example.",
    });
  });

  const tipsStart = 2.5 + plan.keyPoints.length * 2;
  const tipsEnd = tipsStart + 1.5;
  const tipsStartStr = `${Math.floor(tipsStart)}:${String(Math.round((tipsStart % 1) * 60)).padStart(2, "0")}`;
  const tipsEndStr = `${Math.floor(tipsEnd)}:${String(Math.round((tipsEnd % 1) * 60)).padStart(2, "0")}`;

  sections.push({
    heading: "PRACTICAL TIPS FOR YOU",
    timing: `${tipsStartStr} - ${tipsEndStr}`,
    content: `Summarize actionable takeaways:\n\n"Before we wrap up, here are three things you can start doing right now..."\n\n1. Start by identifying what matters most for your specific situation\n2. Implement one change at a time for sustainable results\n3. Track your progress and adjust as you go\n\nEncourage the audience to take action immediately after watching.`,
    notes: "Show a bullet-point list on screen. Make these tips super actionable.",
  });

  const concStart = tipsStart + 1.5;
  const concEnd = concStart + 0.75;
  const concStartStr = `${Math.floor(concStart)}:${String(Math.round((concStart % 1) * 60)).padStart(2, "0")}`;
  const concEndStr = `${Math.floor(concEnd)}:${String(Math.round((concEnd % 1) * 60)).padStart(2, "0")}`;

  sections.push({
    heading: "OUTRO & CALL TO ACTION",
    timing: `${concStartStr} - ${concEndStr}`,
    content: `Wrap up the video:\n\n"Thanks so much for watching! If you found this helpful, make sure to hit that like button and subscribe for more content like this."\n\n"Let me know in the comments — what's your biggest takeaway from this video?"\n\nRemind viewers to check out related videos on the screen.`,
    notes: "End screen with subscribe button and video recommendations. Smile and be genuine!",
  });

  return sections;
}

// ---------------------------------------------------------------------------
// Mock fallback — plan generation from idea
// ---------------------------------------------------------------------------

function generateMockPlanFromIdea(idea: {
  title: string;
  description: string;
}): { keyPoints: string[]; targetAudience: string } {
  return {
    keyPoints: [
      `Hook the audience with the core premise of "${idea.title}"`,
      `Break down the key concepts in an accessible way`,
      `Include real examples and case studies`,
      `Provide actionable takeaways for the audience`,
      `End with a strong call to action`,
    ],
    targetAudience: "Content creators interested in this topic",
  };
}