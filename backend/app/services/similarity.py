import re
from backend.app.schemas import ReportResponse

STOPWORDS = {
    "the", "and", "for", "with", "from", "that", "this", "near", "main",
    "road", "street", "area", "is", "are", "was", "were", "on", "in", "at",
    "of", "to", "a", "an", "big", "large", "small", "issue", "problem",
}


def _tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9\u0B80-\u0BFF\u0900-\u097F]+", text.lower())
    return {w for w in words if len(w) > 2 and w not in STOPWORDS}


def build_group_suggestions(reports: list[ReportResponse]) -> list[dict]:
    by_category: dict[str, list[ReportResponse]] = {}
    for rep in reports:
        by_category.setdefault(rep.category, []).append(rep)

    suggestions: list[dict] = []
    for category, cat_reports in by_category.items():
        if len(cat_reports) < 2:
            continue

        visited: set[str] = set()
        for i, base in enumerate(cat_reports):
            if base.id in visited:
                continue

            cluster = [base]
            base_tokens = _tokens(f"{base.description} {base.location_text}")
            base_loc_tokens = _tokens(base.location_text)
            shared_locations: set[str] = set()
            shared_terms: set[str] = set()

            for other in cat_reports[i + 1 :]:
                if other.id in visited:
                    continue
                other_tokens = _tokens(f"{other.description} {other.location_text}")
                other_loc_tokens = _tokens(other.location_text)

                common_terms = base_tokens & other_tokens
                common_locs = base_loc_tokens & other_loc_tokens

                if common_locs or len(common_terms) >= 2:
                    cluster.append(other)
                    visited.add(other.id)
                    shared_locations.update(common_locs)
                    shared_terms.update(common_terms)

            if len(cluster) >= 2:
                visited.add(base.id)
                loc_label = ", ".join(sorted(shared_locations)) if shared_locations else None
                reason_parts = [f"Same category ({category})"]
                if loc_label:
                    reason_parts.append(f"matching location terms: {loc_label}")
                if shared_terms:
                    reason_parts.append(f"shared keywords: {', '.join(sorted(shared_terms)[:4])}")

                suggestions.append(
                    {
                        "suggested_title": f"{category.replace('_', ' ').title()} reports ({len(cluster)} related)",
                        "category": category,
                        "location_overlap": loc_label,
                        "similarity_reason": "; ".join(reason_parts),
                        "review_status": "suggested",
                        "report_ids": [r.id for r in cluster],
                        "reports": cluster,
                    }
                )

    return suggestions
