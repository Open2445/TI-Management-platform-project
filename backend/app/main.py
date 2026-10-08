import csv
import io
from typing import List, Optional
from datetime import datetime

from fastapi import FastAPI, Depends, HTTPException, File, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse, JSONResponse
from sqlalchemy.orm import Session

from app import models, schemas, crud
from app.database import engine, get_db
from app.enrichment import enrich_ioc
from app.stix_exporter import export_to_stix_bundle
from app.attack_navigator import export_navigator_layer
from app.pdf_generator import generate_report_pdf

import sys
# Auto-create tables on startup if not running inside pytest
if "pytest" not in sys.modules:
    models.Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="Threat Intelligence Management Platform",
    description="FastAPI Backend for Cybersecurity Analysts",
    version="1.0.0"
)

# Enable CORS for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For dev simplicity, allow all. In prod, restrict.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Threat Intelligence API is running."}

# ==================== DASHBOARD ENDPOINTS ====================

@app.get("/api/dashboard/stats", response_model=schemas.DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db)):
    return crud.get_dashboard_stats(db)

# ==================== IOC ENDPOINTS ====================

@app.post("/api/iocs/", response_model=schemas.IOCResponse, status_code=status.HTTP_201_CREATED)
def create_ioc(ioc: schemas.IOCCreate, db: Session = Depends(get_db)):
    db_ioc = crud.get_ioc_by_value(db, ioc.value)
    if db_ioc:
        raise HTTPException(status_code=400, detail="IOC value already exists")
    return crud.create_ioc(db=db, ioc=ioc)

@app.get("/api/iocs/", response_model=List[schemas.IOCResponse])
def read_iocs(
    skip: int = 0,
    limit: int = 100,
    ioc_type: Optional[str] = None,
    search: Optional[str] = None,
    min_confidence: Optional[int] = None,
    db: Session = Depends(get_db)
):
    return crud.get_iocs(db, skip=skip, limit=limit, ioc_type=ioc_type, search=search, min_confidence=min_confidence)

@app.get("/api/iocs/{ioc_id}", response_model=schemas.IOCResponse)
def read_ioc(ioc_id: int, db: Session = Depends(get_db)):
    db_ioc = crud.get_ioc(db, ioc_id=ioc_id)
    if db_ioc is None:
        raise HTTPException(status_code=404, detail="IOC not found")
    return db_ioc

@app.put("/api/iocs/{ioc_id}", response_model=schemas.IOCResponse)
def update_ioc(ioc_id: int, ioc_update: schemas.IOCUpdate, db: Session = Depends(get_db)):
    db_ioc = crud.update_ioc(db=db, ioc_id=ioc_id, ioc_update=ioc_update)
    if db_ioc is None:
        raise HTTPException(status_code=404, detail="IOC not found")
    return db_ioc

@app.delete("/api/iocs/{ioc_id}", response_model=schemas.IOCResponse)
def delete_ioc(ioc_id: int, db: Session = Depends(get_db)):
    db_ioc = crud.delete_ioc(db=db, ioc_id=ioc_id)
    if db_ioc is None:
        raise HTTPException(status_code=404, detail="IOC not found")
    return db_ioc

@app.post("/api/iocs/{ioc_id}/enrich", response_model=schemas.IOCResponse)
def enrich_ioc_endpoint(ioc_id: int, db: Session = Depends(get_db)):
    db_ioc = crud.get_ioc(db, ioc_id=ioc_id)
    if not db_ioc:
        raise HTTPException(status_code=404, detail="IOC not found")
    
    # Run threat intelligence enrichment modules
    enrichment_result = enrich_ioc(db_ioc.type, db_ioc.value)
    
    # Compute auto tag injections (e.g. tag ISP, origin country or reputation indicators)
    tags = list(db_ioc.tags)
    if enrichment_result.get("geolocation"):
        cc = enrichment_result["geolocation"].get("country_code")
        if cc and f"country:{cc}" not in tags:
            tags.append(f"country:{cc}")
    if enrichment_result.get("asn"):
        asn = enrichment_result["asn"].get("asn")
        if asn and f"asn:{asn}" not in tags:
            tags.append(f"asn:{asn}")
    
    reputation_score = enrichment_result.get("reputation", {}).get("score", 50)
    
    # Update IOC with enrichment results
    ioc_update = schemas.IOCUpdate(
        enrichment_data=enrichment_result,
        tags=tags
    )
    # We trigger update_ioc which also triggers confidence score recalculation
    return crud.update_ioc(db=db, ioc_id=ioc_id, ioc_update=ioc_update)

@app.post("/api/iocs/bulk-import")
def bulk_import_iocs(file: UploadFile = File(...), db: Session = Depends(get_db)):
    content = file.file.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(content))
    imported_count = 0
    errors = []
    
    for idx, row in enumerate(reader):
        try:
            if "value" not in row or "type" not in row:
                raise ValueError("Missing 'value' or 'type' column")
            
            tags_str = row.get("tags", "")
            tags = [t.strip() for t in tags_str.split(",") if t.strip()] if tags_str else []
            
            ioc_create = schemas.IOCCreate(
                value=row["value"].strip(),
                type=row["type"].strip().lower(),
                hash_type=row.get("hash_type").strip().lower() if row.get("hash_type") else None,
                confidence=int(row.get("confidence", 50)),
                source_reliability=row.get("source_reliability", "C").strip().upper(),
                sightings_count=int(row.get("sightings_count", 1)),
                analyst_validated=row.get("analyst_validated", "").strip().lower() in ["true", "1", "yes"],
                tags=tags
            )
            
            existing = crud.get_ioc_by_value(db, ioc_create.value)
            if not existing:
                crud.create_ioc(db, ioc_create)
                imported_count += 1
        except Exception as e:
            errors.append(f"Row {idx+1} error: {str(e)}")
            
    return {"status": "success", "imported": imported_count, "errors": errors}

@app.get("/api/iocs/export")
def export_iocs(db: Session = Depends(get_db)):
    iocs = crud.get_iocs(db, limit=10000)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["value", "type", "hash_type", "confidence", "source_reliability", "sightings_count", "analyst_validated", "tags", "created_at"])
    for ioc in iocs:
        writer.writerow([
            ioc.value, ioc.type, ioc.hash_type or "", ioc.confidence,
            ioc.source_reliability, ioc.sightings_count, ioc.analyst_validated,
            ",".join(ioc.tags), ioc.created_at.isoformat()
        ])
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=threat_intel_iocs.csv"}
    )

# ==================== THREAT ACTOR ENDPOINTS ====================

@app.post("/api/actors/", response_model=schemas.ThreatActorResponse, status_code=status.HTTP_201_CREATED)
def create_threat_actor(actor: schemas.ThreatActorCreate, db: Session = Depends(get_db)):
    db_actor = crud.get_threat_actor_by_name(db, actor.name)
    if db_actor:
        raise HTTPException(status_code=400, detail="Threat Actor already exists")
    return crud.create_threat_actor(db=db, actor=actor)

@app.get("/api/actors/", response_model=List[schemas.ThreatActorResponse])
def read_threat_actors(skip: int = 0, limit: int = 100, search: Optional[str] = None, db: Session = Depends(get_db)):
    return crud.get_threat_actors(db, skip=skip, limit=limit, search=search)

@app.get("/api/actors/{actor_id}", response_model=schemas.ThreatActorResponse)
def read_threat_actor(actor_id: int, db: Session = Depends(get_db)):
    db_actor = crud.get_threat_actor(db, actor_id=actor_id)
    if db_actor is None:
        raise HTTPException(status_code=404, detail="Threat Actor not found")
    return db_actor

@app.put("/api/actors/{actor_id}", response_model=schemas.ThreatActorResponse)
def update_threat_actor(actor_id: int, actor_update: schemas.ThreatActorCreate, db: Session = Depends(get_db)):
    db_actor = crud.update_threat_actor(db=db, actor_id=actor_id, actor_update=actor_update)
    if db_actor is None:
        raise HTTPException(status_code=404, detail="Threat Actor not found")
    return db_actor

@app.delete("/api/actors/{actor_id}", response_model=schemas.ThreatActorResponse)
def delete_threat_actor(actor_id: int, db: Session = Depends(get_db)):
    db_actor = crud.delete_threat_actor(db=db, actor_id=actor_id)
    if db_actor is None:
        raise HTTPException(status_code=404, detail="Threat Actor not found")
    return db_actor

# ==================== CAMPAIGN ENDPOINTS ====================

@app.post("/api/campaigns/", response_model=schemas.CampaignResponse, status_code=status.HTTP_201_CREATED)
def create_campaign(campaign: schemas.CampaignCreate, db: Session = Depends(get_db)):
    return crud.create_campaign(db=db, campaign=campaign)

@app.get("/api/campaigns/", response_model=List[schemas.CampaignResponse])
def read_campaigns(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_campaigns(db, skip=skip, limit=limit)

@app.get("/api/campaigns/{campaign_id}", response_model=schemas.CampaignResponse)
def read_campaign(campaign_id: int, db: Session = Depends(get_db)):
    db_campaign = crud.get_campaign(db, campaign_id=campaign_id)
    if db_campaign is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return db_campaign

@app.delete("/api/campaigns/{campaign_id}", response_model=schemas.CampaignResponse)
def delete_campaign(campaign_id: int, db: Session = Depends(get_db)):
    db_campaign = crud.delete_campaign(db=db, campaign_id=campaign_id)
    if db_campaign is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return db_campaign

# ==================== TECHNIQUE ENDPOINTS ====================

@app.post("/api/techniques/", response_model=schemas.TechniqueResponse, status_code=status.HTTP_201_CREATED)
def create_technique(technique: schemas.TechniqueCreate, db: Session = Depends(get_db)):
    db_tech = crud.get_technique(db, technique_id=technique.id)
    if db_tech:
        raise HTTPException(status_code=400, detail="Technique ID already exists")
    return crud.create_technique(db=db, technique=technique)

@app.get("/api/techniques/", response_model=List[schemas.TechniqueResponse])
def read_techniques(tactic: Optional[str] = None, db: Session = Depends(get_db)):
    return crud.get_techniques(db, tactic=tactic)

@app.get("/api/techniques/{technique_id}", response_model=schemas.TechniqueResponse)
def read_technique(technique_id: str, db: Session = Depends(get_db)):
    db_tech = crud.get_technique(db, technique_id=technique_id)
    if db_tech is None:
        raise HTTPException(status_code=404, detail="Technique not found")
    return db_tech

# ==================== YARA ENDPOINTS ====================

@app.post("/api/yara/", response_model=schemas.YaraRuleResponse, status_code=status.HTTP_201_CREATED)
def create_yara_rule(rule: schemas.YaraRuleCreate, db: Session = Depends(get_db)):
    return crud.create_yara_rule(db=db, rule=rule)

@app.get("/api/yara/", response_model=List[schemas.YaraRuleResponse])
def read_yara_rules(skip: int = 0, limit: int = 100, search: Optional[str] = None, db: Session = Depends(get_db)):
    return crud.get_yara_rules(db, skip=skip, limit=limit, search=search)

@app.get("/api/yara/{rule_id}", response_model=schemas.YaraRuleResponse)
def read_yara_rule(rule_id: int, db: Session = Depends(get_db)):
    db_rule = crud.get_yara_rule(db, rule_id=rule_id)
    if db_rule is None:
        raise HTTPException(status_code=404, detail="YARA rule not found")
    return db_rule

@app.delete("/api/yara/{rule_id}", response_model=schemas.YaraRuleResponse)
def delete_yara_rule(rule_id: int, db: Session = Depends(get_db)):
    db_rule = crud.delete_yara_rule(db=db, rule_id=rule_id)
    if db_rule is None:
        raise HTTPException(status_code=404, detail="YARA rule not found")
    return db_rule

# ==================== RELATIONSHIP ENDPOINTS ====================

@app.post("/api/relationships/", response_model=schemas.RelationshipResponse, status_code=status.HTTP_201_CREATED)
def create_relationship(rel: schemas.RelationshipCreate, db: Session = Depends(get_db)):
    return crud.create_relationship(db=db, rel=rel)

@app.get("/api/relationships/", response_model=List[schemas.RelationshipResponse])
def read_relationships(source_type: Optional[str] = None, source_id: Optional[str] = None, db: Session = Depends(get_db)):
    return crud.get_relationships(db, source_type=source_type, source_id=source_id)

@app.delete("/api/relationships/{rel_id}", response_model=schemas.RelationshipResponse)
def delete_relationship(rel_id: int, db: Session = Depends(get_db)):
    db_rel = crud.delete_relationship(db=db, relationship_id=rel_id)
    if db_rel is None:
        raise HTTPException(status_code=404, detail="Relationship not found")
    return db_rel

# ==================== REPORT ENDPOINTS ====================

@app.post("/api/reports/", response_model=schemas.ReportResponse, status_code=status.HTTP_201_CREATED)
def create_report(report: schemas.ReportCreate, db: Session = Depends(get_db)):
    return crud.create_report(db=db, report=report)

@app.get("/api/reports/", response_model=List[schemas.ReportResponse])
def read_reports(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_reports(db, skip=skip, limit=limit)

@app.get("/api/reports/{report_id}", response_model=schemas.ReportResponse)
def read_report(report_id: int, db: Session = Depends(get_db)):
    db_report = crud.get_report(db, report_id=report_id)
    if db_report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return db_report

@app.delete("/api/reports/{report_id}", response_model=schemas.ReportResponse)
def delete_report(report_id: int, db: Session = Depends(get_db)):
    db_report = crud.delete_report(db=db, report_id=report_id)
    if db_report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return db_report

@app.get("/api/reports/{report_id}/pdf")
def get_report_pdf_file(report_id: int, db: Session = Depends(get_db)):
    db_report = crud.get_report(db, report_id=report_id)
    if db_report is None:
        raise HTTPException(status_code=404, detail="Report not found")
        
    # Query related items
    # In crud.py, we link report to IOCs and Threat Actors using references relationships
    relations = db.query(models.Relationship).filter(
        models.Relationship.source_id == str(report_id),
        models.Relationship.source_type == "report"
    ).all()
    
    ioc_ids = [int(r.target_id) for r in relations if r.target_type == "ioc"]
    actor_ids = [int(r.target_id) for r in relations if r.target_type == "actor"]
    
    iocs = db.query(models.IOC).filter(models.IOC.id.in_(ioc_ids)).all() if ioc_ids else []
    actors = db.query(models.ThreatActor).filter(models.ThreatActor.id.in_(actor_ids)).all() if actor_ids else []
    
    pdf_content = generate_report_pdf(db_report, iocs, actors)
    return Response(
        content=pdf_content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="threat_report_{report_id}.pdf"'}
    )

# ==================== COMPLIANT STIX & NAVIGATOR EXPORTERS ====================

@app.get("/api/exports/stix")
def get_stix_export_bundle(db: Session = Depends(get_db)):
    iocs = db.query(models.IOC).all()
    actors = db.query(models.ThreatActor).all()
    campaigns = db.query(models.Campaign).all()
    techniques = db.query(models.Technique).all()
    relationships = db.query(models.Relationship).all()
    
    stix_bundle = export_to_stix_bundle(iocs, actors, campaigns, techniques, relationships)
    return stix_bundle

@app.get("/api/exports/navigator")
def get_navigator_layer(db: Session = Depends(get_db)):
    techniques = db.query(models.Technique).all()
    relationships = db.query(models.Relationship).all()
    actors = db.query(models.ThreatActor).all()
    campaigns = db.query(models.Campaign).all()
    reports = db.query(models.Report).all()
    
    navigator_layer = export_navigator_layer(
        techniques, relationships, actors=actors, campaigns=campaigns, reports=reports
    )
    return JSONResponse(
        content=navigator_layer,
        headers={"Content-Disposition": 'attachment; filename="attack_navigator_layer.json"'}
    )

# ==================== DATA SEEDING ENDPOINT ====================

@app.post("/api/seed")
def run_db_seed(db: Session = Depends(get_db)):
    # Import locally to avoid circular import issues
    from app.seed import seed_threat_intel_data
    seed_threat_intel_data(db)
    return {"status": "success", "message": "Database successfully seeded with threat intelligence."}
