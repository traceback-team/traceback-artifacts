"""Render the single Pages entry point from the subject/topic catalog."""

from __future__ import annotations

import argparse
import json
from hashlib import sha256
from html import escape
from pathlib import Path
from urllib.parse import urlsplit


SITE = Path(__file__).resolve().parents[1] / "docs" / "artifact"
CATALOG = SITE / "catalog.json"
OUTPUT = SITE / "index.html"
INDEX_STYLES = SITE / "styles" / "index.css"


def load_catalog() -> dict:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    collections = catalog["collections"]
    subjects = catalog["subjects"]
    seen_tree_ids: set[str] = set()
    seen_doc_ids: set[str] = set()
    seen_paths: set[str] = set()
    collection_ids: set[str] = set()
    for collection in collections:
        collection_id = collection["id"]
        if collection_id in collection_ids:
            raise ValueError(f"duplicate collection id: {collection_id}")
        collection_ids.add(collection_id)
    for subject in subjects:
        subject_id = subject["id"]
        if subject_id in seen_tree_ids:
            raise ValueError(f"duplicate subject id: {subject_id}")
        seen_tree_ids.add(subject_id)
        if subject["collection"] not in collection_ids:
            raise ValueError(f"unknown collection for subject {subject_id}: {subject['collection']}")
        for topic in subject["topics"]:
            topic_id = f"{subject_id}-{topic['id']}"
            if topic_id in seen_tree_ids:
                raise ValueError(f"duplicate topic id: {topic_id}")
            seen_tree_ids.add(topic_id)
            for item in topic["artifacts"]:
                doc_id = item.get("id")
                if not doc_id or doc_id in seen_doc_ids:
                    raise ValueError(f"missing or duplicate artifact id: {doc_id}")
                seen_doc_ids.add(doc_id)
                href = item["href"]
                url = urlsplit(href)
                if url.scheme or url.netloc or href.startswith("/") or ".." in Path(url.path).parts:
                    raise ValueError(f"catalog path must be inside docs/artifact: {href}")
                target = (SITE / url.path).resolve()
                if not target.is_relative_to(SITE.resolve()) or not target.is_file():
                    raise ValueError(f"catalog target missing: {href}")
                if href in seen_paths:
                    raise ValueError(f"duplicate catalog artifact: {href}")
                seen_paths.add(href)
    return catalog


def _render_topic(subject: dict, topic: dict) -> str:
    rows = "".join(
        f'<li><a href="{escape(item["href"])}"><strong>{escape(item["title"])}</strong>'
        f'<span>{escape(item["description"])}</span></a></li>'
        for item in topic["artifacts"]
    )
    return (
        f'<section class="topic" id="view=topic:{escape(subject["id"])}:{escape(topic["id"])}">'
        f'<div><h4>{escape(topic["title"])}</h4><p>{escape(topic["description"])}</p></div><ol>{rows}</ol></section>'
    )


def _render_subject(subject: dict) -> str:
    topics = "".join(_render_topic(subject, topic) for topic in subject["topics"])
    return (
        f'<section class="subject" id="view=subject:{escape(subject["id"])}"><h3>{escape(subject["title"])}</h3>'
        f'<p>{escape(subject["description"])}</p>{topics}</section>'
    )


def render(catalog: dict) -> str:
    # The view=... ids keep previously shared index links working.
    jumps: list[str] = []
    sections: list[str] = []
    for collection in catalog["collections"]:
        subjects = [subject for subject in catalog["subjects"] if subject["collection"] == collection["id"]]
        collection_id = escape(collection["id"])
        count = sum(len(topic["artifacts"]) for subject in subjects for topic in subject["topics"])
        jumps.append(
            f'<a class="{collection_id}" href="#view=collection:{collection_id}"><strong>{escape(collection["title"])}</strong>'
            f'<span>{escape(collection["description"])}</span><small>문서 {count}개</small></a>'
        )
        sections.append(
            f'<section class="collection {collection_id}" id="view=collection:{collection_id}">'
            f'<h2>{escape(collection["title"])}</h2>{"".join(_render_subject(subject) for subject in subjects)}</section>'
        )

    style_version = sha256(INDEX_STYLES.read_bytes()).hexdigest()[:12]
    return f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="TRACEBACK 프로젝트 문서와 개념 학습 자료를 탐색하는 기술 문서 허브">
<title>TRACEBACK DOCS</title><link rel="stylesheet" href="styles/index.css?v={style_version}"></head>
<body><main><header class="hero"><h1>TRACEBACK 문서</h1><nav class="jumps" aria-label="문서 영역">{"".join(jumps)}</nav></header>
{"".join(sections)}
<footer>GitHub Pages의 공개 문서입니다. 실제 환경 상태는 각 문서의 확인 날짜와 근거 revision을 기준으로 읽으세요.</footer></main>
<button class="pdf" type="button" onclick="window.print()">PDF로 저장</button><script src="navigation.js?v=5" defer></script></body></html>'''


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail if index.html is not regenerated")
    args = parser.parse_args()
    content = render(load_catalog())
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text(encoding="utf-8") != content:
            raise SystemExit("docs/artifact/index.html is stale; run python3 scripts/build_index.py")
        print("Catalog and index.html match")
    else:
        OUTPUT.write_text(content, encoding="utf-8")
        print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
