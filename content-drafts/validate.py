"""Verify the Bulgarian content draft against the catalog shipped in this worktree."""
from pathlib import Path
import json
import re
import sys

HERE = Path(__file__).resolve().parent
errors = []
CYRILLIC = re.compile(r"[А-Яа-яЍѝ]")
PLACEHOLDER = re.compile(r"\b(?:lorem ipsum|dolor sit amet|dummy text|placeholder|todo|tbd|tbc|fill in|coming soon)\b", re.I)

def load(path):
    def unique(entries):
        result = {}
        for key, value in entries:
            if key in result:
                raise ValueError(f"{path.name}: duplicate JSON key {key}")
            result[key] = value
        return result
    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)

def get_map(file, keys):
    output = load(HERE / file)
    if not isinstance(output, dict):
        raise ValueError(f"{file}: expected an object keyed by ID")
    for key in sorted(keys - output.keys()):
        errors.append(f"{file}: missing {key}")
    for key in sorted(output.keys() - keys):
        errors.append(f"{file}: unknown {key}")
    return output

def check_text(value, key, upper, sentence_range=None):
    if not isinstance(value, str) or not value.strip() or value != value.strip():
        errors.append(f"{key}: expected non-empty trimmed text")
        return
    if len(value) > upper:
        errors.append(f"{key}: {len(value)} characters, limit {upper}")
    if not CYRILLIC.search(value) or PLACEHOLDER.search(value):
        errors.append(f"{key}: requires Bulgarian text without placeholder copy")
    if sentence_range:
        count = len(re.findall(r"[.!?](?=\s+[А-ЯЍA-Z]|$)", value))
        start, end = sentence_range
        if not start <= count <= end or value[-1] not in ".!?":
            errors.append(f"{key}: {count} sentences, expected {start}–{end}")

def main():
    source = HERE.parent / "data"
    series = load(source / "catalog.json")["series"]
    categories = load(source / "categories.json")
    series_ids = {row["id"] for row in series}
    category_ids = {row["id"] for row in categories}
    all_options = [v for item in series for v in item["variants"]]
    image_status = {v["id"]: bool(v["images"]) for v in all_options}
    if len(series_ids) != len(series) or len(category_ids) != len(categories) or len(image_status) != len(all_options):
        errors.append("Duplicate source ID.")
    for key, value in get_map("product-types.json", series_ids).items():
        check_text(value, f"product type {key}", 55)
    for key, value in get_map("series-summaries.json", series_ids).items():
        check_text(value, f"summary {key}", 200, (1, 2))
    for key, value in get_map("category-intros.json", category_ids).items():
        if not isinstance(value, dict) or set(value) != {"intro", "seoTitle", "metaDescription"}:
            errors.append(f"category {key}: invalid fields")
            continue
        check_text(value["intro"], f"category intro {key}", 350, (2, 4))
        check_text(value["seoTitle"], f"SEO title {key}", 60)
        check_text(value["metaDescription"], f"meta description {key}", 155)
    for key, value in get_map("image-alt.json", set(image_status)).items():
        if image_status.get(key):
            check_text(value, f"alt {key}", 125)
        elif value is not None:
            errors.append(f"alt {key}: must be null for a variant without a photo")
    for file in ("pages.md", "README.md", "gaps.md"):
        contents = (HERE / file).read_text(encoding="utf8")
        if not CYRILLIC.search(contents) or PLACEHOLDER.search(contents):
            errors.append(f"{file}: requires Bulgarian text without Latin placeholders")
    pages = (HERE / "pages.md").read_text(encoding="utf8")
    questions = re.findall(r"^\d+\. \*\*[^*\n]+\?\*\*", pages, re.M)
    if not 8 <= len(questions) <= 12:
        errors.append(f"pages.md: expected 8–12 FAQ questions, got {len(questions)}.")
    if errors:
        print("\n".join(errors[:50]), file=sys.stderr)
        print(f"FAILED: {len(errors)} issue(s).", file=sys.stderr)
        return 1
    print(f"PASS: {len(series_ids)} series, {len(category_ids)} categories, {len(image_status)} variants, "
          f"{sum(image_status.values())} primary photo alts, {len(questions)} FAQ questions.")
    print("JSON, duplicate keys, ID coverage, length, sentence counts and Bulgarian text checks passed.")
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(f"FAILED: {error}", file=sys.stderr)
        sys.exit(1)

