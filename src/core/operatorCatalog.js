// Definitions counted independently by scripts/audit-research-operators.py.
const valueEquals = target => `U = ${target} or T = ${target} or H = ${target}`;
const wordCount = valueEquals('W');
const letterCount = valueEquals('L');

export const operatorCatalog = [
    { id: 'wordCount', shortName: 'אורך היחידה במילים', label: 'ערך המילה שווה למספר המילים ביחידה', domain: 'word', formula: wordCount },
    { id: 'previousWordCount', shortName: 'אורך היחידה הקודמת', label: 'ערך המילה שווה למספר המילים ביחידה הקודמת', domain: 'word', formula: valueEquals('prevW') },
    { id: 'lemmaOccurrenceAndValues', shortName: 'מופע מילוני וערכי כתיבים', witnessLabels: ['מופע {0} של ערך מילוני בספר', 'כתיבים שערך היחידות שלהם {0}'], label: 'מופע מילוני ושני כתיבים שערכם כאורך הפרשיה הקודמת', domain: 'unit',
        formula: 'count(lemmaOcc = prevW) > 0 and countForms(U = prevW) >= 2' },
    { id: 'nextWordCount', shortName: 'אורך היחידה הבאה', label: 'ערך המילה שווה למספר המילים ביחידה הבאה', domain: 'word', formula: valueEquals('nextW') },
    { id: 'letterCount', shortName: 'אורך היחידה באותיות', label: 'ערך המילה שווה למספר האותיות ביחידה', domain: 'word', formula: letterCount },
    { id: 'wordPosition', shortName: 'מיקום המילה', label: 'ערך המילה שווה למיקומה (מ־1)', domain: 'word', formula: valueEquals('pos') },
    { id: 'zeroAddress', shortName: 'מיקום מאפס', label: 'ערך המילה שווה לכתובתה (מ־0)', domain: 'word', formula: valueEquals('pos0') },
    { id: 'sectionOrdinal', shortName: 'מספר הפרשיה', label: 'ערך המילה שווה למספר הפרשיה בספר', domain: 'word', formula: valueEquals('section') },
    { id: 'letterStart', shortName: 'מיקום אות הפתיחה', label: 'ערך המילה שווה למיקום האות הראשונה שלה', domain: 'word', formula: valueEquals('start') },
    { id: 'letterEnd', shortName: 'מיקום אות הסיום', label: 'ערך המילה שווה למיקום האות האחרונה שלה', domain: 'word', formula: valueEquals('end') },
    { id: 'formOccurrence', shortName: 'מספר המופע', label: 'ערך המילה שווה למספרו הסידורי של המופע באותו כתיב', domain: 'word', formula: valueEquals('occ') },
    { id: 'centerMeasuresWords', shortName: 'ערך המילה האמצעית', label: 'ערך המילה האמצעית שווה למספר המילים ביחידה', domain: 'word', formula: `(${wordCount}) and 2 * pos = W + 1` },
    { id: 'repeatDistance', shortName: 'מרחק בין מופעים', label: 'ערך המילה שווה למרחק בין שני מופעיה', domain: 'repeat', formula: valueEquals('gap') },
    { id: 'mirrorSpelling', shortName: 'כתיב במיקומי ראי', label: 'אותו כתיב בשני מקומות סימטריים ביחידה', domain: 'mirror', formula: 'form = b.form' },
    { id: 'sameWordBothDimensions', shortName: 'שתי ספירות במילה אחת', label: 'אותה מילה מתאימה למספר המילים ולמספר האותיות', domain: 'word', formula: `(${wordCount}) and (${letterCount})` },
    { id: 'bothDimensions', witnessLabels: ['מספר המילים', 'מספר האותיות'], shortName: 'ספירת מילים ואותיות', label: 'ביחידה יש התאמה למספר המילים והתאמה למספר האותיות', domain: 'unit', formula: `count(${wordCount}) > 0 and count(${letterCount}) > 0` },
    { id: 'localFrequency', shortName: 'שכיחות הכתיב', label: 'ערך המילה שווה למספר מופעי הכתיב ביחידה', domain: 'word', formula: valueEquals('freq') },
    { id: 'middleSelfPosition', shortName: 'מיקום המילה האמצעית', label: 'ערך המילה האמצעית שווה למיקומה', domain: 'word', formula: `2 * pos = W + 1 and (${valueEquals('pos')})` },
    { id: 'doubleCenter', shortName: 'מפגש המרכזים', label: 'המילה האמצעית מכילה את האות האמצעית', domain: 'word', formula: '2 * pos = W + 1 and L % 2 = 1 and 2 * start <= L + 1 and 2 * end >= L + 1' },
    { id: 'centerSeam', shortName: 'מרכז בין מילים', label: 'אמצע המילים ואמצע האותיות נופלים באותו רווח', domain: 'word', formula: '2 * pos = W and 2 * end = L' },
    { id: 'repeatLattice', shortName: 'מרווחים שווים', label: 'שלושה מופעים רצופים של אותו כתיב במרווחים שווים', domain: 'word', formula: 'prevGap = nextGap' },
    { id: 'prefixMeasuresWords', shortName: 'סכום מתחילת היחידה', label: 'סכום הערכים מתחילת היחידה שווה למספר המילים', domain: 'word', formula: 'prefixU = W or prefixT = W or prefixH = W' },
    { id: 'suffixMeasuresWords', shortName: 'סכום עד סוף היחידה', label: 'סכום הערכים עד סוף היחידה שווה למספר המילים', domain: 'word', formula: 'suffixU = W or suffixT = W or suffixH = W' },
    { id: 'frameSpelling', shortName: 'כתיב בקצוות', label: 'המילה הראשונה והאחרונה זהות בכתיבן', domain: 'mirror', formula: 'pos = 1 and form = b.form' },
    { id: 'adjacentEquivalent', shortName: 'ערכים שווים בשכנות', label: 'כתיבים סמוכים שונים שווים בכל שלוש השכבות', domain: 'adjacent', formula: 'form != b.form and U = b.U and T = b.T and H = b.H' },
];

export const eveNamingExample = {
    id: 'eveNaming', label: 'קריאת השם חוה', domain: 'unit', scope: 'genesis',
    witnessLabels: ['מופע {0} של אשה בספר', 'חוה בערך יחידות {0}', 'חי בערך יחידות {0}'],
    description: 'הבדיקה מחפשת בפרשיה אחת את מופע הערך המילוני אשה ואת הכתיבים חוה וחי. מספר המופע ושני ערכי היחידות מושווים לאורך הפרשיה הקודמת.',
    formula: 'count(lemma = "802" and lemmaOcc = prevW) > 0 and count(form = "חוה" and U = prevW) > 0 and count(form = "חי" and U = prevW) > 0',
};
