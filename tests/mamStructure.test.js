import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLetterTable } from '../src/core/analysisCore.js';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const books = read('public/corpus/manifest.json').divisions.flatMap(d => d.books);
const sections = new Map(books.flatMap(b => read('public/corpus/' + b.file).sections
    .map(s => [s.id, s.calculationText.split(' ')])));
const cards = new Map(read('src/data/mamFindings.json').items.map(c => [c.key, c]));
const tables = ['aleph-zero', 'aleph-one'].map(mode => buildLetterTable(mode));
function value(text, origin = 0) {
    return ['u', 't', 'h'].map(layer => [...text].reduce((sum, ch) => sum + tables[origin].get(ch)[layer], 0));
}
const u = word => value(word)[0];
const len = words => words.join('').length;
const indices = (w, token) => w.flatMap((t,i) => t === token ? [i+1] : []);
const section = (book, i) => sections.get(book + '-' + String(i).padStart(4,'0'));
const start = (w, n) => len(w.slice(0,n-1))+1;
const span = (w, n) => [start(w,n),len(w.slice(0,n))];
const ps = i => section('psalms',i);
const nm = i => section('numbers',i);
const gen = i => section('genesis',i);
const ex = i => section('exodus',i);

test('structural comparisons have reciprocal links and one-based measurements', () => {
    const keys = 'WEEK87 VAV87 WORK58 RULEWORK DAYSEVEN MONTH150 SABBATH HOUSE52 NAMES52 ANSWER98 FATHERS42 PREFIX44 AARON40 ORDER132 AARONMID HANDS329 SHIELD30 CAMP461 REST34 LEV9 PERSON209 HOUSE209 DOUBLE160 GAP63 CAMP85 FRUIT209';
    for (const key of keys.split(' ')) {
        const card = cards.get(key);
        assert.ok(card?.anchors.length && card.links.length, key);
        for (const other of card.links) assert.ok(cards.get(other).links.includes(key));
        for (const {id, passages} of card.anchors) {
            const w = sections.get(id);
            for (const p of passages) {
                assert.deepEqual([p.word,p.first,p.back,p.length,p.letters],
                    [w[p.n-1],start(w,p.n),w.length+1-p.n,w.length,len(w)],key);
            }
        }
    }
});

test('the middle day, the middle word, and counts from the start of the week', () => {
    const days = [1,2,3,4,5,6,7].map(gen);
    const week = days.flat(), d = gen(4);
    assert.deepEqual([days[0].length,days[6].length,week.length,week[234],gen(5)[6]],[52,35,469,'חיה','חיה']);
    assert.deepEqual([d.length,len(d),indices(d,'לממשלת'),span(d,35),week[193]],[69,298,[35,40],[150,155],'לממשלת']);
    const vav = indices([...week.join('')],'ו');
    assert.deepEqual([u(d[34]),vav.length,vav[86],start(week,211),week[210],d[51]],[87,194,830,830,'ולמשל','ולמשל']);
    const sums = days.map(w => u(w.join('')));
    assert.deepEqual(sums,[1744,1504,2549,2766,2219,5197,1394]);
    assert.deepEqual([u(week[0]),u(week.join(''))],[70,17373]);
    assert.deepEqual(sums.map(n => n % 9),[7,1,2,3,5,4,8]);
    assert.deepEqual(indices(gen(7),'מלאכתו'),[10,17,31]);
    assert.deepEqual([10,17,31].map(i => gen(7).slice(i,i+2).join(' ')),['אשר עשה','אשר עשה','אשר ברא']);
    assert.equal(u('השביעי'),10+17+31);
    assert.deepEqual(value('ולמשל'),[59,185,275]);
    assert.deepEqual(value('מלאכתו'),[59,185,365]);
    const k = section('kings',57);
    assert.deepEqual(span(k,40),[150,155]);
    assert.equal(k.slice(34,40).join(' '),'בירח האתנים בחג הוא החדש השביעי');
    assert.equal(section('chronicles',406).slice(31,35).join(' '),'בחג הוא החדש השבעי');
});

test('including the preceding section moves the letter centre or separates equal starts', () => {
    const b = ps(174);
    assert.equal(ps(173).join(' '),'מזמור שיר ליום השבת');
    for (const [w,n,word,mid,rank,count] of [[b,56,'יהוה',222,24,46],[ps(173).concat(b),58,'מרום',230,25,48]]) {
        const vs = indices([...w.join('')],'ו');
        assert.deepEqual([w[n-1],start(w,n)+2,(len(w)+1)/2,vs[rank-1],vs.length],[word,mid,mid,mid,count]);
    }
    assert.deepEqual([u('מרום'),value('מרום',1)[0]],[48,52]);
    for (const w of [b,ps(7)]) {
        assert.deepEqual([w.length,len(w.slice(52,56)),len(w.slice(56)),w[59]],[108,16,220,'יהוה']);
        const starts = w.flatMap((_,i) => w.slice(i,i+3).join(' ')==='כל פעלי און' ? [i+1] : []);
        assert.deepEqual(starts,w===b ? [47,66] : [39]);
    }
    assert.deepEqual([indices(b,'יהוה'),indices(b,'ליהוה')],[[21,29,56,60,91,104],[3]]);
    for (const [i,n,x] of [[146,32,184],[192,18,181]]) {
        const w=ps(i), prefix=ps(i-1);
        assert.deepEqual([w[n-1],w[41],span(w,42),prefix.length,start(prefix.concat(w),44)],['עשה','אבותינו',[175,181],2,x]);
    }
    assert.deepEqual([ps(192)[38],u('עשה'),value('עשה')[1],value('עשה',1)[0]],['אבותינו',39,174,42]);
    for (const [w,n,end] of [[nm(74),107,399],[ps(22),27,98]]) {
        assert.ok(w.join(' ').includes('עד אנה'));
        assert.deepEqual([w[n-1],len(w.slice(0,n)),len(w)/2],['יהוה',end,end]);
    }
});

test('two commands to Aaron and the two aligned halves', () => {
    const hits = [...sections.values()].filter(w => w[39] === 'יהוה');
    assert.equal(hits.length,43);
    assert.deepEqual(hits.filter(w=>start(w,40)===145),[ex(16),nm(88)]);
    for (const [w,i,lens] of [[ex(16),6,[5,4,3]],[nm(88),18,[3,4,5]]]) {
        assert.equal(w.slice(i-1,i+2).join(' '),'אל אהרן קח');
        assert.equal(len(w.slice(0,36)),132);
        assert.deepEqual(w.slice(36,39).map(x => x.length),lens);
    }
    assert.deepEqual([value('אהרן',1)[0],value('אהרן')[1]],[40,144]);
    for (const [w,n,words,half] of [[nm(88),46,'כאשר דבר משה',170],[section('deuteronomy',216),43,'כאשר מת אהרן',144]]) {
        assert.deepEqual([w.slice(n-2,n+1).join(' '),w.length,len(w.slice(0,n)),len(w)/2],[words,2*n-1,half,half]);
    }
    const w=nm(58);
    assert.deepEqual([w[62],span(w,63),[64,85].map(n=>[start(w,n),len(w.slice(0,n+1)),w.slice(n-1,n+1).join(' ')])],
        ['ישראל',[235,239],[[240,246,'את ידיהם'],[323,329,'את ידיהם']]]);
    assert.deepEqual([value('ישראל'),value('ישראל',1)[0]],[[59,239,329],64]);
});

test('the letter difference returns to zero between מגן and העיר', () => {
    const a=section('kings',187), b=section('isaiah',133);
    for (const w of [a,b]) assert.deepEqual([w[18],len(w.slice(0,26)),w[29],start(w,30)],['מגן',84,'העיר',94]);
    assert.deepEqual(a.slice(0,33).flatMap((x,i)=>x!==b[i]?[[i+1,x,b[i]]]:[]),
        [[9,'יבא','יבוא'],[26,'יבא','בא'],[33,'יבא','יבוא']]);
    assert.deepEqual(value('מגן',1).slice(0,2),[30,93]);
});

test('camp instructions, opening roots and the return of the ark', () => {
    const lines=[nm(16).slice(7,21),nm(17).slice(0,11),nm(19).slice(0,11)];
    assert.deepEqual(lines.map(w=>[len(w),u(w.join(''))]),[[53,461],[51,461],[49,461]]);
    const w=nm(18);
    assert.deepEqual([w.length,len(w),w[7],start(w,8)],[15,58,'כאשר',30]);
    assert.deepEqual([start(w,9),len(w.slice(0,11)),start(w,15)],[34,43,52]);
    assert.deepEqual([w[8],w[10],w[14]].map(u),[34,43,52]);
    const eligible=[...sections].filter(([,words])=>words.length>=9);
    assert.equal(eligible.length,3158);
    const hits=eligible.filter(([,words])=>new Set(words.slice(0,9).map(x=>1+(u(x)-1)%9)).size===9);
    assert.deepEqual(hits.map(([id])=>id).sort(),['esther-0019','numbers-0018','numbers-0095']);
    assert.deepEqual([nm(18)[4],nm(95)[6]],['הלוים','הלוים']);
    assert.deepEqual([nm(66).length,len(nm(66)),len(nm(66).slice(0,12)),len(nm(66).slice(12)),nm(66)[12]],
        [19,85,54,31,'ובנחה']);
    assert.deepEqual(value('נון'),[31,85,85]);
});

test('households, names at mirrored positions and book counts', () => {
    const units=[...sections.values()];
    const a=ex(1), b=section('song-of-songs',18);
    const matches=units.filter(w=>len(w)===209);
    assert.equal(matches.length,6);
    assert.deepEqual(matches.filter(w=>w.includes('איש')),[a,b]);
    assert.deepEqual([a[8],b[47],b.length,len(b.slice(47))],['איש','איש',56,29]);
    assert.deepEqual([value('איש'),u('אישוביתו'),a[28],a[27],gen(79)[208]],[[29,119,209],70,'שבעים','יעקב','יעקב']);
    assert.deepEqual([gen(77).slice(695,698).join(' '),gen(79).slice(133,136).join(' '),a.includes('אפרים'),value('אפרים')],
        ['אפרים כי הפרני','מנשה ואת אפרים',false,[56,209,209]]);
    for (const [i,places,back] of [[109,[7,15,31],[36,28,12]],[188,[9,28],[31,12]]]) {
        const w=section('isaiah',i);
        assert.equal(len(w),160);
        assert.deepEqual(indices(w,'יעקב'),places);
        assert.deepEqual(places.map(n=>w.length+1-n),back);
    }
    assert.equal(value('יעקב')[2],160);
    const count=(prefix,word)=>[...sections].filter(([id])=>id.startsWith(prefix))
        .reduce((s,[,words])=>s+indices(words,word).length,0);
    assert.deepEqual([count('genesis-','אלוף'),count('exodus-','מועד'),units.filter(w=>w.includes('מועד')).length,count('','מועד')],
        [32,35,98,161]);
    assert.deepEqual([value('אלוף'),value('מועד')],[[32,95,95],[35,98,98]]);
});
