# سفيان قرآن — Sofian Quran

مونوريبو لموقع فيديوهات قرآنية: استوديو في المتصفح، محرك رسم مشترك، وصفحة تعريف.

## الملفات في الريبو

| الملف | إيه هو |
| --- | --- |
| `dist.zip` | ناتج البناء الجاهز للنشر — ده اللي GitHub Pages بيفكّه وينشره |
| `source-studio.zip` | السورس الكامل (apps + packages + scripts) عند نفس الكوميت |
| `.github/workflows/pages.yml` | بيفك dist.zip وينشر على Pages |

اللينك الحي: https://sofianamr92.github.io/sofian-quran/
صفحة التعريف: https://sofianamr92.github.io/sofian-quran/landing/

## المساحات

| المساحة | إيه هي |
| --- | --- |
| `apps/studio` | استوديو التحرير (Vite + React + Tailwind من npm) |
| `apps/studio/public/landing` | صفحة التعريف — HTML ثابت بيتنشر مع الاستوديو على `/landing/` |
| `packages/renderer` | محرك الرسم: نفس الدالة بترسم المعاينة والفيديو المصدَّر |
| `packages/ui` | توكنز الهوية (ألوان وخطوط) |

## التشغيل

```bash
npm install
npm run dev --prefix apps/studio   # الاستوديو
npm run build --prefix apps/studio # يطلع apps/studio/dist
```

## التصدير

WebCodecs + mediabunny: كل إطار يترسم على كانفس منفصل ويتكوّد H.264، والصوت يتقص على
مدة الفيديو بالظبط ويتكوّد AAC لو المتصفح بيدعمه، وإلا Opus جوه نفس ملف MP4.

## المزايا الحالية

- تحليل صوت في المتصفح: مدة، بداية ونهاية الكلام، نسبة الصمت، تقسيم المشاهد على الوقفات.
- تصدير 9:16 و16:9 و1:1، من 720p لحد 4K، 24/30/60 فريم، وتصدير الثلاثة مرة واحدة.
- 18 قالب جاهز (سور وأذكار وأدعية) بثيمات وخلفيات وخطوط وانتقالات مختلفة.
- 12 شكل للصورة، 8 خلفيات، 6 ثيمات، 3 خطوط عربية، 6 انتقالات، تحريك الصورة جوّه الإطار.
- لوحة ألوان كاملة: 7 ألوان بـRGB picker (خلفية، عنوان السورة، أرقام الآيات، اسم القارئ،
  السطر العلوي، شريط التقدم، الناقل) بتتحفظ في المشروع وبتظهر في التصدير.
- مكتبة مشاريع في المتصفح (IndexedDB) + حفظ/فتح ملف JSON + رابط مشروع.
- قراءة التلاوة بالـAI: نداء على Cloudflare Worker شايل مفتاح Gemini
  (`https://sofian-quran-ai.sofianamr92.workers.dev/v1beta/models/<model>:generateContent`)،
  وخانة مفتاح يدوي كاحتياطي في المتصفح. أول 45 ثانية من التلاوة بتتبعت كـWAV 16kHz.

## اختبار التصدير من غير ما تفتح المتصفح

```bash
cd apps/studio && npx vite build
python3 -m http.server 8099 --directory dist &
node scripts/export-test.mjs "http://127.0.0.1:8099/index.html?secs=10" /tmp/out.mp4 9333 portrait
ffprobe -v error -show_entries stream=codec_name,width,height -of default=noprint_wrappers=1 /tmp/out.mp4
```

`scripts/export-test.mjs` بيشتغل على أي لينك، وبارامترات QA: `?res=&fps=&q=&secs=&aspect=&shape=&theme=&bg=&font=&tr=&c=<key>:<hex>,...&v=`.

## القيود المعروفة

- التصدير بيشتغل على جهاز المستخدم، فمفيش تكلفة سيرفر لكل مستخدم.
- AAC مش متاح في Chrome على لينكس، فبيطلع Opus في MP4؛ على ويندوز وأندرويد الأغلب AAC.
- مفيش حسابات على السيرفر ولا مزامنة بين الأجهزة — النقل بيتم بملف المشروع.
