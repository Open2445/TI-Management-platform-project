from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class IOC(Base):
    __tablename__ = "iocs"

    id = Column(Integer, primary_key=True, index=True)
    value = Column(String, unique=True, index=True, nullable=False)
    type = Column(String, index=True, nullable=False)  # ipv4, ipv6, domain, url, email, file_hash
    hash_type = Column(String, nullable=True)  # md5, sha1, sha256
    confidence = Column(Integer, default=50)  # 0 to 100
    source_reliability = Column(String, default="C")  # A, B, C, D, E, F (STIX/Admiralty scale)
    sightings_count = Column(Integer, default=1)
    analyst_validated = Column(Boolean, default=False)
    enrichment_data = Column(JSON, default=dict)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    tags = Column(JSON, default=list)  # list of strings

class YaraRule(Base):
    __tablename__ = "yara_rules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    rule_content = Column(Text, nullable=False)
    category = Column(String, index=True, nullable=True)  # e.g. ransomware, APT, infostealer
    created_at = Column(DateTime, default=datetime.utcnow)


class ThreatActor(Base):
    __tablename__ = "threat_actors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    country = Column(String, nullable=True)
    motivation = Column(String, nullable=True)  # e.g., espionage, financial, sabotage
    sophistication = Column(String, nullable=True)  # e.g., novice, practitioner, expert, innovator
    aliases = Column(JSON, default=list)  # list of strings
    created_at = Column(DateTime, default=datetime.utcnow)

    campaigns = relationship("Campaign", back_populates="threat_actor", cascade="all, delete-orphan")

class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    first_seen = Column(DateTime, nullable=True)
    last_seen = Column(DateTime, nullable=True)
    threat_actor_id = Column(Integer, ForeignKey("threat_actors.id", ondelete="CASCADE"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    threat_actor = relationship("ThreatActor", back_populates="campaigns")

class Technique(Base):
    __tablename__ = "techniques"

    id = Column(String, primary_key=True, index=True)  # e.g., T1059
    name = Column(String, nullable=False)
    tactic = Column(String, index=True, nullable=False)  # e.g., Execution, Persistence
    description = Column(Text, nullable=True)

class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    content = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Relationship(Base):
    __tablename__ = "relationships"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(String, nullable=False, index=True)
    source_type = Column(String, nullable=False, index=True)  # ioc, actor, campaign, technique, report
    target_id = Column(String, nullable=False, index=True)
    target_type = Column(String, nullable=False, index=True)  # ioc, actor, campaign, technique, report
    relationship_type = Column(String, nullable=False, index=True)  # targets, attributes-to, uses, indicates
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    action = Column(String, nullable=False, index=True)  # CREATE, UPDATE, DELETE, ENRICH
    entity_type = Column(String, nullable=False, index=True)
    entity_id = Column(String, nullable=False, index=True)
    change_summary = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
