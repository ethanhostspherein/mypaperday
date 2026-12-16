/*
 * Everyday Indian dishes, built in. A planned meal can point at one of these by `foodId`
 * (mypaperday.mealplan.v1) and the meal log (mypaperday.meals.v1) keeps the same id, so the
 * ids are stable, lowercase and hyphenated: the phone app maps to them. Never rename an id;
 * add a new one instead.
 *
 * Ingredients are what you'd buy, in plain singular words, so the grocery list can merge
 * "onion" from poha with "onion" from chole. Each ingredient's shop aisle is in AISLE_OF below.
 * No calories here on purpose: they vary too much by home and portion to guess.
 */

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type IndianFood = {
  id: string;
  /** English name */
  name: string;
  /** Hindi name, in Devanagari */
  hi: string;
  /** the meal it is most often eaten at */
  meal: MealSlot;
  /** other meals it is common at */
  also?: MealSlot[];
  ingredients: string[];
  /** other names people type: Hinglish and regional spellings */
  alt?: string[];
};

const F = (id: string, name: string, hi: string, meal: MealSlot, ingredients: string[], extra: { also?: MealSlot[]; alt?: string[] } = {}): IndianFood =>
  ({ id, name, hi, meal, ingredients, ...extra });

export const INDIAN_FOODS: IndianFood[] = [
  // ---- breakfast
  F('poha', 'Poha', 'पोहा', 'breakfast', ['poha', 'onion', 'green chilli', 'peanut', 'curry leaves', 'mustard seeds', 'turmeric', 'lemon', 'coriander leaves', 'oil'], { also: ['snack'], alt: ['kanda poha', 'aval'] }),
  F('upma', 'Upma', 'उपमा', 'breakfast', ['rava', 'onion', 'green chilli', 'ginger', 'curry leaves', 'mustard seeds', 'urad dal', 'oil'], { alt: ['uppittu', 'sooji upma'] }),
  F('idli-sambar', 'Idli sambar', 'इडली सांभर', 'breakfast', ['idli rice', 'urad dal', 'toor dal', 'tomato', 'onion', 'drumstick', 'tamarind', 'sambar powder', 'curry leaves', 'mustard seeds'], { alt: ['idly'] }),
  F('dosa', 'Dosa', 'डोसा', 'breakfast', ['idli rice', 'urad dal', 'potato', 'onion', 'mustard seeds', 'curry leaves', 'coconut', 'oil'], { also: ['dinner'], alt: ['masala dosa', 'dosai'] }),
  F('uttapam', 'Uttapam', 'उत्तपम', 'breakfast', ['idli rice', 'urad dal', 'onion', 'tomato', 'green chilli', 'coriander leaves', 'oil'], { alt: ['uthappam'] }),
  F('medu-vada', 'Medu vada', 'मेदु वड़ा', 'breakfast', ['urad dal', 'green chilli', 'ginger', 'curry leaves', 'black pepper', 'oil'], { also: ['snack'], alt: ['vada', 'vadai'] }),
  F('pongal', 'Pongal', 'पोंगल', 'breakfast', ['rice', 'moong dal', 'ghee', 'black pepper', 'cumin seeds', 'ginger', 'cashew', 'curry leaves'], { alt: ['ven pongal'] }),
  F('paratha', 'Paratha', 'पराठा', 'breakfast', ['wheat atta', 'ghee', 'curd'], { alt: ['parantha', 'plain paratha'] }),
  F('aloo-paratha', 'Aloo paratha', 'आलू पराठा', 'breakfast', ['wheat atta', 'potato', 'green chilli', 'coriander leaves', 'ghee', 'curd'], { alt: ['alu paratha'] }),
  F('gobi-paratha', 'Gobi paratha', 'गोभी पराठा', 'breakfast', ['wheat atta', 'cauliflower', 'green chilli', 'ginger', 'ghee'], { alt: ['gobhi paratha'] }),
  F('paneer-paratha', 'Paneer paratha', 'पनीर पराठा', 'breakfast', ['wheat atta', 'paneer', 'onion', 'green chilli', 'ghee'], {}),
  F('methi-thepla', 'Methi thepla', 'मेथी थेपला', 'breakfast', ['wheat atta', 'methi leaves', 'curd', 'turmeric', 'red chilli powder', 'oil'], { also: ['snack'], alt: ['thepla'] }),
  F('besan-chilla', 'Besan chilla', 'बेसन चीला', 'breakfast', ['besan', 'onion', 'tomato', 'green chilli', 'coriander leaves', 'oil'], { alt: ['cheela', 'chila'] }),
  F('moong-chilla', 'Moong dal chilla', 'मूंग दाल चीला', 'breakfast', ['moong dal', 'ginger', 'green chilli', 'coriander leaves', 'oil'], { alt: ['moong cheela', 'pesarattu'] }),
  F('puri-bhaji', 'Puri bhaji', 'पूरी भाजी', 'breakfast', ['wheat atta', 'potato', 'onion', 'green chilli', 'turmeric', 'oil'], { alt: ['poori', 'puri sabzi'] }),
  F('sabudana-khichdi', 'Sabudana khichdi', 'साबूदाना खिचड़ी', 'breakfast', ['sabudana', 'peanut', 'potato', 'green chilli', 'cumin seeds', 'ghee', 'lemon'], { also: ['snack'], alt: ['sago'] }),
  F('vermicelli-upma', 'Vermicelli upma', 'सेवइयाँ उपमा', 'breakfast', ['vermicelli', 'onion', 'peas', 'carrot', 'mustard seeds', 'curry leaves', 'oil'], { alt: ['semiya', 'seviyan'] }),
  F('dhokla', 'Dhokla', 'ढोकला', 'snack', ['besan', 'curd', 'ginger', 'green chilli', 'mustard seeds', 'sugar', 'lemon'], { also: ['breakfast'], alt: ['khaman'] }),
  F('oats', 'Oats', 'ओट्स', 'breakfast', ['oats', 'milk', 'banana'], { alt: ['oatmeal', 'daliya'] }),
  F('bread-omelette', 'Bread omelette', 'ब्रेड ऑमलेट', 'breakfast', ['bread', 'egg', 'onion', 'green chilli', 'butter'], { alt: ['omelet', 'anda'] }),
  F('egg-bhurji', 'Egg bhurji', 'अंडा भुर्जी', 'breakfast', ['egg', 'onion', 'tomato', 'green chilli', 'butter'], { also: ['dinner'], alt: ['anda bhurji', 'scrambled egg'] }),
  F('veg-sandwich', 'Veg sandwich', 'वेज सैंडविच', 'snack', ['bread', 'cucumber', 'tomato', 'potato', 'butter', 'chaat masala'], { also: ['breakfast'], alt: ['sandwich'] }),

  // ---- lunch and dinner
  F('dal-chawal', 'Dal chawal', 'दाल चावल', 'lunch', ['toor dal', 'rice', 'tomato', 'onion', 'cumin seeds', 'turmeric', 'ghee'], { also: ['dinner'], alt: ['dal rice'] }),
  F('dal-tadka', 'Dal tadka', 'दाल तड़का', 'dinner', ['toor dal', 'moong dal', 'tomato', 'onion', 'garlic', 'cumin seeds', 'red chilli powder', 'ghee'], { also: ['lunch'], alt: ['dal fry'] }),
  F('dal-makhani', 'Dal makhani', 'दाल मखनी', 'dinner', ['urad dal', 'rajma', 'tomato', 'butter', 'cream', 'ginger', 'garlic', 'garam masala'], { also: ['lunch'] }),
  F('rajma-chawal', 'Rajma chawal', 'राजमा चावल', 'lunch', ['rajma', 'rice', 'onion', 'tomato', 'ginger', 'garlic', 'garam masala'], { also: ['dinner'], alt: ['rajma rice'] }),
  F('chole', 'Chole', 'छोले', 'lunch', ['kabuli chana', 'onion', 'tomato', 'ginger', 'garlic', 'chole masala'], { also: ['dinner'], alt: ['chana masala', 'chhole'] }),
  F('chole-bhature', 'Chole bhature', 'छोले भटूरे', 'lunch', ['kabuli chana', 'maida', 'curd', 'onion', 'tomato', 'chole masala', 'oil'], { alt: ['chole bhatura'] }),
  F('roti-sabzi', 'Roti sabzi', 'रोटी सब्ज़ी', 'dinner', ['wheat atta', 'mixed vegetables', 'onion', 'tomato', 'turmeric', 'oil'], { also: ['lunch'], alt: ['chapati', 'phulka', 'sabji'] }),
  F('khichdi', 'Khichdi', 'खिचड़ी', 'dinner', ['rice', 'moong dal', 'ghee', 'cumin seeds', 'turmeric'], { also: ['lunch'], alt: ['khichri'] }),
  F('veg-biryani', 'Veg biryani', 'वेज बिरयानी', 'lunch', ['basmati rice', 'mixed vegetables', 'onion', 'curd', 'mint leaves', 'biryani masala', 'ghee'], { also: ['dinner'], alt: ['biryani', 'biriyani'] }),
  F('chicken-biryani', 'Chicken biryani', 'चिकन बिरयानी', 'lunch', ['basmati rice', 'chicken', 'onion', 'curd', 'mint leaves', 'biryani masala', 'ghee'], { also: ['dinner'], alt: ['biryani', 'biriyani'] }),
  F('veg-pulao', 'Veg pulao', 'वेज पुलाव', 'lunch', ['basmati rice', 'peas', 'carrot', 'beans', 'onion', 'bay leaf', 'ghee'], { also: ['dinner'], alt: ['pulav', 'pilaf'] }),
  F('curd-rice', 'Curd rice', 'दही चावल', 'lunch', ['rice', 'curd', 'mustard seeds', 'curry leaves', 'green chilli', 'ginger'], { also: ['dinner'], alt: ['thayir sadam', 'dahi chawal'] }),
  F('sambar-rice', 'Sambar rice', 'सांभर चावल', 'lunch', ['rice', 'toor dal', 'drumstick', 'tomato', 'tamarind', 'sambar powder', 'curry leaves'], { also: ['dinner'], alt: ['sambar sadam'] }),
  F('rasam-rice', 'Rasam rice', 'रसम चावल', 'lunch', ['rice', 'toor dal', 'tomato', 'tamarind', 'black pepper', 'cumin seeds', 'curry leaves'], { also: ['dinner'], alt: ['saaru'] }),
  F('lemon-rice', 'Lemon rice', 'नींबू चावल', 'lunch', ['rice', 'lemon', 'peanut', 'mustard seeds', 'curry leaves', 'turmeric', 'oil'], { alt: ['chitranna'] }),
  F('kadhi-chawal', 'Kadhi chawal', 'कढ़ी चावल', 'lunch', ['besan', 'curd', 'rice', 'onion', 'fenugreek seeds', 'turmeric'], { also: ['dinner'], alt: ['kadhi pakora'] }),
  F('palak-paneer', 'Palak paneer', 'पालक पनीर', 'dinner', ['spinach', 'paneer', 'onion', 'tomato', 'garlic', 'cream'], { also: ['lunch'] }),
  F('paneer-butter-masala', 'Paneer butter masala', 'पनीर बटर मसाला', 'dinner', ['paneer', 'tomato', 'butter', 'cream', 'cashew', 'kasuri methi', 'garam masala'], { also: ['lunch'], alt: ['paneer makhani'] }),
  F('matar-paneer', 'Matar paneer', 'मटर पनीर', 'dinner', ['paneer', 'peas', 'onion', 'tomato', 'ginger', 'garam masala'], { also: ['lunch'], alt: ['mutter paneer'] }),
  F('aloo-gobi', 'Aloo gobi', 'आलू गोभी', 'lunch', ['potato', 'cauliflower', 'onion', 'tomato', 'turmeric', 'cumin seeds'], { also: ['dinner'], alt: ['alu gobhi'] }),
  F('aloo-matar', 'Aloo matar', 'आलू मटर', 'dinner', ['potato', 'peas', 'tomato', 'onion', 'cumin seeds', 'turmeric'], { also: ['lunch'], alt: ['alu mutter'] }),
  F('bhindi-masala', 'Bhindi masala', 'भिंडी मसाला', 'lunch', ['okra', 'onion', 'tomato', 'amchur', 'turmeric', 'oil'], { also: ['dinner'], alt: ['bhindi', 'okra', 'ladyfinger'] }),
  F('baingan-bharta', 'Baingan bharta', 'बैंगन भर्ता', 'dinner', ['brinjal', 'onion', 'tomato', 'garlic', 'green chilli'], { also: ['lunch'], alt: ['baigan bharta', 'brinjal'] }),
  F('lauki-sabzi', 'Lauki sabzi', 'लौकी की सब्ज़ी', 'dinner', ['bottle gourd', 'tomato', 'cumin seeds', 'turmeric'], { also: ['lunch'], alt: ['ghiya', 'dudhi'] }),
  F('mixed-veg', 'Mixed veg', 'मिक्स वेज', 'dinner', ['mixed vegetables', 'onion', 'tomato', 'garam masala', 'oil'], { also: ['lunch'], alt: ['mix veg', 'sabzi'] }),
  F('sarson-saag', 'Sarson ka saag with makki roti', 'सरसों का साग, मक्की की रोटी', 'lunch', ['mustard greens', 'spinach', 'makki atta', 'ginger', 'garlic', 'butter'], { also: ['dinner'], alt: ['saag', 'makki di roti'] }),
  F('pav-bhaji', 'Pav bhaji', 'पाव भाजी', 'dinner', ['pav', 'potato', 'mixed vegetables', 'onion', 'tomato', 'butter', 'pav bhaji masala', 'lemon'], { also: ['snack'] }),
  F('egg-curry', 'Egg curry', 'अंडा करी', 'dinner', ['egg', 'onion', 'tomato', 'ginger', 'garlic', 'garam masala'], { also: ['lunch'], alt: ['anda curry'] }),
  F('chicken-curry', 'Chicken curry', 'चिकन करी', 'dinner', ['chicken', 'onion', 'tomato', 'curd', 'ginger', 'garlic', 'garam masala'], { also: ['lunch'], alt: ['murgh'] }),
  F('fish-curry', 'Fish curry', 'मछली करी', 'lunch', ['fish', 'coconut', 'tamarind', 'onion', 'red chilli powder', 'turmeric'], { also: ['dinner'], alt: ['machli', 'meen curry', 'macher jhol'] }),
  F('raita', 'Raita', 'रायता', 'lunch', ['curd', 'cucumber', 'cumin seeds'], { also: ['dinner'], alt: ['boondi raita'] }),
  F('green-salad', 'Green salad', 'हरा सलाद', 'lunch', ['cucumber', 'tomato', 'onion', 'carrot', 'lemon'], { also: ['dinner', 'snack'], alt: ['salad', 'kachumber'] }),

  // ---- snacks and drinks
  F('chai', 'Chai', 'चाय', 'snack', ['milk', 'tea leaves', 'sugar', 'ginger', 'cardamom'], { also: ['breakfast'], alt: ['tea', 'masala chai'] }),
  F('filter-coffee', 'Filter coffee', 'फ़िल्टर कॉफ़ी', 'snack', ['milk', 'coffee powder', 'sugar'], { also: ['breakfast'], alt: ['coffee', 'kaapi'] }),
  F('lassi', 'Lassi', 'लस्सी', 'snack', ['curd', 'sugar', 'cardamom'], { also: ['lunch'] }),
  F('chaas', 'Chaas', 'छाछ', 'snack', ['curd', 'cumin seeds', 'mint leaves'], { also: ['lunch'], alt: ['buttermilk', 'mattha', 'majjige'] }),
  F('nimbu-pani', 'Nimbu pani', 'नींबू पानी', 'snack', ['lemon', 'sugar', 'black salt'], { alt: ['lemonade', 'shikanji'] }),
  F('fruit', 'Fruit', 'फल', 'snack', ['seasonal fruit'], { also: ['breakfast'], alt: ['phal', 'fruits'] }),
  F('sprouts-salad', 'Sprouts salad', 'अंकुरित सलाद', 'snack', ['moong sprouts', 'onion', 'tomato', 'lemon', 'chaat masala'], { also: ['breakfast'], alt: ['sprouts', 'ankurit'] }),
  F('bhel-puri', 'Bhel puri', 'भेलपुरी', 'snack', ['puffed rice', 'sev', 'onion', 'tomato', 'tamarind', 'coriander leaves'], { alt: ['bhel', 'jhal muri'] }),
  F('samosa', 'Samosa', 'समोसा', 'snack', ['maida', 'potato', 'peas', 'green chilli', 'oil'], {}),
  F('pakora', 'Pakora', 'पकोड़े', 'snack', ['besan', 'onion', 'potato', 'green chilli', 'oil'], { alt: ['pakoda', 'bhajji', 'bhajiya'] }),
  F('roasted-chana', 'Roasted chana', 'भुने चने', 'snack', ['roasted chana'], { alt: ['bhuna chana'] }),
  F('makhana', 'Roasted makhana', 'भुना मखाना', 'snack', ['makhana', 'ghee', 'black pepper'], { alt: ['fox nuts', 'lotus seeds'] }),
];

const BY_ID = new Map(INDIAN_FOODS.map(f => [f.id, f]));
export const foodById = (id: string | undefined) => (id ? BY_ID.get(id) : undefined);

/* ---------- shop aisles ---------- */

export type Aisle = 'veg' | 'grains' | 'dairy' | 'spices' | 'other';
/** the order a shopping list is grouped in */
export const AISLES: Aisle[] = ['veg', 'grains', 'dairy', 'spices', 'other'];
export const AISLE_NAMES: Record<Aisle, string> = { veg: 'Vegetables and fruit', grains: 'Dal and grains', dairy: 'Dairy', spices: 'Spices', other: 'Other' };

/** the aisle of every ingredient the built-in dishes use */
const AISLE_LIST: Record<Aisle, string[]> = {
  veg: [
    'onion', 'tomato', 'potato', 'green chilli', 'ginger', 'garlic', 'coriander leaves', 'curry leaves', 'mint leaves', 'lemon', 'carrot', 'peas',
    'beans', 'capsicum', 'cabbage', 'cauliflower', 'spinach', 'methi leaves', 'mustard greens', 'cucumber', 'brinjal', 'okra', 'bottle gourd',
    'drumstick', 'mixed vegetables', 'coconut', 'banana', 'seasonal fruit', 'moong sprouts', 'apple', 'mango',
  ],
  grains: [
    'rice', 'basmati rice', 'idli rice', 'poha', 'rava', 'wheat atta', 'maida', 'besan', 'makki atta', 'toor dal', 'moong dal', 'chana dal',
    'urad dal', 'masoor dal', 'rajma', 'kabuli chana', 'sabudana', 'oats', 'vermicelli', 'puffed rice', 'roasted chana',
  ],
  dairy: ['milk', 'curd', 'paneer', 'ghee', 'butter', 'cream'],
  spices: [
    'mustard seeds', 'cumin seeds', 'fenugreek seeds', 'turmeric', 'red chilli powder', 'garam masala', 'coriander powder', 'hing', 'chole masala',
    'pav bhaji masala', 'sambar powder', 'biryani masala', 'chaat masala', 'amchur', 'cardamom', 'black pepper', 'kasuri methi', 'bay leaf', 'black salt', 'salt',
  ],
  other: [
    'oil', 'sugar', 'jaggery', 'tea leaves', 'coffee powder', 'peanut', 'cashew', 'tamarind', 'egg', 'chicken', 'fish', 'bread', 'pav', 'sev', 'makhana',
  ],
};
export const AISLE_OF: Record<string, Aisle> = Object.fromEntries(
  (Object.keys(AISLE_LIST) as Aisle[]).flatMap(a => AISLE_LIST[a].map(i => [i, a])),
);

/** words that give an aisle away in things people type themselves ("Amul butter", "moong dal 1 kg") */
export const AISLE_HINTS: [RegExp, Aisle][] = [
  [/\b(dal|daal|rice|chawal|atta|aata|flour|rava|sooji|suji|besan|maida|poha|oats|millet|ragi|bajra|jowar|rajma|chana|chole|lentil|quinoa|daliya|sabudana)\b/i, 'grains'],
  [/\b(milk|doodh|curd|dahi|yogurt|yoghurt|paneer|ghee|butter|makhan|cream|cheese|khoya|malai)\b/i, 'dairy'],
  [/\b(masala|powder|seeds?|jeera|haldi|mirch powder|hing|elaichi|cardamom|clove|laung|cinnamon|dalchini|pepper|saunf|ajwain|methi seeds|salt|namak)\b/i, 'spices'],
  [/\b(sabzi|sabji|veg|vegetables?|leaves|leaf|palak|methi|aloo|pyaz|pyaaz|tamatar|gobi|gobhi|matar|bhindi|lauki|baingan|gajar|kheera|adrak|lehsun|dhaniya|pudina|nimbu|fruit|banana|kela|apple|seb|mango|aam|papaya|orange|grapes|chilli|chili|onion|tomato|potato|carrot|spinach)\b/i, 'veg'],
];
