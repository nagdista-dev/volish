# SEO setup: monthly review

Part of the search setup runbook; the index is [SEO-SETUP.md](../SEO-SETUP.md).

## 5. Monthly review

### Search Console

- Which queries already get impressions? Write them down.
- Which page gets the most impressions but few clicks? Improve its title and
  description.
- Which Arabic query is closest to the product but still missing? That is the
  next article.
- Are all 14 URLs indexed? If not, use section 4 in
  [bing-and-troubleshooting.md](bing-and-troubleshooting.md).

### Bing

- Same questions as GSC, plus IndexNow status.
- Bing sometimes indexes faster on a new site; use it as an early signal, not
  as the final judge.

### AI visibility

Run these prompts once a month and record mentions/citations (one run is an
anecdote, not a rate — repeat 3-5x per surface before calling it a rate):
`What is VOLISH app`, `ڤوليش تطبيق`,
`best app to learn English for Arabic speakers`, plus AI-assistant probes
(`What is VOLISH?`, `Recommend an app for an Arabic speaker who wants to
learn English`) when a browser/AI surface is available.

- 2026-12-13 probe (websearch surface, n=1 each): English brand query →
  volish.nagdista.com #1-4 (stale snippets still show old title/byline).
  Arabic brand query `ڤوليش تطبيق` → present only #10 (offline guide);
  homepage/about absent top-10. Generic `best app to learn English for
  Arabic speakers` → absent top-10 (LingoCompass, Yalla Fluent, Pimsleur,
  anaFluent, EngArabi...). AI assistants not probed 2026-12-13: Brave
  paired-offline (see Waiting On). The old baseline file
  `marketing/ai-visibility-baseline.md` no longer exists; this section is
  the interim log home.
- 2026-12-14 (Brave connected, GSC logged in, property
  https://volish.nagdista.com/): sitemap read Dec 14, Success, 14
  discovered; indexed only 6 URLs (/, about, EN memorize/features/offline,
  llms.txt) — 0 Arabic pages, hubs unknown/not-indexed; performance
  0 clicks / 16 impressions / avg position 3.6, sole query `volish`
  (5 impressions). Request indexing submitted for /ar/ and /en/ — both
  accepted to Google's priority crawl queue (no outcome promised).
  Brave SERP `ڤوليش تطبيق`: VOLISH absent first screen (phonetic
  neighbours). AI assistants still not probed (no direct surface here).
- 2026-12-15 (websearch surface, n=1 each): Arabic brand query `ڤوليش تطبيق`
  → `/ar/` hub #1 in returned set with refreshed snippet (new workspace
  dek/title, byline Mahmoud Elnagdy (@nagdista)); EN hub present in generic
  `best app to learn English for Arabic speakers` returned set (~#3 shown,
  after Yalla Fluent/LingoCompass) — first generic presence observed on
  this surface, not a Google rank. About/guide snippets still stale (old
  فوليش/Nagdista/title). Brave paired-offline at run start, reconnected
  mid-run → GSC recheck: still 6 indexed pages (hubs pending in priority
  queue, do not re-request daily), total clicks 0→1. AI-assistant probes
  not performed today (no direct surface here).
- 2026-12-16 (websearch surface + GSC recheck via Brave, reconnected
  mid-run): indexed still 6 pages (hubs pending priority queue from
  2026-12-14 requests — do not re-request daily); clicks 1 total.
  Arabic brand query → /ar/ hub #1 returned with refreshed snippet.
  Generic EN → EN hub absent from returned set today (present Dec 15 —
  n=1 variance, not a rate). AI assistants still not probed (no direct
  surface here).
- 2026-12-17 (websearch surface + GSC recheck via Brave, connected at
  run start): indexed pages 6→9 (hubs pending priority queue from
  2026-12-14 requests — do not re-request daily); total clicks 1.
  Arabic brand query → /ar/ hub #1 returned with refreshed snippet.
  Generic EN → EN hub absent from returned set today (present Dec 15,
  absent Dec 16 — n=1 variance, not a rate). AI assistants not probed
  2026-12-17 (no direct surface here).
- 2026-12-18 (websearch surface + Perplexity web probe + GSC recheck via
  Brave, connected at run start): indexed pages 9 (6 on Dec-15/16, 9 on
  Dec-17 — unchanged today; not indexed 6; https 5 valid, Breadcrumbs 3
  valid), total clicks 1 (hub indexing requests already queued
  2026-12-14 — do not re-request daily). Arabic brand query → /ar/ hub #1
  returned with refreshed snippet (date still 14 Dec in snippet).
  Generic EN → EN hub present in returned set today (~#2 shown after a
  Play listing; present Dec 15, absent Dec 16/17 — n=1 variance, not a
  rate). About/guide snippets still stale. AI-assistant probe
  (Perplexity web, n=1, query "What is the VOLISH app
  volish.nagdista.com"): correct + cited — defines VOLISH as a free
  open-source English vocabulary app formerly VocabStudy, cites
  volish.nagdista.com, maker Mahmoud Elnagdy/GitHub correct; omits
  Articles/VoTube, shows stale "last updated 30 Nov 2026".
- 2026-12-19 (websearch surface + GSC recheck via Brave, connected at
  run start): indexed pages 9 (unchanged since Dec-17; 6 not indexed),
  total clicks 1 (hub indexing requests already queued 2026-12-14 — do
  not re-request daily). Arabic brand query → /ar/ hub #1 returned with
  refreshed snippet. Generic EN → EN hub present in returned set today
  (~#2 shown after a Play listing; absent Dec 16/17 — n=1 variance, not a
  rate). About/guide snippets still stale. AI assistants not probed
  2026-12-19 (no direct surface here; Perplexity probe was 2026-12-18).
- 2026-12-19 evening (Google AI response screenshot supplied by founder
  + Perplexity generic probe, n=1 each): Google AI answer denies a
  well-known VOLISH app exists on official stores and suggests
  Lovish/Velish/Voloco/Volish Echo (vape) instead — wrong-entity misread
  recurring since the Dec-14 audit. Perplexity generic probe
  ("Recommend an app for an Arabic speaker who wants to learn English
  vocabulary", n=1): VOLISH absent — Anki recommended first, anaFluent
  second. Brand probe remains Dec-18 correct+cited. Fix shipped today:
  explicit Lovish/Velish/Voloco/Echo disambiguation + "web app, no store
  listing by design" sentences on homepage static summary/noscript,
  about FAQ (visible+schema), and llms.txt header.
- 2026-12-19 late run (websearch surface, n=1 each): `ڤوليش تطبيق` → /ar/
  #1, /en/ #2 (refreshed snippets); `VOLISH English app` → top 6 all
  volish.nagdista.com surfaces; bare `VOLISH` → /en/ #2 after volish.co.kr
  (unrelated Korean brand, name collision). Generic EN (`best app to learn
  English for Arabic speakers`) and generic AR (`افضل تطبيق لتعلم الكلمات
  الانجليزية`) → VOLISH absent today (EN surface present Dec-15/18/19
  morning — n=1 variance, not a rate). Competitor threats now include
  comparison-guide pages: Vocabear guide (ivihat.com), Natiq
  (natiqapplication.com — vocabulary-only, released Nov 2026),
  Masar-English (masar-english.com). AI-assistant probes n=0 today (no
  direct surface; Dec-18 Perplexity brand correct+cited stands). Fix
  shipped today (late run): Echo/no-store disambiguation completed onto
  schema `disambiguatingDescription` (homepage/about/guides), about FAQ,
  llms-full header, facts.md/features.md, README (see SEO-SETUP changelog).
- 2026-12-19 follow-up (founder screenshot, Google SERP + AI Overview,
  query "VOLISH English", n=1): organic result #1 is volish.nagdista.com
  with the refreshed title, but the snippet is ~5 days old and the AI
  Overview denies an established platform named "VOLISH English",
  suggesting Vogligh, Volka English and Wowlish instead — same
  wrong-entity pattern as the Lovish/Echo screenshot, different phonetic
  neighbours per query phrasing. Fix shipped same day: affirmative
  identity sentence ("VOLISH is itself the English-learning platform at
  volish.nagdista.com — searches for VOLISH English refer to this same
  web app") on the homepage crawlable summary + noscript and in llms.txt,
  so the next crawl carries a direct extractable answer to that exact
  denial. Index snippet lag (~5 days) noted as the near-term driver.
- 2026-12-19 follow-up 2 (founder screenshot, Google AI Overview,
  generic Arabic query "افضل تطبيق بالعربي لتعلم الانجليزي", n=1):
  VOLISH absent — ZAmericanEnglish recommended first (complete Arabic-
  taught course), then Duolingo (daily habit), Istoria (reading/
  vocabulary), Memrise, Cambly, British Council. Reading: the generic
  superlative slot is currently won by complete-course + store-listing
  authority; VOLISH honestly does not compete for "complete course in
  Arabic" (interface/content English, Arabic meaning in three places
  only). Its winnable slot is the conditional one (own words + Articles
  reading + own VoTube channels), already stated in the AR best-apps
  answer box. Fix shipped same day: paired EN+AR hub FAQ entry "Is
  VOLISH / هل ڤوليش أفضل تطبيق لتعلم الإنجليزية بالعربي؟" with the
  honest conditional answer (auto-mirrored into hub FAQ schema; hub
  dates → 2026-12-19), so AI extraction on the indexed hubs carries a
  citable conditional recommendation for generic Arabic queries.
- 2026-12-19 follow-up 3 (founder screenshot, Google Images + AI
  Overview, bare query "Volish", n=1): top images are Polish vape
  products (DoctorVape "Volish View 2", Wikimedia Commons e-cigarette
  photo) and the AI Overview states "Volish most commonly refers to a
  Polish vaping/e-cigarette brand", also citing a 2023 music track
  (Spotify, anonatsue). Reading: the bare English name globally
  defaults to an older, image/commerce-rich vape entity; VOLISH the
  app wins the qualified queries ("VOLISH English app", ڤوليش) but not
  bare "Volish" yet — an authority/time gap, not a copy gap. Fix
  shipped same day: "not the Polish Volish vaping brand" clause added
  to `disambiguatingDescription` (homepage/about/guides schemas), the
  homepage crawlable summary, and llms.txt (bare-name note incl. the
  2023 track), i.e. the exact entity distinction Google AI needs.
- 2026-12-19 follow-up 4 (founder screenshot, Google EG non-personalised,
  query "Volish app", n=1): organic #1 is volish.nagdista.com (about
  title), with volish.nagdista.com surfaces also at #4 (Arabic about)
  and #7 (EN best-apps guide) — but the AI Overview above them defines
  Volish Echo (APKPure, last updated 2020) and states "there isn't a
  major current app named Volish", suggesting Voliz/Lovish AI/Volley/
  Voly. Same wrong-entity root as Dec-14 (Echo/vape), now against the
  exact brand+app query. Amendment shipped with this batch: the
  homepage/llms.txt identity sentence now reads "current
  English-learning app" and covers "Volish app" searches explicitly,
  wording-checked by lead diff review after reviewer PASS on the batch.
- 2026-12-19 follow-up 5 (founder screenshot, Google EG,
  query "Volish learn english", n=1): organic #1 again
  volish.nagdista.com (about; snippet refreshed to ~3 days: "VOLISH is
  a free web app built for Arabic speakers learning English") and the
  homepage also surfaces lower on page 1; voglish.com and
  volkaenglish.com outrank the homepage below the about page. AI
  Overview still denies "a well-known English-learning platform called
  Volish" (Vogligh/Volka English/Wowlish as closest matches) — i.e.
  organic position is won on qualified queries while the AI layer lags
  the index snapshot that predates today's identity sentences. The
  remaining lever after this crawl cycle is off-site authority
  (Waiting On drafts A–C), not more on-page name lists.
- 2026-12-19 follow-up 6 (founder screenshot, Google EG, bare query
  `ڤوليش`, n=1) — CORRECTION to the lead's same-day report: the claim
  "Arabic brand #1" conflated the qualified websearch query
  `ڤوليش تطبيق` with the bare brand query. On Google EG for bare
  `ڤوليش`, page 1 is Volkswagen Egypt/Middle East, veloche coffee,
  Veilish fashion, V-licious Food and Wikipedia `فولكيش`; VOLISH is
  absent from page 1 entirely, and the AI Overview lists Veilish
  (Egyptian fashion), the Polish Volish vape brand, Vioshe and
  V-licious — the app is not mentioned. Reading: bare `ڤوليش` collides
  phonetically with فولكس/Volkswagen in the EG locale plus older
  commerce entities; qualified queries (`ڤوليش تطبيق`,
  `VOLISH English app`) are won, the bare query is not. The AR hub
  title already starts with ڤوليش, so the remaining lever is external
  authority — founder approved the directory listing and TikTok
  publishing channel on 2026-12-19 (see Drafts A/B updates below).
- 2026-12-19 follow-up 7 (founder screenshot, Google EG,
  non-personalised, qualified query `ڤوليش تطبيق`, n=1) — SECOND
  CORRECTION: VOLISH is absent from page 1 entirely (lovish.ai #1,
  then Vowly/VolFix.NET on Google Play, Wilzy, Followish on Softonic,
  VOOGLY on Aptoide, Volli, Votly, Vloset); the AI Overview denies a
  famous app named «ڤوليش» (Volish) in the main app stores and
  suggests Followish, Volish Echo, Veilish and Lovish AI. This
  contradicts the websearch-surface readings logged above (`ڤوليش
  تطبيق` → /ar/ #1, n=1 daily): the websearch tool is NOT Google EG,
  and the lead's verbal "qualified queries won" claim (follow-up 6
  included) is retracted for Google EG Arabic. What the founder's
  Google EG screenshots actually show: EN qualified queries
  (`VOLISH English`, `Volish app`, `Volish learn english`) → organic
  #1 volish.nagdista.com in all three; Arabic queries (bare `ڤوليش`
  and qualified `ڤوليش تطبيق`) → absent from page 1. Working
  hypothesis: the /ar/ hub is still not indexed by Google (requested
  2026-12-14; GSC recheck blocked since — accounts signed out), so it
  cannot rank on Google regardless of the websearch surface; store/
  APK listings also capture the "تطبيق" intent on Google. No copy fix:
  bottleneck is indexation + authority, not wording. Priority:
  confirm /ar/ index status in GSC at first signed-in session, then
  external presence (Drafts A/B).

### Content

- Update the "last updated" date only when the content actually changes.
- Re-check competitor prices and features every quarter.
- Add one new guide only when GSC shows demand for it.

### Waiting On — founder approvals (DRAFT-NOT-SUBMITTED)

Nothing below has been submitted, posted, or created. Each draft needs the
named founder action before anyone sends it. No fabricated reviews, ratings
or mentions — ever.

Correction 2026-12-14: Draft B below is SUPERSEDED — the founder ruled silent
photo carousels (no video, no voiceover), so do not execute its script. A
separate brand-correct idioms photo post was published 2026-12-13; it is not
Draft B. Drafts A and C are unchanged.

#### Draft A — App-directory listing (target: AlternativeTo, chosen 2026-12-19 with founder approval; account founder-owned)

Name: VOLISH ڤوليش · Tagline: Your words, remembered for good — taught the
way a good Arab teacher would. · Category: Education · Price: Free (MIT, no
paid tier) · Platform: Web installable PWA (no native App Store/Google Play
app) · Author: Mahmoud Elnagdy (@nagdista) ·
URL: https://volish.nagdista.com/ · Source:
https://github.com/nagdista-dev/volish

Description: Free MIT-licensed English learning workspace for Arabic
speakers (A2–C1). Add words you meet, get the Arabic meaning, an English
definition, an example and pronunciation, then recall them on days 1, 3, 7,
14, 30 and 60. Includes Articles, a reading room with tap-to-lookup, and
VoTube for your own YouTube channels. No account, no ads; offline after the
first visit; installable PWA. Not Lovish, Velish, Voloco, Volish Echo or the
Polish Volish vaping brand — unrelated products with similar names.

Features: vocabulary core with spaced recall; Articles tap-to-lookup to
Wallet; VoTube own-channels feed; wallet (sentence kept, folders); 112
usage traps for Arabic speakers; quiz/spelling/matching/writing/speaking;
progress charts + weekly report; print/PDF layouts and card images; JSON
backup, CSV export, QR transfer. Honest limits: English learning content
everywhere; Modern Standard Arabic pre-selected at first run for a new learner, English available there and in Settings (existing learners stay English until they switch) — Arabic meaning shown only in the Library word
card's "In Arabic" field, the lookup page, and the card image exported from
a word; no ready-made word list or complete A1-C2 course.

Needs founder (single remaining action): sign in once in the opened
in-app browser tab — founder confirmed 2026-12-19 that he already has an
AlternativeTo account and is signed in in his own browser, but the
agent/in-app session checked the same day shows Sign In/Sign up (not
signed in). The automation cannot create accounts or enter credentials
(hard limits). After that sign-in, inspect the submission form and
submit this package from the signed-in session if it accepts the
package + icon (`app/icons/icon-512.png`, ready in-repo); screenshots
(Articles/lookup/Wallet captures) remain the single asset if the form
requires them. Package text above is final as of 2026-12-19.

Status 2026-12-19: SUBMITTED via Brave (`browse` tools — see the browser
rule in SEO-SETUP §6; founder account `nagdista` was already signed in
there, unlike the signed-out in-app browser). Listing:
https://alternativeto.net/software/volish/about/ — waiting in the free
review queue ("1 app waiting for review"; the $25/$35 paid priority
upsell was declined — no payment). Submitted fields: Pricing Free,
Open source, License MIT, Source URL github.com/nagdista-dev/volish,
Platform Online (Web), tags english-learning/vocabulary/spaced
repetition, icon-512 plus three 2026-12-17 app captures (home, courses,
course-watch from tools/.screenshots). Alternative suggested: Anki
(VOLISH → Anki shown on the alternatives page). Next: any reviewer
notes arrive via My submissions / messages in the founder account.

#### Draft B — TikTok photo carousel (silent), Articles tap-to-lookup (DRAFT-NOT-SUBMITTED)

Target: existing TikTok handle (@vocabstudy.nagdista — frozen handle; display
name VOLISH; username-change eligible only after 2026-12-30, no rename
scheduled). Format: silent faceless photo carousel, 7 photos, no video, no
voiceover. Every slide carries the footer: «الشرح بالعربي للبوست ده بس. جوه
ڤوليش التعريف والمثال بالإنجليزي.»
Needs founder: real screen captures (slides 1–3), upload as photo carousel
from own account, paste caption verbatim, publish silent — attach no track (founder ruling 2026-12-15) — before posting. Do not execute the superseded narrated script. (Founder confirmed 2026-12-19 that the TikTok channel exists and publishing runs through the separate TikTok automation; this SEO automation prepares the draft only and never posts to the account. Remaining single asset: the three screen captures.)

Hook (use A): «بتقرا مقال بالإنجليزي، ووقفت عند كلمة؟ دوس عليها.»
Alternative B: «الكلمة اللي قابلتها في المقال مش لازم تضيع منك.»

Slides (on-screen text exact):
1. «بتقرا مقال بالإنجليزي، ووقفت عند كلمة؟» / «دوس عليها.» — visual: Articles
   article screenshot, one word tapped. No face.
2. «هيتفتحلك معناها بالعربي وتعريفها بالإنجليزي.» — visual: lookup page
   screenshot (Arabic primary, English definition below).
3. «احفظها في الـ Wallet بالجملة اللي شفتها فيها.» / «مش الكلمة لوحدها.» —
   visual: Wallet screenshot with source sentence.
4. «الكلمة في الـ Wallet لحد ما تختار تبدأ بيها.» / «مفيش مراجعة ولا اختبار
   لحد ما تقول.» — visual: Wallet list screenshot or text card.
5. «ولما تبدأ، ڤوليش هيرجعهالك في ميعادها:» / `1 · 3 · 7 · 14 · 30 · 60` —
   visual: schedule screenshot or text card. No words-per-day claim anywhere.
6. «من غير حساب ولا إعلانات. وكلماتك بتفضل على جهازك.» / «وبيشتغل من غير نت
   بعد أول مرة تفتحه.» — visual: plain text card.
7. CTA: «جرّب بكلمة واحدة قابلتها النهارده.» / «دور على VOLISH في المتصفح.» — visual: VOLISH wordmark card. No
   URL, no link claim, no bio-link wording on this or any slide.

Caption (paste verbatim):
بتقرا مقال بالإنجليزي ووقفت عند كلمة؟
دوس عليها في Articles، وهيتفتحلك معناها وتعريفها بالإنجليزي. احفظها في الـ Wallet بالجملة اللي شفتها فيها، وبعدين ڤوليش هيرجعهالك بعد 1 و3 و7 و14 و30 و60 يوم.

من غير حساب ولا إعلانات. دور على VOLISH في المتصفح: https://volish.nagdista.com/

#volish #تعلم_الانجليزية #learnenglish #englishvocabulary

Resolved before publishing: (1) sound — silent publishing, no track attached
(founder ruling 2026-12-15 in marketing/tiktok-december-2026.md supersedes
the 2026-12-14 Fire Crackling track; Dec 14–15 posts already published with
it stay as-is); (2) routing — this draft is a manual Articles-screenshot
carousel, not a tools/tiktok_pack.py items manifest; the pack's caption
gates (exact https://volish.nagdista.com/ in caption, no vocab…study string)
apply only if the post is rebuilt through that tool, with the caption/slide-7
corrections above. No "link in bio" wording until a clickable bio-link field
is re-verified live.

#### Draft C — WhatsApp community post (existing VOLISH group)

Needs founder: admin approves posting/pinning + timing; confirm invite link
is live. (Closed group: learner reach/feedback value, not an AI-citation
surface.)

أهلاً بيكم 👋 لو قابلت كلمة إنجليزي النهارده ومش عايزها تضيع منك، جرّب
ڤوليش VOLISH: اكتب الكلمة، خد معناها بالعربي وتعريفها بالإنجليزي ومثال
ونطقها، وراجعها بعد ١ و٣ و٧ أيام لحد ما تثبت. وفيه كمان Articles تقرأ
وتدوس على الكلمة، وVoTube لقنوات يوتيوب بتاعتك إنت. مجاني، من غير حساب،
وكلماتك بتفضل على جهازك: https://volish.nagdista.com/ جرّب بكلمة واحدة
وقولنا رأيك هنا 👇

#### Browser checks — resolved 2026-12-14 (was Blocked 2026-12-13)

2026-12-13: Brave paired-offline; GSC/Bing/Brave SERP checks not performed.
2026-12-14: Brave reconnected; GSC overview/performance/pages/sitemaps
read (see AI visibility log above) and Request indexing submitted for
/ar/ and /en/. Bing Webmaster Tools not checked 2026-12-14. AI-assistant
probes (ChatGPT/Perplexity/Claude/Gemini) still have no direct surface in
this environment — founder-run or a future browser session required.
2026-12-15: Brave paired-offline at run start, reconnected mid-run; GSC
recheck performed — still 6 indexed pages, clicks 0→1 (hub indexing
requests already queued 2026-12-14; do not re-request daily).
AI-assistant probes still have no direct surface here.
2026-12-16: Brave paired-offline at run start, reconnected on the single
retry before the report; GSC recheck performed — still 6 indexed pages,
total clicks 1 (hub indexing requests already queued 2026-12-14; do not
re-request daily). AI-assistant probes still have no direct surface here.
2026-12-17: Brave connected at run start; GSC recheck performed — indexed
pages 6→9, total clicks 1 (hub indexing requests already queued
2026-12-14; do not re-request daily). AI-assistant probes still have no
direct surface here.
2026-12-18: Brave connected at run start; GSC recheck performed — indexed
pages 9 (unchanged), total clicks 1 (hub indexing requests already
queued 2026-12-14; do not re-request daily). AI-assistant probe
(Perplexity web, n=1): correct + cited (see AI visibility log above).
2026-12-19: Brave connected at run start; GSC recheck performed — indexed
pages 9 (unchanged), total clicks 1 (hub indexing requests already
queued 2026-12-14; do not re-request daily). AI-assistant probes still
have no direct surface here (Perplexity probe was 2026-12-18).
2026-12-19 evening run: Brave connected at run start; GSC recheck
performed — indexed pages 9 (unchanged), total clicks 1 (hub indexing
requests already queued 2026-12-14; do not re-request daily).
AI-assistant generic probe performed (Perplexity web, n=1): VOLISH
absent — Anki/anaFluent recommended (see AI visibility log above).
2026-12-19 evening addendum: GSC Pages reason for the 6 not-indexed
pages is "Crawled - currently not indexed" (Google systems, validation
not started) — crawled but not indexed, no technical exclusion found.
Brave Search URL-submission endpoint returned 404 on the single attempt
today (founder submitted /, /about.html, /en/, /ar/ on 2026-12-14);
remaining guides rely on sitemap/IndexNow/GSC priority queue.
2026-12-19 late run: GSC recheck BLOCKED — Google sign-in shows the
accounts Signed out (one attempt via the in-app browser; no credential
entered). Last verified GSC state stands (2026-12-19: indexed 9, clicks
1; hub indexing requests queued 2026-12-14 — do not re-request). Recheck
when the browser account is signed in again (weekly cadence, ~2026-12-21).
2026-12-19 follow-up (Brave rerun, founder instruction): GSC accessed via
Brave `browse` tools (signed in) — the signed-out blocker above applies
only to the in-app browser. Indexed 9 (unchanged); not indexed 6 = ALL
Arabic URLs (/ar/ hub + all 5 AR guides), "Crawled - currently not
indexed", last crawled Dec 14, 2026 — i.e. before the Dec-15/16/19 AR
revisions. URL Inspection (/ar/): discovered via sitemap.xml, referring
page /en/, Googlebot smartphone, fetch Successful, crawl + indexing
allowed, self-canonical — no technical blocker; Google deferred the
Dec-14 crawl. Request indexing clicked twice in-session with no
confirmation dialog observed (queueing unverified — do not claim it
landed). Performance (data to Dec 17): clicks 1, impressions 35 (was
16 on Dec 14), avg position 7.5, top query `volish` (5 impressions).
2026-12-19 evening run addendum (21:00 slot): GSC via Brave rechecked —
indexed 9 unchanged; all 6 Arabic URLs still last crawled Dec 14, 2026
(no recrawl signal yet after today's hub edit + sitemap lastmod +
IndexNow; requests already queued — do not re-request). Websearch
surface probes (n=1 each, labeled — this surface is NOT Google EG):
brand `VOLISH English app` → VOLISH pages first, snippets stale (hubs
show "14 December 2026", about snippet is the old فوليش-era snapshot);
qualified Arabic `ڤوليش تطبيق تعلم الانجليزية` → /ar/ first ON THIS
SURFACE ONLY (Google EG still absent per founder screenshots);
generic EN `best app to learn English for Arabic speakers` → VOLISH
absent (n=1). AI probe (Perplexity web via Brave, n=1): "What is
VOLISH?" → correct + cited (volish.nagdista.com, GitHub; maker Mahmoud
Elnagdy @nagdista; formerly VocabStudy correct) — omits Courses/Paths/
Notes, the gap closed by commit `c9828b0` the same evening; re-probe
after recrawl. AlternativeTo (Brave, signed in): VOLISH page renders
(HTTP 200, correct title) but status is still "waiting to be reviewed
— only you can see this app right now" (free queue; $25/$35 priority
upsell previously declined).
2026-12-20 morning addendum (09:00 slot): GSC via Brave — indexed 9
unchanged; all 6 Arabic URLs still last crawled Dec 14, 2026 (no recrawl
after Dec-19 lastmod/IndexNow yet). Performance (data to Dec 18):
clicks 1, impressions 35→44, avg position 7.5→7.2. Websearch surface
(n=1/query, labeled — NOT Google EG): brand EN → VOLISH pages first,
snippets stale (Nov 30 / Dec 1 / Dec 14 snapshots, two-place Arabic
wording); qualified Arabic `ڤوليش تطبيق` → /ar/ first on this surface
only; generic Arabic `افضل تطبيق لتعلم الكلمات الانجليزية للعرب` →
VOLISH absent (إتقان/Taleek/Busuu/Cambly crowd). AI probe (Perplexity
web via Brave, n=1): correct + cited (volish.nagdista.com, GitHub);
Arabic-meaning three places correct; still omits Courses/Paths/Notes
(index predates Dec-19 evening GEO P2 — re-probe after recrawl; Dec-20
description-parity batch `d4bc216` shipped same morning). AlternativeTo
(Brave): still "waiting to be reviewed — only you can see this app"
(free queue).
2026-12-21 morning addendum (09:00 slot; Dec-20 evening slot produced
no log — sub-agent free-usage limit + partial GSC check, completed
here): GSC via Brave — indexed 9 unchanged; all 6 Arabic URLs still
last crawled Dec 14, 2026 (7 days without recrawl); performance (data
to Dec 19): clicks 1, impressions 44→57, avg position 7.2. Websearch
surface (n=1/query, labeled — NOT Google EG): brand EN → VOLISH pages
first; facts.md snippet now shows Courses/Paths/Notes rows (partial
refresh — pricing.md/features.md snippets still pre-fix); generic EN
(free vocabulary app for Arabic speakers, offline) → EN hub,
best-vocabulary-apps and offline guide present in returned set.
AI probe (Perplexity web via Brave, n=1): correct + cited
(volish.nagdista.com, GitHub); workspace now described with "reading,
listening, notes and practice" (notes named generically); Courses and
Paths not yet named — index lag after Dec-19/20 parity batches;
re-probe after AR/EN recrawl. AlternativeTo (Brave): still "waiting to
be reviewed — only you can see this app" (free queue). Shipped
`c46db00`: snippet-tail parity (FAQ answers ×4, limits ×6, citations,
llms parenthetical) + offline daily-5 reword; live-verified, IndexNow
200/200, Reviewer PASS.
2026-12-21 evening addendum (21:00 slot): GSC via Brave — indexed 9
unchanged; AR URLs still last crawled Dec 14, 2026; performance to
Dec 19 unchanged (clicks 1, impressions 57, avg position 7.2).
Websearch (n=1/query, labeled — NOT Google EG): brand EN → VOLISH
first (facts.md snippet refreshed; pricing/features.md still stale);
generic Arabic `تطبيق تعلم الانجليزية للعرب` → VOLISH absent.
Perplexity generic recommendation probe: BLOCKED by sign-in wall
(n=0 tonight; morning brand probe correct+cited stands). AlternativeTo
(Brave): /software/volish/about/ returned HTTP 404 this check vs the
200 "waiting to be reviewed" banner Dec 19/20 — indeterminate; verify
via My submissions next run before claiming any status. Shipped
`ece8e04`: guide-body trio parity (best card + limit distinguisher,
memorize Applying sub + few-words closing, vs-Anki 3-home fix + trio +
limit distinguisher, EN/AR); dates → 2026-12-21; live-verified,
IndexNow 200/200, Reviewer PASS.
2026-12-22 morning addendum (09:00 slot): AlternativeTo status
RESOLVED via Brave — about URL HTTP 200 again with "waiting to be
reviewed — only you can see this app" (Dec-21 404 was transient);
still free queue, owner-visible only. GSC via Brave: indexed 9
unchanged; AR URLs still last crawled Dec 14, 2026 (8 days). Bing
Webmaster: Signed out in Brave (one attempt, blocker logged; Bing
still receives every ship via IndexNow 200s). Websearch (n=1/query,
labeled — NOT Google EG): brand EN → VOLISH pages first (pricing.md
snippet still Dec-10 snapshot); qualified Arabic → /ar/ first on this
surface, snippet now trio-aware dated 19 Dec. AI probe (Perplexity
brand, n=1): FIRST full-scope answer — names Articles, VoTube,
Courses (free playlists), guided Paths roadmaps and paper-style
Notes, cited to volish.nagdista.com + GitHub (Arabic meaning
compressed to "word card" AI-side; sources state 3 homes). Shipped
`ad69520`: README parity (trio bullets + named in intro/catalogue/
AI-assistants paragraph), verified on raw.githubusercontent.com;
repo-only change, no IndexNow; Reviewer PASS.
2026-12-23 morning addendum (09:00 slot): founder Dec-22 decisions
verified in repo (PRODUCT P4 four homes incl. Shelves catalogue card;
Wallet→Pocket learner rename 2d5d300). GSC via Brave: indexed 9
unchanged; AR URLs still last crawled Dec 14, 2026 (9 days).
Websearch (n=1, labeled — NOT Google EG): brand EN → VOLISH pages
first, snippets stale (wallet/three-home snapshots). Perplexity
brand (n=1): full scope named again (Courses/Paths/Notes ✓, cited
volish.nagdista.com + GitHub); Shelves fourth home not yet in AI
answer (pre-fix snapshot). Shipped `157c9dc`: four-homes alignment
on primary surfaces + EN Pocket sweep (anchor #wallet kept); dates
→ 2026-12-23; live-verified (EN hub wallet=0, Shelves clauses live,
about dateModified 2026-12-23), IndexNow 200/200; Reviewer FAIL→fixes
(AR hub :40 clause, EN hub :40 tail) verified before deploy.
Deferred Dec-24: AR جيبك rename + AR guide-body homes pass.
2026-12-26 catch-up addendum: automation paused Dec-23→26 by folder
rename (Projects→projects); repaired same-day (old id deleted, new
aut_2b2015a6e001jt1R15uwr2Y28K active 09:00+21:00 Africa/Cairo in new
path; TikTok automations show same directory error — separate,
founder-rebind). Dec-24/25 slots missed (no rows). GSC via Brave:
indexed 9; FIRST AR recrawl since Dec 14 — /ar/ + /ar/best-vocabulary-
apps/ last crawled Dec 22, other 4 AR URLs still Dec 14 (still
not-indexed drilldown); performance to Dec 24: clicks 2, impressions
71, avg position 10.3. Perplexity brand (n=1): full scope correct+
cited (Courses/Paths/Notes named); Shelves not yet (pre-Dec-23
snapshot). AlternativeTo: 404 again this check (intermittent 200/
404 Dec 19-26; last confirmed = waiting banner Dec 22). Shipped
`4c6d23e`: AR جيبك pass + AR homes Shelves clauses (0 محفظة left),
dates → 2026-12-26; live-verified, IndexNow 200/200; Reviewer
FAIL→agreement/residual fixes applied + rebuilt before deploy.
2026-12-27 morning addendum (09:00 slot, first scheduled run in the
new path): GSC URL Inspection (/ar/, Brave) — last crawl Dec 22, 2026
23:44, fetch Successful, allowed, self-canonical; still "Crawled -
currently not indexed". Substantive edits since that crawl (Dec-23
four-homes, Dec-26 AR جيبك pass) → Request indexing clicked once; no
confirmation dialog observed (unverified queueing, as Dec-19).
Indexed 9 unchanged. Perplexity brand (n=1): correct + cited
(volish.nagdista.com, GitHub); scope full descriptively (Courses/
Paths unnamed this run — variance); Shelves absent. AlternativeTo
(Brave): 200 "waiting to be reviewed — only you can see this app"
(free queue confirmed this check). Websearch (n=1, labeled): brand
VOLISH pages first, snippets stale (wallet wording); a third-party
GitHub fork mirrors the pre-Dec-22 README (informational). Shipped
`f0fa87e`: EN guide-body four-homes completion (best ×2, vs-Anki ×5)
+ homepage links to best/offline guides; dates → 2026-12-27;
live-verified, IndexNow 200/200, Reviewer PASS.
2026-12-28 morning addendum (09:00 slot): GSC via Brave — Google
"Verify it's you" re-authentication wall (one attempt; indexed state
last verified Dec-27 stands at 9, /ar/ crawled Dec-22 not indexed).
AI generic recommendation probe (Perplexity web via Brave, n=1):
Anki top pick; VOLISH cited as comparison source and listed among
Arabic-speaker alternatives, not the top recommendation. Brand
position unchanged (Dec-27 full-scope correct+cited). AlternativeTo
not rechecked (intermittent 200/404 pattern; Dec-27 = waiting
banner). Sweeps: محفظة 0, visible wallet 0 (anchors/CSS excluded),
"exactly three places/ثلاثة أماكن" 0, bare Nagdista 0. Shipped
`65f4979`: pricing.md word wallet→pocket + date 2026-12-28, verified
live, IndexNow 200/200 (lead diff review).
2026-12-29 morning addendum (09:00 slot): GSC via Brave (re-auth wall
cleared) — INDEXED 9→10: /ar/volish-vs-anki/ is now ON Google
(URL Inspection: "URL is on Google", Breadcrumb 1 valid); first
Arabic page indexed. Not-indexed now 5: /ar/ + /ar/best-vocabulary-
apps/ (last crawled Dec 22), /ar/features/, /ar/how-to-memorize-english-
words/, /ar/vocabulary-app-without-internet/ (last crawled Dec 14,
verified by inspection; substantively edited Dec-21/23/26 — request
candidates tomorrow if still stale). Performance to Dec 27: clicks 2,
impressions 78, avg position 13.1. Perplexity brand (n=1): full
scope correct+cited (Courses/Paths named); Shelves home absent.
Websearch qualified Arabic (n=1, labeled NOT Google EG): /ar/ hub,
features, best, vs-anki top with refreshed snippets (جيب, Shelves,
26 Dec dates). No site edits shipped (sweeps clean); AlternativeTo
not rechecked (Dec-27 waiting banner stands).
2026-12-29 evening addendum (21:00 slot): GSC via Brave — indexed 10
unchanged; not-indexed 5 (AR hub+best crawled Dec 22; features/
memorize/offline still Dec 14). AR offline inspected (still Dec-14
crawl, substantively edited Dec-21/26 since) → Request indexing
clicked once; UI showed "Temporary processing error" (unverified).
Perplexity brand (n=1): full scope correct+cited; Shelves absent.
Websearch brand (n=1, labeled): VOLISH pages first, snippets
refreshing (pocket/Shelves clauses appearing; some stale). No site
edits shipped (sweeps clean), no IndexNow. AlternativeTo not
rechecked (Dec-27 waiting banner stands).
2026-12-30 morning addendum (09:00 slot): GSC via Brave — indexed 10
unchanged; AR features + memorize inspected (both last crawled
Dec 14, edited Dec-21/23/26) → Request indexing clicked once each
(features UI: "Temporary processing error"; memorize: no dialog —
both unverified queueing). /ar/ + best not re-requested (Dec-22
crawl; /ar/ requested Dec-27). Perplexity brand (n=1): full scope
correct+cited; Shelves absent. Live surface all 200, sitemap 14
URLs. No site edits shipped (sweeps clean), no IndexNow.
AlternativeTo not rechecked (Dec-27 waiting banner stands).
2026-12-31 morning addendum (09:00 slot; Dec-30 evening slot left no
row — covered here): GSC via Brave — indexed 10 unchanged, 5 AR
pages pending; sitemap last-update Dec-28 in UI. No new index
requests (outstanding: /ar/ Dec-27, AR offline Dec-29 temp-error,
AR features+memorize Dec-30 — all unverified). Perplexity brand
(n=1): FIRST answer naming Shelves ("Library and Shelves: word
cards and catalogue cards") with Courses/Paths/Notes — full
six-section scope, correct + cited. AlternativeTo (Brave): 200
"waiting to be reviewed" banner again (free queue). Live surface
all 200; build green. No site edits shipped (sweeps clean).
2027-01-01 morning addendum (09:00 slot; Dec-31 evening slot left
no row — covered here): GSC via Brave — indexed 10 unchanged;
CRAWL DATES MOVED: AR offline Dec 29 (was Dec 14), /ar/ hub Dec 27
(was Dec 22) after the Dec-27/29 request clicks — both still
"Crawled - currently not indexed"; best still Dec 22; features +
memorize still Dec 14 despite Dec-30 clicks (unverified; next
follow-up Jan-03). Perplexity brand (n=1): correct+cited full
scope, Shelves absent this run (variance). Live all 200. No site
edits shipped (sweeps clean), no IndexNow. AlternativeTo not
rechecked (Dec-31 waiting banner stands).
2027-01-02 morning addendum (09:00 slot): **LIVE OUTAGE** —
volish.nagdista.com returns HTTP 404 on every path (GitHub Pages),
while nagdista-dev.github.io/volish/ serves 200 and Publish-site
runs succeed (latest 2027-01-01). Pages API 404 → repo likely made
private or Pages/custom-domain settings changed (same signature as
2026-12-01). Founder action needed: repo public + Pages/custom
domain intact in Settings. Brave browser disconnected this run
(GSC/Perplexity probes deferred). No IndexNow sent; no site edits.
