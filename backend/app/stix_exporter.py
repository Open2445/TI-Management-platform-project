import uuid
from datetime import datetime
from typing import List, Dict, Any
from app import models

def get_deterministic_uuid(entity_type: str, entity_id: str) -> str:
    # Generates a valid UUID based on entity type and DB primary key
    namespace = uuid.UUID("3d813cbb-be45-4b8c-a11b-ca22e4d01b1a")
    return str(uuid.uuid5(namespace, f"{entity_type}:{entity_id}"))

def get_stix_type_and_id(entity_type: str, entity_id: str) -> tuple:
    stix_types = {
        "ioc": "indicator",
        "actor": "threat-actor",
        "campaign": "campaign",
        "technique": "attack-pattern",
        "report": "report"
    }
    stix_type = stix_types.get(entity_type.lower(), "custom-object")
    stix_uuid = get_deterministic_uuid(entity_type, entity_id)
    return stix_type, f"{stix_type}--{stix_uuid}"

def format_iso(dt: datetime) -> str:
    if not dt:
        return datetime.utcnow().isoformat() + "Z"
    return dt.isoformat() + "Z"

def ioc_to_stix_pattern(ioc_type: str, value: str, hash_type: str = None) -> str:
    t = ioc_type.lower()
    if t == "ipv4":
        return f"[ipv4-addr:value = '{value}']"
    elif t == "ipv6":
        return f"[ipv6-addr:value = '{value}']"
    elif t == "domain":
        return f"[domain-name:value = '{value}']"
    elif t == "url":
        return f"[url:value = '{value}']"
    elif t == "email":
        return f"[email-addr:value = '{value}']"
    elif t == "file_hash":
        ht = (hash_type or "SHA-256").upper()
        if ht == "SHA256":
            ht = "SHA-256"
        elif ht == "SHA1":
            ht = "SHA-1"
        return f"[file:hashes.'{ht}' = '{value}']"
    return f"[x-custom-type:value = '{value}']"

def export_to_stix_bundle(
    iocs: List[models.IOC],
    actors: List[models.ThreatActor],
    campaigns: List[models.Campaign],
    techniques: List[models.Technique],
    relationships: List[models.Relationship]
) -> Dict[str, Any]:
    stix_objects = []

    # 1. Indicators
    for ioc in iocs:
        stix_type, stix_id = get_stix_type_and_id("ioc", str(ioc.id))
        pattern = ioc_to_stix_pattern(ioc.type, ioc.value, ioc.hash_type)
        
        stix_objects.append({
            "type": "indicator",
            "id": stix_id,
            "spec_version": "2.1",
            "created": format_iso(ioc.created_at),
            "modified": format_iso(ioc.created_at),
            "name": ioc.value,
            "description": f"Confidence: {ioc.confidence}. Reliability: {ioc.source_reliability}.",
            "indicator_types": ["malicious-activity"],
            "pattern": pattern,
            "pattern_type": "stix",
            "pattern_version": "2.1",
            "valid_from": format_iso(ioc.created_at),
            "confidence": ioc.confidence,
            "labels": ioc.tags
        })

    # 2. Threat Actors
    for actor in actors:
        stix_type, stix_id = get_stix_type_and_id("actor", str(actor.id))
        stix_objects.append({
            "type": "threat-actor",
            "id": stix_id,
            "spec_version": "2.1",
            "created": format_iso(actor.created_at),
            "modified": format_iso(actor.created_at),
            "name": actor.name,
            "description": actor.description or "",
            "aliases": actor.aliases or [],
            "roles": ["attacker"],
            "goals": [actor.motivation] if actor.motivation else [],
            "sophistication": actor.sophistication or "unknown"
        })

    # 3. Campaigns
    for campaign in campaigns:
        stix_type, stix_id = get_stix_type_and_id("campaign", str(campaign.id))
        stix_objects.append({
            "type": "campaign",
            "id": stix_id,
            "spec_version": "2.1",
            "created": format_iso(campaign.created_at),
            "modified": format_iso(campaign.created_at),
            "name": campaign.name,
            "description": campaign.description or "",
            "first_seen": format_iso(campaign.first_seen) if campaign.first_seen else format_iso(campaign.created_at),
            "last_seen": format_iso(campaign.last_seen) if campaign.last_seen else None
        })

    # 4. Techniques
    for tech in techniques:
        stix_type, stix_id = get_stix_type_and_id("technique", str(tech.id))
        stix_objects.append({
            "type": "attack-pattern",
            "id": stix_id,
            "spec_version": "2.1",
            "created": "2020-01-01T00:00:00.000Z",
            "modified": "2020-01-01T00:00:00.000Z",
            "name": tech.name,
            "description": tech.description or "",
            "external_references": [{
                "source_name": "mitre-attack",
                "external_id": tech.id,
                "url": f"https://attack.mitre.org/techniques/{tech.id.replace('.', '/')}/"
            }]
        })

    # 5. Relationships
    for rel in relationships:
        # Resolve source & target to STIX ids
        src_type, src_ref = get_stix_type_and_id(rel.source_type, rel.source_id)
        tgt_type, tgt_ref = get_stix_type_and_id(rel.target_type, rel.target_id)
        
        rel_uuid = get_deterministic_uuid("relationship", str(rel.id))
        
        # Standardize relationship types to STIX 2.1 vocabs if needed
        rel_type = rel.relationship_type.lower()
        if rel_type == "associated-with":
            rel_type = "associated-with"
        elif rel_type == "indicates":
            rel_type = "indicates"
        elif rel_type == "uses":
            rel_type = "uses"
        elif rel_type == "targets":
            rel_type = "targets"
        else:
            rel_type = "related-to"

        stix_objects.append({
            "type": "relationship",
            "id": f"relationship--{rel_uuid}",
            "spec_version": "2.1",
            "created": format_iso(rel.created_at),
            "modified": format_iso(rel.created_at),
            "relationship_type": rel_type,
            "source_ref": src_ref,
            "target_ref": tgt_ref,
            "description": rel.description or ""
        })

    bundle_uuid = str(uuid.uuid4())
    return {
        "type": "bundle",
        "id": f"bundle--{bundle_uuid}",
        "spec_version": "2.1",
        "objects": stix_objects
    }
