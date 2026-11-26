#!/usr/bin/env python3
"""Prepare a catalogue candidate from an extracted LiD snapshot and an OET data file.

The offline JS build uses the reviewed candidate committed as question-source.json.
"""
import argparse
import hashlib
import itertools
import json
import re
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path


KEYS = "abcd"
PINNED_UPSTREAM = "27e16473b38c90d297eb9e0c06492a8080dec873"
PINNED_KEYS = "8c423561f29999468d682e0291771d63d30645cf"
PINNED_HASHES = {
    "questions-core.json": "6871a670230f361ed44ebbe2e2a9953ae99ea62b699dcd348dae138e40435db9",
    "translation-en.json": "37fc2db333042681837b888293837210cf59d338819d0fe95a8ab3ec1bdc7841",
    "oet-questions.json": "ac5c9939fbce68bcb5091f1fe946a75bccbfb59d74fbab135c9b7a6d80792720",
    "context-de.json": "5cc423e76b88441f910b82de4e200aadbe77afa2f9073ef4ccfe580b797f62be",
    "context-en.json": "2edd2494335a1430985433955beaf3e560bdd33ea88d30d1ee54c47bb48b0aa4",
}


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def normalized(text):
    text = unicodedata.normalize("NFKD", text).casefold().replace("е", "e").replace("а", "a")
    text = re.sub(r"^bild\s+([1-4])\.?$", r"\1", text)
    return "".join(char for char in text if char.isalnum())


def match(text, candidate):
    first, second = normalized(text), normalized(candidate)
    if first == second:
        return 1
    ratio = SequenceMatcher(None, first, second).ratio()
    words = lambda value: sorted(re.findall(r"\w+", value.casefold()))
    if words(text) == words(candidate):
        return 0.99
    # A number is the answer in several questions. Do not equate 4 with 5.
    if first.isdecimal() and second.isdecimal():
        return 0
    return ratio


def choice_order(previous, official, preserve_correct):
    choices = official["answers"]
    permutations = itertools.permutations(KEYS)
    if preserve_correct:
        offset = KEYS.index(previous["solution"])
        permutations = (order for order in permutations if order[offset] == official["solution"])
    similarities = {(key, target): match(previous[key], choices[target]) for key in KEYS for target in KEYS}
    return max(permutations, key=lambda order: sum(similarities[key, target] for key, target in zip(KEYS, order)))


def concise(text, answer, english=False):
    prefix = ("Correct answer: " if english else "Richtige Antwort: ") + answer.rstrip(".")
    if text.startswith(prefix):
        text = text[len(prefix):].lstrip(". ")
    lines = re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ])", text)
    filler = re.compile(r"^(?:Die (?:folgende )?Frage (?:bezieht|zielt|prüft|fordert|beschäftigt)|"
                        r"In (?:dieser Frage|dieser Aufgabe|einem Quiz)|Die richtige Antwort ergibt sich|"
                        r"The (?:following )?question (?:refers|relates|aims|tests|asks|deals)|"
                        r"This (?:task is about|question assesses)|The correct answer follows)", re.I)
    references_letter = re.compile(r"\b(?:Antwort|answer|option|choice)\s*(?:ist|is|lautet)?\s*[\"„“']?[a-d]\s*[:.)\"“']", re.I)
    return " ".join(line for line in lines if line and not filler.search(line) and not references_letter.search(line)).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, required=True)
    parser.add_argument("--oet", type=Path, required=True)
    parser.add_argument("--preserve-order-from", type=Path, default=Path("questions.js"))
    parser.add_argument("--mapping", type=Path, default=Path("scripts/bamf-number-map.json"))
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if args.output.resolve() == Path("scripts/question-source.json").resolve():
        raise ValueError("Write a separate candidate for review before replacing the source snapshot.")
    web = args.upstream / "src/web"
    core = web / "data/questions-core.json"
    translation = web / "public/data/translations/en.json"
    context_de = web / "public/data/context/de.json"
    context_en = web / "public/data/context/en.json"
    checksums = {
        "questions-core.json": sha(core), "translation-en.json": sha(translation),
        "oet-questions.json": sha(args.oet), "context-de.json": sha(context_de), "context-en.json": sha(context_en),
    }
    if checksums != PINNED_HASHES:
        raise ValueError("Source checksums differ from the pinned revision. Review the upstream source before updating the pins.")
    data = load(args.oet)
    upstream = load(core)
    mapping = load(args.mapping)
    if len(upstream) != 460 or len(mapping) != 460 or len(set(mapping.values())) != 460 or len(data["questions"]) != 460:
        raise ValueError("Both inputs and the question map must contain 460 distinct records.")
    official = {item["id"]: item for item in data["questions"]}
    old = args.preserve_order_from.read_text(encoding="utf-8")
    previous = {item["num"]: item for item in json.loads(old[old.index("["):].strip().removesuffix(";"))}
    english, german_context, english_context = load(translation), load(context_de), load(context_en)
    results = []
    for source in upstream:
        stable = source["num"]
        row = official[mapping[stable]]
        old_item = previous.get(stable)
        reference = old_item or source
        order = choice_order(reference, row, old_item is not None)
        solution = KEYS[order.index(row["solution"])]
        if row["stateCode"] != (stable.split("-")[0] if "-" in stable else None):
            raise ValueError(f"{stable}: state mismatch")
        localized = old_item["en"] if old_item else english[stable]
        de = concise(old_item["context"], old_item[old_item["solution"]]) if old_item else ""
        en = concise(localized.get("context", ""), localized[reference["solution"]], True)
        de = de or concise(german_context[stable], source[source["solution"]])
        en = en or concise(english_context[stable], english[stable][source["solution"]], True)
        choices = {key: row["answers"][target] for key, target in zip(KEYS, order)}
        image = None
        if source["image"] not in ("-", None):
            image = (old_item or {}).get("image") or f"assets/questions/{stable.lower()}.webp"
        official_number = row["id"] if row["stateCode"] else str(row["officialNumber"])
        result = {
            "num": stable, "state": row["stateCode"], "officialNumber": official_number,
            "bamfId": row["bamfInternalId"], "page": row["sourcePage"], "question": row["question"], **choices,
            "solution": solution, "checkedAnswer": row["answers"][row["solution"]], "image": image,
            "category": (old_item or source)["category"].strip("'"),
            "context": de, "en": {**localized, "context": en}
        }
        results.append(result)
    snapshot = {
        "revision": PINNED_UPSTREAM, "answerKeyRevision": PINNED_KEYS, "answerKeyVersion": data["datasetVersion"],
        "catalogueVersion": "07.05.2025", "sources": data["source"],
        "checksums": checksums,
        "questions": results
    }
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
