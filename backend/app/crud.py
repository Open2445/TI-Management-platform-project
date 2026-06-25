from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, func, String
from app import models, schemas
from datetime import datetime, timedelta
from typing import List, Optional


# Audit Log Helper
def create_audit_log(db: Session, action: str, entity_type: str, entity_id: str, change_summary: str):
    db_audit = models.AuditLog(
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        change_summary=change_summary,
        timestamp=datetime.utcnow()
    )
    db.add(db_audit)
    db.commit()
    db.refresh(db_audit)
    return db_audit

# IOC CRUD
def get_ioc(db: Session, ioc_id: int):
    return db.query(models.IOC).filter(models.IOC.id == ioc_id).first()

def get_ioc_by_value(db: Session, value: str):
    return db.query(models.IOC).filter(models.IOC.value == value).first()

def get_iocs(db: Session, skip: int = 0, limit: int = 100, ioc_type: Optional[str] = None, search: Optional[str] = None, min_confidence: Optional[int] = None):
    query = db.query(models.IOC)
    if ioc_type:
        query = query.filter(models.IOC.type == ioc_type)
    if min_confidence is not None:
        query = query.filter(models.IOC.confidence >= min_confidence)
    if search:
        query = query.filter(or_(
            models.IOC.value.ilike(f"%{search}%"),
            models.IOC.tags.cast(String).ilike(f"%{search}%")
        ))
    return query.order_by(models.IOC.created_at.desc()).offset(skip).limit(limit).all()

def calculate_confidence_score(source_reliability: str, sightings_count: int, analyst_validated: bool, created_at: datetime = None) -> int:
    # Base score from source reliability:
    # Admiralty scale: A (Excellent) = 85, B (Good) = 70, C (Fair) = 55, D (Poor) = 40, E (Unreliable) = 25, F (Cannot be evaluated) = 45
    reliability_mapping = {
        "A": 85,
        "B": 70,
        "C": 55,
        "D": 40,
        "E": 25,
        "F": 45
    }
    base_score = reliability_mapping.get(source_reliability.upper() if source_reliability else "C", 55)
    
    # Sightings modifier: +4 per sighting up to +20 max
    sightings_modifier = min((sightings_count - 1) * 4 if sightings_count else 0, 20)
    
    # Age decay modifier:
    # 0-30 days: 0, 31-90 days: -10, 91+ days: -25
    age_decay = 0
    if created_at:
        age_days = (datetime.utcnow() - created_at).days
        if age_days > 90:
            age_decay = -25
        elif age_days > 30:
            age_decay = -10
        
    # Analyst validation modifier: +15 if validated
    analyst_modifier = 15 if analyst_validated else 0
    
    final_score = base_score + sightings_modifier + age_decay + analyst_modifier
    return max(0, min(100, final_score))

def create_ioc(db: Session, ioc: schemas.IOCCreate):
    calc_conf = calculate_confidence_score(
        source_reliability=ioc.source_reliability or "C",
        sightings_count=ioc.sightings_count or 1,
        analyst_validated=ioc.analyst_validated or False,
        created_at=datetime.utcnow()
    )
    db_ioc = models.IOC(
        value=ioc.value,
        type=ioc.type,
        hash_type=ioc.hash_type,
        confidence=calc_conf,
        source_reliability=ioc.source_reliability or "C",
        sightings_count=ioc.sightings_count or 1,
        analyst_validated=ioc.analyst_validated or False,
        enrichment_data=ioc.enrichment_data or {},
        expires_at=ioc.expires_at,
        tags=ioc.tags
    )
    db.add(db_ioc)
    db.commit()
    db.refresh(db_ioc)
    create_audit_log(db, "CREATE", "ioc", db_ioc.id, f"Created IOC '{db_ioc.value}' of type '{db_ioc.type}' with confidence {db_ioc.confidence}")
    return db_ioc

def update_ioc(db: Session, ioc_id: int, ioc_update: schemas.IOCUpdate):
    db_ioc = get_ioc(db, ioc_id)
    if not db_ioc:
        return None
    
    changes = []
    source_reliability = db_ioc.source_reliability
    sightings_count = db_ioc.sightings_count
    analyst_validated = db_ioc.analyst_validated
    
    if ioc_update.source_reliability is not None:
        changes.append(f"source_reliability: {db_ioc.source_reliability} -> {ioc_update.source_reliability}")
        db_ioc.source_reliability = ioc_update.source_reliability
        source_reliability = ioc_update.source_reliability
        
    if ioc_update.sightings_count is not None:
        changes.append(f"sightings_count: {db_ioc.sightings_count} -> {ioc_update.sightings_count}")
        db_ioc.sightings_count = ioc_update.sightings_count
        sightings_count = ioc_update.sightings_count
        
    if ioc_update.analyst_validated is not None:
        changes.append(f"analyst_validated: {db_ioc.analyst_validated} -> {ioc_update.analyst_validated}")
        db_ioc.analyst_validated = ioc_update.analyst_validated
        analyst_validated = ioc_update.analyst_validated
        
    if ioc_update.enrichment_data is not None:
        db_ioc.enrichment_data = ioc_update.enrichment_data

    if ioc_update.confidence is not None:
        changes.append(f"confidence: {db_ioc.confidence} -> {ioc_update.confidence}")
        db_ioc.confidence = ioc_update.confidence
    else:
        new_conf = calculate_confidence_score(
            source_reliability=source_reliability,
            sightings_count=sightings_count,
            analyst_validated=analyst_validated,
            created_at=db_ioc.created_at
        )
        if new_conf != db_ioc.confidence:
            changes.append(f"confidence (auto): {db_ioc.confidence} -> {new_conf}")
            db_ioc.confidence = new_conf

    if ioc_update.expires_at is not None or "expires_at" in ioc_update.model_fields_set:
        changes.append(f"expires_at: {db_ioc.expires_at} -> {ioc_update.expires_at}")
        db_ioc.expires_at = ioc_update.expires_at
    if ioc_update.tags is not None:
        changes.append(f"tags: {db_ioc.tags} -> {ioc_update.tags}")
        db_ioc.tags = ioc_update.tags
        
    if changes or ioc_update.enrichment_data is not None:
        db.commit()
        db.refresh(db_ioc)
        if changes:
            create_audit_log(db, "UPDATE", "ioc", db_ioc.id, f"Updated IOC '{db_ioc.value}': {', '.join(changes)}")
    return db_ioc


def delete_ioc(db: Session, ioc_id: int):
    db_ioc = get_ioc(db, ioc_id)
    if not db_ioc:
        return None
    value = db_ioc.value
    # Delete related relationships
    db.query(models.Relationship).filter(
        or_(
            and_(models.Relationship.source_id == str(ioc_id), models.Relationship.source_type == "ioc"),
            and_(models.Relationship.target_id == str(ioc_id), models.Relationship.target_type == "ioc")
        )
    ).delete(synchronize_session=False)
    
    db.delete(db_ioc)
    db.commit()
    create_audit_log(db, "DELETE", "ioc", ioc_id, f"Deleted IOC '{value}'")
    return db_ioc

# Threat Actor CRUD
def get_threat_actor(db: Session, actor_id: int):
    return db.query(models.ThreatActor).filter(models.ThreatActor.id == actor_id).first()

def get_threat_actor_by_name(db: Session, name: str):
    return db.query(models.ThreatActor).filter(models.ThreatActor.name == name).first()

def get_threat_actors(db: Session, skip: int = 0, limit: int = 100, search: Optional[str] = None):
    query = db.query(models.ThreatActor)
    if search:
        query = query.filter(or_(
            models.ThreatActor.name.ilike(f"%{search}%"),
            models.ThreatActor.aliases.cast(String).ilike(f"%{search}%"),
            models.ThreatActor.country.ilike(f"%{search}%")
        ))
    return query.order_by(models.ThreatActor.name.asc()).offset(skip).limit(limit).all()

def create_threat_actor(db: Session, actor: schemas.ThreatActorCreate):
    db_actor = models.ThreatActor(
        name=actor.name,
        description=actor.description,
        country=actor.country,
        motivation=actor.motivation,
        sophistication=actor.sophistication,
        aliases=actor.aliases
    )
    db.add(db_actor)
    db.commit()
    db.refresh(db_actor)
    create_audit_log(db, "CREATE", "actor", db_actor.id, f"Created Threat Actor '{db_actor.name}' (Origin: {db_actor.country or 'Unknown'})")
    return db_actor

def update_threat_actor(db: Session, actor_id: int, actor_update: schemas.ThreatActorCreate):
    db_actor = get_threat_actor(db, actor_id)
    if not db_actor:
        return None
    db_actor.name = actor_update.name
    db_actor.description = actor_update.description
    db_actor.country = actor_update.country
    db_actor.motivation = actor_update.motivation
    db_actor.sophistication = actor_update.sophistication
    db_actor.aliases = actor_update.aliases
    db.commit()
    db.refresh(db_actor)
    create_audit_log(db, "UPDATE", "actor", db_actor.id, f"Updated Threat Actor '{db_actor.name}' settings")
    return db_actor

def delete_threat_actor(db: Session, actor_id: int):
    db_actor = get_threat_actor(db, actor_id)
    if not db_actor:
        return None
    name = db_actor.name
    # Delete related relationships
    db.query(models.Relationship).filter(
        or_(
            and_(models.Relationship.source_id == str(actor_id), models.Relationship.source_type == "actor"),
            and_(models.Relationship.target_id == str(actor_id), models.Relationship.target_type == "actor")
        )
    ).delete(synchronize_session=False)
    
    db.delete(db_actor)
    db.commit()
    create_audit_log(db, "DELETE", "actor", actor_id, f"Deleted Threat Actor '{name}'")
    return db_actor

# Campaign CRUD
def get_campaign(db: Session, campaign_id: int):
    return db.query(models.Campaign).filter(models.Campaign.id == campaign_id).first()

def get_campaigns(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Campaign).offset(skip).limit(limit).all()

def create_campaign(db: Session, campaign: schemas.CampaignCreate):
    db_campaign = models.Campaign(
        name=campaign.name,
        description=campaign.description,
        first_seen=campaign.first_seen,
        last_seen=campaign.last_seen,
        threat_actor_id=campaign.threat_actor_id
    )
    db.add(db_campaign)
    db.commit()
    db.refresh(db_campaign)
    create_audit_log(db, "CREATE", "campaign", db_campaign.id, f"Created Campaign '{db_campaign.name}'")
    return db_campaign

def delete_campaign(db: Session, campaign_id: int):
    db_campaign = get_campaign(db, campaign_id)
    if not db_campaign:
        return None
    name = db_campaign.name
    # Delete related relationships
    db.query(models.Relationship).filter(
        or_(
            and_(models.Relationship.source_id == str(campaign_id), models.Relationship.source_type == "campaign"),
            and_(models.Relationship.target_id == str(campaign_id), models.Relationship.target_type == "campaign")
        )
    ).delete(synchronize_session=False)
    
    db.delete(db_campaign)
    db.commit()
    create_audit_log(db, "DELETE", "campaign", campaign_id, f"Deleted Campaign '{name}'")
    return db_campaign

# Technique CRUD
def get_technique(db: Session, technique_id: str):
    return db.query(models.Technique).filter(models.Technique.id == technique_id).first()

def get_techniques(db: Session, tactic: Optional[str] = None):
    query = db.query(models.Technique)
    if tactic:
        query = query.filter(models.Technique.tactic == tactic)
    return query.order_by(models.Technique.id.asc()).all()

def create_technique(db: Session, technique: schemas.TechniqueCreate):
    db_tech = models.Technique(
        id=technique.id,
        name=technique.name,
        tactic=technique.tactic,
        description=technique.description
    )
    db.add(db_tech)
    db.commit()
    db.refresh(db_tech)
    return db_tech

# Report CRUD
def get_report(db: Session, report_id: int):
    return db.query(models.Report).filter(models.Report.id == report_id).first()

def get_reports(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Report).order_by(models.Report.created_at.desc()).offset(skip).limit(limit).all()

def create_report(db: Session, report: schemas.ReportCreate):
    db_report = models.Report(
        title=report.title,
        summary=report.summary,
        content=report.content
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)
    
    # Create relationships for associated indicators
    for ioc_id in report.associated_ioc_ids:
        create_relationship(db, schemas.RelationshipCreate(
            source_id=str(db_report.id),
            source_type="report",
            target_id=str(ioc_id),
            target_type="ioc",
            relationship_type="references",
            description=f"Report '{db_report.title}' references indicator"
        ))
        
    # Create relationships for associated actors
    for actor_id in report.associated_actor_ids:
        create_relationship(db, schemas.RelationshipCreate(
            source_id=str(db_report.id),
            source_type="report",
            target_id=str(actor_id),
            target_type="actor",
            relationship_type="references",
            description=f"Report '{db_report.title}' references threat actor"
        ))
        
    create_audit_log(db, "CREATE", "report", db_report.id, f"Created Threat Intelligence Report '{db_report.title}'")
    return db_report

def delete_report(db: Session, report_id: int):
    db_report = get_report(db, report_id)
    if not db_report:
        return None
    title = db_report.title
    # Delete related relationships
    db.query(models.Relationship).filter(
        or_(
            and_(models.Relationship.source_id == str(report_id), models.Relationship.source_type == "report"),
            and_(models.Relationship.target_id == str(report_id), models.Relationship.target_type == "report")
        )
    ).delete(synchronize_session=False)
    
    db.delete(db_report)
    db.commit()
    create_audit_log(db, "DELETE", "report", report_id, f"Deleted Report '{title}'")
    return db_report

# Relationship CRUD
def get_relationships(db: Session, source_type: Optional[str] = None, source_id: Optional[str] = None):
    query = db.query(models.Relationship)
    if source_type and source_id:
        query = query.filter(
            or_(
                and_(models.Relationship.source_type == source_type, models.Relationship.source_id == source_id),
                and_(models.Relationship.target_type == source_type, models.Relationship.target_id == source_id)
            )
        )
    return query.all()

def create_relationship(db: Session, rel: schemas.RelationshipCreate):
    # Check duplicate
    duplicate = db.query(models.Relationship).filter(
        models.Relationship.source_id == rel.source_id,
        models.Relationship.source_type == rel.source_type,
        models.Relationship.target_id == rel.target_id,
        models.Relationship.target_type == rel.target_type,
        models.Relationship.relationship_type == rel.relationship_type
    ).first()
    if duplicate:
        return duplicate

    db_rel = models.Relationship(
        source_id=rel.source_id,
        source_type=rel.source_type,
        target_id=rel.target_id,
        target_type=rel.target_type,
        relationship_type=rel.relationship_type,
        description=rel.description
    )
    db.add(db_rel)
    db.commit()
    db.refresh(db_rel)
    create_audit_log(
        db, "CREATE", "relationship", db_rel.id, 
        f"Linked {db_rel.source_type} ({db_rel.source_id}) to {db_rel.target_type} ({db_rel.target_id}) via '{db_rel.relationship_type}'"
    )
    return db_rel

def delete_relationship(db: Session, relationship_id: int):
    db_rel = db.query(models.Relationship).filter(models.Relationship.id == relationship_id).first()
    if not db_rel:
        return None
    db.delete(db_rel)
    db.commit()
    create_audit_log(
        db, "DELETE", "relationship", relationship_id, 
        f"Removed link between {db_rel.source_type} ({db_rel.source_id}) and {db_rel.target_type} ({db_rel.target_id})"
    )
    return db_rel

# Audit Log list
def get_audit_logs(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.AuditLog).order_by(models.AuditLog.timestamp.desc()).offset(skip).limit(limit).all()

# YARA Rule CRUD
def get_yara_rule(db: Session, rule_id: int):
    return db.query(models.YaraRule).filter(models.YaraRule.id == rule_id).first()

def get_yara_rules(db: Session, skip: int = 0, limit: int = 100, search: Optional[str] = None):
    query = db.query(models.YaraRule)
    if search:
        query = query.filter(
            or_(
                models.YaraRule.name.ilike(f"%{search}%"),
                models.YaraRule.category.ilike(f"%{search}%"),
                models.YaraRule.rule_content.ilike(f"%{search}%")
            )
        )
    return query.order_by(models.YaraRule.created_at.desc()).offset(skip).limit(limit).all()

def create_yara_rule(db: Session, rule: schemas.YaraRuleCreate):
    db_rule = models.YaraRule(
        name=rule.name,
        rule_content=rule.rule_content,
        category=rule.category
    )
    db.add(db_rule)
    db.commit()
    db.refresh(db_rule)
    create_audit_log(db, "CREATE", "yara_rule", db_rule.id, f"Created YARA Rule '{db_rule.name}' in category '{db_rule.category or 'None'}'")
    return db_rule

def delete_yara_rule(db: Session, rule_id: int):
    db_rule = get_yara_rule(db, rule_id)
    if not db_rule:
        return None
    name = db_rule.name
    db.delete(db_rule)
    db.commit()
    create_audit_log(db, "DELETE", "yara_rule", rule_id, f"Deleted YARA Rule '{name}'")
    return db_rule

# Dashboard stats
def get_dashboard_stats(db: Session) -> schemas.DashboardStats:
    total_iocs = db.query(models.IOC).count()
    
    type_counts = db.query(models.IOC.type, func.count(models.IOC.id)).group_by(models.IOC.type).all()
    ioc_types_breakdown = {t: count for t, count in type_counts}
    
    now = datetime.utcnow()
    c_0_30 = db.query(models.IOC).filter(models.IOC.created_at >= now - timedelta(days=30)).count()
    c_31_90 = db.query(models.IOC).filter(
        and_(
            models.IOC.created_at >= now - timedelta(days=90),
            models.IOC.created_at < now - timedelta(days=30)
        )
    ).count()
    c_90_plus = db.query(models.IOC).filter(models.IOC.created_at < now - timedelta(days=90)).count()
    freshness_metrics = {
        "0-30": c_0_30,
        "31-90": c_31_90,
        "90+": c_90_plus
    }
    
    total_actors = db.query(models.ThreatActor).count()
    total_campaigns = db.query(models.Campaign).count()
    
    actors = db.query(models.ThreatActor).all()
    top_actors = []
    for actor in actors:
        campaigns_count = db.query(models.Campaign).filter(models.Campaign.threat_actor_id == actor.id).count()
        rel_count = db.query(models.Relationship).filter(
            or_(
                and_(models.Relationship.source_id == str(actor.id), models.Relationship.source_type == "actor"),
                and_(models.Relationship.target_id == str(actor.id), models.Relationship.target_type == "actor")
            )
        ).count()
        top_actors.append({
            "id": actor.id,
            "name": actor.name,
            "country": actor.country,
            "motivation": actor.motivation,
            "campaigns_count": campaigns_count,
            "relationships_count": rel_count,
            "weight": campaigns_count * 2 + rel_count
        })
    top_actors.sort(key=lambda x: x["weight"], reverse=True)
    top_actors = top_actors[:5]
    
    techniques = db.query(models.Technique).all()
    tactic_coverage_map = {}
    for tech in techniques:
        rel_count = db.query(models.Relationship).filter(
            and_(models.Relationship.target_id == tech.id, models.Relationship.target_type == "technique")
        ).count()
        if tech.tactic not in tactic_coverage_map:
            tactic_coverage_map[tech.tactic] = {"tactic": tech.tactic, "technique_count": 0, "active_mappings": 0}
        tactic_coverage_map[tech.tactic]["technique_count"] += 1
        tactic_coverage_map[tech.tactic]["active_mappings"] += rel_count
        
    attack_coverage = list(tactic_coverage_map.values())
    
    recent_reports = db.query(models.Report).order_by(models.Report.created_at.desc()).limit(5).all()
    
    trending_indicators = db.query(models.IOC).order_by(models.IOC.sightings_count.desc(), models.IOC.confidence.desc()).limit(5).all()
    
    return schemas.DashboardStats(
        total_iocs=total_iocs,
        ioc_types_breakdown=ioc_types_breakdown,
        freshness_metrics=freshness_metrics,
        total_actors=total_actors,
        total_campaigns=total_campaigns,
        top_actors=top_actors,
        attack_coverage=attack_coverage,
        recent_reports=recent_reports,
        trending_indicators=trending_indicators
    )

