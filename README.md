# Aleph Efes · אלף אפס

**Reading the Hebrew Bible through spelling, position and section length**

[ממצאי המחקר](https://aleph-efes.vercel.app/?lang=he&research=1) · [Research in English](https://aleph-efes.vercel.app/?lang=en&research=1) · [Calculator](https://aleph-efes.vercel.app/) · [Corpus](https://aleph-efes.vercel.app/corpus/aleph-efes-tanakh-corpus.json) · [Methods and examples](docs/reading-guide.md)

<div dir="rtl">

מה נמצא באמצע בית שי״ן במזמור קי״ט? המילה ״צדקך״ חותמת שורה. ״שלום״ פותחת את השורה הבאה. אלה המילים ה־24 וה־25 מתוך 48, וערך כל אחת ביחידות באפס הוא 48. אפשר לפתוח את [הפרשייה במילה ״שלום״](https://aleph-efes.vercel.app/?mam=MID48.psalms-0230.25), לעבור ל״צדקך״ ולהשוות את שתיהן בחמישה מיפויים.

</div>

[![The two middle words of the Shin stanza in Psalm 119, with שלום selected at position 25 of 48](docs/reading.png)](https://aleph-efes.vercel.app/?mam=MID48.psalms-0230.25)

## A question you can reproduce

Which sections have **two middle words whose Units values both equal the section's word count**? Fix the alphabet order, use the same starting value for both words and test every even-length section. Among the five origins below, only the Shin stanza of Psalm 119 matches, at zero.

| Word | Position | א = −2 | א = −1 | א = 0 | א = 1 | א = 2 |
|:---|---:|---:|---:|---:|---:|---:|
| צדקך | 24 | 40 | 44 | **48** | 52 | 56 |
| שלום | 25 | 40 | 44 | **48** | 52 | 56 |

Both words have four letters. Moving the origin by one adds four to each value, so their equality persists. The relationship to the length of the stanza holds only at zero.

## From a passage to the corpus

The [Research tab](https://aleph-efes.vercel.app/?research=1) opens on **321 readings** in Hebrew. Search a spelling, filter by book and MAM section, or select comparisons across sections. Each reading links to the text at a specific word.

The [**Section map**](https://aleph-efes.vercel.app/?research=1&section=deuteronomy-0221&lang=en) includes all 4,039 sections. Enter **223** under letter count to compare five passages, then open Deuteronomy 221 to see the middle words and letter. A dot marks a section with a linked finding in this edition. **Independent analysis** opens the formula editor for your text or the corpus.

| Passage | What to inspect |
|:---|:---|
| [Genesis · the first day](https://aleph-efes.vercel.app/?mam=LIGHT.genesis-0001.27) | Two occurrences of אור on either side of ויהי. Which one belongs to the middle pair? |
| [Samuel · בית](https://aleph-efes.vercel.app/?mam=HOUSE310.samuel-0226.156) | The same spelling occurs at the centre of sections with 31 and 310 words. Compare its Units and Hundreds values. |
| [Job · אתחנן](https://aleph-efes.vercel.app/?mam=JOB837.job-0015.107) | Seven words spanning the middle sum to 837 in Tens. The section contains 837 letters. |
| [Chronicles · מלך ישראל](https://aleph-efes.vercel.app/?mam=KING137.chronicles-0470.137) | Follow the title through a command, a mistaken identification and its reversal. [The account in Kings](https://aleph-efes.vercel.app/?mam=PARALLEL86.kings-0119.214) places the cry at a different position. |
| [The spelling וירא](https://aleph-efes.vercel.app/?mam=VYR01.genesis-0064.482) | Inspect all 166 occurrences across 122 sections, with forward and reverse positions. |

### When two words point to each other

In [the Jubilee law](https://aleph-efes.vercel.app/?mam=RP2039049.leviticus-0090.49), select **אחזתו** at word 49. Its Tens value at zero is 138. Select word 138, **אני**, and its Tens value takes you back to 49. The reciprocal positions index applies this rule to every section. Positions start at one throughout. Each pair of distinct positions counts once per origin.

| Measure | א = −2 | א = −1 | א = 0 | א = 1 | א = 2 |
|:---|---:|---:|---:|---:|---:|
| Pairs | 480 | 403 | 333 | 252 | 212 |
| Sections with a pair | 435 | 344 | 289 | 224 | 190 |

When does the first spelling recur **between** the two positions at a distance equal to its Units value? At zero, two pairs qualify. In [Leviticus](https://aleph-efes.vercel.app/?mam=RETURN39.leviticus-0090.88), אחזתו recurs 39 words later. In [Daniel](https://aleph-efes.vercel.app/?mam=MELETA44.daniel-0013.30), מלתא recurs 44 words later.

A [comparison in Chronicles](https://aleph-efes.vercel.app/?mam=WISDOM254.chronicles-0424.10) changes the scale. Sections 420–422 and 423–424 each contain 254 words. Counting from the start of the second group, שלמה occurs at position 47 and again at position 90, with 164 words remaining. The three measures correspond to Units, Tens and Hundreds for שלמה at zero.

Run `node --test tests/mamReturns.test.js` to [reproduce the pairs and compare all 7,405 pairs of adjacent groups of equal length](tests/mamReturns.test.js) within books.

### What the queen saw and heard

In [Kings 67](https://aleph-efes.vercel.app/?mam=HALF19.kings-0067.96) the queen's words begin this comparison at word 96. In [Chronicles 424](https://aleph-efes.vercel.app/?mam=HALF19.chronicles-0424.91) they begin at word 91. In both accounts, the first letter of עד is letter 355 of the section.

| Letters | Kings | Chronicles |
|---:|---:|---:|
| 355–385 | עד אשר באתי ותראינה עיני והנה לא הגד לי | עד אשר באתי ותראינה עיני והנה לא הגד לי |
| 386–404 | החצי הוספת חכמה וטוב אל | חצי מרבית חכמתך יספת על |
| 405–427 | השמועה אשר שמעתי אשרי אנשיך | השמועה אשר שמעתי אשרי אנשיך |

The five words in the middle change. Their lengths are 4, 5, 4, 4, 2 in Kings and 3, 5, 5, 4, 2 in Chronicles. Both total 19 letters.

The comparison below uses only spelling and section boundaries. Each link opens the first word of a maximal run of at least five identical words in different books. Letter positions must match and word positions must differ. The two matches in the queen's speech are the only two in the same pair of sections at this threshold.

| First letter | First passage · word | Second passage · word | Words |
|---:|:---|:---|---:|
| 20 | [Jeremiah 160 · 5](https://aleph-efes.vercel.app/?mam=ALIGN355.jeremiah-0160.5) | [The Twelve 126 · 6](https://aleph-efes.vercel.app/?mam=ALIGN355.twelve-0126.6) | 5 |
| 26 | [Jeremiah 162 · 8](https://aleph-efes.vercel.app/?mam=ALIGN355.jeremiah-0162.8) | [Kings 186 · 7](https://aleph-efes.vercel.app/?mam=ALIGN355.kings-0186.7) | 6 |
| 31 | [Chronicles 494 · 9](https://aleph-efes.vercel.app/?mam=ALIGN355.chronicles-0494.9) | [Kings 194 · 8](https://aleph-efes.vercel.app/?mam=ALIGN355.kings-0194.8) | 5 |
| 71 | [Jeremiah 278 · 18](https://aleph-efes.vercel.app/?mam=ALIGN355.jeremiah-0278.18) | [Kings 197 · 19](https://aleph-efes.vercel.app/?mam=ALIGN355.kings-0197.19) | 6 |
| 71 | [Jeremiah 278 · 18](https://aleph-efes.vercel.app/?mam=ALIGN355.jeremiah-0278.18) | [Kings 198 · 17](https://aleph-efes.vercel.app/?mam=ALIGN355.kings-0198.17) | 7 |
| 80 | [Chronicles 110 · 24](https://aleph-efes.vercel.app/?mam=ALIGN355.chronicles-0110.24) | [Samuel 378 · 23](https://aleph-efes.vercel.app/?mam=ALIGN355.samuel-0378.23) | 5 |
| 89 | [Chronicles 43 · 19](https://aleph-efes.vercel.app/?mam=ALIGN355.chronicles-0043.19) | [Samuel 209 · 18](https://aleph-efes.vercel.app/?mam=ALIGN355.samuel-0209.18) | 6 |
| 355 | [Chronicles 424 · 91](https://aleph-efes.vercel.app/?mam=ALIGN355.chronicles-0424.91) | [Kings 67 · 96](https://aleph-efes.vercel.app/?mam=ALIGN355.kings-0067.96) | 9 |
| 405 | [Chronicles 424 · 105](https://aleph-efes.vercel.app/?mam=ALIGN355.chronicles-0424.105) | [Kings 67 · 110](https://aleph-efes.vercel.app/?mam=ALIGN355.kings-0067.110) | 5 |
| 663 | [Exodus 193 · 175](https://aleph-efes.vercel.app/?mam=ALIGN355.exodus-0193.175) | [Numbers 159 · 164](https://aleph-efes.vercel.app/?mam=ALIGN355.numbers-0159.164) | 5 |

### What stays in place across two accounts?

The king asks about going to war at Ramoth-gilead twice. In [Kings and Chronicles](https://aleph-efes.vercel.app/?mam=RAMOT157.kings-0118.70), the two occurrences of **רמת גלעד למלחמה אם** start 157 words apart. The intervening text, measured from the first start up to the second, contains 600 letters in Kings and 614 in Chronicles. Later, [ויאמר מלך ישראל](https://aleph-efes.vercel.app/?mam=TITLE54.chronicles-0470.31) recurs at a distance of 54 words in both accounts.

[Reproduce the comparison](tests/mamTitles.test.js) with `node --test tests/mamTitles.test.js`. The test pairs non-overlapping occurrences of three identical consecutive words within each section, then looks for the same phrase at the same distance in the other book. Merging adjacent matches that extend the same phrase reduces 15 matches to 11. These include shared wording in different settings.

### Five comparisons across 4,039 sections

Each cell counts distinct sections. The first two rows use the **middle word or both middle words** and test all three scales. The letter count in row two is the target quantity. The centre is still determined by word position.

| Condition | א = −2 | א = −1 | א = 0 | א = 1 | א = 2 |
|:---|---:|---:|---:|---:|---:|
| A middle word equals the word count | 52 | 70 | **71** | 56 | 58 |
| A middle word equals the letter count | 46 | 38 | **57** | 32 | 28 |
| Middle three words in Units equal the number of words on either side | 4 | 3 | 5 | 2 | 3 |
| Seven words containing a middle word sum in Tens to the letter count | 15 | 6 | 5 | 5 | 5 |
| In Tens, the opening word gives the word count and the single middle word gives its position | 0 | 0 | 1 | 0 | 0 |

The first two indexes in Research show every qualifying middle word at zero. A section may satisfy several rules. In [Chronicles 532](https://aleph-efes.vercel.app/?mam=ALT720.chronicles-0532.84), two overlapping seven-word spans replace יהוה with יהוה. The two sums necessarily agree and contribute **one section** to row four.

The comparisons grew out of readings of particular passages. Their counts describe recurrence under the specified rules. Establishing a historical technique of composition requires separate textual and historical evidence.

## Text and measurement

| Corpus | Books | MAM sections | Words | Distinct spellings | Letters |
|:---|---:|---:|---:|---:|---:|
| [Miqra according to the Masorah](public/corpus/provenance.json) | 24 | 4,039 | 305,437 | 39,650 | 1,196,839 |

The [book files](public/corpus/books/) preserve section boundaries from the [pinned MAM source](https://github.com/bdenckla/MAM-parsed/tree/95f64d734fc2c4fff139a841c0b9961b0193c76f). Measurements use the consonantal *ketiv* in `calculationText`. Each space separates words. Only letters count toward letter positions. Final forms retain their spelling and take the values of their ordinary forms. The first word and first letter of each section have position 1. From the end, the last word has position 1. A section number identifies a section within its book.

For a letter with zero-based alphabet index `i` and chosen origin `d`, compute the following three weights. Add each column over the letters in the measured text.

```text
U = i + d
T = U +  9 × max(U − 10, 0)
H = T + 90 × max(U − 19, 0)
```

Changing the origin leaves textual positions fixed. The downloadable corpus includes the three reference mappings at −1, 0 and 1. The comparison above also evaluates −2 and 2.

## Reproduction

The audit reads the book files directly and runs without dependencies. The tests compare the results to every published centre and check the text surrounding each selected word.

```sh
node scripts/audit-centres.mjs
node scripts/audit-centres.mjs --json
node --test tests/mamCentres.test.js tests/mamMap.test.js tests/mamTitles.test.js
```

To run the app locally, use Node.js 20 or 24 and run `npm ci` followed by `npm run dev`. Use `npm test` for the test suite. The [CI workflow](.github/workflows/ci.yml) specifies the exact upstream revisions and paths for regenerating the corpus, checking annotations and running browser tests.

[Reading guide and Genesis comparisons](docs/reading-guide.md) · [Corpus manifest](public/corpus/manifest.json) · [Measurement code](src/core/analysisCore.js) · [Public data](src/data/mamFindings.json)

## Credits

Edan-David Eyon developed Aleph Efes. The software is available under the [MIT license](LICENSE).

The biblical text and its derivatives are credited to Seth (Avi) Kadish, Erel Segal-Halevi, Benjamin Denckla and Hebrew Wikisource contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See the [MAM edition](https://he.wikisource.org/wiki/מקרא_על_פי_המסורה), [MAM-parsed](https://github.com/bdenckla/MAM-parsed), [sources and licenses](https://aleph-efes.vercel.app/credits/en.html) and [מקורות ורישיונות](https://aleph-efes.vercel.app/credits/he.html).
