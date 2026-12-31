import { Category, ParsedCommand } from '../types';
import { todayKey } from './dates';

/**
 * Optional Gemini API interpreter for near-perfect understanding of ANY spoken language,
 * slang, mixed-language sentences (Hinglish/Gujlish/Spanglish), and complex date/time expressions.
 */
export async function parseWithGemini(
  rawText: string,
  apiKey: string,
  categories: Category[],
  options: { language?: string; defaultDate?: string; activeCategory?: string | null } = {}
): Promise<ParsedCommand | null> {
  if (!apiKey.trim()) return null;

  const today = todayKey();
  const defaultDate = options.defaultDate || today;
  const catNames = categories.map((c) => c.name).join(', ');
  const nowStr = new Date().toLocaleString('en-CA', { hour12: false });

  const systemPrompt = `You are a multilingual task parser for a voice task & alarm app.
Current local date/time: ${nowStr}. Today is ${today}. Selected date view: ${defaultDate}.
Existing categories: ${catNames || 'General, Important, Business, Amazon, Personal'}.
User spoken language hint: ${options.language || 'auto'}.

Return ONLY valid JSON with these exact keys:
{
  "action": "create" | "complete" | "reopen" | "delete",
  "targetTaskNumber": number or null,
  "targetCategoryHint": string or null,
  "title": string (clean task title in user's language or concise English),
  "dueDate": "YYYY-MM-DD",
  "dueTime": "HH:mm" or null,
  "isReminder": boolean,
  "isImportant": boolean,
  "categoryName": string
}

STRICT RULES:
1. If user says a task number is over/done/complete/finished (e.g. "over task 2", "task 2 khatam", "टास्क 2 पूरा"), set action="complete", targetTaskNumber=2.
2. If user says continue/reopen/resume task N, set action="reopen", targetTaskNumber=N.
3. If user says delete/remove task N, set action="delete", targetTaskNumber=N.
4. Whenever ANY time is mentioned (like "3 jan 2027 17:00" or "5 pm"), ALWAYS set dueTime in 24h HH:mm AND set isReminder=true.
5. If user says reminder/alarm without a time, set isReminder=true and dueTime="09:00".
6. If user says important/urgent/zaroori/महत्वपूर्ण/मહત્વપૂર્ણ/importante/مهم, set isImportant=true.
7. Extract category if spoken (e.g. Business, Amazon, or ANY new category name the user invents). Title-case it.
8. If no category spoken, use "${options.activeCategory || 'General'}" (or "Important" if isImportant is true).
9. If no date spoken, use "${defaultDate}".
10. Strip date/time/reminder/category filler words from "title".`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: `${systemPrompt}\n\nUser input: "${rawText}"` }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) return null;

    const parsed = JSON.parse(content);
    const hasTime = Boolean(parsed.dueTime && /^\d{2}:\d{2}$/.test(parsed.dueTime));
    const isReminder = hasTime || Boolean(parsed.isReminder);
    const categoryName = String(parsed.categoryName || 'General').trim() || 'General';
    const isNewCategory = !categories.some((c) => c.name.toLowerCase() === categoryName.toLowerCase());

    return {
      action: ['create', 'complete', 'reopen', 'delete'].includes(parsed.action) ? parsed.action : 'create',
      targetTaskNumber: typeof parsed.targetTaskNumber === 'number' ? parsed.targetTaskNumber : null,
      targetCategoryHint: parsed.targetCategoryHint || null,
      title: String(parsed.title || rawText).trim(),
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(parsed.dueDate) ? parsed.dueDate : defaultDate,
      dueTime: hasTime ? parsed.dueTime : isReminder ? '09:00' : null,
      isReminder,
      hasAlarm: isReminder,
      isImportant: Boolean(parsed.isImportant),
      categoryName,
      isNewCategory,
      sourceLanguage: options.language || 'auto',
      rawText,
      confidence: 'high',
      usedAI: true,
    };
  } catch {
    return null;
  }
}
