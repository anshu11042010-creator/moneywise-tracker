import type { VerifiedCoachSnapshot } from './aiCoachContext';
import { formatCurrency } from './currency';
import {
  analyzeCoachQuery,
  validateCoachResponse,
  type CoachHistoryTurn,
  type CoachLanguage,
} from './aiCoachQuery';
import { roundCurrency } from './financeEngine';

export const LOCAL_COACH_UNSUPPORTED_REPLY =
  "I'm currently in Local Financial Coach mode. I can help with your MoneyWise financial data and basic financial guidance, but this question requires a connected AI model.";

function formatNum(amount: number, snapshot: VerifiedCoachSnapshot): string {
  return formatCurrency(roundCurrency(amount), snapshot.currencyDisplay);
}

function buildGreetingReply(lang: CoachLanguage): string {
  if (lang === 'hindi') {
    return 'नमस्ते! मैं आपका MoneyWise लोकल फाइनेंशियल कोच हूँ। आप मुझसे अपना बैलेंस, इस महीने का खर्च, बजट स्थिति, सेविंग्स गोल्स, या बचत के आसान टिप्स पूछ सकते हैं।';
  }
  if (lang === 'hinglish') {
    return 'Namaste! Main aapka MoneyWise Local Financial Coach hoon. Aap mujhse apna balance, monthly spending, budget, savings goals, ya basic finance concepts pooch sakte hain!';
  }
  return "Hi! I'm your MoneyWise Local Financial Coach. Ask me about your balance, monthly spending, budget status, savings goals, saving tips, or basic money concepts anytime.";
}

function buildCapabilitiesReply(lang: CoachLanguage): string {
  if (lang === 'hindi') {
    return [
      'मैं **MoneyWise लोकल फाइनेंशियल कोच** हूँ और आपकी मदद इन चीज़ों में कर सकता हूँ:',
      '- **बैलेंस और लेन-देन:** वर्तमान बैलेंस, कुल आय (Income), कुल खर्च (Expenses) और उपलब्ध बचत की जांच।',
      '- **मासिक खर्च और बजट:** इस महीने का खर्च, पिछले महीने से तुलना, टॉप खर्च कैटेगरी और बजट स्थिति।',
      '- **सेविंग्स गोल्स:** हर लक्ष्य की प्रगति, रोज़ाना जरूरी बचत (daily target) और अतिरिक्त बचत के सुझाव।',
      '- **वित्तीय शिक्षा और ऐप गाइड:** बजटिंग, कंपाउंड इंटरेस्ट, इमरजेंसी फंड और MoneyWise फीचर्स का इस्तेमाल।',
    ].join('\n');
  }
  if (lang === 'hinglish') {
    return [
      'Main **MoneyWise Local Financial Coach** hoon — main aapki in cheezon mein madad kar sakta hoon:',
      '- **Balance, Income & Expenses:** Aapka exact verified balance, total income, total spending aur available-to-allocate amount batana.',
      '- **Monthly Spending & Budget:** Is mahine ka kharch, category breakdown, pichhle mahine se comparison aur budget usage check karna.',
      '- **Savings Goals & Daily Targets:** Har goal ki progress, daily savings requirement aur practical saving tips dena.',
      '- **Finance Basics & App Help:** Budgeting, compound interest, emergency fund samjhana aur MoneyWise ke features use karne ka tarika batana.',
    ].join('\n');
  }
  return [
    "I'm your **MoneyWise Local Financial Coach**, powered directly by your verified ledger. Here is how I can help:",
    '- **Balance, Income & Expenses:** Check your current balance, total income, total spending, and available amount to allocate.',
    '- **Monthly Spending & Budget:** Review monthly/weekly spending, category breakdowns, month-over-month trends, and budget health.',
    '- **Savings Goals & Daily Targets:** Track every goal’s progress, daily savings needed, and practical ways to save faster.',
    '- **Financial Literacy & App Guide:** Explain core concepts (budgeting, compound interest, emergency funds, saving vs investing) in English, Hindi, or Hinglish, plus guide you through MoneyWise features.',
  ].join('\n');
}

function buildUnclearReply(lang: CoachLanguage): string {
  if (lang === 'hindi') {
    return 'क्या आप बता सकते हैं कि आप किस बारे में मदद चाहते हैं — आपका बैलेंस, मासिक खर्च, बजट, सेविंग्स गोल, या कोई वित्तीय कॉन्सेप्ट (जैसे बजटिंग)?';
  }
  if (lang === 'hinglish') {
    return 'Aap kis baare mein jaanna chahte hain? Aap apna balance, monthly spending, budget, savings goals, ya koi finance topic (jaise budgeting) pooch sakte hain.';
  }
  return 'Could you clarify what you would like to check? You can ask about your balance, monthly spending, budget, savings goals, saving tips, or a finance topic like budgeting.';
}

function buildAppHelpReply(question: string, lang: CoachLanguage): string {
  const lower = question.toLowerCase();
  const isHinglishOrHindi = lang === 'hinglish' || lang === 'hindi';

  if (/\b(simulator|what-?if)\b/i.test(lower)) {
    if (lang === 'hindi') {
      return [
        '**What-If Savings Simulator का उपयोग कैसे करें:**',
        '1. बाएं साइडबार से **Savings Goals** खोलें।',
        '2. अपने गोल कार्ड्स के नीचे **What-If Savings Simulator** पैनल पर जाएं।',
        '3. अपना लक्ष्य चुनें और साप्ताहिक अतिरिक्त बचत स्लाइडर (या +₹100/week जैसे प्रीसेट) को घुमाकर देखें कि गोल कितने दिन पहले पूरा हो सकता है।',
      ].join('\n');
    }
    return isHinglishOrHindi
      ? [
          '**What-If Savings Simulator use karne ke steps:**',
          '1. Sidebar se **Savings Goals** page kholein.',
          '2. Goal cards ke neeche **What-If Savings Simulator** panel par jaayein.',
          '3. Apna goal select karein aur weekly extra savings slider (ya +₹100/week presets) move karke dekhein aapka goal kitne din jaldi complete hoga.',
        ].join('\n')
      : [
          '**How to use the What-If Savings Simulator:**',
          '1. Open **Savings Goals** from the navigation bar.',
          '2. Scroll to the **What-If Savings Simulator** card below your goals.',
          '3. Select a goal and drag the weekly extra-savings slider (or tap presets like **+₹100/week**) to preview how many days earlier you can finish.',
        ].join('\n');
  }

  if (/\b(badges?|milestones?)\b/i.test(lower)) {
    return isHinglishOrHindi
      ? [
          '**Savings Milestones & Badges kaise unlock hote hain:**',
          '- **Dashboard** par **Savings Milestones & Badges** card dekhein.',
          '- **First Step:** Pehli Money In entry add karein ya kisi goal mein savings allocate karein.',
          '- **Halfway Hero:** Kisi bhi goal ko **50%** tak fund karein.',
          '- **3-Day No-Spend Pro:** Lagatar **3 din** bina expense (no-spend) rakhein.',
          '- **Goal Crusher:** Kisi bhi savings goal ko **100%** complete karein.',
        ].join('\n')
      : [
          '**How Savings Milestones & Badges work:**',
          '- View your **Savings Milestones & Badges** panel on the **Dashboard**.',
          '- **First Step:** Log at least one Money In transaction or allocate savings to a goal.',
          '- **Halfway Hero:** Reach at least **50%** progress on any savings goal.',
          '- **3-Day No-Spend Pro:** Complete **3 consecutive days** with zero spending.',
          '- **Goal Crusher:** Fund any savings goal to **100%** completion.',
        ].join('\n');
  }

  if (/\b(goal|goals|new\s+savings\s+goal|allocate)\b/i.test(lower)) {
    if (lang === 'hindi') {
      return [
        '**MoneyWise में Savings Goal बनाने के आसान कदम:**',
        '1. **Savings Goals** पेज खोलें।',
        '2. **New Savings Goal** बटन पर क्लिक करें।',
        '3. Goal Name, Target Amount, Target Date और चाहें तो Initial Allocation भरकर सेव करें।',
        '4. बाद में पैसे जोड़ने के लिए गोल कार्ड पर **Add Savings** पर क्लिक करें।',
      ].join('\n');
    }
    return isHinglishOrHindi
      ? [
          '**MoneyWise mein Savings Goal banane ke steps:**',
          '1. Sidebar se **Savings Goals** page kholein.',
          '2. **New Savings Goal** button par click karein.',
          '3. Goal Name, Target Amount, Target Date aur optional Initial Allocation daalkar save karein.',
          '4. Baad mein paise add karne ke liye goal card par **Add Savings** click karein (Available to Allocate balance se).',
        ].join('\n')
      : [
          '**How to create & fund a Savings Goal in MoneyWise:**',
          '1. Open **Savings Goals** from the sidebar.',
          '2. Click **New Savings Goal**.',
          '3. Enter the Goal Name, Target Amount, Target Date, and optional Initial Allocation, then save.',
          '4. Click **Add Savings** on any goal card anytime to allocate funds from your Available to Allocate balance.',
        ].join('\n');
  }

  if (/\b(budget|settings|currency|theme)\b/i.test(lower)) {
    return isHinglishOrHindi
      ? [
          '**Monthly Budget & Settings set karne ke steps:**',
          '1. Sidebar se **Settings** kholein (ya Dashboard par **Set Monthly Budget** click karein).',
          '2. Apna monthly budget amount enter karke **Save Budget** par click karein.',
          '3. Yahin se aap Glass Backdrop Tone (**Warm Sand** / **Soft Ivory**) aur INR formatting bhi choose kar sakte hain.',
        ].join('\n')
      : [
          '**How to set your Monthly Budget & preferences:**',
          '1. Open **Settings** from the navigation bar (or click **Set Monthly Budget** on **Dashboard**).',
          '2. Enter your monthly limit and click **Save Budget** — MoneyWise warns you automatically at 80% usage and overruns.',
          '3. In **Settings**, you can also switch backdrop tones (**Warm Sand** / **Soft Ivory**), INR formatting, or manage LocalStorage data.',
        ].join('\n');
  }

  if (/\b(transaction|transactions|entry|add\s+entry|expense|income)\b/i.test(lower)) {
    return isHinglishOrHindi
      ? [
          '**Transaction (Income ya Expense) add karne ke steps:**',
          '1. Top bar mein **+ Add Entry** click karein (ya **Transactions** page kholein).',
          '2. **Income** ya **Expense** select karein.',
          '3. Amount, Date, Category aur optional Note daalkar save karein — balance aur charts turant update ho jaate hain.',
        ].join('\n')
      : [
          '**How to add a transaction in MoneyWise:**',
          '1. Click **+ Add Entry** in the top bar (or open **Transactions**).',
          '2. Choose **Income** or **Expense**, enter the Amount, Date, Category, and an optional Note.',
          '3. Save — your balance, monthly budget, analytics charts, and milestones update immediately.',
        ].join('\n');
  }

  if (lang === 'hindi') {
    return [
      '**MoneyWise उपयोग करने के मुख्य चरण:**',
      '1. **+ Add Entry** से अपनी आय (Income) और खर्च (Expense) जोड़ें।',
      '2. **Savings Goals** में **New Savings Goal** बनाएं और **What-If Savings Simulator** आज़माएं।',
      '3. **Settings** में मासिक बजट सेट करें और **Dashboard** व **Analytics** में ट्रेंड्स देखें।',
    ].join('\n');
  }

  return isHinglishOrHindi
    ? [
        '**MoneyWise use karne ke quick steps:**',
        '- **Transaction Add Karein:** Top bar mein **+ Add Entry** (ya **Transactions**) click karke Income/Expense save karein.',
        '- **Savings Goal Banayein:** **Savings Goals** page par **New Savings Goal** click karein aur **What-If Savings Simulator** try karein.',
        '- **Budget & Badges:** **Settings** mein monthly budget set karein aur **Dashboard** par **Savings Milestones & Badges** dekhein.',
      ].join('\n')
    : [
        '**Quick MoneyWise Guide:**',
        '- **Add Transaction:** Click **+ Add Entry** (or open **Transactions**) to log Income or Expense.',
        '- **Create Goal:** Open **Savings Goals** -> **New Savings Goal**, and test faster timelines in the **What-If Savings Simulator**.',
        '- **Budget & Analytics:** Set your monthly limit in **Settings**, inspect category/cashflow charts in **Analytics**, and unlock **Savings Milestones & Badges** on **Dashboard**.',
      ].join('\n');
}

function buildEducationReply(
  question: string,
  lang: CoachLanguage,
  simplified: boolean = false
): string {
  const lower = question.toLowerCase();

  // Compound interest
  if (/\bcompound\s+interest\b|चक्रवृद्धि\s+ब्याज/.test(lower + question)) {
    if (lang === 'hindi') {
      return simplified
        ? '**चक्रवृद्धि ब्याज (Compound Interest)** का मतलब है **"ब्याज पर भी ब्याज"**। जैसे अगर आपने ₹1,000 बचाए और 10% से ₹100 ब्याज मिला, तो अगली बार ब्याज ₹1,000 पर नहीं बल्कि ₹1,100 पर मिलेगा — जिससे समय के साथ पैसा तेज़ी से बढ़ता है।'
        : [
            '**चक्रवृद्धि ब्याज (Compound Interest)** का मतलब है कि आपको सिर्फ अपने मूल पैसे पर ही नहीं, बल्कि पहले से मिले ब्याज पर भी ब्याज मिलता है।',
            '- **सरल उदाहरण:** मान लीजिए आप ₹1,000 पर 10% सालाना ब्याज पाते हैं। पहले साल ₹100 ब्याज मिलेगा (कुल ₹1,100)। दूसरे साल ब्याज ₹1,100 पर लगेगा यानी ₹110 मिलेगा।',
            '- **मुख्य सीख:** जितनी जल्दी आप बचत और निवेश शुरू करते हैं, समय के साथ आपकी रकम उतनी ही तेजी से बढ़ती है।',
          ].join('\n');
    }
    if (lang === 'hinglish') {
      return simplified
        ? '**Compound Interest** ka matlab hai **"interest par bhi interest"**. Agar aap ₹1,000 save karein aur ₹100 interest mile, toh next cycle mein interest ₹1,100 par milega — isliye time ke saath paisa fast grow hota hai.'
        : [
            '**Compound Interest** ka matlab hai ki aapko sirf apne original paise par nahi, balki pehle kamaaye gaye interest par bhi interest milta hai.',
            '- **Example:** Agar ₹1,000 par 10% yearly return mile, toh Year 1 mein ₹100 milega (total ₹1,100). Year 2 mein 10% ₹1,100 par milega yaani ₹110!',
            '- **Tip:** Chhoti si bachat bhi agar jaldi shuru ki jaaye, toh compounding se bada fund ban sakti hai.',
          ].join('\n');
    }
    return simplified
      ? '**Compound interest** simply means earning **interest on your interest**. If ₹1,000 earns ₹100, the next round calculates returns on ₹1,100 instead of just ₹1,000, helping your savings snowball over time.'
      : [
          '**Compound Interest** means you earn returns both on your original savings (principal) and on the interest your savings already earned.',
          '- **Simple Example:** Put ₹1,000 at 10% per year. Year 1 earns ₹100 (balance becomes ₹1,100). Year 2 earns 10% on ₹1,100 — that is ₹110 instead of ₹100.',
          '- **Key Takeaway:** Starting early—even with small pocket-money amounts—gives compounding more time to grow your money.',
        ].join('\n');
  }

  // Emergency fund
  if (/\bemergency\s+fund\b|आपातकालीन/.test(lower + question)) {
    if (lang === 'hindi') {
      return [
        '**इमरजेंसी फंड (Emergency Fund)** वह अलग रखी गई बचत है जो सिर्फ अचानक आई ज़रूरत—जैसे मेडिकल खर्च, फोन/लैपटॉप रिपेयर या अचानक सफर—के लिए होती है।',
        '- **उदाहरण:** अगर आपका मासिक जरूरी खर्च ₹3,000 है, तो धीरे-धीरे ₹9,000 से ₹18,000 (3–6 महीने का खर्च) अलग सुरक्षित रखना अच्छा लक्ष्य है।',
        '- **सुझाव:** इसे रोज़मर्रा के खर्च से अलग रखें और MoneyWise में इसके लिए एक समर्पित **Savings Goal** बना सकते हैं।',
      ].join('\n');
    }
    if (lang === 'hinglish') {
      return [
        '**Emergency Fund** ek alag safety backup paisa hota hai jo sirf unexpected situations (jaise medical need, repair, ya sudden travel) ke liye rakha jaata hai.',
        '- **Example:** Agar aapka essential monthly kharch ₹2,000 hai, toh dheere-dheere 3 se 6 mahine ka backup (₹6,000–₹12,000) build karna safe rehta hai.',
        '- **Tip:** Isse daily spending se alag rakhein aur sirf asli emergency mein hi use karein.',
      ].join('\n');
    }
    return [
      'An **Emergency Fund** is money set aside strictly for unexpected expenses—such as urgent medical bills, device repairs, or sudden travel—so you do not go into debt.',
      '- **Example:** If your essential monthly expenses are ₹3,000, building 3–6 months of essentials (₹9,000–₹18,000) step by step creates a strong safety cushion.',
      '- **Tip:** Keep it separate from everyday spending; you can even track it as its own **Savings Goal** in MoneyWise.',
    ].join('\n');
  }

  // Saving vs Investing / SIP / Mutual funds
  if (
    /\b(saving\s+vs\s+investing|saving\s+and\s+investing|invest|investing|sip|mutual\s+fund|fd|fixed\s+deposit)\b/i.test(
      lower
    ) ||
    /बचत.*निवेश|निवेश/.test(question)
  ) {
    if (lang === 'hindi') {
      return [
        '**बचत (Saving) बनाम निवेश (Investing):**',
        '- **बचत (Saving):** पैसा सुरक्षित और तुरंत उपलब्ध रखना (जैसे सेविंग्स अकाउंट या कैश), ताकि छोटी ज़रूरत या इमरजेंसी में काम आए। जोखिम लगभग शून्य, लेकिन रिटर्न कम होता है।',
        '- **निवेश (Investing):** लंबे समय (3–5+ साल) के लिए पैसा ऐसी जगह लगाना जहाँ वह महंगाई से तेज़ बढ़ सके (जैसे इंडेक्स फंड, SIP या फिक्स्ड डिपॉज़िट)। इसमें कुछ उतार-चढ़ाव हो सकता है।',
        '- **नियम:** पहले अपना इमरजेंसी फंड और शॉर्ट-टर्म गोल्स बचत से पूरे करें, फिर लंबी अवधि के लिए निवेश सीखें।',
      ].join('\n');
    }
    if (lang === 'hinglish') {
      return [
        '**Saving vs Investing ka simple difference:**',
        '- **Saving:** Paise ko safe aur ready rakhna (short-term needs aur emergency fund ke liye). Risk kam hota hai, par return bhi modest hota hai.',
        '- **Investing:** Paise ko long-term growth ke liye lagana (jaise SIP, mutual funds, ya FDs) taaki inflation ko beat kar sakein. Market investments mein short-term risk hota hai.',
        '- **Tip:** Pehle emergency backup aur near-term goals ke liye save karein, phir long-term goals ke liye invest karein.',
      ].join('\n');
    }
    return [
      '**Saving vs. Investing:**',
      '- **Saving** means setting money aside safely for short-term goals and emergencies (low risk, instant access, modest interest).',
      '- **Investing** puts money into assets (such as SIPs, index/mutual funds, or deposits) to grow wealth over 3–5+ years and beat inflation, with higher potential return and market risk.',
      '- **Rule of thumb:** Build your emergency cushion and near-term goals with savings first, then invest money you do not need soon.',
    ].join('\n');
  }

  // Inflation
  if (/\binflation\b|मुद्रास्फीति/.test(lower + question)) {
    if (lang === 'hindi') {
      return [
        '**मुद्रास्फीति (Inflation / महंगाई)** का अर्थ है समय के साथ चीज़ों और सेवाओं की कीमतों का बढ़ना, जिससे उसी पैसे की खरीद क्षमता कम हो जाती है।',
        '- **उदाहरण:** जो स्नैक या किताब आज ₹100 की है, 6% महंगाई पर कुछ सालों में ₹120–₹130 की हो सकती है।',
        '- **सीख:** सिर्फ कैश रखने के बजाय समझदारी से बजट बनाना और लंबे समय में बचत को सही जगह बढ़ाना ज़रूरी है।',
      ].join('\n');
    }
    return [
      '**Inflation** is the gradual rise in prices over time, which reduces what the same ₹100 can buy in the future.',
      '- **Example:** A ₹100 meal today may cost ₹106–₹110 in a couple of years if prices rise steadily.',
      '- **Takeaway:** Tracking expenses and growing long-term savings wisely helps protect your purchasing power.',
    ].join('\n');
  }

  // Needs vs Wants / 50-30-20 / Budgeting (default financial education topic)
  if (lang === 'hindi') {
    return simplified
      ? [
          '**बजटिंग (Budgeting) बहुत आसान है:** खर्च करने से पहले तय कर लेना कि आपके पैसे कहाँ जाएंगे।',
          '- **उदाहरण:** अगर आपको महीने में ₹2,000 पॉकेट मनी मिलती है, तो पहले तय करें: ₹1,000 ज़रूरी खर्च (खाना/किताबें), ₹600 पसंद की चीज़ें (मनोरंजन/स्नैक्स) और ₹400 पक्की बचत।',
          '- **फ़ायदा:** महीने के अंत में पैसे अचानक खत्म नहीं होते और आपका गोल समय पर पूरा होता है।',
        ].join('\n')
      : [
          '**बजटिंग (Budgeting)** का मतलब है अपनी आय (जैसे पॉकेट मनी या स्टाइपेंड) को खर्च करने से पहले उसकी एक स्पष्ट योजना बनाना।',
          '- **50-30-20 आसान नियम:** लगभग **50%** ज़रूरी खर्चों (खाना, ट्रैवल, पढ़ाई), **30%** पसंद की चीज़ों (आउटिंग, हॉबी) और **20%** बचत व गोल्स के लिए रखें।',
          '- **उदाहरण:** ₹1,000 में से ₹500 ज़रूरत, ₹300 शौक और ₹200 सीधे बचत में।',
          '- **टिप:** आप MoneyWise के **Settings** में अपना मासिक बजट सेट कर सकते हैं ताकि 80% खर्च पर तुरंत अलर्ट मिल सके।',
        ].join('\n');
  }

  if (lang === 'hinglish') {
    return simplified
      ? [
          '**Budgeting** ka simple matlab hai: kharch karne se pehle apne paise ka plan banana.',
          '- **Example:** Agar aapko ₹1,000 milte hain, toh pehle decide karein — ₹500 zaroori kaam (Food/Travel), ₹300 fun/wants, aur ₹200 seedha **savings** mein.',
          '- **Fayda:** Mahine ke end mein paise kam nahi padte aur aapka goal jaldi poora hota hai!',
        ].join('\n')
      : [
          '**Budgeting** ka matlab hai apni income (pocket money ya stipend) ko kharch karne se pehle ek smart plan banana ki kitna **needs**, **wants**, aur **savings** mein jaayega.',
          '- **50-30-20 Rule Example (₹2,000 par):** ₹1,000 zaroori kharch (Food, Travel, Study), ₹600 wants (Snacks, Outing), aur ₹400 pakki savings!',
          '- **Tip:** MoneyWise ke **Settings** mein apna monthly budget set karne se aapko 80% usage par automatic warning mil jaati hai.',
        ].join('\n');
  }

  return simplified
    ? [
        '**Budgeting** is simply giving every rupee a job before you spend it.',
        '- **Quick Example:** Out of ₹1,000 pocket money, plan ₹500 for needs (food/travel), ₹300 for wants (treats/fun), and set aside ₹200 for savings right away.',
        '- **Why it helps:** You avoid running short at month-end and steadily fund your goals.',
      ].join('\n')
    : [
        '**Budgeting** is creating a simple spending and saving plan before your money is spent, so your essentials, fun, and savings stay balanced.',
        '- **50-30-20 Rule Example (on ₹2,000):** Aim roughly for **₹1,000 (50%)** on Needs (meals, travel, study), **₹600 (30%)** on Wants (entertainment, outings), and **₹400 (20%)** into Savings.',
        '- **Practical Tip:** Set a monthly limit in MoneyWise **Settings** so you get an early heads-up at 80% usage.',
      ].join('\n');
}

function extractRupeeAmount(text: string): number | null {
  const match = text.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:[.,]\d+)?)/i);
  if (!match) return null;
  const num = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? roundCurrency(num) : null;
}

function findMentionedCategory(
  questionLower: string,
  snapshot: VerifiedCoachSnapshot
) {
  const allCats = new Map<
    string,
    {
      category: string;
      monthAmount: number;
      monthFormatted: string;
      monthShare: number;
      allTimeAmount: number;
      allTimeFormatted: string;
    }
  >();

  for (const item of snapshot.categorySpendingAllTime) {
    allCats.set(item.category.toLowerCase(), {
      category: item.category,
      monthAmount: 0,
      monthFormatted: formatNum(0, snapshot),
      monthShare: 0,
      allTimeAmount: item.amount,
      allTimeFormatted: item.amountFormatted,
    });
  }
  for (const item of snapshot.categorySpendingCurrentMonth) {
    const existing = allCats.get(item.category.toLowerCase());
    if (existing) {
      existing.monthAmount = item.amount;
      existing.monthFormatted = item.amountFormatted;
      existing.monthShare = item.sharePct;
    } else {
      allCats.set(item.category.toLowerCase(), {
        category: item.category,
        monthAmount: item.amount,
        monthFormatted: item.amountFormatted,
        monthShare: item.sharePct,
        allTimeAmount: item.amount,
        allTimeFormatted: item.amountFormatted,
      });
    }
  }

  for (const [key, entry] of allCats.entries()) {
    if (questionLower.includes(key)) {
      return entry;
    }
  }

  const standardCategories = [
    'food',
    'travel',
    'shopping',
    'entertainment',
    'education',
    'health',
    'bills',
    'other',
  ];
  for (const cat of standardCategories) {
    if (new RegExp(`\\b${cat}\\b`, 'i').test(questionLower)) {
      return {
        category: cat.charAt(0).toUpperCase() + cat.slice(1),
        monthAmount: 0,
        monthFormatted: formatNum(0, snapshot),
        monthShare: 0,
        allTimeAmount: 0,
        allTimeFormatted: formatNum(0, snapshot),
      };
    }
  }

  return null;
}

function buildWhatIfReply(
  question: string,
  snapshot: VerifiedCoachSnapshot,
  lang: CoachLanguage,
  history: CoachHistoryTurn[]
): string {
  const extraAmount = extractRupeeAmount(question) ?? 100;
  const lower = question.toLowerCase();
  const isWeekly =
    /\b(week|weekly|hafte|hafta)\b/i.test(lower) ||
    /सप्ताह|हफ्ते/.test(question);
  const isMonthly =
    /\b(month|monthly|mahine|mahina)\b/i.test(lower) ||
    /महीने/.test(question);

  const periodLabel = isWeekly
    ? lang === 'hindi'
      ? 'प्रति सप्ताह'
      : lang === 'hinglish'
        ? 'per week'
        : 'per week'
    : isMonthly
      ? lang === 'hindi'
        ? 'प्रति माह'
        : 'per month'
      : lang === 'hindi'
        ? 'प्रतिदिन'
        : 'per day';

  const monthlyExtra = isWeekly
    ? roundCurrency(extraAmount * 4)
    : isMonthly
      ? extraAmount
      : roundCurrency(extraAmount * 30);
  const dailyExtra = isWeekly
    ? roundCurrency(extraAmount / 7)
    : isMonthly
      ? roundCurrency(extraAmount / 30)
      : extraAmount;

  const activeGoal = snapshot.savingsGoals.find((g) => g.status === 'active');
  const monthlyExtraFmt = formatNum(monthlyExtra, snapshot);
  const extraAmtFmt = formatNum(extraAmount, snapshot);

  const priorMentionedGoal = history.some((h) => /goal/i.test(h.content));

  if (activeGoal) {
    const baseDaily = activeGoal.dailySavingsRequired > 0 ? activeGoal.dailySavingsRequired : 0;
    const estDaysWithExtra =
      dailyExtra > 0 ? Math.max(1, Math.ceil(activeGoal.remainingAmount / (baseDaily + dailyExtra))) : null;

    if (lang === 'hindi') {
      return [
        `**मौजूदा सत्यापित डेटा:** आपका बैलेंस **${snapshot.totals.currentBalanceFormatted}** है और सक्रिय लक्ष्य **${activeGoal.name}** में **${activeGoal.remainingAmountFormatted}** बाकी हैं (जरूरी गति: **${activeGoal.dailySavingsRequiredFormatted}/दिन**)।`,
        `**अनुमानित What-If प्रभाव (+${extraAmtFmt} ${periodLabel}):**`,
        `- इससे लगभग **${monthlyExtraFmt}/माह** अतिरिक्त बचत जुड़ेगी।`,
        estDaysWithExtra
          ? `- अनुमान है कि यह अतिरिक्त बचत आपके लक्ष्य की बाकी राशि को लगभग **${estDaysWithExtra} दिनों** में पूरा करने में मदद करेगी।`
          : '',
        `- सटीक साप्ताहिक सिमुलेशन देखने के लिए **Savings Goals** पेज पर **What-If Savings Simulator** आज़माएं।`,
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (lang === 'hinglish') {
      return [
        `**Verified Current Numbers:** Aapka balance **${snapshot.totals.currentBalanceFormatted}** hai aur active goal **${activeGoal.name}** mein **${activeGoal.remainingAmountFormatted}** baaqi hain (required pace: **${activeGoal.dailySavingsRequiredFormatted}/day**).`,
        `**Hypothetical Estimate (+${extraAmtFmt} ${periodLabel}):**`,
        `- Agar aap ${extraAmtFmt} ${periodLabel} extra bachayein, toh lagbhag **${monthlyExtraFmt}/month** extra savings add hogi.`,
        estDaysWithExtra
          ? `- Is pace par **${activeGoal.name}** ke remaining ${activeGoal.remainingAmountFormatted} lagbhag **${estDaysWithExtra} days** mein cover ho sakte hain.`
          : '',
        `- Exact days-saved preview ke liye **Savings Goals** page par **What-If Savings Simulator** use karein!`,
      ]
        .filter(Boolean)
        .join('\n');
    }
    return [
      `**Verified Current Numbers:** Balance is **${snapshot.totals.currentBalanceFormatted}**, and active goal **${activeGoal.name}** has **${activeGoal.remainingAmountFormatted}** remaining (target pace: **${activeGoal.dailySavingsRequiredFormatted}/day**).`,
      `**Hypothetical Projection (+${extraAmtFmt} ${periodLabel}):**`,
      `- Saving an extra **${extraAmtFmt} ${periodLabel}** adds roughly **${monthlyExtraFmt}/month** in additional savings.`,
      estDaysWithExtra
        ? `- At that combined pace, the remaining **${activeGoal.remainingAmountFormatted}** could be covered in roughly **${estDaysWithExtra} days**.`
        : '',
      `- For interactive day-by-day goal timelines, try the **What-If Savings Simulator** on the **Savings Goals** page.`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  const extraMsg =
    lang === 'hinglish'
      ? `**Verified Balance:** ${snapshot.totals.currentBalanceFormatted} (Available to allocate: ${snapshot.totals.availableToAllocateFormatted}).\n\n**Hypothetical Estimate:** Agar aap **${extraAmtFmt} ${periodLabel}** extra bachayein, toh mahine mein lagbhag **${monthlyExtraFmt}** aur bachat hogi!${
          priorMentionedGoal ? '' : ' **Savings Goals** mein ek goal banakar aap **What-If Savings Simulator** par iska exact asar dekh sakte hain.'
        }`
      : lang === 'hindi'
        ? `**सत्यापित बैलेंस:** ${snapshot.totals.currentBalanceFormatted}।\n\n**अनुमानित What-If प्रभाव:** यदि आप **${extraAmtFmt} ${periodLabel}** अतिरिक्त बचाते हैं, तो महीने में लगभग **${monthlyExtraFmt}** की अतिरिक्त बचत बनेगी।`
        : `**Verified Balance:** ${snapshot.totals.currentBalanceFormatted} (Available to allocate: ${snapshot.totals.availableToAllocateFormatted}).\n\n**Hypothetical Estimate:** Saving an extra **${extraAmtFmt} ${periodLabel}** adds about **${monthlyExtraFmt}/month**. Create a goal in **Savings Goals** to preview exact completion days in the **What-If Savings Simulator**.`;

  return extraMsg;
}

function buildBalanceReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  if (!snapshot.dataFlags.hasTransactions) {
    if (lang === 'hindi') {
      return `अभी आपके MoneyWise लेज़र में कोई लेन-देन दर्ज नहीं है, इसलिए वर्तमान बैलेंस **${snapshot.totals.currentBalanceFormatted}** है। शुरू करने के लिए **+ Add Entry** से अपनी पहली आय या खर्च जोड़ें।`;
    }
    if (lang === 'hinglish') {
      return `Abhi aapke MoneyWise ledger mein koi transaction nahi hai, isliye current balance **${snapshot.totals.currentBalanceFormatted}** hai. Shuru karne ke liye **+ Add Entry** par click karke apni pehli Income ya Expense add karein.`;
    }
    return `You have no transactions logged yet, so your current balance is **${snapshot.totals.currentBalanceFormatted}**. Click **+ Add Entry** to record your first income or expense.`;
  }

  const overAllocNote =
    snapshot.totals.overAllocatedAmount > 0
      ? lang === 'hindi'
        ? `\n- ध्यान दें: गोल्स में **${snapshot.totals.overAllocatedAmountFormatted}** ओवर-एलोकेटेड है।`
        : lang === 'hinglish'
          ? `\n- Note: Goals mein **${snapshot.totals.overAllocatedAmountFormatted}** over-allocated hai.`
          : `\n- Note: Your goals are currently over-allocated by **${snapshot.totals.overAllocatedAmountFormatted}**.`
      : '';

  if (lang === 'hindi') {
    return [
      `- आपका वर्तमान बैलेंस **${snapshot.totals.currentBalanceFormatted}** है (कुल ${snapshot.totals.transactionCount} लेन-देन)।`,
      `- कुल आय: **${snapshot.totals.totalIncomeFormatted}** · कुल खर्च: **${snapshot.totals.totalExpensesFormatted}**।`,
      `- गोल्स में आवंटित: **${snapshot.totals.totalAllocatedSavingsFormatted}** · आवंटन के लिए उपलब्ध: **${snapshot.totals.availableToAllocateFormatted}**।${overAllocNote}`,
    ].join('\n');
  }
  if (lang === 'hinglish') {
    return [
      `- Aapka current balance **${snapshot.totals.currentBalanceFormatted}** hai (${snapshot.totals.transactionCount} transactions ke base par).`,
      `- Total Income: **${snapshot.totals.totalIncomeFormatted}** · Total Expenses: **${snapshot.totals.totalExpensesFormatted}**.`,
      `- Goals mein allocated: **${snapshot.totals.totalAllocatedSavingsFormatted}** · Available to Allocate: **${snapshot.totals.availableToAllocateFormatted}**.${overAllocNote}`,
    ].join('\n');
  }
  return [
    `- **Current Balance:** ${snapshot.totals.currentBalanceFormatted} (across ${snapshot.totals.transactionCount} transactions).`,
    `- **Total Income:** ${snapshot.totals.totalIncomeFormatted} · **Total Expenses:** ${snapshot.totals.totalExpensesFormatted}.`,
    `- **Allocated to Goals:** ${snapshot.totals.totalAllocatedSavingsFormatted} · **Available to Allocate:** ${snapshot.totals.availableToAllocateFormatted}.${overAllocNote}`,
  ].join('\n');
}

function buildIncomeReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  if (!snapshot.dataFlags.hasIncome) {
    if (lang === 'hindi') {
      return `अभी तक कोई आय (Money In) दर्ज नहीं हुई है (कुल आय: **${snapshot.totals.totalIncomeFormatted}**)। पॉकेट मनी या आय जोड़ने के लिए **+ Add Entry -> Income** का उपयोग करें।`;
    }
    if (lang === 'hinglish') {
      return `Abhi tak koi Money In (income) entry record nahi hui hai (Total Income: **${snapshot.totals.totalIncomeFormatted}**). Pocket money ya stipend add karne ke liye **+ Add Entry -> Income** use karein.`;
    }
    return `No income (Money In) has been recorded yet (**Total Income:** ${snapshot.totals.totalIncomeFormatted}). Click **+ Add Entry** and select **Income** to log your pocket money or earnings.`;
  }

  if (lang === 'hindi') {
    return [
      `- **कुल आय (All-Time):** ${snapshot.totals.totalIncomeFormatted}`,
      `- **${snapshot.currentMonth.monthLabel} की आय:** ${snapshot.currentMonth.incomeFormatted}`,
      `- **वर्तमान शेष बैलेंस:** ${snapshot.totals.currentBalanceFormatted} (बचत दर: ${snapshot.currentMonth.savingsRatePct}%)`,
    ].join('\n');
  }
  if (lang === 'hinglish') {
    return [
      `- **Total Income (All-Time):** ${snapshot.totals.totalIncomeFormatted}`,
      `- **${snapshot.currentMonth.monthLabel} Income:** ${snapshot.currentMonth.incomeFormatted}`,
      `- **Current Balance:** ${snapshot.totals.currentBalanceFormatted} (Is mahine ki savings rate: ${snapshot.currentMonth.savingsRatePct}%)`,
    ].join('\n');
  }
  return [
    `- **Total Income (All-Time):** ${snapshot.totals.totalIncomeFormatted}`,
    `- **${snapshot.currentMonth.monthLabel} Income:** ${snapshot.currentMonth.incomeFormatted}`,
    `- **Current Balance:** ${snapshot.totals.currentBalanceFormatted} (${snapshot.currentMonth.monthLabel} savings rate: ${snapshot.currentMonth.savingsRatePct}%)`,
  ].join('\n');
}

function buildTotalExpensesReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  const topCat = snapshot.categorySpendingAllTime[0];
  const topCatLine = topCat
    ? lang === 'hindi'
      ? `\n- सबसे बड़ा खर्च कैटेगरी (कुल): **${topCat.category}** (${topCat.amountFormatted}, ${topCat.sharePct}%)`
      : lang === 'hinglish'
        ? `\n- Sabse zyada kharch category (overall): **${topCat.category}** (${topCat.amountFormatted}, ${topCat.sharePct}%)`
        : `\n- Top all-time category: **${topCat.category}** (${topCat.amountFormatted}, ${topCat.sharePct}%)`
    : '';

  if (lang === 'hindi') {
    return `- **कुल खर्च (All-Time):** ${snapshot.totals.totalExpensesFormatted}\n- **${snapshot.currentMonth.monthLabel} का खर्च:** ${snapshot.currentMonth.expensesFormatted}\n- **वर्तमान बैलेंस:** ${snapshot.totals.currentBalanceFormatted}${topCatLine}`;
  }
  if (lang === 'hinglish') {
    return `- **Total Expenses (All-Time):** ${snapshot.totals.totalExpensesFormatted}\n- **${snapshot.currentMonth.monthLabel} Expenses:** ${snapshot.currentMonth.expensesFormatted}\n- **Current Balance:** ${snapshot.totals.currentBalanceFormatted}${topCatLine}`;
  }
  return `- **Total Expenses (All-Time):** ${snapshot.totals.totalExpensesFormatted}\n- **${snapshot.currentMonth.monthLabel} Expenses:** ${snapshot.currentMonth.expensesFormatted}\n- **Current Balance:** ${snapshot.totals.currentBalanceFormatted}${topCatLine}`;
}

function buildMonthlyAndComparisonReply(
  question: string,
  snapshot: VerifiedCoachSnapshot,
  lang: CoachLanguage
): string {
  const lower = question.toLowerCase();
  const asksWeekly = /\b(week|weekly|hafte|hafta)\b/i.test(lower) || /सप्ताह|हफ्ते/.test(question);
  const asksComparison =
    /\b(compare|comparison|last\s+month|previous\s+month|pichhle\s+mahine|pichle\s+mahine)\b/i.test(
      lower
    ) || /तुलना|पिछले\s+महीने/.test(question);

  if (asksWeekly) {
    const deltaText =
      snapshot.weekly.expenseDeltaPct !== null
        ? `${snapshot.weekly.expenseDeltaAmountFormatted} (${snapshot.weekly.expenseDeltaPct > 0 ? '+' : ''}${snapshot.weekly.expenseDeltaPct}% vs last week)`
        : `${snapshot.weekly.expenseDeltaAmountFormatted} vs last week`;
    return lang === 'hindi'
      ? `- **इस सप्ताह का खर्च:** ${snapshot.weekly.thisWeekExpensesFormatted} (पिछला सप्ताह: ${snapshot.weekly.lastWeekExpensesFormatted})\n- **बदलाव:** ${deltaText}${
          snapshot.weekly.topCategory ? `\n- **शीर्ष कैटेगरी:** ${snapshot.weekly.topCategory}` : ''
        }`
      : lang === 'hinglish'
        ? `- **Is hafte ka kharch:** ${snapshot.weekly.thisWeekExpensesFormatted} (Pichhla hafta: ${snapshot.weekly.lastWeekExpensesFormatted})\n- **Change:** ${deltaText}${
            snapshot.weekly.topCategory ? `\n- **Top category:** ${snapshot.weekly.topCategory}` : ''
          }`
        : `- **This Week Spending:** ${snapshot.weekly.thisWeekExpensesFormatted} (Last week: ${snapshot.weekly.lastWeekExpensesFormatted})\n- **Weekly Change:** ${deltaText}${
            snapshot.weekly.topCategory ? `\n- **Top Weekly Category:** ${snapshot.weekly.topCategory}` : ''
          }`;
  }

  const topCat = snapshot.categorySpendingCurrentMonth[0];
  const compDelta = snapshot.previousMonth.expenseDeltaAmount;
  const pctStr =
    snapshot.previousMonth.expenseDeltaPct !== null
      ? ` (${compDelta >= 0 ? '+' : ''}${snapshot.previousMonth.expenseDeltaPct}%)`
      : '';

  if (asksComparison) {
    if (!snapshot.dataFlags.hasPreviousMonthExpenses && snapshot.previousMonth.income === 0) {
      return lang === 'hindi'
        ? `इस महीने (${snapshot.currentMonth.monthLabel}) आपका खर्च **${snapshot.currentMonth.expensesFormatted}** है। पिछले महीने (${snapshot.previousMonth.monthLabel}) का कोई खर्च दर्ज नहीं है, इसलिए तुलना अभी उपलब्ध नहीं है।`
        : lang === 'hinglish'
          ? `Is mahine (${snapshot.currentMonth.monthLabel}) aapka kharch **${snapshot.currentMonth.expensesFormatted}** hai. Pichhle mahine (${snapshot.previousMonth.monthLabel}) koi kharch record nahi hai, isliye month-over-month comparison abhi available nahi hai.`
          : `In **${snapshot.currentMonth.monthLabel}**, you spent **${snapshot.currentMonth.expensesFormatted}**. There are no recorded expenses for **${snapshot.previousMonth.monthLabel}**, so a month-over-month comparison is not available yet.`;
    }

    const catChange = snapshot.previousMonth.topCategoryChanges[0];
    const catChangeLine = catChange
      ? lang === 'hindi'
        ? `\n- **सबसे बड़ा कैटेगरी बदलाव:** **${catChange.category}** (${catChange.previousAmountFormatted} → ${catChange.currentAmountFormatted}, अंतर: ${catChange.deltaAmountFormatted})`
        : lang === 'hinglish'
          ? `\n- **Biggest category shift:** **${catChange.category}** (${catChange.previousAmountFormatted} → ${catChange.currentAmountFormatted}, diff: ${catChange.deltaAmountFormatted})`
          : `\n- **Biggest Category Shift:** **${catChange.category}** (${catChange.previousAmountFormatted} → ${catChange.currentAmountFormatted}, change: ${catChange.deltaAmountFormatted})`
      : '';

    if (lang === 'hindi') {
      return `- **${snapshot.currentMonth.monthLabel} खर्च:** ${snapshot.currentMonth.expensesFormatted} (आय: ${snapshot.currentMonth.incomeFormatted})\n- **${snapshot.previousMonth.monthLabel} खर्च:** ${snapshot.previousMonth.expensesFormatted} (आय: ${snapshot.previousMonth.incomeFormatted})\n- **अंतर:** ${snapshot.previousMonth.expenseDeltaAmountFormatted}${pctStr}${catChangeLine}`;
    }
    if (lang === 'hinglish') {
      return `- **${snapshot.currentMonth.monthLabel}:** Kharch **${snapshot.currentMonth.expensesFormatted}** (Income: ${snapshot.currentMonth.incomeFormatted})\n- **${snapshot.previousMonth.monthLabel}:** Kharch **${snapshot.previousMonth.expensesFormatted}** (Income: ${snapshot.previousMonth.incomeFormatted})\n- **Difference:** ${snapshot.previousMonth.expenseDeltaAmountFormatted}${pctStr}${catChangeLine}`;
    }
    return `- **${snapshot.currentMonth.monthLabel}:** Spent **${snapshot.currentMonth.expensesFormatted}** (Income: ${snapshot.currentMonth.incomeFormatted})\n- **${snapshot.previousMonth.monthLabel}:** Spent **${snapshot.previousMonth.expensesFormatted}** (Income: ${snapshot.previousMonth.incomeFormatted})\n- **Month-over-Month Change:** ${snapshot.previousMonth.expenseDeltaAmountFormatted}${pctStr}${catChangeLine}`;
  }

  const budgetNote =
    snapshot.budget.status === 'unset'
      ? lang === 'hindi'
        ? 'मासिक बजट अभी सेट नहीं है।'
        : lang === 'hinglish'
          ? 'Monthly budget abhi set nahi hai.'
          : 'Monthly budget is not set yet.'
      : snapshot.budget.remainingBudget < 0
        ? lang === 'hindi'
          ? `बजट **${snapshot.budget.remainingBudgetFormatted}** से अधिक हो गया है (${snapshot.budget.utilizationPct}% उपयोग)।`
          : lang === 'hinglish'
            ? `Budget limit se exceed ho gaya (**${snapshot.budget.remainingBudgetFormatted}** remaining, ${snapshot.budget.utilizationPct}% used).`
            : `Budget exceeded (**${snapshot.budget.remainingBudgetFormatted}** remaining of ${snapshot.budget.monthlyBudgetFormatted}, ${snapshot.budget.utilizationPct}% used).`
        : lang === 'hindi'
          ? `शेष बजट **${snapshot.budget.remainingBudgetFormatted}** (${snapshot.budget.utilizationPct}% उपयोग)।`
          : lang === 'hinglish'
            ? `Remaining budget **${snapshot.budget.remainingBudgetFormatted}** (${snapshot.budget.utilizationPct}% used).`
            : `Remaining budget: **${snapshot.budget.remainingBudgetFormatted}** of ${snapshot.budget.monthlyBudgetFormatted} (${snapshot.budget.utilizationPct}% used).`;

  if (lang === 'hindi') {
    return [
      `- **${snapshot.currentMonth.monthLabel} में कुल खर्च:** ${snapshot.currentMonth.expensesFormatted} (आय: ${snapshot.currentMonth.incomeFormatted}, नेट: ${snapshot.currentMonth.netFormatted})`,
      topCat
        ? `- **शीर्ष खर्च कैटेगरी:** ${topCat.category} (${topCat.amountFormatted}, ${topCat.sharePct}%)`
        : '',
      `- **बजट स्थिति:** ${budgetNote}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (lang === 'hinglish') {
    return [
      `- **${snapshot.currentMonth.monthLabel} ka total kharch:** ${snapshot.currentMonth.expensesFormatted} (Income: ${snapshot.currentMonth.incomeFormatted}, Net: ${snapshot.currentMonth.netFormatted})`,
      topCat
        ? `- **Top spending category:** ${topCat.category} (${topCat.amountFormatted}, ${topCat.sharePct}%)`
        : '',
      `- **Budget:** ${budgetNote}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `- **${snapshot.currentMonth.monthLabel} Spending:** ${snapshot.currentMonth.expensesFormatted} (Income: ${snapshot.currentMonth.incomeFormatted}, Net: ${snapshot.currentMonth.netFormatted})`,
    topCat
      ? `- **Top Category This Month:** ${topCat.category} (${topCat.amountFormatted}, ${topCat.sharePct}%)`
      : '',
    `- **Budget Status:** ${budgetNote}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildCategoryBreakdownReply(
  question: string,
  snapshot: VerifiedCoachSnapshot,
  lang: CoachLanguage
): string {
  const specific = findMentionedCategory(question.toLowerCase(), snapshot);
  if (specific) {
    if (lang === 'hindi') {
      return `- **${specific.category}** पर इस महीने (${snapshot.currentMonth.monthLabel}) खर्च: **${specific.monthFormatted}** (${specific.monthShare}% हिस्सा)।\n- अब तक कुल खर्च: **${specific.allTimeFormatted}**।`;
    }
    if (lang === 'hinglish') {
      return `- **${specific.category}** par is mahine (${snapshot.currentMonth.monthLabel}) kharch: **${specific.monthFormatted}** (${specific.monthShare}% share).\n- Ab tak total kharch: **${specific.allTimeFormatted}**.`;
    }
    return `- **${specific.category}** spending in ${snapshot.currentMonth.monthLabel}: **${specific.monthFormatted}** (${specific.monthShare}% of monthly spend).\n- All-time total for ${specific.category}: **${specific.allTimeFormatted}**.`;
  }

  const list =
    snapshot.categorySpendingCurrentMonth.length > 0
      ? snapshot.categorySpendingCurrentMonth
      : snapshot.categorySpendingAllTime;
  const scopeLabel =
    snapshot.categorySpendingCurrentMonth.length > 0
      ? snapshot.currentMonth.monthLabel
      : lang === 'hindi'
        ? 'कुल इतिहास'
        : lang === 'hinglish'
          ? 'All-time'
          : 'All-Time';

  if (list.length === 0) {
    if (lang === 'hindi') {
      return 'अभी तक कोई खर्च दर्ज नहीं हुआ है, इसलिए कैटेगरी ब्रेकडाउन खाली है। खर्च जोड़ने पर मैं तुरंत विश्लेषण दिखा दूंगा।';
    }
    if (lang === 'hinglish') {
      return 'Abhi tak koi expense record nahi hua hai, isliye category breakdown empty hai. Kharch add karte hi main top categories dikha dunga.';
    }
    return 'No expenses have been recorded yet, so there is no category breakdown to show. Log an expense via **+ Add Entry** to see your top spending categories.';
  }

  const top = list[0];
  const lines = list
    .slice(0, 5)
    .map((c, idx) => `${idx + 1}. **${c.category}:** ${c.amountFormatted} (${c.sharePct}%)`);

  if (lang === 'hindi') {
    return [
      `**${scopeLabel} कैटेगरी-वार खर्च:**`,
      ...lines,
      `सबसे बड़ा खर्च **${top.category}** (${top.amountFormatted}) में है — यहीं 10–15% कटौती करने से सबसे तेज़ बचत हो सकती है।`,
    ].join('\n');
  }
  if (lang === 'hinglish') {
    return [
      `**${scopeLabel} Category Breakdown:**`,
      ...lines,
      `Aapka sabse bada kharch **${top.category}** (${top.amountFormatted}, ${top.sharePct}%) mein hai — yahan thoda control karke aap aasani se zyada save kar sakte hain.`,
    ].join('\n');
  }
  return [
    `**Category Breakdown (${scopeLabel}):**`,
    ...lines,
    `**${top.category}** is your largest category at **${top.amountFormatted}** (${top.sharePct}%). Trimming 10–15% here gives the fastest monthly savings boost.`,
  ].join('\n');
}

function buildBudgetReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  const b = snapshot.budget;
  if (b.status === 'unset') {
    if (lang === 'hindi') {
      return `आपका मासिक बजट अभी सेट नहीं है। **${snapshot.currentMonth.monthLabel}** में अब तक आपने **${b.currentMonthSpentFormatted}** खर्च किए हैं। बजट सेट करने के लिए **Settings** पेज खोलें।`;
    }
    if (lang === 'hinglish') {
      return `Aapka monthly budget abhi set nahi hai. **${snapshot.currentMonth.monthLabel}** mein ab tak **${b.currentMonthSpentFormatted}** kharch hue hain. **Settings** mein jakar monthly budget set karein!`;
    }
    return `Your monthly budget is not set yet. So far in **${snapshot.currentMonth.monthLabel}**, you have spent **${b.currentMonthSpentFormatted}**. Open **Settings** to set a monthly budget limit.`;
  }

  const statusTextEn =
    b.status === 'exceeded'
      ? `Exceeded by **${b.remainingBudgetFormatted}** (${b.utilizationPct}% used).`
      : b.status === 'warning'
        ? `Caution — **${b.utilizationPct}%** used, with **${b.remainingBudgetFormatted}** remaining.`
        : `On track — **${b.utilizationPct}%** used, with **${b.remainingBudgetFormatted}** remaining.`;

  if (lang === 'hindi') {
    const statusHi =
      b.status === 'exceeded'
        ? `आपका बजट सीमा से बाहर चला गया है (**${b.remainingBudgetFormatted}** शेष, ${b.utilizationPct}% उपयोग)।`
        : b.status === 'warning'
          ? `सावधान: आपने बजट का **${b.utilizationPct}%** उपयोग कर लिया है, अब **${b.remainingBudgetFormatted}** शेष हैं।`
          : `बढ़िया! आप बजट के अंदर हैं — **${b.utilizationPct}%** उपयोग और **${b.remainingBudgetFormatted}** शेष।`;
    return `- **मासिक बजट (${snapshot.currentMonth.monthLabel}):** ${b.monthlyBudgetFormatted}\n- **खर्च:** ${b.currentMonthSpentFormatted}\n- **स्थिति:** ${statusHi}`;
  }

  if (lang === 'hinglish') {
    const statusHinglish =
      b.status === 'exceeded'
        ? `Aap budget limit cross kar chuke hain (**${b.remainingBudgetFormatted}** remaining, ${b.utilizationPct}% used).`
        : b.status === 'warning'
          ? `Warning: **${b.utilizationPct}%** budget use ho chuka hai, sirf **${b.remainingBudgetFormatted}** bacha hai.`
          : `Badhiya! Aap budget follow kar rahe hain — **${b.utilizationPct}%** used aur **${b.remainingBudgetFormatted}** bacha hai.`;
    return `- **Monthly Budget (${snapshot.currentMonth.monthLabel}):** ${b.monthlyBudgetFormatted}\n- **Spent so far:** ${b.currentMonthSpentFormatted}\n- **Status:** ${statusHinglish}`;
  }

  return `- **Monthly Budget (${snapshot.currentMonth.monthLabel}):** ${b.monthlyBudgetFormatted}\n- **Spent so far:** ${b.currentMonthSpentFormatted}\n- **Status:** ${statusTextEn}`;
}

function buildGoalsProgressReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  if (!snapshot.dataFlags.hasGoals || snapshot.savingsGoals.length === 0) {
    if (lang === 'hindi') {
      return `अभी कोई सेविंग्स गोल नहीं बनाया गया है। आवंटन के लिए उपलब्ध बैलेंस: **${snapshot.totals.availableToAllocateFormatted}**। नया लक्ष्य जोड़ने के लिए **Savings Goals -> New Savings Goal** पर जाएं।`;
    }
    if (lang === 'hinglish') {
      return `Abhi koi savings goal set nahi hai. Aapke paas allocate karne ke liye **${snapshot.totals.availableToAllocateFormatted}** available hai. **Savings Goals -> New Savings Goal** par jakar apna pehla goal banayein.`;
    }
    return `You have not created any savings goals yet. You have **${snapshot.totals.availableToAllocateFormatted}** available to allocate — open **Savings Goals -> New Savings Goal** to start one.`;
  }

  const goalLines = snapshot.savingsGoals.map((g) => {
    if (g.status === 'completed') {
      return `- **${g.name}:** ${g.allocatedAmountFormatted} / ${g.targetAmountFormatted} (**100% Completed** 🎉)`;
    }
    if (g.status === 'overdue') {
      return `- **${g.name}:** ${g.allocatedAmountFormatted} / ${g.targetAmountFormatted} (${g.percentCompleted}%) · **${g.remainingAmountFormatted}** left · Overdue (${g.targetDateFormatted})`;
    }
    return `- **${g.name}:** ${g.allocatedAmountFormatted} / ${g.targetAmountFormatted} (${g.percentCompleted}%) · **${g.remainingAmountFormatted}** left · Needs **${g.dailySavingsRequiredFormatted}/day** by ${g.targetDateFormatted}`;
  });

  if (lang === 'hindi') {
    return [
      `**आपके सेविंग्स गोल्स की प्रगति:**`,
      ...goalLines,
      `- कुल आवंटित बचत: **${snapshot.totals.totalAllocatedSavingsFormatted}** · आवंटन हेतु उपलब्ध: **${snapshot.totals.availableToAllocateFormatted}**`,
    ].join('\n');
  }
  if (lang === 'hinglish') {
    return [
      `**Aapke Savings Goals ki Progress:**`,
      ...goalLines,
      `- Total Allocated: **${snapshot.totals.totalAllocatedSavingsFormatted}** · Available to Allocate: **${snapshot.totals.availableToAllocateFormatted}**`,
    ].join('\n');
  }
  return [
    `**Your Savings Goals Progress:**`,
    ...goalLines,
    `- **Total Allocated:** ${snapshot.totals.totalAllocatedSavingsFormatted} · **Available to Allocate:** ${snapshot.totals.availableToAllocateFormatted}`,
  ].join('\n');
}

function buildDailySavingsReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  const activeGoals = snapshot.savingsGoals.filter((g) => g.status === 'active');
  if (activeGoals.length === 0) {
    const completedCount = snapshot.totals.completedGoalsCount;
    if (lang === 'hindi') {
      return completedCount > 0
        ? `आपके सभी सक्रिय लक्ष्य पूरे हो चुके हैं! आवंटन हेतु उपलब्ध बैलेंस **${snapshot.totals.availableToAllocateFormatted}** है।`
        : `अभी कोई सक्रिय सेविंग्स गोल नहीं है, इसलिए दैनिक बचत लक्ष्य तय नहीं है। **Savings Goals** में एक लक्ष्य जोड़ें।`;
    }
    if (lang === 'hinglish') {
      return completedCount > 0
        ? `Aapke active goals complete ho chuke hain! Available to allocate balance **${snapshot.totals.availableToAllocateFormatted}** hai.`
        : `Abhi koi active savings goal nahi hai, isliye daily target calculate nahi hua hai. **Savings Goals** mein ek goal add karein.`;
    }
    return completedCount > 0
      ? `All of your goals are completed! You currently have **${snapshot.totals.availableToAllocateFormatted}** available to allocate.`
      : `You have no active savings goals right now, so there is no daily target yet. Create one under **Savings Goals** to see your exact daily savings requirement.`;
  }

  const combinedDaily = roundCurrency(
    activeGoals.reduce((sum, g) => sum + g.dailySavingsRequired, 0)
  );
  const combinedFormatted = formatNum(combinedDaily, snapshot);
  const goalBreakdown = activeGoals.map(
    (g) =>
      `- **${g.name}:** **${g.dailySavingsRequiredFormatted}/day** (${g.remainingAmountFormatted} left over ${g.daysRemaining} days)`
  );

  if (lang === 'hindi') {
    return [
      `आपके सक्रिय गोल्स के लिए कुल दैनिक बचत लक्ष्य **${combinedFormatted}/दिन** है:`,
      ...goalBreakdown,
      `- आवंटन के लिए उपलब्ध बैलेंस: **${snapshot.totals.availableToAllocateFormatted}**।`,
    ].join('\n');
  }
  if (lang === 'hinglish') {
    return [
      `Aapke active goals time par poore karne ke liye combined daily target **${combinedFormatted}/day** hai:`,
      ...goalBreakdown,
      `- Available to allocate balance: **${snapshot.totals.availableToAllocateFormatted}**.`,
    ].join('\n');
  }
  return [
    `To hit all active goals on time, your combined daily savings target is **${combinedFormatted}/day**:`,
    ...goalBreakdown,
    `- You also have **${snapshot.totals.availableToAllocateFormatted}** ready to allocate right now.`,
  ].join('\n');
}

function buildSavingsSuggestionsReply(snapshot: VerifiedCoachSnapshot, lang: CoachLanguage): string {
  const topCat = snapshot.categorySpendingCurrentMonth[0] ?? snapshot.categorySpendingAllTime[0];
  const activeGoal = snapshot.savingsGoals.find((g) => g.status === 'active');
  const tips: string[] = [];

  if (snapshot.totals.availableToAllocate > 0 && activeGoal) {
    tips.push(
      lang === 'hindi'
        ? `आपके पास **${snapshot.totals.availableToAllocateFormatted}** बिना आवंटित बैलेंस है — इसमें से कुछ हिस्सा **${activeGoal.name}** में डालें।`
        : lang === 'hinglish'
          ? `Aapke paas **${snapshot.totals.availableToAllocateFormatted}** unallocated balance hai — iska ek hissa turant **${activeGoal.name}** mein allocate karein.`
          : `You have **${snapshot.totals.availableToAllocateFormatted}** available to allocate — moving part of it into **${activeGoal.name}** accelerates your progress right away.`
    );
  }

  if (topCat) {
    const cut15 = formatNum(roundCurrency(topCat.amount * 0.15), snapshot);
    tips.push(
      lang === 'hindi'
        ? `सबसे ज्यादा खर्च **${topCat.category}** (${topCat.amountFormatted}) पर है। केवल 15% कम करने से लगभग **${cut15}** बच सकते हैं।`
        : lang === 'hinglish'
          ? `Sabse bada kharch **${topCat.category}** (${topCat.amountFormatted}) par ho raha hai. Sirf 15% kam karne se lagbhag **${cut15}** bach sakte hain.`
          : `Your top category is **${topCat.category}** (${topCat.amountFormatted}). Cutting just 15% saves around **${cut15}**.`
    );
  }

  if (snapshot.budget.status === 'exceeded') {
    tips.push(
      lang === 'hindi'
        ? `इस महीने आपका बजट **${snapshot.budget.remainingBudgetFormatted}** पार कर गया है — अगले कुछ दिन नो-स्पेंड डेज़ रखें (मौजूदा स्ट्रीक: ${snapshot.streak.currentStreak} दिन)।`
        : lang === 'hinglish'
          ? `Is mahine budget exceed hua hai (**${snapshot.budget.remainingBudgetFormatted}** remaining). Kuch no-spend days plan karein (current streak: ${snapshot.streak.currentStreak} days).`
          : `Your monthly budget is currently over by **${snapshot.budget.remainingBudgetFormatted}** — try adding 2–3 no-spend days this week (current streak: ${snapshot.streak.currentStreak} days).`
    );
  } else if (snapshot.budget.status === 'unset') {
    tips.push(
      lang === 'hindi'
        ? `**Settings** में मासिक बजट सेट करें ताकि ओवरस्पेंडिंग से पहले 80% पर अलर्ट मिल जाए।`
        : lang === 'hinglish'
          ? `**Settings** mein monthly budget set karein taaki 80% spend par timely alert mil sake.`
          : `Set a monthly budget limit in **Settings** to catch overspending early at 80%.`
    );
  }

  if (activeGoal) {
    tips.push(
      lang === 'hindi'
        ? `**${activeGoal.name}** के लिए रोज़ाना **${activeGoal.dailySavingsRequiredFormatted}** का लक्ष्य रखें और **What-If Savings Simulator** में साप्ताहिक बूस्ट देखें।`
        : lang === 'hinglish'
          ? `**${activeGoal.name}** ke liye roz **${activeGoal.dailySavingsRequiredFormatted}** save karne ka target rakhein aur **What-If Savings Simulator** par extra boost test karein.`
          : `Aim for **${activeGoal.dailySavingsRequiredFormatted}/day** toward **${activeGoal.name}**, and test a weekly boost in the **What-If Savings Simulator**.`
    );
  } else if (snapshot.localRecommendations[0]) {
    tips.push(snapshot.localRecommendations[0].actionHint);
  }

  const header =
    lang === 'hindi'
      ? `**आपके सत्यापित लेज़र के आधार पर व्यावहारिक बचत सुझाव** (बैलेंस: ${snapshot.totals.currentBalanceFormatted}, इस माह खर्च: ${snapshot.currentMonth.expensesFormatted}):`
      : lang === 'hinglish'
        ? `**Aapke verified ledger ke hisaab se practical saving plan** (Balance: ${snapshot.totals.currentBalanceFormatted}, Is mahine kharch: ${snapshot.currentMonth.expensesFormatted}):`
        : `**Personalized Savings Plan** (Balance: ${snapshot.totals.currentBalanceFormatted} · ${snapshot.currentMonth.monthLabel} Spend: ${snapshot.currentMonth.expensesFormatted}):`;

  return [header, ...tips.slice(0, 4).map((t) => `- ${t}`)].join('\n');
}

function handleRepeatOrSimplify(
  snapshot: VerifiedCoachSnapshot,
  lang: CoachLanguage,
  history: CoachHistoryTurn[]
): string {
  const prevUser = [...history].reverse().find((h) => h.role === 'user')?.content ?? '';
  const prevAssistant = [...history].reverse().find((h) => h.role === 'assistant')?.content ?? '';
  const combinedPrior = `${prevUser} ${prevAssistant}`.toLowerCase();

  if (!combinedPrior.trim()) {
    return buildUnclearReply(lang);
  }

  if (/\b(compound\s+interest|budgeting|budget\s+kya|emergency\s+fund|saving\s+vs\s+investing|inflation)\b/i.test(combinedPrior) && !combinedPrior.includes('₹')) {
    return buildEducationReply(combinedPrior, lang, true);
  }
  if (/compound\s+interest|चक्रवृद्धि/.test(combinedPrior)) {
    return buildEducationReply('compound interest', lang, true);
  }
  if (/emergency\s+fund|आपातकालीन/.test(combinedPrior)) {
    return buildEducationReply('emergency fund', lang, true);
  }
  if (/saving\s+vs\.?\s+investing|बचत\s+बनाम\s+निवेश/.test(combinedPrior)) {
    return buildEducationReply('saving vs investing', lang, true);
  }
  if (/budgeting|50-30-20|बजटिंग/.test(combinedPrior) && !/remaining\s+budget|spent\s+so\s+far|खर्च/.test(combinedPrior)) {
    return buildEducationReply('budgeting', lang, true);
  }

  // Personal finance prior turn -> re-route with original user intent in target language!
  if (prevUser) {
    return buildPersonalFinanceReply(prevUser, snapshot, lang, []);
  }
  return buildBalanceReply(snapshot, lang);
}

function buildPersonalFinanceReply(
  question: string,
  snapshot: VerifiedCoachSnapshot,
  lang: CoachLanguage,
  history: CoachHistoryTurn[]
): string {
  const lower = question.toLowerCase();

  // 1. Hypothetical what-if follow-ups ("Aur agar main ₹100 extra bachau?", "What if I save ₹500/week?")
  if (
    (/\b(aur\s+agar|what\s+if|if\s+i\s+save|extra\s+bachau|extra\s+save)\b/i.test(lower) ||
      /और\s*अगर|अतिरिक्त\s*बचा/.test(question)) &&
    extractRupeeAmount(question) !== null
  ) {
    return buildWhatIfReply(question, snapshot, lang, history);
  }

  // 2. Short contextual follow-ups ("Kaise?", "How?", "Why?", "More details")
  if (
    history.length > 0 &&
    /^(kaise|kese|how|why|kyun|kyu|more\s+details|detail\s+mein|aur\s+batao|aur\??)[\s!?.]*$/i.test(
      question.trim()
    )
  ) {
    return buildSavingsSuggestionsReply(snapshot, lang);
  }

  // 3. Specific category mentioned ("How much did I spend on Food?", "What about Travel?")
  const mentionedCat = findMentionedCategory(lower, snapshot);
  if (mentionedCat) {
    return buildCategoryBreakdownReply(question, snapshot, lang);
  }

  // 4. Month comparison or weekly spending
  if (
    /\b(compare|comparison|last\s+month|previous\s+month|pichhle\s+mahine|pichle\s+mahine|this\s+week|is\s+hafte)\b/i.test(
      lower
    ) ||
    /तुलना|पिछले\s+महीने|सप्ताह|हफ्ते/.test(question)
  ) {
    return buildMonthlyAndComparisonReply(question, snapshot, lang);
  }

  // 5. Daily savings target
  if (
    /\b(daily|per\s+day|every\s+day|roz|har\s+din|daily\s+target)\b/i.test(lower) ||
    /रोज़|रोज|प्रतिदिन/.test(question)
  ) {
    return buildDailySavingsReply(snapshot, lang);
  }

  // 6. Savings goals progress / affordability
  if (/\b(goal|goals|afford|target|allocated)\b/i.test(lower) || /लक्ष्य|गोल्स/.test(question)) {
    return buildGoalsProgressReply(snapshot, lang);
  }

  // 7. Category breakdown / reduce / where spending most
  if (
    /\b(where|most|top\s+category|category|categories|reduce|cut|sabse\s+zyada|kaha\s+ja\s+raha)\b/i.test(
      lower
    ) ||
    /कहाँ|कैटेगरी|कम\s*कर/.test(question)
  ) {
    return buildCategoryBreakdownReply(question, snapshot, lang);
  }

  // 8. Budget usage
  if (/\b(budget|budjet)\b/i.test(lower) || /बजट/.test(question)) {
    return buildBudgetReply(snapshot, lang);
  }

  // 9. Total Income
  if (
    /\b(income|salary|pocket\s+money|money\s+in|earned|earning)\b/i.test(lower) ||
    /आय|कमाई|पॉकेट\s*मनी/.test(question)
  ) {
    return buildIncomeReply(snapshot, lang);
  }

  // 10. Current balance / money left
  if (
    /\b(balance|balence|left|kitne\s+paise|mere\s+paas|available)\b/i.test(lower) ||
    /बैलेंस|मेरे\s*पास|कितने\s*पैसे|बचे/.test(question)
  ) {
    return buildBalanceReply(snapshot, lang);
  }

  // 11. Monthly vs total expenses
  if (
    /\b(this\s+month|is\s+mahine|monthly)\b/i.test(lower) ||
    /इस\s*महीने/.test(question)
  ) {
    return buildMonthlyAndComparisonReply(question, snapshot, lang);
  }

  if (
    /\b(total\s+expense|total\s+expenses|total\s+spend|total\s+spent|total\s+kharch|all-?time\s+spend)\b/i.test(
      lower
    ) ||
    /कुल\s*खर्च/.test(question)
  ) {
    return buildTotalExpensesReply(snapshot, lang);
  }

  if (/\b(spend|spent|spending|expense|expenses|kharch|kharcha)\b/i.test(lower) || /खर्च/.test(question)) {
    return buildMonthlyAndComparisonReply(question, snapshot, lang);
  }

  // 12. Savings suggestions & plans
  if (
    /\b(save|saving|savings|bachat|bachau|bachane|plan|tips|advice|streak)\b/i.test(lower) ||
    /बचत|बचा/.test(question)
  ) {
    return buildSavingsSuggestionsReply(snapshot, lang);
  }

  return buildBalanceReply(snapshot, lang);
}

export function buildLocalCoachFallback(
  question: string,
  snapshot: VerifiedCoachSnapshot,
  history: CoachHistoryTurn[] = []
): string {
  const analysis = analyzeCoachQuery(question, history);

  let reply: string;

  if (analysis.isGreeting) {
    reply = buildGreetingReply(analysis.language);
  } else if (analysis.isCapabilitiesQuery) {
    reply = buildCapabilitiesReply(analysis.language);
  } else if (analysis.isRepeatOrSimplifyRequest) {
    reply = handleRepeatOrSimplify(snapshot, analysis.language, history);
  } else if (analysis.isUnclear) {
    reply = buildUnclearReply(analysis.language);
  } else if (analysis.category === 'app_help') {
    reply = buildAppHelpReply(question, analysis.language);
  } else if (analysis.category === 'financial_education') {
    reply = buildEducationReply(question, analysis.language, false);
  } else if (analysis.category === 'personal_finance') {
    reply = buildPersonalFinanceReply(question, snapshot, analysis.language, history);
  } else {
    // Out-of-scope general questions receive an honest, exact fallback message
    reply = LOCAL_COACH_UNSUPPORTED_REPLY;
  }

  return validateCoachResponse(reply);
}
