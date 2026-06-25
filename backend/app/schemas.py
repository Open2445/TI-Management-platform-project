from pydantic import BaseModel, Field, field_validator, ConfigDict
from datetime import datetime
from typing import List, Optional, Any
import re

# IOC Schemas
class IOCCreate(BaseModel):
    value: str = Field(..., min_length=1, description="IOC Value (e.g. IP, domain, hash, email)")
    type: str = Field(..., description="IOC Type (ipv4, ipv6, domain, url, email, file_hash)")
    hash_type: Optional[str] = Field(None, description="Hash type (md5, sha1, sha256) if type is file_hash")
    confidence: int = Field(50, ge=0, le=100, description="Confidence score from 0 to 100")
    source_reliability: Optional[str] = Field("C", description="Source reliability (A-F)")
    sightings_count: Optional[int] = Field(1, ge=1, description="Number of sightings of this IOC")
    analyst_validated: Optional[bool] = Field(False, description="Manual analyst validation status")
    enrichment_data: Optional[dict] = Field(default_factory=dict, description="Metadata from enrichment sources")
    expires_at: Optional[datetime] = None
    tags: List[str] = Field(default_factory=list)

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        valid_types = {"ipv4", "ipv6", "domain", "url", "email", "file_hash"}
        if v not in valid_types:
            raise ValueError(f"Invalid IOC type. Must be one of {valid_types}")
        return v

    @field_validator("value")
    @classmethod
    def validate_value(cls, v: str, info) -> str:
        # We can validate value based on type
        ioc_type = info.data.get("type")
        v = v.strip()
        if not ioc_type:
            return v
        
        if ioc_type == "ipv4":
            ipv4_pattern = r"^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$"
            if not re.match(ipv4_pattern, v):
                raise ValueError("Invalid IPv4 address format")
        elif ioc_type == "ipv6":
            ipv6_pattern = r"^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$"
            if not re.match(ipv6_pattern, v):
                raise ValueError("Invalid IPv6 address format")
        elif ioc_type == "email":
            email_pattern = r"^[\w\.-]+@[\w\.-]+\.\w+$"
            if not re.match(email_pattern, v):
                raise ValueError("Invalid email format")
        elif ioc_type == "domain":
            domain_pattern = r"^(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$"
            if not re.match(domain_pattern, v):
                raise ValueError("Invalid domain format")
        elif ioc_type == "file_hash":
            hash_type = info.data.get("hash_type")
            if hash_type == "md5" and not re.match(r"^[a-fA-F0-9]{32}$", v):
                raise ValueError("MD5 must be a 32-character hex string")
            elif hash_type == "sha1" and not re.match(r"^[a-fA-F0-9]{40}$", v):
                raise ValueError("SHA1 must be a 40-character hex string")
            elif hash_type == "sha256" and not re.match(r"^[a-fA-F0-9]{64}$", v):
                raise ValueError("SHA256 must be a 64-character hex string")
            elif not hash_type:
                # auto detect hash type if not provided
                if len(v) == 32 and re.match(r"^[a-fA-F0-9]{32}$", v):
                    info.data["hash_type"] = "md5"
                elif len(v) == 40 and re.match(r"^[a-fA-F0-9]{40}$", v):
                    info.data["hash_type"] = "sha1"
                elif len(v) == 64 and re.match(r"^[a-fA-F0-9]{64}$", v):
                    info.data["hash_type"] = "sha256"
                else:
                    raise ValueError("Could not auto-detect hash type. Value must be 32, 40, or 64 hex characters.")
        return v

class IOCUpdate(BaseModel):
    confidence: Optional[int] = Field(None, ge=0, le=100)
    source_reliability: Optional[str] = None
    sightings_count: Optional[int] = Field(None, ge=1)
    analyst_validated: Optional[bool] = None
    enrichment_data: Optional[dict] = None
    expires_at: Optional[datetime] = None
    tags: Optional[List[str]] = None

class IOCResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    value: str
    type: str
    hash_type: Optional[str] = None
    confidence: int
    source_reliability: str
    sightings_count: int
    analyst_validated: bool
    enrichment_data: dict
    expires_at: Optional[datetime] = None
    created_at: datetime
    tags: List[str] = []

# Campaign Schemas
class CampaignCreate(BaseModel):
    name: str = Field(..., min_length=1)
    description: Optional[str] = None
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None
    threat_actor_id: Optional[int] = None

class CampaignResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None
    threat_actor_id: Optional[int] = None
    created_at: datetime

# Threat Actor Schemas
class ThreatActorCreate(BaseModel):
    name: str = Field(..., min_length=1)
    description: Optional[str] = None
    country: Optional[str] = None
    motivation: Optional[str] = None
    sophistication: Optional[str] = None
    aliases: List[str] = Field(default_factory=list)

class ThreatActorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    country: Optional[str] = None
    motivation: Optional[str] = None
    sophistication: Optional[str] = None
    aliases: List[str] = []
    created_at: datetime
    campaigns: List[CampaignResponse] = []

# Technique Schemas
class TechniqueCreate(BaseModel):
    id: str = Field(..., pattern=r"^T\d{4}(?:\.\d{3})?$", description="MITRE Technique ID (e.g. T1059 or T1059.001)")
    name: str = Field(..., min_length=1)
    tactic: str = Field(..., min_length=1)
    description: Optional[str] = None

class TechniqueResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    tactic: str
    description: Optional[str] = None

# Report Schemas
class ReportCreate(BaseModel):
    title: str = Field(..., min_length=1)
    summary: Optional[str] = None
    content: Optional[str] = None
    associated_ioc_ids: List[int] = Field(default_factory=list, description="List of IOC IDs to associate")
    associated_actor_ids: List[int] = Field(default_factory=list, description="List of Threat Actor IDs to associate")

class ReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    summary: Optional[str] = None
    content: Optional[str] = None
    created_at: datetime
    updated_at: datetime

# Relationship Schemas
class RelationshipCreate(BaseModel):
    source_id: str
    source_type: str  # ioc, actor, campaign, technique, report
    target_id: str
    target_type: str  # ioc, actor, campaign, technique, report
    relationship_type: str  # targets, attributes-to, uses, indicates, associated-with
    description: Optional[str] = None

    @field_validator("source_type", "target_type")
    @classmethod
    def validate_entity_type(cls, v: str) -> str:
        valid_types = {"ioc", "actor", "campaign", "technique", "report"}
        if v not in valid_types:
            raise ValueError(f"Entity type must be one of {valid_types}")
        return v

class RelationshipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: str
    source_type: str
    target_id: str
    target_type: str
    relationship_type: str
    description: Optional[str] = None
    created_at: datetime

# AuditLog Schemas
class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    entity_type: str
    entity_id: str
    change_summary: str
    timestamp: datetime

# Dashboard Schemas
class DashboardStats(BaseModel):
    total_iocs: int
    ioc_types_breakdown: dict
    freshness_metrics: dict  # e.g., {"0-30": X, "31-90": Y, "90+": Z}
    total_actors: int
    total_campaigns: int
    top_actors: List[dict]
    attack_coverage: List[dict]  # tactics with technique count
    recent_reports: List[ReportResponse]
    trending_indicators: List[IOCResponse]

# YARA Rule Schemas
class YaraRuleCreate(BaseModel):
    name: str = Field(..., min_length=1, description="Rule name")
    rule_content: str = Field(..., min_length=1, description="YARA rule syntax")
    category: Optional[str] = Field(None, description="Rule category (ransomware, APT, etc.)")

class YaraRuleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    rule_content: str
    category: Optional[str] = None
    created_at: datetime

