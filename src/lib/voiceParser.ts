import { Category, ParsedCommand } from '../types';
import { addDaysKey, pad2, todayKey } from './dates';

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1, 'जनवरी': 1, 'જાન્યુઆરી': 1, ene: 1, enero: 1, janv: 1,
  feb: 2, february: 2, 'फरवरी': 2, 'ફેબ્રુઆરી': 2, fev: 2, febrero: 2,
  mar: 3, march: 3, 'मार्च': 3, 'માર્ચ': 3, marzo: 3,
  apr: 4, april: 4, 'अप्रैल': 4, 'એપ્રિલ': 4, abr: 4, abril: 4,
  may: 5, 'मई': 5, 'મે': 5, mayo: 5,
  jun: 6, june: 6, 'जून': 6, 'જૂન': 6, junio: 6,
  jul: 7, july: 7, 'जुलाई': 7, 'જુલાઈ': 7, julio: 7,
  aug: 8, august: 8, 'अगस्त': 8, 'ઓગસ્ટ': 8, ago: 8, agosto: 8,
  sep: 9, sept: 9, september: 9, 'सितंबर': 9, 'સપ્ટેમ્બર': 9, septiembre: 9,
  oct: 10, october: 10, 'अक्टूबर': 10, 'ઓક્ટોબર': 10, octubre: 10,
  nov: 11, november: 11, 'नवंबर': 11, 'નવેમ્બર': 11, noviembre: 11,
  dec: 12, december: 12, 'दिसंबर': 12, 'ડિસેમ્બર': 12, dic: 12, diciembre: 12,
};

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  // Hindi / Hinglish
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  // Gujarati
  'એક': 1, 'બે': 2, 'ત્રણ': 3, 'ચાર': 4, 'પાંચ': 5, 'છ': 6, 'સાત': 7, 'આઠ': 8, 'નવ': 9, 'દસ': 10,
  // Spanish
  uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  // Devanagari / Gujarati / Arabic-Indic digits
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
};

const DIGIT_MAP: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  '૦': '0', '૧': '1', '૨': '2', '૩': '3', '૪': '4', '૫': '5', '૬': '6', '૭': '7', '૮': '8', '૯': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

function normalizeDigits(input: string): string {
  return input.replace(/[०-९૦-૯٠-٩]/g, (ch) => DIGIT_MAP[ch] ?? ch);
}

const IMPORTANT_KEYWORDS = [
  'important', 'urgent', 'priority', 'high priority', 'very important', 'critical', 'asap',
  'zaroori', 'jaruri', 'mahatvapurna', 'imp', 'most important',
  'महत्वपूर्ण', 'जरूरी', 'ज़रूरी', 'अहम', 'महत्वाचे', 'तातडीचे',
  'મહત્વપૂર્ણ', 'જરૂરી', 'અગત્યનું',
  'முக்கியம்', 'முக்கியமான', 'అత్యవసరం', 'ముఖ్యమైన', 'জরুরি', 'গুরুত্বপূর্ণ', 'ಪ್ರಮುಖ', 'പ്രധാനം', 'ਜ਼ਰੂਰੀ', 'اہم',
  'importante', 'urgente', 'prioridad', 'wichtig', 'dringend', 'critique', 'مهم', 'عاجل', 'важно', 'срочно', '重要', '緊急', '중요', 'penting', 'önemli',
];

const REMINDER_KEYWORDS = [
  'remind me', 'reminder', 'remind', 'alarm', 'alert me', 'alert', 'notify me', 'notify', 'ring', 'wake me',
  'yaad dila', 'yaad dilana', 'yaad', 'अलार्म', 'रिमाइंडर', 'याद दिला', 'याद', 'स्मरणपत्र',
  'એલાર્મ', 'રિમાઇન્ડર', 'યાદ અપાવ', 'یاد دہانی', 'الارم',
  'நினைவூட்டல்', 'அலாரம்', 'రిమైండర్', 'অ্যালার্ম', 'রিমাইন্ডার',
  'recordatorio', 'recuérdame', 'alarma', 'rappel', 'alarme', 'erinnerung', 'wecker', 'lembrete',
  'تذكير', 'منبه', 'напоминание', 'будильник', 'リマインダー', 'アラーム', '알림', '알람', '提醒', '闹钟', 'pengingat', 'hatırlatıcı',
];

const COMPLETE_VERBS = [
  'over', 'done', 'complete', 'completed', 'finish', 'finished', 'close', 'check off', 'mark done', 'mark over',
  'khatam', 'ho gaya', 'hogaya', 'poora', 'pura', 'complete karo', 'over karo', 'band karo', 'purn',
  'पूरा', 'खत्म', 'हो गया', 'पूर्ण', 'पूर्ण झाले', 'संपले',
  'પૂરું', 'થઈ ગયું', 'પૂર્ણ', 'ખતમ',
  'முடிந்தது', 'పూర్తి', 'সম্পন্ন', 'مکمل', 'ختم',
  'completar', 'terminado', 'hecho', 'listo', 'terminé', 'fini', 'erledigt', 'fertig',
  'مكتمل', 'انتهى', 'готово', 'завершить', '完了', '완료', '完成', 'selesai', 'tamamlandı',
];

const REOPEN_VERBS = [
  'continue', 'reopen', 'resume', 'uncheck', 'undone', 'not done', 'pending', 'restart', 'restore', 'open again',
  'chalu', 'phir se', 'wapas', 'baki', 'चालू', 'फिर से', 'वापस', 'अधूरा',
  'ચાલુ', 'ફરીથી', 'બાકી',
  'தொடர்', 'కొనసాగించు', 'continuar', 'reabrir', 'reprendre', 'fortsetzen', 'استئناف', 'продолжить', '再開', '계속', '继续', 'lanjutkan', 'devam',
];

const DELETE_VERBS = [
  'delete', 'remove', 'cancel', 'trash', 'discard', 'hatao', 'hata do', 'mitao',
  'हटाओ', 'डिलीट', 'हटा दो', 'मिटाओ', 'કાઢી નાખો', 'ડિલીટ',
  'நீக்கு', 'తొలగించు', 'মুছে ফেল', 'حذف', 'eliminar', 'borrar', 'supprimer', 'löschen', 'удалить', '削除', '삭제', '删除', 'hapus', 'sil',
];

const TASK_NOUNS = [
  'task', 'number', 'no', 'item', 'todo', 'to-do', 'work', 'num', '#',
  'टास्क', 'कार्य', 'काम', 'नंबर', 'क्रमांक',
  'ટાસ્ક', 'કામ', 'નંબર',
  'tarea', 'número', 'tâche', 'aufgabe', 'مهمة', 'رقم', 'задача', 'номер', 'タスク', '번호', '任务', 'tugas', 'görev',
];

const TYPO_CATEGORY_ALIASES: Record<string, string> = {
  amazon: 'Amazon',
  amzon: 'Amazon',
  amzn: 'Amazon',
  'अमेज़न': 'Amazon',
  'એમેઝોન': 'Amazon',
  business: 'Business',
  businesss: 'Business',
  busines: 'Business',
  biz: 'Business',
  'बिजनेस': 'Business',
  'व्यापार': 'Business',
  'બિઝનેસ': 'Business',
  'વ્યવસાય': 'Business',
  negocio: 'Business',
  negocios: 'Business',
  'تجارة': 'Business',
  'عمل': 'Business',
};

const KNOWN_CATEGORY_ALIASES: Record<string, string> = {
  ...TYPO_CATEGORY_ALIASES,
  work: 'Work',
  office: 'Work',
  personal: 'Personal',
  home: 'Personal',
  family: 'Personal',
  shopping: 'Shopping',
  finance: 'Finance',
  money: 'Finance',
  bank: 'Finance',
  bills: 'Finance',
  health: 'Health',
  gym: 'Gym',
  medical: 'Medical',
  doctor: 'Medical',
  study: 'Study',
  college: 'Study',
  school: 'Study',
  flipkart: 'Flipkart',
  client: 'Clients',
  clients: 'Clients',
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function titleCase(s: string): string {
  const cleaned = s.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function extractNumber(text: string): number | null {
  const normalized = normalizeDigits(text.toLowerCase());
  const numMatch = normalized.match(/\b(\d{1,3})\b/);
  if (numMatch) return parseInt(numMatch[1], 10);
  for (const [word, val] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`(^|\\s)${escapeRegExp(word)}(\\s|$)`, 'i').test(normalized) && val > 0) {
      return val;
    }
  }
  return null;
}

function findCategoryHint(text: string, categories: Category[]): string | null {
  const lower = text.toLowerCase();
  for (const cat of categories) {
    if (cat.name.toLowerCase() === 'general' || cat.name.toLowerCase() === 'important') continue;
    if (lower.includes(cat.name.toLowerCase())) return cat.name;
  }
  for (const [alias, canonical] of Object.entries(KNOWN_CATEGORY_ALIASES)) {
    if (new RegExp(`(^|\\s)${escapeRegExp(alias)}(\\s|$)`, 'i').test(lower)) {
      return canonical;
    }
  }
  return null;
}

function parseActionCommand(raw: string, categories: Category[], language: string): ParsedCommand | null {
  const norm = normalizeDigits(raw.trim());
  const lower = norm.toLowerCase();
  const hasTaskNoun = TASK_NOUNS.some((n) => lower.includes(n));
  const num = extractNumber(norm);

  // Only treat as numbered command if there is a number AND a verb, AND length is command-like (< 90 chars)
  if (num === null || num <= 0 || norm.length > 90) return null;

  const hasComplete = COMPLETE_VERBS.some((v) => {
    const isAscii = /^[a-z ]+$/i.test(v);
    return isAscii ? new RegExp(`\\b${escapeRegExp(v)}\\b`, 'i').test(lower) : lower.includes(v);
  });
  const hasReopen = REOPEN_VERBS.some((v) => {
    const isAscii = /^[a-z ]+$/i.test(v);
    return isAscii ? new RegExp(`\\b${escapeRegExp(v)}\\b`, 'i').test(lower) : lower.includes(v);
  });
  const hasDelete = DELETE_VERBS.some((v) => {
    const isAscii = /^[a-z ]+$/i.test(v);
    return isAscii ? new RegExp(`\\b${escapeRegExp(v)}\\b`, 'i').test(lower) : lower.includes(v);
  });

  if (!hasComplete && !hasReopen && !hasDelete) return null;

  // Avoid confusing "buy 2 apples" with command; require either a task noun or very short command ("done 2", "over 2")
  const wordCount = norm.split(/\s+/).length;
  if (!hasTaskNoun && wordCount > 5) return null;

  const action = hasDelete ? 'delete' : hasReopen ? 'reopen' : 'complete';
  const targetCategoryHint = findCategoryHint(norm, categories);

  return {
    action,
    targetTaskNumber: num,
    targetCategoryHint,
    title: '',
    dueDate: todayKey(),
    dueTime: null,
    isReminder: false,
    hasAlarm: false,
    isImportant: false,
    categoryName: targetCategoryHint || 'General',
    sourceLanguage: language,
    rawText: raw,
    confidence: hasTaskNoun ? 'high' : 'medium',
  };
}

function extractDate(text: string): { dateKey: string | null; matched: string } {
  const lower = normalizeDigits(text.toLowerCase());
  const today = todayKey();
  const currentYear = new Date().getFullYear();

  // 1) ISO date: 2027-01-03
  let m = lower.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) {
    return {
      dateKey: `${m[1]}-${pad2(parseInt(m[2], 10))}-${pad2(parseInt(m[3], 10))}`,
      matched: m[0],
    };
  }

  // 2) Day Month Year: "3 jan 2027", "3rd january 2027", "03 jan"
  const monthNames = Object.keys(MONTH_MAP).sort((a, b) => b.length - a.length).map(escapeRegExp).join('|');
  const dmRegex = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthNames})(?:[,\\s]+(20\\d{2}))?\\b`, 'i');
  m = lower.match(dmRegex);
  if (m) {
    const day = parseInt(m[1], 10);
    const month = MONTH_MAP[m[2].toLowerCase()];
    if (month && day >= 1 && day <= 31) {
      let year = m[3] ? parseInt(m[3], 10) : currentYear;
      const candidate = `${year}-${pad2(month)}-${pad2(day)}`;
      if (!m[3] && candidate < today) year += 1;
      return { dateKey: `${year}-${pad2(month)}-${pad2(day)}`, matched: m[0] };
    }
  }

  // 3) Month Day Year: "jan 3 2027", "january 3rd, 2027"
  const mdRegex = new RegExp(`\\b(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[,\\s]+(20\\d{2}))?\\b`, 'i');
  m = lower.match(mdRegex);
  if (m) {
    const month = MONTH_MAP[m[1].toLowerCase()];
    const day = parseInt(m[2], 10);
    if (month && day >= 1 && day <= 31) {
      let year = m[3] ? parseInt(m[3], 10) : currentYear;
      const candidate = `${year}-${pad2(month)}-${pad2(day)}`;
      if (!m[3] && candidate < today) year += 1;
      return { dateKey: `${year}-${pad2(month)}-${pad2(day)}`, matched: m[0] };
    }
  }

  // 4) Numeric DD/MM/YYYY or DD-MM-YYYY
  m = lower.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (m) {
    const a = parseInt(m[1], 10);
    const b = parseInt(m[2], 10);
    const y = parseInt(m[3], 10);
    // Default to DD/MM/YYYY (common globally & in India)
    const day = a <= 31 ? a : b;
    const month = a <= 31 ? b : a;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { dateKey: `${y}-${pad2(month)}-${pad2(day)}`, matched: m[0] };
    }
  }

  // 5) Relative multilingual keywords
  const dayAfter = ['day after tomorrow', 'parso', 'परसों', 'परसो', 'પરમ દિવસે', 'pasado mañana', 'après-demain', 'übermorgen', 'послезавтра', '明後日', '后天'];
  for (const kw of dayAfter) {
    if (lower.includes(kw)) return { dateKey: addDaysKey(today, 2), matched: kw };
  }
  const tomorrow = ['tomorrow', 'tmrw', 'tmr', 'kal', 'कल', 'उद्या', 'આવતીકાલે', 'કાલે', 'நாளை', 'రేపు', 'কাল', 'ನಾಳೆ', 'നാளை', 'ਕੱਲ੍ਹ', 'کل', 'mañana', 'demain', 'morgen', 'amanhã', 'غدا', 'غداً', 'завтра', '明日', '내일', '明天', 'besok', 'yarın'];
  for (const kw of tomorrow) {
    const isAscii = /^[a-z]+$/i.test(kw);
    if (isAscii ? new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i').test(lower) : lower.includes(kw)) {
      return { dateKey: addDaysKey(today, 1), matched: kw };
    }
  }
  const todayWords = ['today', 'tonight', 'aaj', 'आज', 'આજે', 'இன்று', 'ఈరోజు', 'আজ', 'ಇಂದು', 'ഇന്ന്', 'ਅੱਜ', 'آج', 'hoy', "aujourd'hui", 'heute', 'hoje', 'اليوم', 'сегодня', '今日', '오늘', '今天', 'hari ini', 'bugün'];
  for (const kw of todayWords) {
    const isAscii = /^[a-z']+$/i.test(kw);
    if (isAscii ? new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i').test(lower) : lower.includes(kw)) {
      return { dateKey: today, matched: kw };
    }
  }

  // 6) Next weekday
  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const wdMatch = lower.match(/\b(?:next\s+|on\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
  if (wdMatch) {
    const targetDay = weekdays.indexOf(wdMatch[1].toLowerCase());
    const nowDay = new Date().getDay();
    let delta = (targetDay - nowDay + 7) % 7;
    if (delta === 0) delta = 7;
    return { dateKey: addDaysKey(today, delta), matched: wdMatch[0] };
  }

  // 7) "in N days"
  const inDaysMatch = lower.match(/\bin\s+(\d{1,3})\s+days?\b/i);
  if (inDaysMatch) {
    return { dateKey: addDaysKey(today, parseInt(inDaysMatch[1], 10)), matched: inDaysMatch[0] };
  }

  return { dateKey: null, matched: '' };
}

function extractTime(text: string, targetDateKey?: string | null): { time24: string | null; matched: string; hadExplicitMeridiem: boolean } {
  const lower = normalizeDigits(text.toLowerCase());
  const today = todayKey();
  const isToday = !targetDateKey || targetDateKey === today;
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  // Check period modifiers anywhere near time
  const isEvening = /\b(evening|night|tonight|afternoon|pm|p\.m|shaam|sham|raat|dopahar)\b/i.test(lower)
    || ['शाम', 'रात', 'दोपहर', 'સાંજે', 'રાત્રે', 'બપોરે', 'மாலை', 'இரவு', '下午', '晚上', 'مساء'].some((k) => lower.includes(k));
  const isMorning = /\b(morning|am|a\.m|subah|savere)\b/i.test(lower)
    || ['सुबह', 'सकाळी', 'સવારે', 'காலை', '上午', '早上', 'صباحا'].some((k) => lower.includes(k));

  const finalizeHour = (hh: number, mm: number, mer: string): { h: number; m: number; explicitMer: boolean } => {
    const cleanMer = mer.replace(/\./g, '').toLowerCase();
    if (cleanMer.startsWith('p')) {
      return { h: hh < 12 ? hh + 12 : hh, m: mm, explicitMer: true };
    }
    if (cleanMer.startsWith('a')) {
      return { h: hh === 12 ? 0 : hh, m: mm, explicitMer: true };
    }
    if (hh >= 1 && hh <= 11 && isEvening && !isMorning) {
      return { h: hh + 12, m: mm, explicitMer: true };
    }
    if (hh >= 1 && hh <= 11 && !isMorning && isToday) {
      // Ambiguous 12h time for today (e.g., "meet friend at 9:30" spoken at 21:23):
      // if AM slot already passed and PM slot is still upcoming today, pick PM!
      const amMin = hh * 60 + mm;
      const pmMin = (hh + 12) * 60 + mm;
      if (amMin < nowMinutes && pmMin >= nowMinutes) {
        return { h: hh + 12, m: mm, explicitMer: false };
      }
    }
    return { h: hh, m: mm, explicitMer: false };
  };

  // 1) HH:MM or HH.MM with optional am/pm/a.m./p.m. (NO trailing \b so "9:30 p.m." works!)
  let m = lower.match(/(?<![\d:])(?:(?:at|save\s+at|time|on|बजे)\s+)?([01]?\d|2[0-3]):([0-5]\d)\s*(a\.?\s*m\.?|p\.?\s*m\.?)?(?![a-z\d])/i);
  if (m) {
    const rawH = parseInt(m[1], 10);
    const rawM = parseInt(m[2], 10);
    const { h, m: mm, explicitMer } = finalizeHour(rawH, rawM, m[3] || '');
    return { time24: `${pad2(h)}:${pad2(mm)}`, matched: m[0], hadExplicitMeridiem: explicitMer };
  }

  // 2) Space-separated time: "at 21 30", "9 30 pm", "9 30 p.m."
  m = lower.match(/(?<![\d:])(?:(?:at|save\s+at|time|on)\s+)([01]?\d|2[0-3])\s+([0-5]\d)(?:\s*(a\.?\s*m\.?|p\.?\s*m\.?))?(?![a-z\d])/i)
    || lower.match(/(?<![\d:])([1-9]|1[0-2])\s+([0-5]\d)\s*(a\.?\s*m\.?|p\.?\s*m\.?)(?![a-z\d])/i);
  if (m) {
    const rawH = parseInt(m[1], 10);
    const rawM = parseInt(m[2], 10);
    const { h, m: mm, explicitMer } = finalizeHour(rawH, rawM, m[3] || '');
    return { time24: `${pad2(h)}:${pad2(mm)}`, matched: m[0], hadExplicitMeridiem: explicitMer };
  }

  // 3) Compact 3/4-digit time with am/pm: "930 pm", "1130 am", "930p.m."
  m = lower.match(/(?<![\d:])([1-9]|1[0-2])([0-5]\d)\s*(a\.?\s*m\.?|p\.?\s*m\.?)(?![a-z\d])/i);
  if (m) {
    const rawH = parseInt(m[1], 10);
    const rawM = parseInt(m[2], 10);
    const { h, m: mm, explicitMer } = finalizeHour(rawH, rawM, m[3] || '');
    return { time24: `${pad2(h)}:${pad2(mm)}`, matched: m[0], hadExplicitMeridiem: explicitMer };
  }

  // 4) "5 pm", "11 am", "5.30 pm", "9.30 p.m."
  m = lower.match(/(?<![\d:])(?:at\s+)?([1-9]|1[0-2])(?:[.:]([0-5]\d))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)(?![a-z\d])/i);
  if (m) {
    const rawH = parseInt(m[1], 10);
    const rawM = m[2] ? parseInt(m[2], 10) : 0;
    const { h, m: mm, explicitMer } = finalizeHour(rawH, rawM, m[3] || '');
    return { time24: `${pad2(h)}:${pad2(mm)}`, matched: m[0], hadExplicitMeridiem: explicitMer };
  }

  // 5) Hindi/Gujarati/English "5 baje", "5 बजे", "5 વાગ્યે", "5 वाजता", "5 மணிக்கு"
  m = lower.match(/(\d{1,2})(?::([0-5]\d))?\s*(?:baje|o'clock|oclock|बजे|वाजता|વાગ્યે|மணிக்கு|घंटे|گھنٹے)/i);
  if (m) {
    const rawH = parseInt(m[1], 10);
    const rawM = m[2] ? parseInt(m[2], 10) : 0;
    if (rawH >= 0 && rawH <= 23) {
      const { h, m: mm, explicitMer } = finalizeHour(rawH, rawM, '');
      return { time24: `${pad2(h)}:${pad2(mm)}`, matched: m[0], hadExplicitMeridiem: explicitMer };
    }
  }

  // 6) "at 17" / "save at 9" / "jam 10" / "saat 17"
  m = lower.match(/\b(?:at|save at|jam|saat|las|à)\s+([01]?\d|2[0-3])\b/i);
  if (m) {
    const rawH = parseInt(m[1], 10);
    const { h, m: mm, explicitMer } = finalizeHour(rawH, 0, '');
    return { time24: `${pad2(h)}:${pad2(mm)}`, matched: m[0], hadExplicitMeridiem: explicitMer };
  }

  return { time24: null, matched: '', hadExplicitMeridiem: false };
}

function extractCategory(text: string, existingCategories: Category[]): { categoryName: string | null; isNew: boolean; matched: string } {
  const cleaned = text.trim();

  // 1) Explicit marker: "category business", "in category amazon", "categoría negocio", "श्रेणी बिजनेस"
  const explicitMatch = cleaned.match(
    /(?:(?<![\p{L}\p{N}])(?:in\s+)?(?:category|categoría|catégorie|kategorie|categoria|folder|section|group|list|cat)(?![\p{L}\p{N}])\s*[:=-]?\s*|(?:श्रेणी|वर्ग|केटेगरी|કેટેગરી|વિભાગ|فئة)\s*[:=-]?\s*)([\p{L}\p{N}_-]+)/iu
  );
  if (explicitMatch) {
    const rawCat = explicitMatch[1].trim();
    const aliasHit = TYPO_CATEGORY_ALIASES[rawCat.toLowerCase()];
    const existing = existingCategories.find(
      (c) => c.name.toLowerCase() === rawCat.toLowerCase() || (aliasHit && c.name.toLowerCase() === aliasHit.toLowerCase())
    );
    const resolved = existing ? existing.name : aliasHit || titleCase(rawCat);
    return {
      categoryName: resolved,
      isNew: !existing,
      matched: explicitMatch[0],
    };
  }

  // 2) Hashtag style: "#amazon" "#business"
  const hashMatch = cleaned.match(/#([a-zA-Z0-9_-]{2,24})/);
  if (hashMatch) {
    const rawCat = hashMatch[1];
    const aliasHit = KNOWN_CATEGORY_ALIASES[rawCat.toLowerCase()];
    const existing = existingCategories.find(
      (c) => c.name.toLowerCase() === rawCat.toLowerCase() || (aliasHit && c.name.toLowerCase() === aliasHit.toLowerCase())
    );
    return {
      categoryName: existing ? existing.name : aliasHit || titleCase(rawCat),
      isNew: !existing,
      matched: hashMatch[0],
    };
  }

  // 3) Check existing user categories by word match (skip General & Important)
  const lower = cleaned.toLowerCase();
  for (const cat of existingCategories) {
    const cn = cat.name.toLowerCase();
    if (cn === 'general' || cn === 'important') continue;
    const isAscii = /^[a-z0-9 ]+$/i.test(cn);
    const found = isAscii
      ? new RegExp(`\\b${escapeRegExp(cn)}\\b`, 'i').test(lower)
      : lower.includes(cn);
    if (found) {
      return { categoryName: cat.name, isNew: false, matched: '' };
    }
  }

  // 4) Known aliases (Amazon, Business, Shopping, etc.) — auto-creates if not yet present!
  for (const [alias, canonical] of Object.entries(KNOWN_CATEGORY_ALIASES)) {
    const isAscii = /^[a-z]+$/i.test(alias);
    const found = isAscii
      ? new RegExp(`\\b${escapeRegExp(alias)}\\b`, 'i').test(lower)
      : lower.includes(alias);
    if (found) {
      const existing = existingCategories.find((c) => c.name.toLowerCase() === canonical.toLowerCase());
      return {
        categoryName: existing ? existing.name : canonical,
        isNew: !existing,
        matched: '',
      };
    }
  }

  return { categoryName: null, isNew: false, matched: '' };
}

function cleanTitle(raw: string, removals: string[]): string {
  let out = raw;
  for (const r of removals) {
    if (r) {
      out = out.replace(new RegExp(escapeRegExp(r), 'gi'), ' ');
    }
  }
  // Remove leading/trailing filler phrases
  out = out
    .replace(/\b(please|can you|could you|add task|create task|new task|save task|save at|save on|save|remind me to|remind me|set reminder for|set reminder|set alarm for|set alarm|reminder for|alarm for|task|note that|tell me to)\b/gi, ' ')
    .replace(/\b(this is|mark as|mark it|very|it is|as a|for the|on the|at the|in the)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '');

  return titleCase(out) || titleCase(raw.trim());
}

/**
 * Parses spoken or typed text in ANY language into a structured command or task.
 * Enforces Rule #5: ANY detected time ALWAYS sets isReminder = true and hasAlarm = true.
 */
export function parseVoiceInput(
  rawText: string,
  categories: Category[],
  options: { language?: string; defaultDate?: string; activeCategory?: string | null } = {}
): ParsedCommand {
  const language = options.language || 'en-US';
  const defaultDate = options.defaultDate || todayKey();
  const trimmed = rawText.trim();

  // 1) Check if this is a numbered task control command ("over task 2", "continue task 2", etc.)
  const actionCmd = parseActionCommand(trimmed, categories, language);
  if (actionCmd) return actionCmd;

  const lower = trimmed.toLowerCase();

  // 2) Detect importance
  let matchedImportant = '';
  const isImportant = IMPORTANT_KEYWORDS.some((kw) => {
    const isAscii = /^[a-z ]+$/i.test(kw);
    const hit = isAscii ? new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i').test(lower) : lower.includes(kw);
    if (hit && !matchedImportant) matchedImportant = kw;
    return hit;
  });

  // 3) Detect explicit reminder/alarm request
  let matchedReminder = '';
  const explicitReminder = REMINDER_KEYWORDS.some((kw) => {
    const isAscii = /^[a-z ]+$/i.test(kw);
    const hit = isAscii ? new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i').test(lower) : lower.includes(kw);
    if (hit && !matchedReminder) matchedReminder = kw;
    return hit;
  });

  // 4) Extract date & time
  const dateInfo = extractDate(trimmed);
  const resolvedDate = dateInfo.dateKey || defaultDate;
  const timeInfo = extractTime(trimmed, resolvedDate);

  // RULE #5: If user provides a time, it is ALWAYS a reminder & alarm!
  const hasExplicitTime = Boolean(timeInfo.time24);
  const isReminder = hasExplicitTime || explicitReminder;
  const hasAlarm = hasExplicitTime || explicitReminder;
  let dueDate = resolvedDate;
  let dueTime = timeInfo.time24;

  // If user asked for a reminder with NO time specified, schedule 09:00 tomorrow when 09:00 already passed today
  if (!dueTime && explicitReminder) {
    dueTime = '09:00';
    if (!dateInfo.dateKey && dueDate === todayKey() && new Date().getHours() >= 9) {
      dueDate = addDaysKey(todayKey(), 1);
    }
  }

  // 5) Extract category
  const catInfo = extractCategory(trimmed, categories);
  let finalCategory = catInfo.categoryName;
  let isNewCategory = catInfo.isNew;

  if (!finalCategory) {
    if (options.activeCategory && options.activeCategory !== 'General') {
      finalCategory = options.activeCategory;
      isNewCategory = false;
    } else if (isImportant) {
      finalCategory = 'Important';
      isNewCategory = !categories.some((c) => c.name.toLowerCase() === 'important');
    } else {
      finalCategory = 'General';
      isNewCategory = false;
    }
  }

  // 6) Clean human-friendly task title
  const title = cleanTitle(trimmed, [
    dateInfo.matched,
    timeInfo.matched,
    catInfo.matched,
    matchedImportant,
    matchedReminder,
  ]);

  return {
    action: 'create',
    title,
    dueDate,
    dueTime,
    isReminder,
    hasAlarm,
    isImportant,
    categoryName: finalCategory,
    isNewCategory,
    sourceLanguage: language,
    rawText: trimmed,
    confidence: title.length > 0 ? 'high' : 'low',
    usedAI: false,
  };
}
