# Product Marketing Context

**Document version:** v3
**Last updated:** 2026-12-29

## Product Overview
**One-liner:** Your words, remembered for good — taught the way a good Arab teacher would.
**What it does:** VOLISH is a free, local-first English learning workspace for Arabic speakers: the learner adds words they meet, the app fills in the Arabic meaning (shown only in the four sanctioned in-app places — the Library word card, the lookup page when opened, the exported card image, and a Shelves catalogue card), an English definition, example and pronunciation, teaches the word (Meet → Check), then brings it back on spaced days 1, 3, 7, 14, 30, 60 until mastered. Learning content is English in both interface languages; the chrome follows the learner's choice. It also has a reading room (Articles with tap-to-lookup into the Pocket), VoTube (the learner's own YouTube channels in one feed), Courses (chosen free YouTube playlists), guided Paths, paper Notes, Shelves of bundled words, a Shadowing room, a To-do page, and a Quote image studio.
**Product category:** English vocabulary learning app for Arabic speakers (EducationalApplication). Positioned resolved 2026-12-13: a full learning *workspace*, not a flashcard app.
**Product type:** Installable PWA, local-first IndexedDB, offline after first visit. No account, no ads, no analytics.
**Business model:** Free forever, MIT open source. No subscriptions, no paid features.

## Target Audience
**Target companies:** n/a (consumer product).
**Decision-makers:** n/a.
**Primary use case:** An Arabic-speaking learner (core roughly A2–C1; setup offers A1–C2) who keeps meeting English words and losing them.
**Jobs to be done:**
- Save a word I actually met, with its sentence, and have it returned when I would forget it.
- Learn the mistakes Arabic speakers specifically make (112 usage traps, sound traps, false friends), taught in English immersion.
**Use cases:** Students, course learners, exam candidates, professionals, self-learners. All Arab countries (marketing MSA for all 22, `about.html` currently Egyptian); most on Android, in short sessions. Age: TBD (undocumented).

## Personas
| Persona | Cares about | Challenge | Value we promise |
|---------|-------------|-----------|------------------|
| Student (school/university) | Exams, homework vocabulary | Words from class/tests evaporate | Own words return on days 1·3·7·14·30·60 |
| Self-learner | Real English from series/articles/work | Ready-made lists never stick; courses too big | Add words you meet; Articles tap-to-lookup feeds the Pocket |
| Professional | Workplace English | Phrasal verbs and collocations mis-translated word-by-word | Trap-first teaching of exactly those errors |

## Problems & Pain Points
**Core problem:** Learners meet English words daily and forget them; generic apps teach fixed lists and recognition ("do you know it?"), not the learner's own words or Arab-specific mistakes.
**Why alternatives fall short:**
- Ready-made decks/courses (Duolingo, Memrise, Quizlet, graded A1–C2 courses): vocabulary you didn't meet; VOLISH honestly offers no graded course and no ready-made 1,000-word list.
- Anki-style flashcards: powerful, blank-slate DIY, no Arab-learner traps or teaching layer.
**What it costs them:** Repeated re-learning time; wrong collocations/prepositions fossilize (depend of, do a mistake).
**Emotional tension:** "My English isn't improving despite daily study"; embarrassment at visible mistakes.

## Competitive Landscape
**Direct:** Anki / Quizlet / Memrise — strong spaced repetition, but generic word lists, no Arab-specific trap teaching; comparison pages must disclose "we make VOLISH".
**Secondary:** Duolingo — gamified course, broad but not learner-owned vocabulary.
**Indirect:** Noting words in a notebook / asking a teacher — VOLISH digitizes exactly this habit locally.

## Differentiation
**Key differentiators:**
- Learner-owned vocabulary loop: add a met word (with its sentence) → full entry → Meet/Check teaching → active recall at 1·3·7·14·30·60, box 4+ = Mastered.
- Arab-learner mistake inventory taught in English: 112 usage traps, sound traps, false friends; "Use it" personal-sentence marking.
- Local-first/free/no-account: words stay on the learner's device (IndexedDB), works offline, JSON backup/CSV/QR transfer.
- Reading room + Pocket (tap a word in an article, keep it with its sentence) and VoTube own-channels feed.
**How we do it differently:** English-immersion interface by design; Arabic meaning appears in exactly two in-app places (Library card "In Arabic" field; lookup page). Marketing surfaces may use Arabic, never presented as in-app display.
**Why that's better:** The app practices the target language; the learner's own context (sentence met) is the first recall cue.
**Why customers choose us:** Free forever, no account/ads, offline, and built around the learner's words and characteristic mistakes.

## Objections
| Objection | Response |
|-----------|----------|
| "The app is in English, I can't navigate it" | By design (immersion); Arabic meaning lives in the Library "In Arabic" field and lookup page. Honest limit, stated everywhere. |
| "Where is the 1,000-word course / A1–C2 path?" | There isn't one. VOLISH is a workspace for words you meet; 30 starter cards exist. |
| "Is it the old VocabStudy app?" | VOLISH is the renamed successor (site moved 2026-12-10); other "VocabStudy" products are different apps. |

**Anti-persona:** Anyone wanting a ready-made graded course, a native app-store app, or Arabic-UI teaching. Also learners unwilling to add their own words.

## Switching Dynamics
**Push:** Forgetting met words; generic lists not sticking; course fatigue.
**Pull:** Own words return on schedule; traps named in one line; free/offline/no account.
**Habit:** Notebook habits, Duolingo streaks, Anki decks already built.
**Anxiety:** learning in English from day one (the chrome can follow the learner's language, the content stays English); setup effort.

## Customer Language
**How they describe the problem:**
- "لسه بتقول depend of؟" / "بتقول do a mistake؟ دي غلطة كلنا عملناها" (live TikTok hooks, Dec 2026)
- "أنهي فعل فيهم كنت بتترجمه كلمة كلمة؟" (phrasal-verbs post, 382 views)
**How they describe us:**
- Live caption: "جرّب ڤوليش بكلمة واحدة النهاردة. الكلمة بتتخزن على جهازك وبترجع لك بعد 1 و3 و7 و14 و30 و60 يوم."
**Words to use:** ڤوليش (brand, with ڤ), VOLISH, workspace, Pocket, "Where you met it", Learn/Recall/Use it.
**Words to avoid:** فوليش (wrong spelling), VocabStudy in new copy, "5 words daily" as an app claim (default is 10/day), "link in bio" until a clickable bio link is verified, "flashcards" as the product framing, Cards/Deck/Review/Test as place names.
**Glossary:**
| Term | Meaning |
|------|---------|
| ڤوليش | Arabic brand spelling (V with three dots), never فوليش |
| Pocket | Saved words kept with the sentence where met, unscheduled (≤300) |
| Use it | Marking your own sentence for a word |
| Meet → Check | Teaching step before testing; Recall is the spaced test |

## Brand Values
**1. Free means free.**
Costs us: no revenue lever at all — no ads, subscriptions, or paid features, ever. Enforced in PRODUCT.md constraints and the pricing page.
**2. Your words stay yours.**
Costs us: no accounts, no server sync, no analytics — we cannot measure activation centrally. Enforced by the local-first IndexedDB design.
**3. English immersion, honestly labelled.**
Costs us: Arabic-speaking beginners bounce at first sight; we accept that and say so in every objection answer. Enforced by D-019 (Arabic meaning in exactly two in-app places) and `tools/check.py`.
**4. Every claim checkable.**
Costs us: no user counts, ratings, testimonials or "#1" claims in any copy. Enforced in CONTENT.md Claims and SEO-SETUP §6.

## Brand Voice
| Attribute | Means | Doesn't mean | Example line |
|-----------|-------|--------------|--------------|
| Teacher's margin | Short, human margin notes: AVOID → SAY in one line | Lectures, red-pen scolding | "depend of مش موجودة. الخمسة كلهم بيلبسوا on" |
| Warm, not academic (marketing) | Egyptian/MSA learners hear their own search words | Textbook MSA, academic tone | "لو بتسمع الجمل دي ومش فاهمها، جرّب ڤوليش بكلمة واحدة النهاردة" |
| Honest limits | State what VOLISH is not, plainly | Hiding limits behind hype | "no ready-made 1,000-word list or complete A1–C2 course" |

**Tone by context:**
- Support: calm, action-first, exact scope.
- Launch: announce the change and the link; no fabricated proof.
- Errors: say what happened, reassure words are safe, offer a way home.
- Sales: there is none; comparisons disclose "we make VOLISH".
- Social (TikTok): Egyptian Arabic hook + English proof, one question per caption, saves over likes.
**Terms we own:** ڤوليش VOLISH, Pocket, Use it, Where you met it.
**Never use (and why):** فوليش (wrong brand spelling), VocabStudy in new copy (former name), Wallet in new copy (renamed Pocket 2026-12-22), "5 words daily" as app default (false), "link in bio" until verified live (false today).

## Proof Points
**Metrics:** None publishable about users (no counts/ratings/testimonials by rule). Search (GSC via SEO-SETUP log, 2026-12-28 run): 9/14 URLs indexed, 78 impressions; click detail lives in that log, never as user proof.
**Customers:** none claimed.
**Testimonials:** none (fabrication banned).
**Value themes:**
| Theme | Proof |
|-------|-------|
| Spaced recall works | Days 1·3·7·14·30·60 in product; 30,000-word frequency list |
| Arab traps taught | 112 usage traps in repo (`app/js/core/usage-traps.js`) |
| TikTok traction (snapshot 2026-12-14) | 6 photo posts: depend trap 399 views/3 saves, phrasal verbs 382/2, idioms 142/0; 9 followers — directional only |

## Goals
**Business goal:** Arabic-speaking learners find VOLISH, open it, and keep their own words.
**Conversion action:** Open VOLISH (nagdista-dev.github.io/volish) and add your first own word. Observable proxies only: TikTok profile visits, domain typed/link tapped, aggregate landing visits — in-app activation is intentionally unmeasured (local-first).
**Current metrics:** TikTok @vocabstudy.nagdista (frozen handle; display VOLISH): 34 followers at the 2026-12-28 local STATE snapshot, posting daily (2/day max since 2026-12-20 per founder directive). Bio link field unavailable (personal account <1,000 followers); domain shown as plain text in bio. Current aim: reach the 100-follower unlock (active-times/demographics data), judged on saves/profile views/search traffic at the Dec 29/31 medians per local marketing memory — not a follower promise.

## Paid Ads (optional)
None. No paid acquisition, anywhere.

## Learnings
| Date | Learning | Evidence | Applies to | Status |
|------|----------|----------|------------|--------|
| 2026-12-14 | Quiz-completion loop + numbered series tags are the December structural bets for swipe-through and profile return | No VOLISH quiz post run yet; platform-secondary evidence only (see marketing/tiktok-december-2026.md §Measurement) | TikTok format | watch |
| 2026-12-14 | Polysemy reveal may out-velocity list formats but converts worse to saves unless paired with a saveable list | Idioms 142v @~16h vs Dec 1–3 cumulative reads (mixed-age; T+48h protocol from Dec 15 kills this ambiguity) | TikTok pillars | watch |
| 2026-12-14 | Trap-fix and phrasal-list photo posts earn saves; idiom-entertainment earns likes without saves | 6 live posts: depend 399v/3 saves, phrasal 382v/2 saves, idioms 142v/0 saves (n=6, directional) | TikTok pillars | watch |
| 2026-12-14 | A 10-day posting gap crashes the rolling 7-day analytics (−98.9%) | Studio last-7d at 2026-12-14 check after Dec 4–12 silence | Cadence | active |
| 2026-12-14 | "Link in bio" was claimed in captions while no link field existed | Live profile + Edit-profile dialog, 2026-12-14 | TikTok conversion | active |
| 2026-12-14 | Every TikTok post carries the agreed nature track Fire Crackling [Sound Effect] (Finnolia Sound Effects) at low/platform-default volume, added by exact title+author; automation does not listen-verify (founder waived after spot-listening the preview) | Founder evening ruling 2026-12-14; silent first publish founder-deleted and reposted with sound (post 7719222167195372807) | TikTok sound | active |
| 2026-12-15 | TikTok posts publish SILENT (no music, no sound track attached); silent supersedes the Dec 14 agreed Fire Crackling track rule (Dec 14-15 posts already published with it stay as-is) | Founder ruling Dec 15 | TikTok sound | active |
| 2026-12-15 | TikTok posts: no intro/cover slide ever (word cards + outro only); Studio title is a catchy hook separate from description; first comment is an engagement question, not the answer key | Founder rulings 2026-12-15; morning post 7719466030975782150 published accordingly (5 images, catchy title, question comment) | TikTok format | active |
| 2026-12-28 | TikTok sound: photo posts carry ONE attached English motivational Studio track (rotating); videos carry baked audio only (no Studio track on videos) — supersedes the Dec 15 silent rule for photo posts | Local marketing MEMORY standing directives (D-035/D-038) + STATE snapshot 2026-12-28 (Dec 22–23 rows: track attached and verified on photo posts) | TikTok sound | active |

## Changelog
- v3 (2026-12-29) — Four-homes + English-content wording (Task 1), feature list synced to shipped app (Courses/Paths/Notes/Shelves/Shadowing/To-do/Quote), GSC/TikTok metrics refreshed from SEO-SETUP log + local STATE snapshot 2026-12-28, sound learning superseded.
- v2 (2026-12-22) — The refresh recorded in the version header (Last updated 2026-12-22).
- v1 (2026-12-14) — Initial context from repo docs + live TikTok verification (handle/bio/link facts, December plan decisions).
