'use client';
import { usePrefs } from './prefs';

/*
 * Hindi for the words people see most: the tabs, card titles, buttons and the date.
 * Keyed by the English text, so a string without a Hindi entry simply stays in English.
 */

export type Lang = 'en' | 'hi';

const HI: Record<string, string> = {
  Today: 'आज', Month: 'महीना', Diary: 'डायरी', Journal: 'जर्नल', Desk: 'डेस्क', Focus: 'फ़ोकस',
  'Jot a note': 'नोट लिखें', 'Search notes': 'नोट खोजें', Settings: 'सेटिंग्स',
  'Good night': 'शुभ रात्रि', 'Good morning': 'सुप्रभात', 'Good afternoon': 'नमस्ते', 'Good evening': 'शुभ संध्या',
  'Today’s plan': 'आज की योजना', 'How’s today?': 'आज कैसा है?', Routines: 'दिनचर्या', Water: 'पानी',
  'Vitamins & medicines': 'विटामिन और दवाइयाँ', 'Coming up': 'आने वाले दिन', Morning: 'सुबह', Evening: 'शाम',
  Stickers: 'स्टिकर', 'Year in pixels': 'साल रंगों में', Stamps: 'मुहरें', Cycle: 'मासिक चक्र',
  'Share as Story': 'स्टोरी में शेयर करें', 'Save picture': 'तस्वीर सहेजें', Share: 'शेयर करें',
  'Today in one line…': 'आज एक पंक्ति में…', 'Lift the page to flip to': 'पन्ना पलटें:',
  Rough: 'बुरा', Low: 'उदास', Okay: 'ठीक', Good: 'अच्छा', Great: 'बहुत अच्छा',
  'Turn it over': 'पलटें', Resume: 'जारी रखें', 'The Morning Paper': 'सुबह का अख़बार',
  Language: 'भाषा', 'public holiday': 'सार्वजनिक छुट्टी', Holiday: 'छुट्टी', Festival: 'त्योहार',
};

export function translate(lang: Lang, s: string) {
  return lang === 'hi' ? HI[s] ?? s : s;
}

/** `tr('Today')` gives the word in the chosen language. */
export function useT() {
  const { lang } = usePrefs();
  return (s: string) => translate(lang, s);
}

/** A date written out in the chosen language: “Monday 14 December” or “सोमवार, 14 दिसंबर”. */
export function useDayName() {
  const { lang } = usePrefs();
  return (d: Date, withDay = true) =>
    new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', { ...(withDay ? { weekday: 'long' } : {}), day: 'numeric', month: 'long' }).format(d);
}
