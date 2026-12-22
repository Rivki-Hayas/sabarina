# Sabarina

פרומפט: האתר של SABARINA, קוסמטיקה פרא רפואית

בנה אפליקציית ווב בעברית מלאה (RTL) עבור "סברינה, קוסמטיקה פרא רפואית": אתר תדמית, קטלוג מוצרים, קביעת תורים ואזור ניהול. רוב הגולשות מגיעות מהטלפון, לכן תכנן קודם למובייל (360px ומעלה). המטרה המרכזית: לקבוע תור בפחות מדקה.

קבצים מצורפים: לוגו PNG שקוף, לוגו מפורק (סמל הצבר ושם המותג בנפרד), רקע שיש, מדריך צבעים ופונטים, כרטיס הוראות אחרי לייזר, ועיצוב טפט הקיר של הקליניקה. השתמש בקבצים המקוריים. אין לצייר את הלוגו מחדש, לעוות אותו או לשנות את צבעו.

1. כיוון עיצובי

האתר צריך להרגיש כמו הקליניקה עצמה: שיש בהיר, זהב, הרבה אוויר, שקט ודיוק. יוקרתי וחם, ולא "תבנית ספא" כללית.

Tokens (משתני CSS בקובץ אחד, בלי ערכי צבע בתוך רכיבים)
Token	ערך	שימוש
--gold	#B3852C	קישוטים, אייקונים, קווים, כותרות גדולות
--gold-deep	#876326	כפתורים (טקסט לבן), קישורים, טקסט זהב קטן
--gold-gradient	linear-gradient(45deg, #876326, #B3852C)	כפתור ראשי, עיגולי טיפולים, פס כותרת
--cream	#FFF2DA	משטחים רכים, בחירה פעילה
--white	#FFFFFF	רקע וכרטיסים
--ink	#3A2E1F	טקסט גוף
--error	#A3362B	שגיאות
--success	#3F6B45	אישורים
נגישות: #B3852C על לבן אינו מספיק לטקסט קטן (יחס 3.3:1). לטקסט קטן ולכפתורים השתמש ב-#876326.
בגרדיאנט, טקסט לבן יושב רק על החלק הכהה או בגודל גדול ומודגש.
טיפוגרפיה
פונט המותג: Fb Absoluti Heb (Light, Medium, ExtraBold). הוא בתשלום. הגדר --font-main עם @font-face מוכן לקבצים, ועד לרכישת רישיון Web השתמש ב-Assistant מ-Google Fonts.
שם המותג והסלוגן מופיעים רק כקובץ הלוגו, לא כטקסט מוקלד.
היררכיה: כותרות ExtraBold, כותרות משנה Light גדול, גוף 17px לפחות, גובה שורה 1.6.
שפה חזותית
מוטיב החתימה: עיגולי זהב עם סמל הצבר ושם הטיפול מתחתם, מסודרים בזיגזג (גבוה, נמוך), בדיוק כמו בטפט הקיר. בדסקטופ שורה אחת מדורגת, במובייל שתי עמודות מדורגות. לחיצה על עיגול פותחת את הטיפול ומאפשרת לקבוע אותו.
רקע שיש: המר ל-WebP (עד 150KB למובייל). השתמש בו בראש הדף, במסך אישור התור ובפוטר. מאחורי טקסט ארוך וטפסים שים משטח לבן.
מסגרת זהב דקה עם לוגו קטן שקוטע את הקו התחתון, כמו בכרטיס הוראות הלייזר. רק לתוכן חשוב: אישור תור והנחיות טיפול.
הלוגו תמיד בזהב על רקע לבן או בהיר.
"בס״ד" קטן בפינה העליונה, כמו בחומרי המותג.
תנועה מעטה: כניסה עדינה אחת של העיגולים, ומעברים של 150 עד 250ms בתגובה לפעולה. כבד prefers-reduced-motion.
ללא תמונות סטוק של אנשים. היכן שחסרה תמונה, השתמש בשיש ובסמל הצבר.
2. מבנה האתר

ניווט: בדסקטופ תפריט עליון. במובייל סרגל תחתון: בית, טיפולים, קביעת תור (בולט), מוצרים, החשבון שלי. כפתור צף לוואטסאפ שאינו מסתיר תוכן.

דף הבית:

פתיח: לוגו על שיש, משפט קצר אחד, כפתור "קביעת תור" וכפתור משני "לצפייה בטיפולים". הכפתור נראה בלי גלילה.
עיגולי הטיפולים.
על הקליניקה.
הנחיות לפני ואחרי לייזר.
שאלות נפוצות (אקורדיון).
שעות פתיחה (מהטבלה working_hours), טלפון, וואטסאפ, כתובת וניווט.

תוכן: אל תמציא מחירים, המלצות לקוחות, הסמכות, הבטחות רפואיות, כתובת או טלפון. פרטים חסרים מרוכזים בקובץ הגדרות אחד עם סימון ברור להשלמה.

הטיפולים: לייזר VECTUS רפואי (פנים וגוף), טיפולי פנים, מזותרפיה, טיפולי פלזמה, מיקרובליידינג, עיצוב גבות וריסים, שעוות, אפילציה, הסרת שומות ונקודות חן.

הוראות לייזר (להציג כלשונן):

יש להגיע לטיפול לאחר גילוח האזורים בגוף, מלבד הפנים והעורף.
להתקלח במים נעימים, פושרים עד קרים, ב-24 השעות שלאחר הטיפול.
לא לעשות פעילות גופנית מאומצת במשך 48 שעות.
לא להיחשף לשמש, כגון שיזוף, ים או בריכה, במשך 48 שעות.
למרוח קרם הגנה ומסנן קרינה.

קטלוג מוצרים: סינון קטגוריות בצ'יפים, שתי עמודות במובייל, תמונה ביחס קבוע, שם ומחיר. לחיצה פותחת פרטים וכפתור "לרכישה בוואטסאפ" עם הודעה מוכנה הכוללת את שם המוצר.

3. קביעת תור

שלושה שלבים עם מחוון התקדמות, כפתור חזרה ששומר את הבחירות, וסיכום קבוע בתחתית (טיפול, משך, מחיר, מועד).

טיפול: כרטיסים גדולים עם שם, משך ומחיר. הגעה מעיגול טיפול מדלגת לשלב 2.
מועד: רצועת ימים נגללת (60 יום קדימה) ולוח חודשי לפי הצורך. ימים סגורים מעומעמים. הצע את "התור הפנוי הקרוב". השעות מקובצות לבוקר, צהריים ואחר הצהריים.
פרטים: שם, טלפון (מקלדת מספרים, אימות מספר ישראלי) והערות. מילוי אוטומטי ללקוחה מחוברת.

חישוב שעות: לפי working_hours, בקפיצות של 15 דקות, כך שזמן ההתחלה ועוד משך הטיפול אינו חורג מ-end_time. סנן חפיפות מול get_busy_slots, ואל תציג שעות שעברו. כל החישובים לפי Asia/Jerusalem, כולל מעבר שעון קיץ, ללא תלות באזור הזמן של המכשיר.

שמירה: דרך book_appointment בלבד. בשגיאה 23P01 הצג "השעה נתפסה הרגע. בחרי שעה אחרת", רענן את השעות והשאר את הפרטים שמולאו. מנע לחיצה כפולה.

אישור: מסגרת זהב עם פרטי התור, "הוספה ליומן" (קובץ ics), ניווט, וואטסאפ, ובטיפול לייזר גם ההנחיות.

4. משתמשות
אורחת: גולשת וקובעת תור ללא הרשמה.
לקוחה מחוברת (אופציונלי): מילוי אוטומטי, "התורים שלי" (קרובים וקודמים) וקביעה חוזרת.
מנהלת: אזור /admin מוגן. ההרשאה נקבעת לפי טבלת admins, לא לפי עצם ההתחברות.
5. אזור ניהול

מסך פתיחה "היום": התורים לפי שעה, הבא בתור מודגש, וכפתורי חיוג ווואטסאפ.

תורים: תצוגת יום, שבוע ורשימה. קרובים וקודמים, סינון לפי תאריך, טיפול וסטטוס, חיפוש לפי שם או טלפון. ביטול (status ל-'cancelled') עם חלון אישור. הוספת תור ידנית לתור שנקבע בטלפון.
טיפולים: הוספה, עריכה, מחיר, משך, הפעלה והשבתה.
מוצרים: הוספה, עריכה, העלאת תמונה (עם כיווץ אוטומטי) והפעלה והשבתה.
זמינות: שעות שבועיות במתגים, חסימת שעות, יום או טווח ימי חופש, ומחיקת חסימות. אם חסימה חופפת לתורים קיימים, הצג אזהרה עם רשימתם.
6. Supabase

ספק קובץ migration אחד, מלא וניתן להרצה.

טבלאות

בכל הטבלאות id uuid primary key default gen_random_uuid(), ובכל מקום שמופיע created_at: timestamptz not null default now().

services: name text not null; description text; duration_minutes integer not null check > 0; price numeric(10,2) not null check >= 0; is_active boolean not null default true; created_at.
working_hours: day_of_week integer not null unique check 0 עד 6 (0 = ראשון); start_time, end_time time not null; is_working boolean not null default true; check end_time > start_time. ברירת מחדל: א'-ה' 09:00-18:00, ו' 09:00-13:00, שבת is_working = false (עם שעות תקינות כלשהן).
blocked_times: start_datetime, end_datetime timestamptz not null; reason text; created_at; check end > start.
appointments: service_id uuid not null references services(id) on delete restrict; user_id uuid null references auth.users(id) on delete set null; customer_name, customer_phone text not null; customer_notes text; start_time, end_time timestamptz not null; status text not null default 'confirmed' check in ('confirmed','cancelled'); created_at; check end > start. הוסף create extension if not exists btree_gist ואילוץ EXCLUDE USING gist (tstzrange(start_time, end_time, '[)') WITH &&) WHERE (status <> 'cancelled').
products: name text not null; description text; price numeric(10,2) not null check >= 0; category text; image_url text; is_active boolean not null default true; created_at.
admins: user_id uuid primary key references auth.users(id). ללא אפשרות כתיבה מהאפליקציה.

הזן את תשעת הטיפולים עם is_active = false, מחיר 0 ומשך 30, כדי שהמנהלת תעדכן ותפעיל. כל עוד אין טיפול פעיל, הצג בדף הבית את השמות בלבד ובמקום קביעה אונליין כפתור וואטסאפ.

פונקציות (כולן security definer עם search_path קבוע)
is_admin(): בודקת אם auth.uid() נמצא ב-admins.
get_busy_slots(target_date date): מחזירה slot_start, slot_end מתוך תורים שאינם מבוטלים ומתוך blocked_times שחופפים ליום לפי Asia/Jerusalem, ללא פרטי לקוחות. EXECUTE ל-anon ול-authenticated.
book_appointment(service_id, start_time, name, phone, notes): בודקת שהטיפול פעיל, שהמועד עתידי ובטווח 60 יום, בתוך שעות הפעילות, על קפיצה של 15 דקות ולא בזמן חסום. מחשבת end_time בשרת, קובעת status = 'confirmed' ו-user_id מ-auth.uid(), ומחזירה את פרטי האישור. EXECUTE ל-anon ול-authenticated.
אבטחה (RLS מופעל על כל הטבלאות)
anon ו-authenticated: קריאה של services פעילים, products פעילים ו-working_hours.
אין INSERT ישיר ל-appointments מהציבור, רק דרך book_appointment.
לקוחה מחוברת: קריאה של התורים שבהם user_id = auth.uid() בלבד.
מנהלת (is_admin()): גישה מלאה ל-appointments, blocked_times, services, products ו-working_hours, כולל רשומות לא פעילות.
Storage: bucket ‏product-images בקריאה ציבורית, כתיבה למנהלת בלבד.
הגדר הגנה מהצפת תורים (למשל עד 3 תורים עתידיים לאותו טלפון).
7. איכות
תקן נגישות WCAG 2.1 AA: ניווט מקלדת, פוקוס נראה, תוויות לשדות, אזורי מגע 44px לפחות, והצהרת נגישות.
RTL עם מאפיינים לוגיים (margin-inline וכו'). טלפונים, שעות ומחירים (₪) מוצגים בכיוון תקין.
מצבי טעינה (skeleton), ריק ושגיאה בכל מסך, עם הסבר מה לעשות.
פנייה בלשון נקבה, קצרה וחמה.
מהירות: תמונות מותאמות, טעינה עצלה, ואזור הניהול נטען בנפרד.
עמוד פרטיות קצר, משום שנאספים שם וטלפון.
8. סדר עבודה

בנה בשלבים, ובסוף כל שלב בדוק שהוא עובד לפני שתמשיך:

Tokens, רכיבי בסיס ודף הבית.
מסד נתונים, פונקציות ו-RLS.
קביעת תור.
אזור ניהול.
קטלוג וחשבון לקוחה.

בדיקות חובה: שתי הזמנות במקביל לאותה שעה; לקוחה מחוברת אינה רואה תורים של אחרות ואינה נכנסת לניהול; אורחת אינה יכולה לקרוא appointments; המסכים תקינים ברוחב 360px.

בסיום הסבר איך מחברים את Supabase ואיך מוסיפים את המנהלת הראשונה לטבלת admins.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://sabarina.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/396b65b0-7c21-417c-898b-2f261f16982b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
