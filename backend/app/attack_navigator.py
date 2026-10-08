from typing import List, Dict, Any, Optional
from app import models

def export_navigator_layer(
    techniques: List[models.Technique],
    relationships: List[models.Relationship],
    actors: Optional[List[models.ThreatActor]] = None,
    campaigns: Optional[List[models.Campaign]] = None,
    reports: Optional[List[models.Report]] = None
) -> Dict[str, Any]:
    """
    Exports a compliant MITRE ATT&CK Navigator Layer JSON (spec v4.5).
    Counts relationship occurrences for each technique and assigns
    heat-map scores, colors, comments, and tactic mappings.
    """
    # Build entity name lookup maps
    actor_map = {str(a.id): a.name for a in (actors or [])}
    campaign_map = {str(c.id): c.name for c in (campaigns or [])}
    report_map = {str(r.id): r.title for r in (reports or [])}

    # 1. Count occurrences of each technique in relationships (handling both target and source mappings)
    tech_counts = {}
    tech_comments = {}
    
    for rel in relationships:
        source_is_tech = rel.source_type and rel.source_type.lower() == "technique"
        target_is_tech = rel.target_type and rel.target_type.lower() == "technique"

        if target_is_tech:
            tech_id = rel.target_id
            other_type = (rel.source_type or "").lower()
            other_id = str(rel.source_id)
        elif source_is_tech:
            tech_id = rel.source_id
            other_type = (rel.target_type or "").lower()
            other_id = str(rel.target_id)
        else:
            continue

        tech_counts[tech_id] = tech_counts.get(tech_id, 0) + 1
        
        # Resolve human-readable name for linked entity
        if other_type == "actor" and other_id in actor_map:
            entity_label = f"Actor: {actor_map[other_id]}"
        elif other_type == "campaign" and other_id in campaign_map:
            entity_label = f"Campaign: {campaign_map[other_id]}"
        elif other_type == "report" and other_id in report_map:
            entity_label = f"Report: {report_map[other_id]}"
        else:
            entity_label = f"{other_type.title()} {other_id}".strip()

        desc_parts = [entity_label]
        if rel.relationship_type:
            desc_parts.append(f"[{rel.relationship_type}]")
        if rel.description:
            desc_parts.append(f"({rel.description})")
        comment_entry = " ".join(desc_parts)

        comments = tech_comments.get(tech_id, [])
        if len(comments) < 5 and comment_entry not in comments:
            comments.append(comment_entry)
        tech_comments[tech_id] = comments

    # 2. Build technique mappings
    mapped_techniques = []
    
    for tech in techniques:
        tech_id = tech.id
        count = tech_counts.get(tech_id, 0)
        
        # Color coding: Green/Emerald for frequent, Blue for moderate, Amber for low
        if count >= 5:
            color = "#10b981"  # Emerald
        elif count >= 3:
            color = "#3b82f6"  # Blue
        elif count >= 1:
            color = "#f59e0b"  # Amber
        else:
            continue  # only show mapped techniques in the Navigator layer
            
        comments = tech_comments.get(tech_id, [])
        comment_str = f"Mapped {count} time{'s' if count != 1 else ''}. " + "; ".join(comments)

        tech_item: Dict[str, Any] = {
            "techniqueID": tech_id,
            "score": count,
            "color": color,
            "comment": comment_str,
            "enabled": True
        }

        # Tactic names must be lowercase and hyphenated in navigator (e.g. "initial-access")
        if tech.tactic:
            tech_item["tactic"] = tech.tactic.strip().lower().replace(" ", "-").replace("_", "-")

        mapped_techniques.append(tech_item)

    # Return standard Navigator Layer JSON conforming to MITRE ATT&CK Navigator Spec v4.5
    return {
        "name": "Threat Intelligence Coverage Layer",
        "versions": {
            "attack": "16",
            "navigator": "5.1.0",
            "layer": "4.5"
        },
        "domain": "enterprise-attack",
        "description": "Enterprise ATT&CK technique coverage automatically generated from Threat Intel Platform.",
        "filters": {
            "platforms": [
                "Windows",
                "Linux",
                "macOS",
                "Network",
                "PRE",
                "Containers",
                "IaaS"
            ]
        },
        "sorting": 0,
        "layout": {
            "layout": "side",
            "showName": True,
            "showID": True
        },
        "techniques": mapped_techniques,
        "gradient": {
            "colors": [
                "#f59e0b",
                "#3b82f6",
                "#10b981"
            ],
            "minValue": 1,
            "maxValue": 5
        },
        "legendItems": [
            {"label": "High Coverage (>= 5 mappings)", "color": "#10b981"},
            {"label": "Medium Coverage (3-4 mappings)", "color": "#3b82f6"},
            {"label": "Low Coverage (1-2 mappings)", "color": "#f59e0b"}
        ]
    }
