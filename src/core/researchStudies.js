// Excerpt coordinates count words from one within a Masoretic section.
function excerpt(book, section, from, to, reference, highlight = []) {
    return { book, section, from, to, reference, highlight };
}

export const researchStudies = [
    {
        id: 'luminaries',
        title: ['שמש וירח בקצות שבוע הבריאה', 'Sun and moon at the ends of creation week'],
        reading: [
            'ביום הראשון 52 מילים ובשביעי 35. בא=0 אלה ערכי היחידות של שמש וירח. ביום הרביעי שני המאורות מתוארים דרך תפקידם. המילה לממשלת חוזרת עם היום ועם הלילה. בהופעתה הראשונה היא במרכז הפרשיה, מילה 35 מתוך 69, וערך היחידות שלה הוא 87, סכום שני הקצוות.',
            'The first day has 52 words and the seventh has 35. In Aleph-zero these are the Units values of שמש (sun) and ירח (moon). Day four describes the two lights through their roles. לממשלת (“to govern”) appears first with day and then with night. Its first occurrence is the middle word, 35 of 69. Its Units value, 87, is the sum of the two endpoints.',
        ],
        forms: ['שמש', 'ירח', 'לממשלת'],
        excerpts: [excerpt('genesis', 1, 45, 52, '1:5'), excerpt('genesis', 4, 32, 41, '1:16', [35, 40]), excerpt('genesis', 7, 29, 35, '2:3')],
        control: [
            'בכל ספר נספרו כל הרצפים של שבע פרשיות עוקבות, לרבות רצפים חופפים. מבין 3,899 רצפים, רק שבוע הבריאה מתחיל ב־52 מילים ומסתיים ב־35. בא=1 ערכי שמש וירח הם 55 ו־38, ובשום רצף אלה אינם אורכי הקצה לפי הסדר. להשוואה, התקבלו 3,057 זוגות אורכים שונים. 2,796 מהם הופיעו פעם אחת, כלומר ל־71.7% מהרצפים יש זוג קצוות ייחודי. האחוז מתאר את שכיחות הייחוד בקורפוס.',
            'Count every run of seven consecutive sections within a book, including overlaps. Only creation week begins with 52 words and ends with 35 among 3,899 runs. In Aleph-one, sun and moon give 55 and 38. No run has those endpoints in that order. Across the corpus there are 3,057 different ordered pairs of lengths. Of these, 2,796 occur once, so 71.7% of runs have unique endpoints. This is a descriptive base rate.',
        ],
    },
    {
        id: 'first-light',
        title: ['ויהי אור באמצע היום הראשון', '“And there was light” at the center of day one'],
        reading: [
            'בפסוק ״ויאמר אלהים יהי אור ויהי אור״ בא תחילה הציווי ואחריו התגשמותו. בפרשיית היום הראשון של MAM, מבראשית עד יום אחד, יש 52 מילים. בספירה מאחת ״יהי אור״ הן מילים 24–25 ו״ויהי אור״ הן מילים 26–27. דווקא ההתגשמות תופסת את שני המקומות האמצעיים, עם 25 מילים לפניה ו־25 אחריה.',
            '“Let there be light” is followed by “and there was light.” The first MAM section, from בראשית through יום אחד, has 52 words. Counting from one, the command יהי אור occupies positions 24–25. Its fulfillment ויהי אור occupies positions 26–27, the two middle places, with 25 words on either side.',
        ],
        forms: [],
        excerpts: [excerpt('genesis', 1, 22, 27, '1:3', [26, 27])],
    },
    {
        id: 'incense',
        title: ['מלאה קטרת במרכז קרבנות הנשיאים', '“Full of incense” at the center of the offerings'],
        reading: [
            'בחנוכת המזבח בבמדבר ז מתואר קרבנו של כל נשיא בפרשיה משלו. מהיום השלישי עד היום העשירי יש בכל אחת משמונה הפרשיות 66 מילים. בכל אחת מהן המילים 33–34 הן ״מלאה קטרת״, וערך היחידות של קטרת בא=0 הוא 66. אפשר לבדוק גם את ארבעת הימים האחרים. ביום הראשון יש 69 מילים, וביום השני, האחד־עשר והשנים־עשר יש 68. גם בהם מביאים קטורת, ובאף אחד מהם ״מלאה קטרת״ אינו הזוג האמצעי. שמונה החזרות משקפות נוסח קרבן משותף.',
            'Numbers 7 gives each leader’s offering its own section. From the third day through the tenth, each of the eight sections has 66 words. Words 33–34 in each are מלאה קטרת (“full of incense”), and קטרת has Aleph-zero Units value 66. The other four days provide a comparison. Day one has 69 words, and days two, eleven and twelve have 68 each. All four include incense, but none has מלאה קטרת as its middle pair. The eight repetitions share an offering formula.',
        ],
        forms: ['קטרת'],
        excerpts: [excerpt('numbers', 45, 32, 36, '7:20', [35, 36]), excerpt('numbers', 46, 30, 34, '7:26', [33, 34]), excerpt('numbers', 53, 30, 34, '7:68', [33, 34]), excerpt('numbers', 54, 32, 36, '7:74', [35, 36])],
    },
    {
        id: 'tablets',
        title: ['במים במרכז שני נוסחי הדיברות', 'The word במים at the center of two parallel passages'],
        reading: [
            'בשמות 98 ובדברים 11 יש 59 מילים מ״אנכי״ עד ״מצותי״ או ״מצותו״. המילה ה־30, ״במים״, מכילה גם את אמצע האותיות בשני הנוסחים. בשמות היא תופסת את האותיות 112–115 מתוך 226 ובדברים את 111–114 מתוך 227. בא=−1 ערך היחידות של במים הוא 30. רק ארבע מילים משתנות. בסיכום החילופים נוספות שתי אותיות ו ונגרעת י אחת. באותו מיפוי 4 ועוד 4 שווה 8, ולכן לשני הנוסחים אותם סכומים בשלוש השכבות, 2,073 ביחידות, 6,447 בעשרות ו־7,617 במאות.',
            'Both passages have 59 words. Word 30, במים (“in the waters”), spans letters 112–115 of 226 in Exodus and 111–114 of 227 in Deuteronomy. It contains the midpoint of both letter counts. Its Units value is 30 at Aleph −1. Four spellings change. Together they add two vavs and remove a yod. At this origin 4 + 4 equals 8 in all three scales, giving identical totals of 2,073 Units, 6,447 Tens and 7,617 Hundreds.',
        ],
        forms: ['במים', 'ו', 'י', 'מצותי', 'מצותו'],
        excerpts: [
            excerpt('exodus', 98, 17, 32, '20:3', [21, 30]), excerpt('deuteronomy', 11, 17, 32, '5:7', [21, 30]),
            excerpt('exodus', 98, 44, 59, '20:4–5', [46, 49, 59]), excerpt('deuteronomy', 11, 44, 59, '5:8–9', [46, 49, 59]),
        ],
        control: [
            'הושוו פרשיות שלמות מספרים שונים עם מספר מילים שווה ומספר אותיות שונה. בא=−1 נמצאו שישה זוגות שבהם שלושת הסכומים שווים. רק הזוג הזה ארוך משבע מילים. בא=−2, 0, 1 ו־2 לא נמצא זוג ארוך משבע מילים העונה על התנאים. כאן די בשוויון האחד של שתי ו כנגד י כדי להסביר את שלושת הסכומים.',
            'Among whole sections in different books with equal word counts and unequal letter counts, six pairs share all three totals at Aleph −1. Only this pair exceeds seven words. At origins −2, 0, 1 and 2 no qualifying pair exceeds seven words. Here a single relation between vav and yod accounts for the three equal totals.',
        ],
    },
    {
        id: 'cyrus',
        title: ['יהוה ויהי בהכרזת כורש', 'Two readings in the proclamation of Cyrus'],
        reading: [
            'מסוף דברי הימים ומפתיחת עזרא לקחנו את הקטע מ״ובשנת״ עד ״ויעל״ ועד בכלל. אלו 54 מילים בכל ספר. בעזרא הפסוק ממשיך. במילה 51 כתוב ״יהוה״ מול ״יהי״, שתיהן 22 בכל שכבה בא=0. בקטע השלם יש חמישה חילופים. סכומי היחידות באפס הם 1,995 ו־1,991. בא=−1 ההפרשים במעבר לעזרא הם 11, שלוש פעמים מינוס 4 ועוד 1. רק חמשתם יחד מתאזנים, והסכום בכל קטע הוא 1,795.',
            'Count 54 words from ובשנת through ויעל at the close of Chronicles and the opening of Ezra. The verse in Ezra continues. Word 51 changes from יהוה to יהי, both 22 on every scale at Aleph zero. Across the entire passage five words change. Units totals are 1,995 and 1,991 at zero. At Aleph −1 the differences are +11, three instances of −4, and +1. All five are needed to balance the totals at 1,795.',
        ],
        forms: ['יהוה', 'יהי', 'כורש', 'כרש'],
        excerpts: [
            excerpt('chronicles', 551, 7, 17, '36:22', [9, 10, 15]), excerpt('ezra-nehemiah', 1, 7, 17, '1:1', [9, 10, 15]),
            excerpt('chronicles', 552, 1, 5, '36:23', [3]), excerpt('ezra-nehemiah', 1, 25, 29, '1:2', [27]),
            excerpt('chronicles', 552, 23, 30, '36:23', [27]), excerpt('ezra-nehemiah', 1, 47, 54, '1:3', [51]),
        ],
        control: [
            'בכל פרשייה נבדקו רצפים בני שבע מילים. ב־330 זוגות מספרים שונים הכתיב של המילה האמצעית שונה ושלוש המילים מכל צד זהות. בשמונה זוגות נשמרו כל שלושת ערכי האמצע באפס. בשבעה נשמר גם מלאי האותיות לאחר איחוד צורות סופיות. רק בחילוף יהוה ויהי הוא השתנה.',
            'Consider seven-word windows within sections. In 330 cross-book pairs only the central spelling differs. Eight pairs preserve all three central values at zero. Seven of the eight also preserve the letter inventory after normalizing final letter forms. Only the exchange of יהוה and יהי changes that inventory.',
        ],
    },
    {
        id: 'desire',
        title: ['חמדתי באמצע ושתחפץ בסוף', 'Desire at the center and the close'],
        reading: [
            '״בצלו חמדתי וישבתי״ בא באמצע פרשייה 4 בשיר השירים. חמדתי היא מילה 41 מתוך 81 וערכה במאות בא=0 הוא 349, כמספר האותיות בפרשייה. ״עד שתחפץ״ חותם את הפרשייה. ערך היחידות של שתחפץ הוא 81. אותה חתימה חוזרת בפרשיות 8 ו־17, שאורכן 66 ו־76 מילים.',
            'In Song of Songs section 4, חמדתי (“I desired”) is word 41 of 81. Its Hundreds value at Aleph zero is 349, the letter count of the section. The last word, שתחפץ (“until it wishes”), has a Units value of 81. The same ending recurs in sections 8 and 17, with 66 and 76 words.',
        ],
        forms: ['חמדתי', 'שתחפץ'],
        excerpts: [
            excerpt('song-of-songs', 4, 37, 45, '2:3', [41]), excerpt('song-of-songs', 4, 75, 81, '2:7', [81]),
            excerpt('song-of-songs', 8, 60, 66, '3:5', [66]), excerpt('song-of-songs', 17, 70, 76, '8:4', [76]),
        ],
        control: [
            'בכל 4,039 הפרשיות נבדקו באפס המילה האמצעית או שתי האמצעיות, והמילה האחרונה. רק כאן אחת האמצעיות נותנת את מספר האותיות והאחרונה את מספר המילים. כל התאמה יכולה להתקבל בכל אחת משלוש השכבות.',
            'Across 4,039 sections, only here does a middle word give the letter count and the final word give the word count at zero. Either central word was allowed for even counts. Each match could use any one of the three scales.',
        ],
    },
    {
        id: 'ruth',
        title: ['להקים שם המת ותולדות פרץ', 'Preserving a name in the genealogy of Ruth'],
        reading: [
            'בשער העיר חוזרת פעמיים הלשון ״להקים שם המת על נחלתו״. הסיפור מסתיים בדוד, וגם רשימת תולדות פרץ שאחריו מסתיימת בדוד. ברשימה 39 מילים ו־154 אותיות. בעשרות של א=1, הגאל שווה 39. בעשרות של א=0, להקים שווה 153 והמת שווה 154. אלה שתי הכתובות של אותה אות אחרונה ברשימה, בספירה מאפס ומאחת.',
            'At the town gate, the words “to raise up the name of the dead upon his inheritance” occur twice. Both the narrative and the genealogy that follows it end with David. The genealogy has 39 words and 154 letters. In Aleph-one Tens, הגאל (“the redeemer”) gives 39. In Aleph-zero Tens, להקים (“to raise up”) gives 153 and המת (“the dead”) gives 154. These are the zero-based and one-based positions of the genealogy’s final letter.',
        ],
        forms: ['הגאל', 'להקים', 'המת'],
        excerpts: [excerpt('ruth', 1, 1042, 1050, '4:5–6', [1042, 1044, 1048]), excerpt('ruth', 1, 1121, 1125, '4:10', [1121, 1123]), excerpt('ruth', 1, 1249, 1255, '4:17', [1255]), excerpt('ruth', 2, 32, 39, '4:22', [39])],
    },
    {
        id: 'souls',
        title: ['שבעים נפש ושבעים שקל', 'Seventy persons and seventy shekels'],
        reading: [
            'בשמות נמנית משפחת יעקב בשבעים נפש. בחנוכת המזבח נשקל כל מזרק כסף בשבעים שקל. הצירוף המדויק ״שבעים שקל״ מופיע פעם אחת בכל אחת משתים־עשרה פרשיות הנשיאים. כאשר מחליפים נפש בשקל, ערך המילה נשמר ביחידות, בעשרות ובמאות בשני המיפויים. בשמות ל, יב–יג מופיעות שתי פעולות הספירה באותו דין: כל הנמנה במפקד נותן מחצית השקל ככופר נפשו.',
            'Exodus counts Jacob’s family as seventy persons. At the dedication of the altar each silver basin weighs seventy shekels. The exact phrase שבעים שקל occurs once in each of the twelve leaders’ sections. Replacing נפש (“person”) with שקל (“shekel”) preserves all three layer values in both mappings. Exodus 30:12–13 brings the two measures into the same law: each person counted in the census gives half a shekel as a ransom for his life.',
        ],
        forms: ['נפש', 'שקל'],
        excerpts: [excerpt('exodus', 1, 24, 30, '1:5', [25, 29, 30]), excerpt('numbers', 44, 19, 25, '7:13', [22, 23]), excerpt('exodus', 162, 13, 33, '30:12–13', [15, 16, 32, 33])],
    },
    {
        id: 'separation',
        title: ['ויבדל בבריאה ובעבודת הקודש', 'Separation in creation and in sacred service'],
        reading: [
            'הכתיב ויבדל מופיע ארבע פעמים במקרא. בבראשית מבדילים בין אור לחושך ובין המים שמעל לרקיע למים שמתחתיו. בדברי הימים נבדל אהרן לעבודת הקודש, ודויד ושרי הצבא מבדילים את המשוררים לעבודתם. ארבע הפרשיות מכילות לפי הסדר 52, 38, 29 ו־52 מילים. כל אורך נמצא בין ערכי הפועל בשני המיפויים. בהופעתו הראשונה ויבדל היא גם מילה 34, כערך היחידות שלה בא=1.',
            'The exact spelling ויבדל occurs four times. Genesis separates light from darkness, then the waters above from those below. Chronicles sets Aaron apart for sacred service, then David and his commanders set musicians apart for their work. The four sections have 52, 38, 29 and 52 words respectively. Every length occurs among the verb’s values across the two mappings. The first ויבדל is also word 34, its Aleph-one Units value.',
        ],
        forms: ['ויבדל'],
        excerpts: [excerpt('genesis', 1, 34, 39, '1:4', [34]), excerpt('genesis', 2, 12, 24, '1:7', [16]), excerpt('chronicles', 261, 1, 12, '23:13', [5]), excerpt('chronicles', 304, 1, 9, '25:1', [1])],
    },
    {
        id: 'terah',
        title: ['שבעים לתרח, שבעים וחמש לאברם', 'Seventy for Terah, seventy-five for Abram'],
        reading: [
            'בפתיחת יחידת תרח נזכר גיל שבעים עם הולדת בניו. השם תרח מופיע בה שבע פעמים. המילה ה־70 היא הרן, בתוך ״לוט בן הרן בן בנו״. בפרשיה הבאה מפורש גילו של אברם בצאתו מחרן: שבעים וחמש. המילה ה־75 היא ויעבר, בפסוק המתאר את מעברו בארץ. בשתי פרשיות סמוכות הגיל הכתוב מפנה למילה אחרת בסיפור המשפחתי כשסופרים מתחילת כל פרשיה.',
            'Terah’s section opens with the age seventy and the birth of his sons. His name appears seven times. Word 70 is Haran, in “Lot son of Haran, his grandson.” The next section gives Abram’s age when he leaves Harran: seventy-five. Its 75th word is ויעבר (“and he passed through”), describing his passage through the land. Counting afresh from each section gives a narrative word at each stated age.',
        ],
        forms: [],
        excerpts: [excerpt('genesis', 41, 1, 11, '11:26', [2, 3]), excerpt('genesis', 41, 68, 72, '11:31', [70]), excerpt('genesis', 42, 40, 49, '12:4–5'), excerpt('genesis', 42, 75, 81, '12:6', [75])],
    },
    {
        id: 'sarah',
        title: ['שנות שרה ומדינות אסתר', 'Sarah’s years and Esther’s provinces'],
        reading: [
            'חיי שרה נמנים במאה שנה ועשרים שנה ושבע שנים. במגילת אסתר נמנות שלוש פעמים שבע ועשרים ומאה מדינה. אם בוחרים רק את שלוש מילות המספר, כולל אותיות החיבור בכתיבן, ״מאה ועשרים ושבע״ ו״שבע ועשרים ומאה״ מכילות אותן אותיות בסדר אחר. ביחידת הקבורה של שרה חוזר השם חת, שערכו בעשרות בא=0 הוא 127. אלה שלוש דרכים שבהן 127 קשור לקטעים: גיל, היקף ממלכה וערך של שם.',
            'Sarah’s lifespan is given as a hundred years, twenty years and seven years. Esther counts seven and twenty and a hundred provinces three times. Taking just the three numeral words, with their written conjunctions, gives the same letters in a different order: מאה ועשרים ושבע and שבע ועשרים ומאה. In Sarah’s burial section the name חת (Heth) recurs. Its Aleph-zero Tens value is 127. Here 127 serves as an age, a territorial count and the value of a name.',
        ],
        forms: ['חת'],
        excerpts: [excerpt('genesis', 55, 1, 12, '23:1', [4, 6, 8]), excerpt('genesis', 55, 30, 36, '23:3–4', [34]), excerpt('esther', 1, 7, 13, '1:1', [10, 11, 12]), excerpt('esther', 19, 69, 76, '8:9', [73, 74, 75]), excerpt('esther', 33, 22, 28, '9:30', [23, 24, 25])],
    },
    {
        id: 'eve',
        title: ['קריאת השם חוה', 'The naming of Eve'],
        reading: [
            'בדיבור אל האשה 16 מילים. בפרשיה הבאה, בספירה מתחילת ספר בראשית לפי הערך המילוני אשה, אשתו שבמילים ״ויקרא האדם שם אשתו חוה״ היא המופע ה־16. בא=0 גם חוה וגם חי שוות 16 ביחידות. הכתוב עצמו קושר בין השתיים במילים ״אם כל חי״.',
            'The address to the woman has 16 words. In the next section, counting forms tagged with the lemma אשה from the beginning of Genesis, אשתו in “the man called his wife’s name Eve” is occurrence 16. חוה and חי both have Units value 16 in Aleph-zero. The passage itself links the name to the phrase “mother of all living.”',
        ],
        forms: ['חוה', 'חי'],
        excerpts: [excerpt('genesis', 9, 1, 16, '3:16'), excerpt('genesis', 10, 49, 59, '3:20', [52, 53, 59])],
    },
];
