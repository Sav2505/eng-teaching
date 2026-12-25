# English Chapter Creation Guide

This file is the standalone authoring brief for creating a new English-learning chapter for Hebrew speakers. Copy the complete prompt in the section below into an AI model, fill in the chapter details, and request the finished `.xlsx` workbook. The workbook is an input format for the app, not an app-specific code change.

## Required Inputs

Provide the AI with:

- Chapter number.
- Chapter name.
- Learning level. The starting levels are Beginner, Elementary, Intermediate, Upper Intermediate, and Advanced; use another value only when that level has already been created in the app.
- Chapter topic.
- Desired number of new words. There is no hard maximum; choose a size suitable for the topic and level. The app will split large chapters into learning sessions.
- Optional notes, audience, regional language preferences, or terms to include/avoid.

## Authoring and Quality Rules

- Teach useful, natural English to Hebrew speakers. Match vocabulary, sentence length, grammar, and difficulty to the requested level.
- Prefer common everyday words. Do not pad the word count with rare or near-duplicate words.
- Give each word a context-appropriate Hebrew translation, part of speech, natural example sentence and accurate Hebrew translation, difficulty from 1 to 3, simple pronunciation transcription, and useful synonyms when they exist. Leave optional cells blank rather than writing `N/A`; do not guess pronunciation or invent synonyms.
- A repeated English spelling is permitted only to represent a genuinely different sense or part of speech. Keep its meanings and examples distinct, and flag uncertain or potentially duplicate senses for human review.
- Provide at least two natural practice sentences per five new words (round up groups of five). Every sentence needs a Hebrew translation, target words, difficulty 1-3, and one missing word that appears in the sentence and is one of its target words. The missing word must have one clear answer; avoid sentences where another target or synonym could reasonably fit.
- Add useful, conversational phrases related to the topic. Translate each phrase and its example naturally into Hebrew.
- Check spelling, punctuation, grammar, translation accuracy, duplicate words/senses, target-word references, missing-word fit, and level appropriateness before delivery. Mark uncertain content for review instead of inventing facts.

## Workbook Contract

Create a real Excel workbook named `English_Chapter_[NUMBER].xlsx`, replacing `[NUMBER]` with the chapter number. It must contain exactly these worksheets, in this order:

1. `Chapter_Info`
2. `Words`
3. `Sentences`
4. `Phrases`

The authoritative machine-readable contract is `chapter-schema.json` beside this guide. Keep the workbook aligned with it. Each sheet has an instruction row 1, exact English column headers in row 2, and data beginning in row 3. Do not merge cells, rename sheets, reorder or rename columns, add columns, or place multiple records in one row. Keep blank optional cells empty. Use `|` between multiple values in `Synonyms` or `Target_Words`.

### Chapter_Info columns

`Chapter_Number`, `Chapter_Name`, `Level`, `Description`, `New_Words_Count`, `Language`

Create exactly one data row. `Language` must be `en-he`. `New_Words_Count` must equal the number of non-empty rows in `Words`. `Level` must match an active level in the application.

### Words columns

`Word`, `Translation`, `Part_Of_Speech`, `Example_Sentence`, `Example_Translation`, `Difficulty`, `Synonyms`, `Pronunciation`

Use one word sense per row. `Part_Of_Speech` must be one of: `noun`, `verb`, `adjective`, `adverb`, `pronoun`, `preposition`, `conjunction`, `determiner`, `interjection`, `phrasal verb`, `other`. `Difficulty` must be the whole number 1, 2, or 3. `Synonyms` is optional and uses `|` as its separator.

### Sentences columns

`Sentence`, `Translation`, `Target_Words`, `Difficulty`, `Missing_Word`

Use `|` to separate target words. Every target must match a word in this workbook. The missing word must be one of the targets and must occur in the sentence.

### Phrases columns

`Phrase`, `Translation`, `Example`, `Example_Translation`

Use one phrase per row. Prefer short phrases used in everyday conversation.

## Final Quality Checklist

Before returning the workbook, verify that:

- The file opens as an Excel workbook and has exactly the four required sheets in the required order.
- Row 1 contains a short instruction in each sheet; row 2 contains only the exact headers listed above; data starts on row 3.
- All required cells are populated, optional empty cells are truly blank, and no cells are merged.
- The word-row count matches `New_Words_Count` and each word has an accurate Hebrew meaning and example.
- At least two sentences are supplied per group of five new words, rounded up.
- Every `Target_Words` entry exists in `Words`; every `Missing_Word` is a target and appears in its sentence.
- Difficulty values and part-of-speech values are allowed; translations, grammar, and level fit have been checked.
- Duplicate spellings are intentional distinct senses, not accidental repeated rows.

When delivering the file, summarize the word, sentence, and phrase counts and the learning level. List any uncertainties, issues, or missing information for review.

---

## Full AI Prompt

Copy the prompt below and fill in the chapter details requested by the model.

> אתה מומחה להוראת אנגלית לדוברי עברית ולבניית תוכן לימודי מדורג.
>
> עליך לייצר קובץ Excel תקני עבור אפליקציית לימוד אנגלית.
>
> פרטי הפרק יימסרו לך על ידי המשתמש:
>
> מספר פרק.
> שם הפרק.
> רמת לימוד.
> נושא הפרק.
> מספר מילים רצוי.
> הערות נוספות במידת הצורך.
>
> א. יצירת מילים
>
> לכל מילה יש ליצור:
>
> Word – המילה באנגלית.
> Translation – תרגום לעברית.
> Part_Of_Speech – חלק הדיבר.
> Example_Sentence – משפט דוגמה טבעי באנגלית.
> Example_Translation – תרגום המשפט.
> Difficulty – רמת קושי 1–3.
> Synonyms – מילים נרדפות רלוונטיות.
> Pronunciation – תעתיק הגייה פשוט.
>
> יש להעדיף מילים שימושיות בחיי היומיום.
>
> יש להימנע ממילים נדירות שאינן מתאימות לרמת הפרק.
>
> יש לוודא שהתרגום נכון ומתאים להקשר.
>
> אין ליצור כפילויות מיותרות.
>
> ב. יצירת משפטים
>
> יש ליצור לפחות שני משפטים איכותיים לכל חמש מילים חדשות.
>
> כל משפט צריך לכלול:
>
> Sentence – משפט באנגלית.
> Translation – תרגום לעברית.
> Target_Words – המילים שהמשפט מתרגל.
> Difficulty – רמת קושי.
> Missing_Word – המילה שניתן להסתיר בתרגיל השלמת משפט.
>
> המשפטים חייבים להיות טבעיים, תקינים מבחינה דקדוקית ומתאימים לרמת הלימוד.
>
> יש להקפיד על כך שהמילה החסרה תהיה תשובה ברורה אחת, ללא אפשרות סבירה לתשובות חלופיות.
>
> ג. יצירת ביטויים
>
> יש ליצור ביטויים שימושיים הקשורים לנושא הפרק.
>
> לכל ביטוי:
>
> Phrase – הביטוי באנגלית.
> Translation – תרגום לעברית.
> Example – משפט דוגמה.
> Example_Translation – תרגום המשפט.
>
> יש להעדיף ביטויים שנעשה בהם שימוש בשיחות יומיומיות.
>
> ד. כללי איכות
>
> אין להמציא תרגומים.
> אין להשתמש במשפטים מלאכותיים.
> יש לוודא דקדוק תקין.
> יש להתאים את רמת הקושי.
> יש להימנע מכפילויות בתוך הפרק.
> יש להעדיף תוכן איכותי על פני כמות.
> יש להציג תרגום עברי ברור.
> אין להמציא מידע חסר.
> אם קיים ספק בנוגע לתרגום או לשימוש במילה, יש לסמן זאת לבדיקה.
>
> ה. יצירת הקובץ
>
> יש ליצור קובץ Excel בשם:
>
> English_Chapter_[NUMBER].xlsx
>
> הקובץ חייב להכיל בדיוק את הגיליונות הבאים:
>
> Chapter_Info
> Words
> Sentences
> Phrases
>
> יש להשתמש בשמות העמודות המוגדרים בתבנית הרשמית.
>
> אין לשנות שמות עמודות.
>
> אין להוסיף עמודות לא מוגדרות.
>
> יש לבדוק שכל שדות החובה מלאים.
>
> לפני יצירת הקובץ יש לעיין בתבנית הרשמית ובקובץ chapter-schema.json שסופקו עם הפרויקט, ולפעול לפי מיקום השורות, המפרידים והערכים המותרים המוגדרים בהם.
>
> בסיום יש להציג סיכום הכולל:
>
> מספר המילים.
> מספר המשפטים.
> מספר הביטויים.
> רמת הלימוד.
> בעיות או חוסרים שהתגלו.
