from typing import List, Dict, Any
from app import models

def export_navigator_layer(
    techniques: List[models.Technique],
    relationships: List[models.Relationship]
) -> Dict[str, Any]:
    # 1. Count occurrences of each technique in relationships
    tech_counts = {}
    tech_comments = {}
    
    # We gather comment snippets (e.g., "Used by APT29") from relationships
    for rel in relationships:
        target_id = rel.target_id
        if rel.target_type.lower() == "technique":
            tech_counts[target_id] = tech_counts.get(target_id, 0) + 1
            
            # Formulate comment
            src_desc = f"{rel.source_type.title()} {rel.source_id}"
            if rel.description:
                src_desc += f" ({rel.description})"
            comments = tech_comments.get(target_id, [])
            if len(comments) < 5:  # cap at 5 comments
                comments.append(src_desc)
            tech_comments[target_id] = comments

    # 2. Build technique mappings
    mapped_techniques = []
    
    for tech in techniques:
        tech_id = tech.id
        count = tech_counts.get(tech_id, 0)
        
        # Color coding: Green/Emerald for frequent, Blue for moderate, Amber for single, Grey for none
        if count >= 5:
            color = "#10b981"  # Emerald
        elif count >= 3:
            color = "#3b82f6"  # Blue
        elif count >= 1:
            color = "#f59e0b"  # Amber
        else:
            continue  # only show mapped techniques in the Navigator layer, or default them
            
        comments = tech_comments.get(tech_id, [])
        comment_str = f"Mapped {count} times. " + "; ".join(comments)

        # Tactic names must be lowercase and hyphenated in navigator (e.g. "initial-access")
        tactic_id = tech.tactic.lower().replace(" ", "-").replace("_", "-")
        
        mapped_techniques.append({
            "techniqueID": tech_id,
            "tactic": tactic_id,
            "score": count,
            "color": color,
            "comment": comment_str,
            "enabled": True
        })

    # Return standard Navigator Layer JSON
    return {
        "name": "Threat Intelligence Coverage Layer",
        "version": "4.5",
        "domain": "enterprise-attack",
        "description": "Enterprise ATT&CK technique coverage automatically generated from Threat Intel Platform.",
        "filters": {
            "platforms": [
                "Windows",
                "Linux",
                "macOS",
                "Network",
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
