import { NextResponse } from "next/server";
import { MUSCLE_GROUPS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const SYSTEM = `You are APEX split generator. Return ONLY JSON (no markdown). Valid muscles: ${MUSCLE_GROUPS.join(", ")}. Fields: name, tagline, description, daysPerWeek, generatedBy:"ai", days:[{name,focus,notes,exercises:[{name,muscleGroup,targetSets,repsMin,repsMax,rpeMin,rpeMax,restSeconds,notes,swaps[],focusPriority}]}]. Respect daysPerWeek, session minutes, equipment, focus muscles (priority earlier + more sets), goal.`;

function extractJson(input: string): unknown | null {
  let text = input.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last > first) text = text.slice(first, last + 1);
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const apiKey = (process.env.OPENAI_API_KEY ?? process.env.AI_API_KEY ?? "").trim();
  if (!apiKey) {
    return NextResponse.json({ ok: false, error: "AI is not configured on this deployment." }, { status: 200 });
  }
  const endpoint = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1/chat/completions").trim();
  const model = (process.env.OPENAI_MODEL ?? "gpt-4o-mini").trim();

  let body: {
    days?: number;
    minutes?: number;
    equipment?: string;
    focus?: string[];
    goal?: string;
    style?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const days = Math.max(2, Math.min(6, Math.round(Number(body.days) || 4)));
  const minutes = Math.max(20, Math.min(120, Math.round(Number(body.minutes) || 60)));
  const equipment = ["commercial", "home", "bodyweight"].includes(String(body.equipment))
    ? String(body.equipment)
    : "commercial";
  const focus = Array.isArray(body.focus)
    ? body.focus.filter((muscle) => MUSCLE_GROUPS.includes(muscle as (typeof MUSCLE_GROUPS)[number])).slice(0, 3)
    : [];
  const goal = String(body.goal ?? "hypertrophy").slice(0, 80);
  const style = String(body.style ?? "").slice(0, 200);

  const user = `Generate a ${days}-day split. Session ${minutes} min. Equipment ${equipment}. Focus muscles: ${focus.join(", ") || "balanced"}. Goal: ${goal}. Style/notes: ${style}.`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: user },
        ],
        temperature: 0.4,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return NextResponse.json({ ok: false, error: `AI request failed (${response.status}).` });
    }
    const data = await response.json();
    const content =
      data?.choices?.[0]?.message?.content ??
      data?.content?.[0]?.text ??
      data?.message?.content ??
      data?.text ??
      "";
    if (!content) return NextResponse.json({ ok: false, error: "Empty AI response." });
    const split = extractJson(String(content));
    if (!split) return NextResponse.json({ ok: false, error: "AI returned invalid JSON." });
    return NextResponse.json({ ok: true, split });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error && error.name === "AbortError" ? "AI request timed out." : "AI request failed.",
    });
  } finally {
    clearTimeout(timeout);
  }
}
