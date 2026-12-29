# SEO strategy: keywords and content rules

Part of the SEO, GEO and launch strategy; the index is [SEO-STRATEGY.md](../SEO-STRATEGY.md).

## 4. Keyword map

Arabic queries were pulled from Google autocomplete on 2026-11-28. Search
volume is unknown; intent and fit are what the map is built on.

| Query (AR) | Intent | Page |
|---|---|---|
| أفضل تطبيق لحفظ الكلمات الإنجليزية | commercial investigation | `/ar/best-vocabulary-apps/` |
| تطبيق حفظ كلمات انجليزي | commercial | `/ar/` |
| تطبيق كلمات انجليزي بدون نت | feature | `/ar/` and the offline-app guide |
| حفظ كلمات انجليزي للمبتدئين | informational | `/ar/how-to-memorize-english-words/` |
| طريقة حفظ الكلمات الإنجليزية | informational | `/ar/how-to-memorize-english-words/` |
| ازاي احفظ كلمات انجليزي | informational | `/ar/how-to-memorize-english-words/` |
| Anki للعرب / بديل Anki | comparison | `/ar/volish-vs-anki/` |
| VOLISH | branded | `/ar/`, `/` |

| Query (EN) | Intent | Page |
|---|---|---|
| best vocabulary app for Arabic speakers | commercial investigation | `/en/best-vocabulary-apps/` |
| vocabulary app for Arabic speakers learning English | commercial | `/en/` |
| how to memorize English words | informational | `/en/how-to-memorize-english-words/` |
| how to remember English vocabulary | informational | `/en/how-to-memorize-english-words/` |
| Anki alternative for Arabic speakers | comparison | `/en/volish-vs-anki/` |
| free offline vocabulary app no account | feature | `/en/` |

### Page map

| URL | Language | Role |
|---|---|---|
| `/` | en | the app (product surface) |
| `/about.html` | ar | existing introduction, now with canonical + links |
| `/ar/` | ar | Arabic hub: what it is, who it is for, how it works |
| `/en/` | en | English hub |
| `/ar/best-vocabulary-apps/` | ar | comparison: VOLISH, Anki, Memrise, Quizlet, Duolingo, LanGeek |
| `/en/best-vocabulary-apps/` | en | same comparison in English |
| `/ar/how-to-memorize-english-words/` | ar | practical guide: 7 techniques + weekly plan |
| `/en/how-to-memorize-english-words/` | en | same guide in English |
| `/ar/volish-vs-anki/` | ar | honest head-to-head |
| `/en/volish-vs-anki/` | en | honest head-to-head |

The table shows the original ten URLs. The two offline-app guides added on 2026-12-01 (each in Arabic and English) bring the total to 14; `sitemap.xml` is the authoritative list.

Each pair is reciprocal with `hreflang` (`ar`, `en`, `x-default` → English).
Arabic URLs use Latin slugs so they are stable, readable and easy to share.

---

## 5. Content rules

1. **Arabic pages in clear MSA, warm not academic.** `about.html` stays Egyptian and the app's learning content is English in both interface languages; marketing pages target all 22 Arab countries and match how
   people search. English terms stay in Latin script inside `<span lang="en">`.
2. **Every claim is checkable.** Review intervals (1, 3, 7, 14, 30, 60), 112
   usage traps, 30,000-word frequency list, MIT licence, no account. No user
   counts, no ratings, no testimonials, no "#1".
3. **Disclose the bias.** The comparison pages say plainly: "we make
   VOLISH". Trust is the ranking strategy.
4. **Give the answer first.** Each page opens with a direct answer in 2–3
   sentences, then the detail. This is what AI engines extract.
5. **Tables and lists over walls of text.** One idea per paragraph, short
   sentences, descriptive headings that match real questions.
6. **Date everything.** Visible "last updated" plus `dateModified` in schema.
7. **Link out.** Official sites for every competitor; sources for research
   claims. Outbound links are part of being a good source.
8. **No AI tells.** No "ليس X بل Y", no forced triads, no "في عالم اليوم",
   no em-dash chains. Read it aloud test.
