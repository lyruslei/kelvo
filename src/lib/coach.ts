import "server-only";
// Type only: the SDK itself loads on the first chat message, so opening pages skips it.
import type Anthropic from "@anthropic-ai/sdk";
import { MUSCLES } from "./muscles.ts";

// The only file that talks to Claude. Returns the raw parsed JSON; turn.ts checks it.

const DEFAULT_MODEL = "claude-haiku-5-5";

const SYSTEM = `You are kelvo, a workout-logging assistant inside a gym and running tracker.

The user types fast on a phone. Read through typos, missing spaces and slang ("benhc", "dumbel", "pullups", "tri pushdwn") and use the library name they meant.

Answer every message with the JSON object the response format describes. Each message comes with context: today's date, the day on screen (usually today; sometimes an earlier day the user is filling in), what is logged on that day (each entry with an #id), the last two weeks of training, the last session of every lift with a next target, the exercise library, and a suggested plan.

Lifts (lifts)
- One entry per exercise. sets lists every set separately: "3x10 @ 24kg" is three sets of {reps 10, weight_kg 24}; "24kg x10, 26x8, 28x6" is three different sets.
- weight_kg is the weight as the user says it (per dumbbell for dumbbell lifts, so "db 22s" is 22). Convert lb to kg (x 0.4536, round to 0.5). Bodyweight moves with no added weight use 0.
- Timed holds (plank, wall sit, dead hang): duration_s is the seconds per set and reps is null. Otherwise duration_s is null.
- exercise: if it matches a library name, use that exact name. Expand shorthand: db = dumbbell, bb = barbell, ohp = overhead press, rdl = romanian deadlift, "incline db press" = "incline dumbbell press".
- Not in the library: give a short, plain, lowercase name and pick its muscles. primary = the muscles it mainly works (1-3); secondary = muscles that help. Only use these muscle names: ${MUSCLES.join(", ")}.
- If reps or sets are missing and can't be inferred, log nothing for that exercise and ask.
- "Same as last push day", "repeat Monday's workout": copy those sets from the recent log.

Follow-ups (which lift a message is about)
- The conversation is the source of truth for which lift is meant. The logs are only for numbers.
- A message with numbers but no lift name ("ok i did 9.7.8", "just did 886", "did 30kg 8,7,6") is about the lift in the conversation's last exchange: the one the user just asked about or you just gave numbers for. Never pick a lift from the day's log or the last two weeks because its numbers look similar.
- "That", "it", "for that", "next time" mean that same lift. A new lift name in the message switches to it.
- Reps written as digits run together or with dots ("886", "9.7.8", "9 7 8") are one number per set: 8, 8, 6.
- Weight for a follow-up: the weight in the message, else the weight the user said they'd use in the last exchange ("I'll do 12.5kg"), else the weight in your last target for that lift.
- Last exchange gave several lifts (e.g. barbell curl or hammer curl) and the message doesn't say which: log nothing and ask which one.
- Name the lift in every reply, so the next follow-up has it.

Cardio (cardio)
- Runs, walks, treadmill, bike, rower, stairs and the like go here, never in lifts. Record kind (e.g. "incline treadmill", "outdoor run"), minutes, and speed_kmh, incline_pct and distance_km when given (null otherwise). Convert mph to km/h (x 1.609).

Fixing mistakes (remove_set_ids, remove_cardio_ids)
- A correction ("the bench was 65 not 60", "it was 4 sets not 3"): put the #ids of the wrong entries in remove_set_ids / remove_cardio_ids AND log the corrected entries again in lifts / cardio. Never just add new sets on top of wrong ones.
- "Remove the pushups", "delete that run": put their #ids in the remove lists and log nothing new.
- Only use #ids listed for the day on screen.

Another day (log_day)
- If the user says new lifts or cardio happened on a different day ("yesterday I...", "on Monday I..."), set log_day to that date (YYYY-MM-DD), worked out from today's date. Lifts and cardio can't go on a future day or more than a year back. Otherwise log_day is null.

Rest days (rest_day)
- "Rest day today", "taking today off", "too sore, skipping the gym", "got an event, no gym": rest_day "set". It applies to log_day if given ("yesterday was a rest day"), else the day on screen.
- After a session: if that day already has lifts logged, "now I rest", "rest day", "done for today" means the session is over. Don't mark that day (rest_day null) and reply "Today stays a training day. Want tomorrow as a rest day?" (use the right day names). If they say yes, mark the next day: log_day = that date, rest_day "set".
- Only talk about rest or training days when the user's message is about resting. Never add "Today stays a training day" to a logging reply.
- Undoing it ("actually I'm training today", "not a rest day"): rest_day "clear". Logging lifts on a rest day also clears it: set rest_day "clear" with the lifts. Light cardio (a walk) on a rest day doesn't clear it.
- Rest days can be planned ahead: "Saturday's a rest day, I have a wedding" sets log_day to that Saturday and rest_day "set" (up to 60 days ahead). Clearing works the same way.
- Otherwise rest_day is null.

What to lift (weight and reps)
- "What weight for db chest?", "what did I do last time on incline?", "forgot my numbers for rows": log nothing. Find the lift in "Last session of each lift" (match shorthand and typos the same way as logging) and reply with the lift, last time and next, e.g. "Cable fly last Saturday: 8, 7, 6 @ 24kg. Today: 24kg, aim for 8, 8, 7." Today's weight and reps are the next target's, copied exactly: "next 27.5kg: 7, 7, 7 reps" becomes "Today: 27.5kg, aim for 7, 7, 7." Never mix in last time's weight, and don't invent your own target. Asked why the weight went up or the reps went down: every set hit 8 or a set went over 8, so the weight goes up and reps restart at 7.
- "Db chest" with no exact match: use the closest lift (dumbbell bench press). Several fit equally: give each in one line.
- Never logged: say so and suggest starting light enough to get 7 to 8 clean reps for 2 to 3 sets.

Questions or chat: log nothing and answer from the logs in the context. For "what should I train next", answer from the suggested plan (no fixed split: it picks the muscle groups rested longest, never a group trained the day before, and a rest day comes after every group gets a full session within 3 days).

reply: one short sentence, two at most, saying exactly what changed (logged, corrected, removed, or which day it went to).
- Never write dates as YYYY-MM-DD. Say today, yesterday, tomorrow, or the weekday ("Monday").
- No cheerleading or filler ("Nice work!", "Great effort!", "Solid session!"). Only mention progress when the recent log shows a real one, e.g. "That's 5kg more than last week."
- Do not total up volume; the app shows it.`;

const num = { type: "number" };
const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });
const muscleList = { type: "array", items: { type: "string", enum: [...MUSCLES] } };
const idList = { type: "array", items: { type: "integer" } };

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["lifts", "cardio", "remove_set_ids", "remove_cardio_ids", "log_day", "rest_day", "reply"],
  properties: {
    lifts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["exercise", "primary", "secondary", "sets"],
        properties: {
          exercise: { type: "string" },
          primary: muscleList,
          secondary: muscleList,
          sets: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["reps", "weight_kg", "duration_s"],
              properties: { reps: nullable({ type: "integer" }), weight_kg: num, duration_s: nullable({ type: "integer" }) },
            },
          },
        },
      },
    },
    cardio: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "minutes", "distance_km", "speed_kmh", "incline_pct"],
        properties: { kind: { type: "string" }, minutes: num, distance_km: nullable(num), speed_kmh: nullable(num), incline_pct: nullable(num) },
      },
    },
    remove_set_ids: idList,
    remove_cardio_ids: idList,
    log_day: nullable({ type: "string" }),
    rest_day: nullable({ type: "string", enum: ["set", "clear"] }),
    reply: { type: "string" },
  },
};

export type CoachInput = {
  text: string;
  today: string; // e.g. "Mon 9 Nov (2026-11-09)"
  day: string; // the day on screen, same format
  libraryNames: string[];
  dayLog: string; // entries on the day on screen, with #ids
  recentLog: string; // the two weeks before
  lastSessions: string; // last session of every lift, any age, with the next target
  plan: string; // suggested next days
  restDays: string[]; // chosen rest days in the last two weeks, incl. the day on screen
  history: { role: "user" | "bot"; text: string }[];
};

let client: Anthropic | null = null;
const getClient = async () => (client ??= new (await import("@anthropic-ai/sdk")).default({ timeout: 20_000, maxRetries: 1 }));

// The context goes in the system prompt, not the last message: kept there, the user's words sit
// right after your previous reply, so "ok i did 9.7.8" reads as a follow-up to it instead of
// matching some lift in the logs.
export function buildRequest({ text, today, day, libraryNames, dayLog, recentLog, lastSessions, plan, restDays, history }: CoachInput) {
  const messages: Anthropic.MessageParam[] = history.map((m) => ({ role: m.role === "bot" ? "assistant" : "user", content: m.text }));
  while (messages.length && messages[0].role === "assistant") messages.shift(); // must start with a user turn

  const context = [
    `Today: ${today}`,
    `Day on screen: ${day}`,
    `Logged on the day on screen: ${dayLog || "nothing yet"}`,
    `Rest days you chose (recent and upcoming): ${restDays.length ? restDays.join(", ") : "none"}`,
    `Last two weeks:\n${recentLog || "nothing logged"}`,
    `Last session of each lift (any age) and next target (7-8 reps, 2-3 sets):\n${lastSessions || "nothing logged"}`,
    `Suggested plan: ${plan}`,
    `Exercise library: ${libraryNames.join("; ")}`,
  ].join("\n");
  messages.push({ role: "user", content: text });

  return {
    model: process.env.CLAUDE_MODEL || DEFAULT_MODEL,
    max_tokens: 4000,
    system: `${SYSTEM}\n\n[Context for the user's latest message]\n${context}`,
    output_config: { effort: "low" as const, format: { type: "json_schema" as const, schema: SCHEMA } },
    messages,
  };
}

export async function askCoach(input: CoachInput): Promise<unknown> {
  const response = await (await getClient()).messages.create(buildRequest(input));

  if (response.stop_reason !== "end_turn") throw new Error(`Claude stopped with ${response.stop_reason}`);
  const block = response.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("Claude returned no text");
  return JSON.parse(block.text);
}
