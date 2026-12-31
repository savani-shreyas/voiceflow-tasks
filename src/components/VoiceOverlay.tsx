import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Category, ParsedCommand } from '../types';
import { SUPPORTED_LANGUAGES, getLanguageByCode } from '../lib/languages';
import { parseVoiceInput } from '../lib/voiceParser';
import { parseWithGemini } from '../lib/geminiParser';
import { formatReadableDate, formatTime12 } from '../lib/dates';
import { soundEngine } from '../lib/sound';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}
interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface VoiceOverlayProps {
  isOpen: boolean;
  language: string;
  categories: Category[];
  defaultDate: string;
  activeCategory: string | null;
  autoSave: boolean;
  autoSaveDelaySec: number;
  geminiApiKey: string;
  useGeminiParser: boolean;
  onLanguageChange: (code: string) => void;
  onExecute: (parsed: ParsedCommand) => void;
  onClose: () => void;
}

export const VoiceOverlay: React.FC<VoiceOverlayProps> = ({
  isOpen,
  language,
  categories,
  defaultDate,
  activeCategory,
  autoSave,
  autoSaveDelaySec,
  geminiApiKey,
  useGeminiParser,
  onLanguageChange,
  onExecute,
  onClose,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedCommand | null>(null);
  const [isParsingAI, setIsParsingAI] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [langQuery, setLangQuery] = useState('');

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const timerRef = useRef<number | null>(null);
  const latestTextRef = useRef('');

  const currentLang = getLanguageByCode(language);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition
      : undefined;

  const stopCountdown = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setCountdown(null);
  };

  const stopRecognition = () => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  };

  const runParse = async (text: string, triggerAutoSave = false) => {
    const clean = text.trim();
    if (!clean) {
      setParsed(null);
      return;
    }
    const instant = parseVoiceInput(clean, categories, { language, defaultDate, activeCategory });
    setParsed(instant);

    let finalParsed = instant;
    if (useGeminiParser && geminiApiKey.trim()) {
      setIsParsingAI(true);
      const aiResult = await parseWithGemini(clean, geminiApiKey, categories, {
        language,
        defaultDate,
        activeCategory,
      });
      setIsParsingAI(false);
      if (aiResult) {
        finalParsed = aiResult;
        setParsed(aiResult);
      }
    }

    if (triggerAutoSave && autoSave && finalParsed.confidence !== 'low') {
      stopCountdown();
      let left = Math.max(1, autoSaveDelaySec);
      setCountdown(left);
      timerRef.current = window.setInterval(() => {
        left -= 1;
        if (left <= 0) {
          stopCountdown();
          onExecute(finalParsed);
          onClose();
        } else {
          setCountdown(left);
        }
      }, 1000);
    }
  };

  const startRecognition = (langCode = language) => {
    stopCountdown();
    setErrorMsg(null);
    if (!SpeechRecognitionCtor) {
      setErrorMsg('Voice recognition is not supported in this browser. Type your task below or open in Chrome / Edge / Android.');
      return;
    }
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }

    const rec = new SpeechRecognitionCtor();
    rec.lang = langCode;
    rec.continuous = false;
    rec.interimResults = true;

    rec.onstart = () => {
      setIsListening(true);
      soundEngine.playVoiceStart(0.1);
    };

    rec.onresult = (ev: SpeechRecognitionEventLike) => {
      let finalStr = '';
      let interimStr = '';
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) finalStr += res[0].transcript + ' ';
        else interimStr += res[0].transcript;
      }
      const combined = (finalStr + interimStr).trim();
      latestTextRef.current = combined;
      setTranscript(finalStr.trim());
      setInterim(interimStr.trim());
      if (combined) {
        setParsed(parseVoiceInput(combined, categories, { language: langCode, defaultDate, activeCategory }));
      }
    };

    rec.onerror = (ev: { error: string }) => {
      setIsListening(false);
      if (ev.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Please allow microphone access and try again.');
      } else if (ev.error === 'no-speech') {
        setErrorMsg('No speech detected. Tap the microphone and speak clearly.');
      } else if (ev.error !== 'aborted') {
        setErrorMsg(`Voice error: ${ev.error}`);
      }
    };

    rec.onend = () => {
      setIsListening(false);
      setInterim('');
      const finalText = latestTextRef.current.trim();
      if (finalText) {
        setTranscript(finalText);
        runParse(finalText, true);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setErrorMsg('Could not start microphone. Please try again.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTranscript('');
      setInterim('');
      setParsed(null);
      setErrorMsg(null);
      latestTextRef.current = '';
      startRecognition(language);
    } else {
      stopCountdown();
      stopRecognition();
      setShowLangPicker(false);
    }
    return () => {
      stopCountdown();
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const combinedText = (transcript + (interim ? ` ${interim}` : '')).trim();
  const filteredLangs = SUPPORTED_LANGUAGES.filter(
    (l) =>
      l.label.toLowerCase().includes(langQuery.toLowerCase()) ||
      l.nativeLabel.toLowerCase().includes(langQuery.toLowerCase()) ||
      l.code.toLowerCase().includes(langQuery.toLowerCase())
  );

  const handleConfirm = () => {
    stopCountdown();
    if (!combinedText) return;
    const result = parsed || parseVoiceInput(combinedText, categories, { language, defaultDate, activeCategory });
    onExecute(result);
    onClose();
  };

  const handlePickSample = (sample: string) => {
    stopCountdown();
    stopRecognition();
    latestTextRef.current = sample;
    setTranscript(sample);
    setInterim('');
    runParse(sample, false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 glass-panel p-0 sm:p-4">
      <div className="relative w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] text-zinc-950 dark:text-white shadow-2xl overflow-hidden animate-fade-up">
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#FF5F00] animate-pulse" />
            <span className="font-display font-bold text-sm tracking-tight">Astrix Voice Command</span>
            {useGeminiParser && geminiApiKey && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5F00]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5F00] border border-[#FF5F00]/30">
                <Sparkles className="w-2.5 h-2.5" /> AI
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLangPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#FF5F00]" />
              {currentLang.nativeLabel}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Language Picker Drawer */}
        {showLangPicker && (
          <div className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-3">
            <input
              type="text"
              value={langQuery}
              onChange={(e) => setLangQuery(e.target.value)}
              placeholder="Search language (Hindi, Gujarati, Spanish, Arabic, Tamil...)"
              className="w-full rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#FF5F00] mb-2"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
              {filteredLangs.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    onLanguageChange(l.code);
                    setShowLangPicker(false);
                    setLangQuery('');
                    startRecognition(l.code);
                  }}
                  className={[
                    'flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition cursor-pointer',
                    l.code === language
                      ? 'bg-[#FF5F00] text-white font-semibold'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800',
                  ].join(' ')}
                >
                  <span className="truncate">{l.nativeLabel}</span>
                  <span className="text-[10px] opacity-60 ml-1">{l.short}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Body */}
        <div className="px-6 py-6">
          {/* Mic Visualizer */}
          <div className="flex flex-col items-center justify-center mb-5">
            <div className="relative flex items-center justify-center h-28 w-28">
              {isListening && (
                <>
                  <span className="absolute inset-0 rounded-full bg-[#FF5F00]/30 animate-voice-pulse" />
                  <span className="absolute inset-0 rounded-full bg-[#0047AB]/25 animate-voice-pulse-delay" />
                </>
              )}
              <button
                type="button"
                onClick={() => (isListening ? stopRecognition() : startRecognition(language))}
                className={[
                  'relative z-10 flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 cursor-pointer',
                  isListening
                    ? 'bg-[#FF5F00] text-white'
                    : 'bg-zinc-100 dark:bg-zinc-900 border-2 border-zinc-300 dark:border-zinc-700 text-[#FF5F00] hover:border-[#FF5F00]',
                ].join(' ')}
              >
                {isListening ? <Mic className="w-9 h-9" /> : <MicOff className="w-8 h-8" />}
              </button>
            </div>

            {isListening ? (
              <div className="mt-2 flex items-center gap-1 h-8">
                {[0, 0.12, 0.24, 0.36, 0.18, 0.06, 0.3].map((delay, i) => (
                  <span
                    key={i}
                    className="w-1.5 rounded-full bg-[#FF5F00] animate-voice-wave"
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </div>
            ) : (
              <span className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {errorMsg ? 'Tap mic to retry' : 'Tap microphone to speak again'}
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="mb-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-700 dark:text-zinc-200">
              {errorMsg}
            </div>
          )}

          {/* Transcript Input */}
          <div className="mb-4">
            <textarea
              rows={2}
              value={combinedText}
              onChange={(e) => {
                stopCountdown();
                const val = e.target.value;
                latestTextRef.current = val;
                setTranscript(val);
                setInterim('');
                setParsed(val.trim() ? parseVoiceInput(val, categories, { language, defaultDate, activeCategory }) : null);
              }}
              placeholder={`Speak in ${currentLang.label} or type... e.g. "${currentLang.sample}"`}
              className="w-full resize-none rounded-2xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-4 py-3 text-sm sm:text-base text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-[#FF5F00] focus:outline-none"
            />
          </div>

          {/* Live Parsed Preview */}
          {parsed && combinedText && (
            <div className="mb-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#FF5F00] flex items-center gap-1.5">
                  {parsed.action === 'complete' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                  {parsed.action === 'reopen' && <RotateCcw className="w-3.5 h-3.5 text-[#2563EB]" />}
                  {parsed.action === 'delete' && <Trash2 className="w-3.5 h-3.5 text-zinc-400" />}
                  {parsed.action === 'create' ? 'Smart Task Preview' : `Voice Action: ${parsed.action.toUpperCase()}`}
                  {isParsingAI && <span className="text-zinc-400 animate-pulse">· Refining with AI...</span>}
                </span>
                {countdown !== null && (
                  <button
                    type="button"
                    onClick={stopCountdown}
                    className="text-[11px] font-semibold text-[#FF5F00] hover:underline cursor-pointer"
                  >
                    Auto-saving in {countdown}s (cancel)
                  </button>
                )}
              </div>

              {parsed.action === 'create' ? (
                <>
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white mb-2.5">{parsed.title}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200/80 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                      <Calendar className="w-3 h-3 text-[#FF5F00]" />
                      {formatReadableDate(parsed.dueDate)}
                    </span>
                    {parsed.dueTime && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0047AB]/10 dark:bg-[#2563EB]/15 border border-[#0047AB]/25 dark:border-[#2563EB]/30 px-2.5 py-1 text-[11px] font-semibold text-[#0047AB] dark:text-[#93C5FD]">
                        <Clock className="w-3 h-3" />
                        {formatTime12(parsed.dueTime)}
                      </span>
                    )}
                    {parsed.isReminder && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5F00]/12 border border-[#FF5F00]/30 px-2.5 py-1 text-[11px] font-semibold text-[#FF5F00]">
                        <Bell className="w-3 h-3" />
                        Alarm + 15m before
                      </span>
                    )}
                    {parsed.isImportant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5F00] px-2.5 py-1 text-[11px] font-bold text-white">
                        <Star className="w-3 h-3 fill-current" />
                        Important (Top)
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                      <Tag className="w-3 h-3" />
                      {parsed.categoryName}
                      {parsed.isNewCategory && (
                        <span className="ml-0.5 rounded bg-emerald-500 text-white px-1 text-[9px] font-extrabold">
                          NEW
                        </span>
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {parsed.action === 'complete' && `Mark task #${parsed.targetTaskNumber} as OVER`}
                  {parsed.action === 'reopen' && `Reopen / continue task #${parsed.targetTaskNumber}`}
                  {parsed.action === 'delete' && `Delete task #${parsed.targetTaskNumber}`}
                  {parsed.targetCategoryHint ? ` in category "${parsed.targetCategoryHint}"` : ''}
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 mb-4">
            <button
              type="button"
              disabled={!combinedText}
              onClick={handleConfirm}
              className="flex-1 rounded-2xl bg-[#FF5F00] hover:bg-[#e85600] py-3 text-sm font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99] transition cursor-pointer"
            >
              {parsed?.action === 'complete'
                ? `Mark Task #${parsed.targetTaskNumber} Over`
                : parsed?.action === 'reopen'
                  ? `Continue Task #${parsed.targetTaskNumber}`
                  : parsed?.action === 'delete'
                    ? `Delete Task #${parsed.targetTaskNumber}`
                    : 'Save Task Now'}
            </button>
          </div>

          {/* Quick Example Pills */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Try quick examples</div>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Meet friend at 9:30 pm',
                'Pay supplier save at 3 jan 2027 17:00 important category business',
                'Over task 2',
                'Continue task 2',
              ].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => handlePickSample(ex)}
                  className="rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1 text-[11px] text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                >
                  “{ex}”
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
