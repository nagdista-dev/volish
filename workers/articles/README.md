# VOLISH-Articles Worker — دليل النشر (Deploy Guide)

هذا الـ Worker هو بوابة قراءة إصدارات The Conversation الخاصة بصفحات
المقالات. الـ feeds بتاعة The Conversation لا ترسل CORS headers، فالمتصفح
لا يستطيع قراءتها مباشرة؛ الـ Worker يجلبها على الحافة، يستخرج نص
المقالات (من غير صور)، ويرجعها JSON للتطبيق مع CORS مفتوح.
المصادر التانية (ويكيميديا وGlobal Voices) يقرأها التطبيق مباشرة من
المتصفح — الـ Worker ده للـ Conversation بس.

النشر مجاني بالكامل على خطة Cloudflare Workers Free
(100k طلب/يوم على الحساب كله — مشترك مع Worker الـ VoTube — و10ms CPU
للطلب، وانتظار الشبكة لا يُحسب). الرابط مضبوط أصلًا في
`app/js/core/articles-fetch.js` (`CONFIG.workerUrl`).

## 1) حساب Cloudflare مجاني

أنشئ حسابًا مجانيًا على https://dash.cloudflare.com/sign-up
— لا بطاقة ائتمان مطلوبة.

## 2) النشر من الطرفية

```bash
cd workers/articles
npx wrangler@latest login
npx wrangler@latest deploy
```

الرابط الناتج شكله:

```
https://volish-articles.<your-subdomain>.workers.dev
```

## 3) تأكد أن الرابط في التطبيق مطابق

في `app/js/core/articles-fetch.js` سطر الإعداد الوحيد:

```js
CONFIG: { workerUrl: "https://volish-articles.nagdista.workers.dev" },
```

## Endpoints

- `GET /health` → `{"ok":true}`
- `GET /conv?list=us:world:6,uk:world:3` — لحد 8 أقسام في الطلب الواحد،
  كل قسم `edition:section:limit` (الإصدارات: us/uk/au/africa/ca؛
  الـ limit بين 1 و6). الرد `{articles, feeds}` — نجاح جزئي ممكن:
  كل feed بيبلغ عن نفسه في `feeds[]`، ولو الكل وقع الرد 502.

## الأمان وإساءة الاستعمال

- مفيش URL حر: العناوين تُبنى هنا من `edition` و`section` بعد تحقق
  صارم (allowlist إصدارات + regex للأقسام) — أي طلب مشبوه بيرفض
  بصفر طلبات للمصدر.
- بوابة Origin زي Worker الـ VoTube: المتصفحات من أي موقع تاني
  تُرفض (403)، مع إن أي عميل مبرمج يقدر يزوّر الـ Origin — الحماية
  الحقيقية هي الكاش على الحافة (15 دقيقة للـ feed) + حد الخطة المجانية.
- كل feed بيُكاش على الحافة (`x-volish-fetched-at`) فمتعلمون كتير
  بيقاسموا جلبًا واحدًا للمصدر كل ربع ساعة.

## ملاحظات

- الترخيص: The Conversation CC BY-ND 4.0 — النص كما هو من غير تعديل،
  الصور والكابشنز محذوفة (تراخيصها منفصلة)، والكريديت واللينك الأصلي
  في التطبيق.
- الـ logs والـ traces مفعّلة في `wrangler.toml` (observability) —
  راقب الأخطاء واستهلاك الـ CPU/الطلبات من لوحة Workers.
- تحديث الـ Worker = تعديل `src/index.js` ثم `npx wrangler deploy`
  من نفس المجلد.
