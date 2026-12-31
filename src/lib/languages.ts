export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  short: string;
  sample: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en-US', label: 'English (US)', nativeLabel: 'English', short: 'EN', sample: 'Pay Amazon bill save at 3 jan 2027 17:00 important category business' },
  { code: 'en-IN', label: 'English (India)', nativeLabel: 'English (IN)', short: 'EN-IN', sample: 'Remind me tomorrow 9 am call supplier category amazon' },
  { code: 'hi-IN', label: 'Hindi', nativeLabel: 'हिन्दी', short: 'HI', sample: 'कल सुबह 9 बजे मीटिंग रिमाइंडर जरूरी बिजनेस' },
  { code: 'gu-IN', label: 'Gujarati', nativeLabel: 'ગુજરાતી', short: 'GU', sample: 'કાલે સાંજે 5 વાગ્યે ઓર્ડર ચેક કરો મહત્વપૂર્ણ બિઝનેસ' },
  { code: 'mr-IN', label: 'Marathi', nativeLabel: 'मराठी', short: 'MR', sample: 'उद्या सकाळी 10 वाजता कॉल करा महत्वाचे' },
  { code: 'ta-IN', label: 'Tamil', nativeLabel: 'தமிழ்', short: 'TA', sample: 'நாளை காலை 9 மணிக்கு முக்கியமான அழைப்பு' },
  { code: 'te-IN', label: 'Telugu', nativeLabel: 'తెలుగు', short: 'TE', sample: 'రేపు ఉదయం 10 గంటలకు మీటింగ్ రిమైండర్' },
  { code: 'bn-IN', label: 'Bengali', nativeLabel: 'বাংলা', short: 'BN', sample: 'কাল সকাল ৯ টায় জরুরি মিটিং' },
  { code: 'kn-IN', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', short: 'KN', sample: 'ನಾಳೆ ಬೆಳಿಗ್ಗೆ 10 ಗಂಟೆಗೆ ಪ್ರಮುಖ ಕರೆ' },
  { code: 'ml-IN', label: 'Malayalam', nativeLabel: 'മലയാളം', short: 'ML', sample: 'നാളെ രാവിലെ 9 മണിക്ക് പ്രധാന മീറ്റിംഗ്' },
  { code: 'pa-IN', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', short: 'PA', sample: 'ਕੱਲ੍ਹ ਸਵੇਰੇ 9 ਵਜੇ ਜ਼ਰੂਰੀ ਮੀਟਿੰਗ' },
  { code: 'ur-PK', label: 'Urdu', nativeLabel: 'اردو', short: 'UR', sample: 'کل صبح 9 بجے اہم میٹنگ ریمائنڈر' },
  { code: 'es-ES', label: 'Spanish', nativeLabel: 'Español', short: 'ES', sample: 'Llamar al cliente mañana 17:00 importante categoría negocio' },
  { code: 'fr-FR', label: 'French', nativeLabel: 'Français', short: 'FR', sample: 'Appeler fournisseur demain 14:00 important' },
  { code: 'de-DE', label: 'German', nativeLabel: 'Deutsch', short: 'DE', sample: 'Rechnung bezahlen morgen 10:00 wichtig' },
  { code: 'pt-BR', label: 'Portuguese', nativeLabel: 'Português', short: 'PT', sample: 'Reunião amanhã 15:00 importante categoria trabalho' },
  { code: 'ar-SA', label: 'Arabic', nativeLabel: 'العربية', short: 'AR', sample: 'اجتماع مهم غدا الساعة 17:00' },
  { code: 'ru-RU', label: 'Russian', nativeLabel: 'Русский', short: 'RU', sample: 'Позвонить клиенту завтра 10:00 важно' },
  { code: 'ja-JP', label: 'Japanese', nativeLabel: '日本語', short: 'JA', sample: '明日 17:00 重要な会議 リマインダー' },
  { code: 'ko-KR', label: 'Korean', nativeLabel: '한국어', short: 'KO', sample: '내일 오전 10시 중요한 회의 알림' },
  { code: 'zh-CN', label: 'Chinese (Simplified)', nativeLabel: '中文', short: 'ZH', sample: '明天下午5点 重要 商务会议 提醒' },
  { code: 'it-IT', label: 'Italian', nativeLabel: 'Italiano', short: 'IT', sample: 'Chiamare fornitore domani 11:00 importante' },
  { code: 'id-ID', label: 'Indonesian', nativeLabel: 'Bahasa Indonesia', short: 'ID', sample: 'Rapat penting besok jam 10:00' },
  { code: 'tr-TR', label: 'Turkish', nativeLabel: 'Türkçe', short: 'TR', sample: 'Yarın saat 17:00 önemli toplantı hatırlatıcı' },
  { code: 'nl-NL', label: 'Dutch', nativeLabel: 'Nederlands', short: 'NL', sample: 'Bel leverancier morgen 14:00 belangrijk' },
];

export function getLanguageByCode(code: string): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code) || {
      code,
      label: code,
      nativeLabel: code,
      short: code.slice(0, 2).toUpperCase(),
      sample: 'Add task save at 3 jan 2027 17:00 important category business',
    }
  );
}
