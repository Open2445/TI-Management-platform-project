from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app import models, schemas, crud

def seed_threat_intel_data(db: Session):
    # Check if techniques already exist to prevent duplicate seed
    existing_tech = db.query(models.Technique).first()
    if existing_tech:
        return
        
    print("Seeding MITRE ATT&CK Techniques...")
    techniques_data = [
        {"id": "T1566", "name": "Phishing", "tactic": "Initial Access", "description": "Adversaries may send phishing messages to gain access to victim systems. All forms of phishing are targeted at obtaining sensitive information or installing malware."},
        {"id": "T1059", "name": "Command and Scripting Interpreter", "tactic": "Execution", "description": "Adversaries may abuse command and scripting interpreters to execute commands, scripts, or binaries. These interfaces include PowerShell, cmd.exe, Bash, etc."},
        {"id": "T1053", "name": "Scheduled Task/Job", "tactic": "Persistence", "description": "Adversaries may abuse task scheduling functionality to facilitate initial or recurring execution of malicious code. Utilities like cron or schtasks are common target controls."},
        {"id": "T1140", "name": "Deobfuscate/Decode Files or Information", "tactic": "Defense Evasion", "description": "Adversaries may use Obfuscated Files or Information to hide artifacts of an intrusion. Decryption or decoding processes are run dynamically to execute payload in-memory."},
        {"id": "T1071", "name": "Application Layer Protocol", "tactic": "Command and Control", "description": "Adversaries may communicate using application layer protocols (HTTP, HTTPS, DNS, SMTP) to bypass firewalls and mimic legitimate network requests."},
        {"id": "T1003", "name": "OS Credential Dumping", "tactic": "Credential Access", "description": "Adversaries may dump credentials to obtain account login secrets. This includes hacking LSASS memory contents or pulling passwords from system registries."},
        {"id": "T1041", "name": "Exfiltration Over C2 Channel", "tactic": "Exfiltration", "description": "Adversaries may steal data by sending it over the established command and control (C2) channel rather than a separate transmission mechanism."}
    ]
    
    db_techniques = []
    for tech in techniques_data:
        t = models.Technique(**tech)
        db.add(t)
        db_techniques.append(t)
    db.commit()
    
    print("Seeding Threat Actors...")
    actors_data = [
        {
            "name": "APT29 (Cozy Bear)",
            "description": "APT29 is a highly sophisticated state-sponsored cyber espionage group that has operated since at least 2008. They frequently target government bodies, diplomatic entities, think tanks, and energy providers.",
            "country": "RU",
            "motivation": "espionage",
            "sophistication": "innovator",
            "aliases": ["Cozy Bear", "Midnight Blizzard", "Nobelium", "UNC2452"]
        },
        {
            "name": "APT37 (Reaper)",
            "description": "APT37 is a state-sponsored cyber espionage group active since at least 2012. The group primarily targets public and private sector organizations in South Korea, Japan, and other Asian regions.",
            "country": "KP",
            "motivation": "sabotage",
            "sophistication": "practitioner",
            "aliases": ["Reaper", "Ricochet Chollima", "Scarcruft"]
        }
    ]
    
    db_actors = []
    for act in actors_data:
        a = models.ThreatActor(
            name=act["name"],
            description=act["description"],
            country=act["country"],
            motivation=act["motivation"],
            sophistication=act["sophistication"],
            aliases=act["aliases"]
        )
        db.add(a)
        db_actors.append(a)
    db.commit()
    
    # Refresh actors to get IDs
    db.refresh(db_actors[0])
    db.refresh(db_actors[1])
    
    print("Seeding Campaigns...")
    campaigns_data = [
        {
            "name": "Operation Ghost",
            "description": "A long-running campaign orchestrated by Cozy Bear targeting foreign ministries and European embassies. Utilized custom backdoors like PolyglotDuke and LiteDuke.",
            "first_seen": datetime.utcnow() - timedelta(days=60),
            "last_seen": datetime.utcnow() - timedelta(days=5),
            "threat_actor_id": db_actors[0].id
        },
        {
            "name": "Goldbackdoor Campaign",
            "description": "An intrusion set targeting political organizations and defectors using spearphishing emails leading to a multi-stage loader named Goldbackdoor.",
            "first_seen": datetime.utcnow() - timedelta(days=40),
            "last_seen": datetime.utcnow() - timedelta(days=12),
            "threat_actor_id": db_actors[1].id
        }
    ]
    
    db_campaigns = []
    for camp in campaigns_data:
        c = models.Campaign(
            name=camp["name"],
            description=camp["description"],
            first_seen=camp["first_seen"],
            last_seen=camp["last_seen"],
            threat_actor_id=camp["threat_actor_id"]
        )
        db.add(c)
        db_campaigns.append(c)
    db.commit()
    db.refresh(db_campaigns[0])
    db.refresh(db_campaigns[1])

    print("Seeding Indicators (IOCs)...")
    # We will seed indicators spanning different age ranges to test the freshness metrics
    now = datetime.utcnow()
    iocs_data = [
        {
            "value": "185.112.144.65",
            "type": "ipv4",
            "source_reliability": "A",
            "sightings_count": 14,
            "analyst_validated": True,
            "tags": ["c2", "cozy-bear", "malicious-ip"],
            "created_offset": 5  # 5 days old
        },
        {
            "value": "security-update-microsoft.com",
            "type": "domain",
            "source_reliability": "B",
            "sightings_count": 4,
            "analyst_validated": False,
            "tags": ["phishing", "apt29", "impersonation"],
            "created_offset": 15  # 15 days old
        },
        {
            "value": "http://185.112.144.65/download/update-security-fix.exe",
            "type": "url",
            "source_reliability": "A",
            "sightings_count": 8,
            "analyst_validated": True,
            "tags": ["payload-delivery", "exe-dropper"],
            "created_offset": 45  # 45 days old (bucket 31-90)
        },
        {
            "value": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            "type": "file_hash",
            "hash_type": "sha256",
            "source_reliability": "A",
            "sightings_count": 3,
            "analyst_validated": True,
            "tags": ["cozy-bear", "dropper", "pe-binary"],
            "created_offset": 50  # 50 days old (bucket 31-90)
        },
        {
            "value": "service-korea-portal.net",
            "type": "domain",
            "source_reliability": "B",
            "sightings_count": 11,
            "analyst_validated": True,
            "tags": ["phishing", "apt37", "portal-clone"],
            "created_offset": 120  # 120 days old (bucket 90+)
        },
        {
            "value": "4a9a09e0839e99c150c25a87e59b43e5",
            "type": "file_hash",
            "hash_type": "md5",
            "source_reliability": "C",
            "sightings_count": 1,
            "analyst_validated": False,
            "tags": ["reaper", "keylogger"],
            "created_offset": 150  # 150 days old (bucket 90+)
        },
        {
            "value": "admin-account-support@korea-portal.net",
            "type": "email",
            "source_reliability": "B",
            "sightings_count": 3,
            "analyst_validated": False,
            "tags": ["spearphishing", "sender-address"],
            "created_offset": 8  # 8 days old (bucket 0-30)
        }
    ]
    
    db_iocs = []
    for item in iocs_data:
        calc_conf = crud.calculate_confidence_score(
            source_reliability=item["source_reliability"],
            sightings_count=item["sightings_count"],
            analyst_validated=item["analyst_validated"],
            created_at=now - timedelta(days=item["created_offset"])
        )
        ioc = models.IOC(
            value=item["value"],
            type=item["type"],
            hash_type=item.get("hash_type"),
            confidence=calc_conf,
            source_reliability=item["source_reliability"],
            sightings_count=item["sightings_count"],
            analyst_validated=item["analyst_validated"],
            expires_at=now + timedelta(days=90),
            created_at=now - timedelta(days=item["created_offset"]),
            tags=item["tags"],
            enrichment_data={}
        )
        db.add(ioc)
        db_iocs.append(ioc)
    db.commit()
    
    # Refresh iocs to get IDs
    for item in db_iocs:
        db.refresh(item)
        
    print("Seeding YARA Rules...")
    yara_rules = [
        {
            "name": "APT29_CozyBear_Payload",
            "rule_content": 'rule APT29_CozyBear_Payload {\n    meta:\n        description = "Detects payloads compiled by APT29 containing Cozy Bear strings"\n        author = "ThreatIntel Platform"\n        category = "APT"\n    strings:\n        $bear1 = "CozyBearCallback"\n        $bear2 = "nobelium_agent"\n        $magic_hex = { 4D 5A 90 00 03 00 00 00 }\n    condition:\n        $magic_hex and ($bear1 or $bear2)\n}',
            "category": "APT"
        },
        {
            "name": "APT37_Goldbackdoor_Loader",
            "rule_content": 'rule APT37_Goldbackdoor_Loader {\n    meta:\n        description = "Detects Goldbackdoor loader binaries used by APT37"\n        author = "ThreatIntel Platform"\n        category = "espionage"\n    strings:\n        $win_api1 = "CreateProcessInternal"\n        $win_api2 = "QueueUserAPC"\n        $payload = "goldbackdoor_loader.dll"\n    condition:\n        all of ($win_api*) and $payload\n}',
            "category": "espionage"
        }
    ]
    for y in yara_rules:
        r = models.YaraRule(
            name=y["name"],
            rule_content=y["rule_content"],
            category=y["category"]
        )
        db.add(r)
    db.commit()

    print("Seeding Relationships...")
    # Relationship types: targets, uses, indicates, associated-with
    relationships_data = [
        # Link Actors to Campaigns
        {"source_id": str(db_actors[0].id), "source_type": "actor", "target_id": str(db_campaigns[0].id), "target_type": "campaign", "relationship_type": "associated-with", "description": "Cozy Bear runs Operation Ghost"},
        {"source_id": str(db_actors[1].id), "source_type": "actor", "target_id": str(db_campaigns[1].id), "target_type": "campaign", "relationship_type": "associated-with", "description": "APT37 Reaper runs Goldbackdoor Campaign"},
        
        # Link Actors to Techniques
        {"source_id": str(db_actors[0].id), "source_type": "actor", "target_id": "T1566", "target_type": "technique", "relationship_type": "uses", "description": "Uses Phishing to deliver malware"},
        {"source_id": str(db_actors[0].id), "source_type": "actor", "target_id": "T1071", "target_type": "technique", "relationship_type": "uses", "description": "Uses HTTPS C2 channel communication"},
        {"source_id": str(db_actors[1].id), "source_type": "actor", "target_id": "T1059", "target_type": "technique", "relationship_type": "uses", "description": "Executes scripting interpreters on host systems"},
        {"source_id": str(db_actors[1].id), "source_type": "actor", "target_id": "T1140", "target_type": "technique", "relationship_type": "uses", "description": "Decodes obfuscated files inside loaders"},

        # Link Indicators to Threat Entities
        {"source_id": str(db_iocs[0].id), "source_type": "ioc", "target_id": str(db_actors[0].id), "target_type": "actor", "relationship_type": "indicates", "description": "C2 IP indicates APT29 activity"},
        {"source_id": str(db_iocs[1].id), "source_type": "ioc", "target_id": str(db_campaigns[0].id), "target_type": "campaign", "relationship_type": "indicates", "description": "Phishing domain associated with Operation Ghost"},
        {"source_id": str(db_iocs[3].id), "source_type": "ioc", "target_id": str(db_actors[0].id), "target_type": "actor", "relationship_type": "indicates", "description": "Payload hash linked to Cozy Bear PE loader"},
        {"source_id": str(db_iocs[4].id), "source_type": "ioc", "target_id": str(db_actors[1].id), "target_type": "actor", "relationship_type": "indicates", "description": "Portal domain used by APT37 for harvesting credentials"},
        {"source_id": str(db_iocs[5].id), "source_type": "ioc", "target_id": str(db_campaigns[1].id), "target_type": "campaign", "relationship_type": "indicates", "description": "Keylogger hash associated with Goldbackdoor Campaign"},
    ]
    
    for r in relationships_data:
        db_r = models.Relationship(
            source_id=r["source_id"],
            source_type=r["source_type"],
            target_id=r["target_id"],
            target_type=r["target_type"],
            relationship_type=r["relationship_type"],
            description=r["description"]
        )
        db.add(db_r)
    db.commit()
    
    print("Seeding Reports...")
    # Report 1
    rep1 = models.Report(
        title="APT29 Spearphishing Campaign Targeting European Diplomats (Operation Ghost)",
        summary="This intelligence report outlines recent activity associated with APT29 (Cozy Bear) targeting foreign embassies in Europe. The threat actor is leveraging spearphishing emails embedded with links to malicious updates containing custom droppers.",
        content="In mid-2026, cybersecurity analysts observed a wave of targeted emails sent to foreign diplomats. The emails pretended to offer critical security fixes for Windows. The links downloaded a payload from the C2 server at 185.112.144.65. The executable is a customized loader with SHA256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855. It performs local process injection and starts communicating via HTTPS with the domain security-update-microsoft.com to pull downstream espionage modules."
    )
    db.add(rep1)
    db.commit()
    db.refresh(rep1)
    
    # Link Report 1 to indicators & actors
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep1.id), source_type="report", target_id=str(db_actors[0].id), target_type="actor",
        relationship_type="references", description="Report references APT29"
    ))
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep1.id), source_type="report", target_id=str(db_iocs[0].id), target_type="ioc",
        relationship_type="references", description="Report references C2 IP"
    ))
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep1.id), source_type="report", target_id=str(db_iocs[1].id), target_type="ioc",
        relationship_type="references", description="Report references Phishing domain"
    ))
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep1.id), source_type="report", target_id=str(db_iocs[3].id), target_type="ioc",
        relationship_type="references", description="Report references payload hash"
    ))
    
    # Report 2
    rep2 = models.Report(
        title="APT37 Spearphishing Campaign Delivering Goldbackdoor Keylogger",
        summary="This report highlights recent intrusions linked to APT37 (Reaper) targeting North Korean defectors and activist websites. The threat actors are using cloned portals to steal credentials and drop a keylogger payload.",
        content="Our intelligence suggests APT37 has stood up a fake credential-harvesting server at service-korea-portal.net, designed to clone official portals. Furthermore, phishing emails are originating from admin-account-support@korea-portal.net. Victims are lured into logging in, which harvests credentials, and downloading a ZIP attachment containing a keylogger payload with MD5 hash 4a9a09e0839e99c150c25a87e59b43e5. The keylogger records credentials and local keystrokes, writing them obfuscated to disk, and exfiltrates them back to the credential-harvesting server."
    )
    db.add(rep2)
    db.commit()
    db.refresh(rep2)
    
    # Link Report 2 to indicators & actors
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep2.id), source_type="report", target_id=str(db_actors[1].id), target_type="actor",
        relationship_type="references", description="Report references APT37 Reaper"
    ))
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep2.id), source_type="report", target_id=str(db_iocs[4].id), target_type="ioc",
        relationship_type="references", description="Report references phishing portal domain"
    ))
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep2.id), source_type="report", target_id=str(db_iocs[5].id), target_type="ioc",
        relationship_type="references", description="Report references keylogger hash"
    ))
    crud.create_relationship(db, schemas.RelationshipCreate(
        source_id=str(rep2.id), source_type="report", target_id=str(db_iocs[6].id), target_type="ioc",
        relationship_type="references", description="Report references sending email address"
    ))

    db.commit()
    print("Database seeding completed successfully!")
