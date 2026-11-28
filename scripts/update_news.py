#!/usr/bin/env python3
"""Collect public fashion RSS headlines and preserve the previous list when nothing new appears."""
import hashlib
import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "news.json"
FEEDS = [
    ("HYPEBEAST", "https://hypebeast.com/feed"),
    ("Highsnobiety", "https://www.highsnobiety.com/feed/"),
    ("Sneaker News", "https://sneakernews.com/feed"),
    ("EU Kicks", "https://eukicks.com/feed/"),
]
KEYWORDS = re.compile(
    r"\b(fashion|streetwear|sneaker|sneakers|footwear|apparel|clothing|"
    r"collection|collab|collaboration|drop|release|nike|jordan|adidas|"
    r"new balance|asics|salomon|puma|supreme|palace|stussy|corteiz|"
    r"stone island|carhartt|ralph lauren|oakley|vans|hoka|reebok)\b",
    re.I,
)
IMAGE_TAGS = {"{http://search.yahoo.com/mrss/}content", "{http://search.yahoo.com/mrss/}thumbnail"}
ATOM = "{http://www.w3.org/2005/Atom}"

def clean(value):
    value = re.sub(r"<[^>]+>", " ", value or "")
    return re.sub(r"\s+", " ", html.unescape(value)).strip()

def parse_date(value):
    if not value:
        return datetime.now(timezone.utc)
    try:
        dt = parsedate_to_datetime(value)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
        except Exception:
            return datetime.now(timezone.utc)

def get_text(item, names):
    for name in names:
        node = item.find(name)
        if node is not None:
            value = node.attrib.get("href") or node.text
            if value:
                return value.strip()
    return ""

def extract_image(item, description):
    for node in item.iter():
        if node.tag in IMAGE_TAGS:
            url = node.attrib.get("url")
            if url:
                return url
        if node.tag == "enclosure" and node.attrib.get("type", "").startswith("image/"):
            return node.attrib.get("url", "")
    match = re.search(r'<img[^>]+src=["\']([^"\']+)', description or "", re.I)
    return html.unescape(match.group(1)) if match else ""

def extract_page_image(link):
    """Use the publisher's Open Graph image when the RSS entry has no image."""
    try:
        request = urllib.request.Request(
            link,
            headers={"User-Agent": "Mozilla/5.0 (compatible; STYLELAB-NewsBot/1.0)"},
        )
        with urllib.request.urlopen(request, timeout=12) as response:
            page = response.read(600000).decode("utf-8", errors="ignore")
        patterns = [
            r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)',
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
            r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)',
        ]
        for pattern in patterns:
            match = re.search(pattern, page, re.I)
            if match:
                image = html.unescape(match.group(1).strip())
                if image.startswith("https://"):
                    return image
    except Exception as exc:
        print(f"No article image for {link}: {exc}")
    return ""

def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else []
    by_id = {item.get("id"): item for item in old if item.get("id")}
    successful = 0
    added = 0

    for source, url in FEEDS:
        request = urllib.request.Request(url, headers={"User-Agent": "STYLELAB-NewsBot/1.0 (public RSS reader)"})
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                raw = response.read()
            root = ET.fromstring(raw)
            successful += 1
        except Exception as exc:
            print(f"Feed unavailable ({source}): {exc}")
            continue

        entries = root.findall(".//item")
        if not entries:
            entries = root.findall(f".//{ATOM}entry")

        for entry in entries:
            title = clean(get_text(entry, ["title", f"{ATOM}title"]))
            link = get_text(entry, ["link", f"{ATOM}link"])
            if not link:
                continue
            if link.startswith("/"):
                link = "https://" + url.split("/")[2] + link
            summary_raw = get_text(entry, ["description", "summary", f"{ATOM}summary", "content"])
            summary = clean(summary_raw)[:360]
            if not KEYWORDS.search(title + " " + summary):
                continue
            published_raw = get_text(entry, ["pubDate", "published", "updated", f"{ATOM}published", f"{ATOM}updated"])
            published = parse_date(published_raw).isoformat()
            image = extract_image(entry, summary_raw)
            if not image:
                image = extract_page_image(link)
            item_id = hashlib.sha256(link.encode("utf-8")).hexdigest()[:16]
            if item_id not in by_id:
                added += 1
            by_id[item_id] = {
                "id": item_id,
                "title": title or "Fashion update",
                "link": link,
                "published": published,
                "source": source,
                "summary": summary,
                "image": image,
            }

    if successful == 0:
        raise SystemExit("All RSS sources failed; previous news file was left untouched.")

    merged = sorted(by_id.values(), key=lambda item: item.get("published", ""), reverse=True)[:150]
    OUT.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Checked {successful}/{len(FEEDS)} sources; {added} new stories; {len(merged)} stories kept.")
    if added == 0:
        print("No new stories found. Previous news remains in the list.")

if __name__ == "__main__":
    main()
