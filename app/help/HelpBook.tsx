'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { usePrefs } from '@/lib/prefs';
import { useT } from '@/lib/i18n';

/*
 * Help, as a small printed booklet: plain sentences, one section per part of the app, a search box
 * that keeps only the sections that mention what you typed, and an anchor on every section so a
 * first-visit tip can point here ("Learn more" goes to /help#money and so on).
 * Each piece of text is written in English and Hindi side by side; the language setting picks one.
 */

type Two = { en: string; hi: string };
type Section = { id: string; also?: string[]; title: Two; body: (Two | { list: Two[] })[] };

const SECTIONS: Section[] = [
  {
    id: 'getting-started',
    title: { en: 'Getting started', hi: 'शुरुआत' },
    body: [
      { en: 'MyPaperDay is a planner that looks and feels like paper. There is nothing to set up: open a page and start writing.', hi: 'MyPaperDay एक योजना-पुस्तिका है जो काग़ज़ जैसी दिखती है। कुछ सेट करने की ज़रूरत नहीं: कोई पन्ना खोलें और लिखना शुरू करें।' },
      { en: 'The tabs at the top take you to each page: Today, Week, Money, Notes, Month, Meals, Trips, Journal and Timer. Pages you use less wait under More.', hi: 'ऊपर के टैब हर पन्ने पर ले जाते हैं: आज, हफ़्ता, पैसा, नोट्स, महीना, खाना, यात्राएँ, जर्नल और टाइमर। कम इस्तेमाल होने वाले पन्ने “और” में मिलते हैं।' },
      { en: 'Each page shows a short tip the first time you open it. Tap “Got it” to put it away, or the ? beside the page’s name to see it again.', hi: 'हर पन्ना पहली बार खोलने पर एक छोटी सलाह दिखाता है। उसे हटाने के लिए “समझ गए” दबाएँ, या पन्ने के नाम के पास ? दबाकर फिर देखें।' },
      { en: 'To write in Hindi, or to make the letters bigger, open Settings.', hi: 'हिंदी में देखने के लिए, या अक्षर बड़े करने के लिए, सेटिंग्स खोलें।' },
    ],
  },
  {
    id: 'today',
    title: { en: 'Today and arranging cards', hi: 'आज का पन्ना और कार्ड सजाना' },
    body: [
      { en: 'Today is your day on one page: your plan, the weather, water, medicines, money and more, each on its own card.', hi: 'आज का पन्ना आपका पूरा दिन है: योजना, मौसम, पानी, दवाइयाँ, पैसा और भी बहुत कुछ, हर एक अपने कार्ड पर।' },
      { en: 'To choose which cards show and in what order, use Arrange Today. Hide a card you don’t need; you can bring it back any time.', hi: 'कौन-से कार्ड दिखें और किस क्रम में, यह “आज का पन्ना सजाएँ” से चुनें। जो कार्ड नहीं चाहिए उसे छिपा दें; उसे कभी भी वापस ला सकते हैं।' },
    ],
  },
  {
    id: 'habits',
    title: { en: 'Habits', hi: 'आदतें' },
    body: [
      { en: 'Add one small thing you want to do every day, like “Walk 20 min”. Tick it on Today when it’s done; the row of boxes shows your last seven days.', hi: 'रोज़ करने वाली एक छोटी बात जोड़ें, जैसे “20 मिनट टहलें”। हो जाने पर आज के पन्ने पर टिक करें; छोटे डिब्बों की पंक्ति पिछले सात दिन दिखाती है।' },
      { en: 'Some habits can tick themselves from your steps, sleep or water. To rename or remove a habit, go to Week and use the habit tracker at the bottom.', hi: 'कुछ आदतें आपके कदमों, नींद या पानी से अपने-आप टिक हो सकती हैं। आदत का नाम बदलने या हटाने के लिए हफ़्ता पन्ने पर नीचे दिए आदत-चार्ट में जाएँ।' },
    ],
  },
  {
    id: 'money',
    title: { en: 'Money: the envelope, bills and savings', hi: 'पैसा: लिफ़ाफ़ा, बिल और बचत' },
    body: [
      { en: 'To write down what you spent, tap Add spending, type the amount, then tap what it was for (Food, Travel and so on). It takes two taps.', hi: 'ख़र्च लिखने के लिए “ख़र्च जोड़ें” दबाएँ, रक़म लिखें, फिर चुनें कि किस पर ख़र्च हुआ (खाना, आना-जाना वग़ैरह)। बस दो बार दबाना है।' },
      { en: 'Set a monthly budget and it becomes a cash envelope: it shows how much is left and how many days to go. It turns orange when it’s nearly used up and red when you go over.', hi: 'महीने का बजट तय करें, तो वह नक़दी का लिफ़ाफ़ा बन जाता है: कितना बचा है और कितने दिन बाकी हैं, दिखता है। लगभग ख़त्म होने पर नारंगी और ज़्यादा होने पर लाल हो जाता है।' },
      { en: 'Add your bills (rent, electricity, phone) with the day they are due. We remind you a few days before, and you can tap Mark paid when you have paid.', hi: 'अपने बिल (किराया, बिजली, फ़ोन) उनकी तारीख़ के साथ जोड़ें। हम कुछ दिन पहले याद दिलाते हैं, और भुगतान के बाद “भुगतान हो गया” दबा सकते हैं।' },
      { en: 'Savings goals each get a coin jar. Tap Add money whenever you put some aside.', hi: 'हर बचत लक्ष्य का अपना गुल्लक है। जब भी कुछ पैसे अलग रखें, “पैसे डालें” दबाएँ।' },
      { en: 'Made a mistake? Every delete shows Undo for a few seconds.', hi: 'गलती हो गई? हर बार मिटाने पर कुछ सेकंड के लिए “वापस लें” दिखता है।' },
    ],
  },
  {
    id: 'meals',
    title: { en: 'Meals and groceries', hi: 'खाना और राशन' },
    body: [
      { en: 'The week’s menu has a row for each day and a column for breakfast, lunch, dinner and a snack. Tap + Add in a box and pick a dish, or type your own.', hi: 'हफ़्ते के मेन्यू में हर दिन की एक पंक्ति है, और नाश्ता, दोपहर का खाना, रात का खाना और स्नैक के खाने। किसी खाने में + जोड़ें दबाएँ और व्यंजन चुनें, या अपना लिखें।' },
      { en: 'Tap a day’s name to mark it as a fasting day, or to clear it. Copy last week saves time when the weeks look alike.', hi: 'किसी दिन के नाम पर दबाकर उसे व्रत का दिन बनाएँ, या ख़ाली करें। जब हफ़्ते एक जैसे हों, “पिछला हफ़्ता दोहराएँ” समय बचाता है।' },
      { en: 'Make grocery list puts what the week’s dishes need on the shopping list, sorted by aisle. Tick things off as they go in the bag, and share the list on WhatsApp.', hi: '“राशन सूची बनाएँ” हफ़्ते के व्यंजनों की ज़रूरी चीज़ें सूची में डाल देता है, दुकान के हिसाब से। थैले में डालते हुए टिक करें, और सूची WhatsApp पर भेजें।' },
    ],
  },
  {
    id: 'trips',
    title: { en: 'Trips', hi: 'यात्राएँ' },
    body: [
      { en: 'Plan a trip with a place and the first and last day. Each trip opens like a folder with tabs: Day by day, Packing, Bookings, Money, Notes and Weather.', hi: 'जगह और पहला-आख़िरी दिन लिखकर यात्रा की योजना बनाएँ। हर यात्रा एक फ़ोल्डर की तरह खुलती है: रोज़ की योजना, पैकिंग, बुकिंग, पैसा, नोट्स और मौसम।' },
      { en: 'Keep your PNR and booking numbers under Bookings, ready to copy. Spending you add to a trip also shows in Money.', hi: 'अपना PNR और बुकिंग नंबर “बुकिंग” में रखें, कॉपी करने के लिए तैयार। यात्रा में जोड़ा गया ख़र्च पैसा वाले पन्ने पर भी दिखता है।' },
      { en: 'If you delete a trip, its spending stays in Money as ordinary spending. Undo brings the trip back, with its spending.', hi: 'यात्रा मिटाने पर उसका ख़र्च पैसा वाले पन्ने पर आम ख़र्च की तरह रहता है। “वापस लें” यात्रा को उसके ख़र्च के साथ लौटा देता है।' },
    ],
  },
  {
    id: 'notes',
    also: ['week', 'month'],
    title: { en: 'Notes, Week and Month', hi: 'नोट्स, हफ़्ता और महीना' },
    body: [
      { en: 'Jot a note from the top of any page. A note with a date shows on that day in Week and Month; every note also lands on the Notes board.', hi: 'किसी भी पन्ने के ऊपर से नोट लिखें। तारीख़ वाला नोट हफ़्ता और महीना में उस दिन पर दिखता है; हर नोट नोट्स बोर्ड पर भी आता है।' },
      { en: 'Week is a diary open at this week. Type in a day to add a note, drag a note to another day to move it, and tick it when it’s done.', hi: 'हफ़्ता इस हफ़्ते पर खुली डायरी है। किसी दिन में लिखकर नोट जोड़ें, नोट को दूसरे दिन पर खींचकर ले जाएँ, और हो जाने पर टिक करें।' },
      { en: 'Month is a desk calendar. Tap a day to see its notes; use the arrows beside the month’s name, or lift the page, to change month. You can put your own photo on any month.', hi: 'महीना एक मेज़ वाला कैलेंडर है। किसी दिन पर दबाकर उसके नोट देखें; महीना बदलने के लिए नाम के पास के तीर दबाएँ या पन्ना पलटें। हर महीने पर अपनी तस्वीर लगा सकते हैं।' },
    ],
  },
  {
    id: 'journal',
    also: ['timer'],
    title: { en: 'Journal and Timer', hi: 'जर्नल और टाइमर' },
    body: [
      { en: 'The Journal is one page a day: write a line about your day, add stickers, and see your year fill with colour. Share as Story makes a picture of the page.', hi: 'जर्नल में हर दिन का एक पन्ना है: अपने दिन के बारे में एक पंक्ति लिखें, स्टिकर लगाएँ, और साल को रंगों से भरता देखें। “स्टोरी में शेयर करें” पन्ने की तस्वीर बनाता है।' },
      { en: 'The Timer is an hourglass. Pick a length, press Start, and a bell rings when the sand runs out. The minutes are saved to your day.', hi: 'टाइमर एक रेत-घड़ी है। समय चुनें, शुरू करें दबाएँ, और रेत ख़त्म होने पर घंटी बजती है। मिनट आपके दिन में जुड़ जाते हैं।' },
    ],
  },
  {
    id: 'tools',
    also: ['inbox', 'lists', 'projects', 'people', 'wishlist', 'subscriptions', 'rewards', 'memories', 'draw', 'vault'],
    title: { en: 'Tools', hi: 'औज़ार' },
    body: [
      { en: 'Tools, under More, keeps small helpers on one desk: Inbox, Lists, Projects, People, Wishlist, Subscriptions, Rewards, Memories and Draw. Tap any of them to open it.', hi: '“और” में मिलने वाला “औज़ार” पन्ना छोटे मददगारों को एक मेज़ पर रखता है: इनबॉक्स, सूचियाँ, प्रोजेक्ट, लोग, इच्छा-सूची, सब्सक्रिप्शन, इनाम, यादें और चित्र। किसी पर भी दबाकर खोलें।' },
      { list: [
        { en: 'Inbox: drop in anything the moment it comes to you, then Sort it into a spend, a note or a meal.', hi: 'इनबॉक्स: जो भी बात सूझे, तुरंत यहाँ डालें, फिर “छाँटें” से उसे ख़र्च, नोट या खाना बनाएँ।' },
        { en: 'Projects: a project’s steps are your own notes with its name, so ticking one here ticks it in Week too.', hi: 'प्रोजेक्ट: प्रोजेक्ट के कदम उसी नाम वाले आपके नोट हैं, इसलिए यहाँ टिक करने से हफ़्ता पन्ने पर भी टिक हो जाता है।' },
        { en: 'People: birthdays and plans you type in yourself. Nothing is taken from your phone’s contacts. A birthday on 29 February shows on 28 February in other years.', hi: 'लोग: जन्मदिन और योजनाएँ आप ख़ुद लिखते हैं। फ़ोन के संपर्कों से कुछ नहीं लिया जाता। 29 फ़रवरी का जन्मदिन बाकी सालों में 28 फ़रवरी को दिखता है।' },
        { en: 'Subscriptions are bills in Money marked as subscriptions. Their monthly total counts a twelfth of each yearly one.', hi: 'सब्सक्रिप्शन पैसा पन्ने के वे बिल हैं जिन्हें सब्सक्रिप्शन चुना गया है। महीने के कुल में हर सालाना बिल का बारहवाँ हिस्सा गिना जाता है।' },
        { en: 'Draw: drawings you save also show on your Notes board as a blue note.', hi: 'चित्र: सहेजे गए चित्र नोट्स बोर्ड पर नीले नोट की तरह भी दिखते हैं।' },
      ] },
      { en: 'The Vault and your photos stay on your phone. The Vault holds private papers, so it opens only with your fingerprint or face on the phone and is never sent anywhere. Photos you add in the app stay on that phone too; here you see “Photo on your other phone” instead.', hi: 'तिजोरी और आपकी तस्वीरें फ़ोन पर ही रहती हैं। तिजोरी में निजी काग़ज़ होते हैं, इसलिए वह फ़ोन पर सिर्फ़ आपके फ़िंगरप्रिंट या चेहरे से खुलती है और कहीं भेजी नहीं जाती। ऐप में जोड़ी गई तस्वीरें भी उसी फ़ोन पर रहती हैं; यहाँ उनकी जगह “तस्वीर आपके दूसरे फ़ोन पर है” दिखता है।' },
    ],
  },
  {
    id: 'saving',
    title: { en: 'Saving and syncing', hi: 'सहेजना और सिंक' },
    body: [
      { list: [
        { en: 'Everything is saved as you type. There is no Save button to forget.', hi: 'जो भी लिखते हैं, वह अपने-आप सहेजा जाता है। कोई “सहेजें” बटन भूलने का डर नहीं।' },
        { en: 'It works offline. Your planner is kept on this device, so it opens without internet.', hi: 'यह बिना इंटरनेट भी चलता है। आपकी योजना इसी डिवाइस पर रहती है, इसलिए बिना इंटरनेट खुलती है।' },
        { en: 'To see the same planner on your phone and computer, sign in from Settings. Your planner then syncs between them.', hi: 'फ़ोन और कंप्यूटर पर एक ही योजना देखने के लिए सेटिंग्स से साइन इन करें। फिर आपकी योजना दोनों में एक जैसी रहती है।' },
        { en: 'Without signing in, clearing your browser’s data also clears your planner.', hi: 'साइन इन किए बिना, ब्राउज़र का डेटा साफ़ करने से आपकी योजना भी मिट जाती है।' },
      ] },
    ],
  },
  {
    id: 'privacy',
    title: { en: 'Privacy', hi: 'निजता' },
    body: [
      { en: 'We never sell your data and never show ads. Without an account, nothing leaves your device. The privacy page says exactly what is kept, and how to delete it.', hi: 'हम आपका डेटा कभी नहीं बेचते और कोई विज्ञापन नहीं दिखाते। खाते के बिना कुछ भी आपके डिवाइस से बाहर नहीं जाता। निजता वाला पन्ना बताता है कि क्या रखा जाता है और उसे कैसे मिटाएँ।' },
    ],
  },
  {
    id: 'shortcuts',
    title: { en: 'Keyboard shortcuts', hi: 'कीबोर्ड शॉर्टकट' },
    body: [
      { list: [
        { en: 'Ctrl K (⌘ K on a Mac) or /: search your notes', hi: 'Ctrl K (Mac पर ⌘ K) या /: नोट खोजें' },
        { en: 'N: jot a new note', hi: 'N: नया नोट लिखें' },
        { en: 'T: go to today', hi: 'T: आज पर जाएँ' },
        { en: '1 to 9: open the pages, in the order of the tabs', hi: '1 से 9: पन्ने खोलें, टैब के क्रम में' },
        { en: '← and →: the month before or after, on Month', hi: '← और →: महीना पन्ने पर पिछला या अगला महीना' },
        { en: 'Esc: close a window or a form', hi: 'Esc: खिड़की या फ़ॉर्म बंद करें' },
      ] },
      { en: 'The single-letter keys can be turned off in Settings, under Keyboard shortcuts.', hi: 'एक अक्षर वाली कुंजियाँ सेटिंग्स में “कीबोर्ड शॉर्टकट” से बंद की जा सकती हैं।' },
    ],
  },
  {
    id: 'contact',
    title: { en: 'Contact', hi: 'संपर्क' },
    body: [],
  },
];

const textOf = (s: Section, lang: 'en' | 'hi') =>
  [s.title[lang], ...s.body.flatMap(b => ('list' in b ? b.list.map(x => x[lang]) : [b[lang]]))].join(' ').toLowerCase();

export function HelpBook({ contact }: { contact: string }) {
  const { lang } = usePrefs();
  const tr = useT();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const shown = useMemo(
    () => SECTIONS.filter(s => !query || textOf(s, lang).includes(query) || textOf(s, lang === 'hi' ? 'en' : 'hi').includes(query)),
    [query, lang],
  );
  // arriving at /help#money: the section is drawn by now, so bring it into view
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  const say = (x: Two) => x[lang];
  const contactLine = contact
    ? <>{say({ en: 'Write to ', hi: 'लिखें: ' })}<a className="font-semibold text-acc-strong underline" href={`mailto:${contact}`}>{contact}</a>{say({ en: '. We read every message.', hi: '। हम हर संदेश पढ़ते हैं।' })}</>
    : say({ en: 'Contact us through mypaperday.com.', hi: 'mypaperday.com के ज़रिए हमसे संपर्क करें।' });

  return (
    <main className="mx-auto w-[min(780px,100%)] px-5 py-8 max-[640px]:px-3 max-[640px]:py-5">
      {/* a stapled booklet: the cover sheet, and the pages under it peeking out */}
      <article className="card paper-grain relative rounded-[6px] bg-paper p-8 text-ink shadow-pop ring-1 ring-line/60 max-[640px]:p-5">
        <span aria-hidden className="absolute top-6 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-[linear-gradient(180deg,#d9d6cf,#8f8a80)] shadow-[0_1px_1px_#0004] max-[640px]:top-4" />
        <header className="mt-4 border-b-2 border-double border-line pb-5">
          <p className="m-0 text-[14px] font-semibold tracking-[0.14em] text-mute uppercase [:lang(hi)_&]:tracking-normal">MyPaperDay</p>
          <h1 className="m-0 mt-1 font-serif text-[clamp(30px,4vw,40px)] leading-tight font-semibold">{tr('Help')}</h1>
          <p className="m-0 mt-2 max-w-[52ch] text-[17px] leading-relaxed text-mute">
            {say({ en: 'How each part of MyPaperDay works, in plain words. Type below to find something.', hi: 'MyPaperDay का हर हिस्सा कैसे काम करता है, सीधे शब्दों में। कुछ ढूँढने के लिए नीचे लिखें।' })}
          </p>
          <label className="relative mt-4 block">
            <span className="sr-only">{tr('Search help')}</span>
            <Search size={19} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-mute" />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Search help, like bill or व्रत')} autoComplete="off" enterKeyHint="search"
              className="min-h-12 w-full rounded-xl bg-panel pr-12 pl-11 text-[17px] text-ink shadow-[inset_0_2px_4px_#0000001a] ring-1 ring-line outline-none placeholder:text-mute focus:ring-2 focus:ring-acc-strong [&::-webkit-search-cancel-button]:hidden" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label={tr('Clear search')}
                className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-mute hover:text-ink focus-visible:outline-2 focus-visible:outline-acc-strong">
                <X size={18} aria-hidden />
              </button>
            )}
          </label>
          {/* the contents, as links down the page */}
          {!query && (
            <nav aria-label={tr('Contents')} className="mt-5">
              <ol className="m-0 grid list-none gap-x-6 gap-y-0.5 p-0 text-[16px] min-[560px]:grid-cols-2">
                {SECTIONS.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="inline-flex min-h-10 items-baseline gap-2 text-ink no-underline hover:underline">
                      <span className="w-5 flex-none text-right font-serif text-[15px] text-mute tabular-nums">{i + 1}</span>{say(s.title)}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </header>

        <p aria-live="polite" className="sr-only">{query ? say({ en: `${shown.length} sections found`, hi: `${shown.length} हिस्से मिले` }) : ''}</p>
        {query && !shown.length && (
          <p className="m-0 mt-6 text-[17px] text-mute">
            {say({ en: 'Nothing in the help mentions that. Try a shorter word, like “bill” or “trip”.', hi: 'सहायता में यह कहीं नहीं मिला। छोटा शब्द लिखकर देखें, जैसे “बिल” या “यात्रा”।' })}
          </p>
        )}

        {shown.map(s => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24 border-b border-dashed border-line py-6 last:border-0">
            {/* the extra anchors, so /help#week and /help#timer land on their shared section */}
            {s.also?.map(a => <span key={a} id={a} className="block scroll-mt-24" />)}
            <h2 id={`${s.id}-h`} className="m-0 mb-2.5 font-serif text-[22px] leading-tight font-semibold">{say(s.title)}</h2>
            <div className="grid max-w-[62ch] gap-3 text-[17px] leading-relaxed">
              {s.body.map((b, i) => 'list' in b ? (
                <ul key={i} className="m-0 grid list-disc gap-1.5 pl-5 marker:text-mute">
                  {b.list.map((x, k) => <li key={k}>{say(x)}</li>)}
                </ul>
              ) : <p key={i} className="m-0">{say(b)}</p>)}
              {s.id === 'privacy' && <p className="m-0"><Link href="/privacy" className="font-semibold text-acc-strong underline">{say({ en: 'Read the privacy page', hi: 'निजता वाला पन्ना पढ़ें' })}</Link></p>}
              {s.id === 'contact' && <p className="m-0">{contactLine}</p>}
            </div>
          </section>
        ))}

        <p className="m-0 mt-6"><Link href="/today" className="inline-flex min-h-11 items-center font-semibold text-acc-strong underline">{say({ en: 'Back to MyPaperDay', hi: 'MyPaperDay पर लौटें' })}</Link></p>
      </article>
    </main>
  );
}
