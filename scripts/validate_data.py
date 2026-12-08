#!/usr/bin/env python3
"""Validate the static legal-data registry without external dependencies."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []


def load_json(relative: str):
    path = ROOT / relative
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        errors.append(f"missing file: {relative}")
    except json.JSONDecodeError as exc:
        errors.append(f"invalid JSON {relative}: {exc}")
    return None


manifest = load_json("data/manifest.json")
if manifest:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(manifest.get("asOf", ""))):
        errors.append("data/manifest.json: asOf must be YYYY-MM-DD")
    for relative in manifest.get("datasets", []):
        path = (ROOT / "data" / relative.removeprefix("./")).resolve()
        if ROOT.resolve() not in path.parents:
            errors.append(f"dataset path escapes data directory: {relative}")
        elif not path.is_file():
            errors.append(f"dataset listed in manifest is missing: {relative}")
        else:
            try:
                json.loads(path.read_text(encoding="utf-8"))
            except json.JSONDecodeError as exc:
                errors.append(f"invalid JSON {relative}: {exc}")

catalog = load_json("data/catalog.json")
if catalog:
    ids = [item.get("id") for item in catalog.get("references", [])]
    if len(ids) != len(set(ids)):
        errors.append("data/catalog.json: duplicate reference id")
    for item in catalog.get("references", []):
        if not item.get("title") or not item.get("category"):
            errors.append(f"catalog item missing title/category: {item.get('id')}")
        for key in ("sourceUrl", "officialSourceUrl"):
            value = item.get(key)
            if value and not value.startswith(("https://", "http://", "#")):
                errors.append(f"catalog item {item.get('id')}: invalid {key}")

for relative, collection, key in [
    ("data/koap/chapter-12.json", "articles", 0),
    ("data/koap/procedure-articles.json", "articles", 0),
    ("data/pdd/sections.json", "sections", 0),
]:
    data = load_json(relative)
    if not data:
        continue
    values = [row[key] for row in data.get(collection, [])]
    if len(values) != len(set(values)):
        errors.append(f"{relative}: duplicate entry number")

detail = load_json("data/koap/12-7.json")
if detail:
    article = detail.get("article", {})
    if article.get("referenceId") != "koap12-12-7":
        errors.append("data/koap/12-7.json: unexpected article referenceId")
    parts = article.get("parts", [])
    part_ids = [part.get("id") for part in parts]
    if len(parts) != 4 or len(part_ids) != len(set(part_ids)):
        errors.append("data/koap/12-7.json: expected four uniquely identified article parts")
    fabula_ids: list[str] = []
    for part in parts:
        if not part.get("text") or not part.get("sanction"):
            errors.append(f"article part missing text or sanction: {part.get('id')}")
        for fabula in part.get("fabulas", []):
            fabula_ids.append(fabula.get("id"))
            field_ids = {field.get("id") for field in fabula.get("fields", [])}
            tokens = set(re.findall(r"\{\{([^}]+)\}\}", fabula.get("template", "")))
            missing_fields = tokens - field_ids
            if missing_fields:
                errors.append(f"fabula {fabula.get('id')}: template fields not defined: {sorted(missing_fields)}")
            for norm in fabula.get("legalBasis", []):
                if not norm.get("reference") or not norm.get("description"):
                    errors.append(f"fabula {fabula.get('id')}: incomplete legal basis entry")
                if not str(norm.get("url", "")).startswith("https://"):
                    errors.append(f"fabula {fabula.get('id')}: invalid legal basis URL")
    if len(fabula_ids) != len(set(fabula_ids)):
        errors.append("data/koap/12-7.json: duplicate fabula id")
    for source in article.get("sources", []):
        if not str(source.get("url", "")).startswith("https://"):
            errors.append(f"article source has invalid URL: {source.get('label')}")

updates = load_json("data/updates.json")
if updates:
    ids = [item.get("id") for item in updates.get("updates", [])]
    if len(ids) != len(set(ids)):
        errors.append("data/updates.json: duplicate update id")
    for item in updates.get("updates", []):
        if item.get("status") == "future" and item.get("effectiveFrom", "") <= updates.get("asOf", ""):
            errors.append(f"future update already effective or has invalid date: {item.get('id')}")

if errors:
    print("DATA VALIDATION FAILED")
    for error in errors:
        print(f"- {error}")
    sys.exit(1)

print("DATA VALIDATION PASSED")
print("- JSON files parse successfully")
print("- manifest datasets exist")
print("- catalogue and index identifiers are unique")
print("- future updates have a later effective date than the registry snapshot")
