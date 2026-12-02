"""Census of local word-value relations in the bundled MAM ketiv (standard library only)."""

import argparse
from collections import Counter, defaultdict
from functools import lru_cache
from hashlib import sha256
from itertools import accumulate, combinations
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CORPUS = ROOT / "public/corpus"
SNAPSHOT = ROOT / "src/core/researchOperatorCensus.json"
ALPHABET = "אבגדהוזחטיכלמנסעפצקרשת"
FINALS = str.maketrans("ךםןףץ", "כמנפצ")
TENS = (*range(11), *range(20, 131, 10))
HUNDREDS = (*range(11), *range(20, 101, 10), 200, 300, 400)
RULES = ("wordCount", "letterCount", "wordPosition", "repeatDistance",
         "previousWordCount", "nextWordCount", "zeroAddress", "sectionOrdinal", "centerMeasuresWords", "bothDimensions",
         "letterStart", "letterEnd", "formOccurrence", "mirrorSpelling", "sameWordBothDimensions",
         "localFrequency", "middleSelfPosition", "doubleCenter", "centerSeam", "repeatLattice",
         "prefixMeasuresWords", "suffixMeasuresWords", "frameSpelling", "adjacentEquivalent", "lemmaOccurrenceAndValues", "eveNaming")


@lru_cache(maxsize=None)
def values(word, origin):
    indices = [ALPHABET.index(ch) + origin for ch in word.translate(FINALS)]
    return (sum(indices), sum(TENS[i] for i in indices), sum(HUNDREDS[i] for i in indices))


def audit_unit(words, ordinal, origin, stats, expected, previous_size, next_size, lemmas):
    positions = defaultdict(list)
    for position, word in enumerate(words, 1):
        positions[word].append(position)
    size, letters = len(words), sum(map(len, words))
    boundaries = list(accumulate(map(len, words), initial=0))
    hits = {key: [] for key in RULES}
    vectors = [values(word, origin) for word in words]
    hits["mirrorSpelling"] = [(i + 1, size - i) for i in range(size // 2) if words[i] == words[-1-i]]
    hits["frameSpelling"] = [pair for pair in hits["mirrorSpelling"] if pair[0] == 1]
    hits["adjacentEquivalent"] = [(i, i + 1) for i in range(1, size)
                                  if words[i-1] != words[i] and vectors[i-1] == vectors[i]]
    for order, rule in [(range(size), "prefixMeasuresWords"), (reversed(range(size)), "suffixMeasuresWords")]:
        totals = (0, 0, 0)
        for i in order:
            totals = tuple(a + b for a, b in zip(vectors[i], totals))
            if size in totals:
                hits[rule].append((i + 1,))
    if size % 2:
        i = size // 2
        if i + 1 in vectors[i]:
            hits["middleSelfPosition"].append((i + 1,))
        if letters % 2 == 1 and boundaries[i] < (letters + 1) // 2 <= boundaries[i+1]:
            hits["doubleCenter"].append((i + 1,))
    elif size and boundaries[size // 2] * 2 == letters:
        hits["centerSeam"].append((size // 2,))
    for word, places in positions.items():
        u, t, h = values(word, origin)
        distinct = {u, t, h}
        count = len(places)
        for rule, target in [("localFrequency", count), ("previousWordCount", previous_size),
                             ("nextWordCount", next_size), ("wordCount", size), ("letterCount", letters),
                             ("sectionOrdinal", ordinal)]:
            if target in distinct:
                hits[rule].extend((p,) for p in places)
        if size in distinct:
            if size % 2 and (size + 1) // 2 in places:
                hits["centerMeasuresWords"].append(((size + 1) // 2,))
            if letters in distinct:
                hits["sameWordBothDimensions"].extend((p,) for p in places)
        hits["repeatLattice"].extend((b,) for a, b, c in zip(places, places[1:], places[2:]) if b - a == c - b)
        hits["wordPosition"].extend((p,) for p in places if p in distinct)
        hits["zeroAddress"].extend((p,) for p in places if p - 1 in distinct)
        hits["letterStart"].extend((p,) for p in places if boundaries[p - 1] + 1 in distinct)
        hits["letterEnd"].extend((p,) for p in places if boundaries[p] in distinct)
        hits["formOccurrence"].extend((p,) for n, p in enumerate(places, 1) if n in distinct)
        distances = Counter()
        for a, b in combinations(places, 2):
            distances[b - a] += 1
            if b - a in distinct:
                hits["repeatDistance"].append((a, b))
        for layer, value in zip(("U", "T", "H"), (u, t, h)):
            stats["wordCount"]["byLayer"][layer] += count if size == value else 0
            stats["letterCount"]["byLayer"][layer] += count if letters == value else 0
            stats["wordPosition"]["byLayer"][layer] += int(value in places)
            stats["repeatDistance"]["byLayer"][layer] += distances[value]
        # Exact expectations under a uniform shuffle of this unit's occurrences.
        expected["wordPosition"] += count * sum(1 <= v <= size for v in distinct) / size
        expected["zeroAddress"] += count * sum(0 <= v < size for v in distinct) / size
        if size > 1 and count > 1:
            slots = sum(size - v for v in distinct if 0 < v < size)
            expected["repeatDistance"] += slots * count * (count - 1) / (size * (size - 1))
    if hits["wordCount"] and hits["letterCount"]:
        # A whole-unit match has one witness, containing the union of the contributing positions.
        contributing = sorted(set(hits["wordCount"] + hits["letterCount"]))
        hits["bothDimensions"].append(tuple(p for (p,) in contributing))
    ranked = {p for p, entry in enumerate(lemmas, 1) if entry and entry[1] == previous_size}
    valued = {p for p, vector in enumerate(vectors, 1) if vector[0] == previous_size}
    if ranked and len({words[p - 1] for p in valued}) >= 2:
        hits["lemmaOccurrenceAndValues"].append(tuple(sorted(ranked | valued)))
    ishah = {p for p in ranked if lemmas[p - 1][0] == "802"}
    eve = {p for p in valued if words[p - 1] == "חוה"}
    living = {p for p in valued if words[p - 1] == "חי"}
    if ishah and eve and living:
        hits["eveNaming"].append(tuple(sorted(ishah | eve | living)))
    for rule, witnesses in hits.items():
        stats[rule]["cases"] += len(witnesses)
        stats[rule]["units"] += bool(witnesses)
    return hits


def census():
    manifest = json.loads((CORPUS / "manifest.json").read_text(encoding="utf-8"))
    checksum = sha256()
    sections = words_total = odd_units = repeated_pairs = units_with_repeats = 0
    modes = {mode: {key: {"units": 0, "cases": 0} for key in RULES}
             for mode in ("aleph-zero", "aleph-one")}
    expected = {mode: defaultdict(float) for mode in modes}
    distributions = {mode: {key: sha256() for key in RULES} for mode in modes}
    for stats in modes.values():
        for rule in ("wordCount", "letterCount", "wordPosition", "repeatDistance"):
            stats[rule]["byLayer"] = dict.fromkeys(("U", "T", "H"), 0)
    for division in manifest["divisions"]:
        for book in division["books"]:
            contents = (CORPUS / book["file"]).read_text(encoding="utf-8")
            checksum.update(contents.encode())
            book_sections = json.loads(contents)["sections"]
            lemmas = json.loads((CORPUS / "lemmas" / (book["slug"] + ".json")).read_bytes())["sections"]
            sizes = [len(section["calculationText"].split()) for section in book_sections]
            for index, section in enumerate(book_sections):
                words = section["calculationText"].split()
                sections += 1
                words_total += len(words)
                odd_units += len(words) % 2
                counts = defaultdict(int)
                for word in words:
                    repeated_pairs += counts[word]
                    counts[word] += 1
                units_with_repeats += int(len(counts) < len(words))
                for origin, (mode, stats) in enumerate(modes.items()):
                    hits = audit_unit(words, section["ordinal"], origin, stats, expected[mode],
                                      sizes[index - 1] if index else None,
                                      sizes[index + 1] if index + 1 < len(sizes) else None, lemmas[index])
                    for rule, matches in hits.items():
                        record = ";".join(",".join(map(str, witness)) for witness in sorted(matches))
                        distributions[mode][rule].update((record + "\n").encode("ascii"))
    for mode, stats in modes.items():
        for rule in RULES:
            stats[rule]["witnessPositionsHash"] = distributions[mode][rule].hexdigest()
    if (checksum.hexdigest(), sections, words_total) != (
        manifest["contentHash"], manifest["statistics"]["sections"], manifest["statistics"]["words"]
    ):
        raise ValueError("Book contents or corpus counts disagree with the manifest")
    return {"corpusHash": checksum.hexdigest(), "units": sections, "words": words_total,
            "oddUnits": odd_units, "sameFormPairs": repeated_pairs,
            "unitsWithRepeats": units_with_repeats, "modes": modes,
            "shuffleExpectations": {mode: {key: round(x, 2) for key, x in rows.items()}
                                    for mode, rows in expected.items()}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--write", action="store_true", help="refresh the app's reference counts")
    options.add_argument("--check", action="store_true", help="verify the checked-in census")
    args = parser.parse_args()
    result = census()
    if args.check:
        if result != json.loads(SNAPSHOT.read_text(encoding="utf-8")):
            raise SystemExit("Reference counts differ from the corpus census")
        print(f"Verified {result['units']} units and {result['words']} words.")
    elif args.write:
        SNAPSHOT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(result, indent=2))
