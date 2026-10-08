import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db

# Setup in-memory SQLite database for testing
SQLALCHEMY_DATABASE_URL = "sqlite://"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Create tables in SQLite
Base.metadata.create_all(bind=engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)

def test_read_main():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"message": "Threat Intelligence API is running."}

def test_create_ioc():
    payload = {
        "value": "192.168.1.100",
        "type": "ipv4",
        "confidence": 75,
        "source_reliability": "B",
        "sightings_count": 2,
        "analyst_validated": True,
        "tags": ["test", "c2"]
    }
    response = client.post("/api/iocs/", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["value"] == "192.168.1.100"
    assert data["type"] == "ipv4"
    # Auto calculated confidence score: B (70) + sightings (2 -> +4) + validation (true -> +15) = 89
    assert data["confidence"] == 89
    assert data["analyst_validated"] is True

def test_create_threat_actor():
    payload = {
        "name": "Cozy Bear Test",
        "description": "Test cozy bear actor profile",
        "country": "RU",
        "motivation": "espionage",
        "sophistication": "innovator",
        "aliases": ["APT29-Test"]
    }
    response = client.post("/api/actors/", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "Cozy Bear Test"
    assert "id" in data

def test_dashboard_stats():
    response = client.get("/api/dashboard/stats")
    assert response.status_code == 200
    data = response.json()
    assert "total_iocs" in data
    assert "freshness_metrics" in data
    assert "attack_coverage" in data

def test_stix_export():
    response = client.get("/api/exports/stix")
    assert response.status_code == 200
    data = response.json()
    assert data["type"] == "bundle"
    assert len(data["objects"]) > 0

def test_navigator_export():
    response = client.get("/api/exports/navigator")
    assert response.status_code == 200
    assert "attachment" in response.headers.get("content-disposition", "")
    data = response.json()
    assert data["domain"] == "enterprise-attack"
    assert "versions" in data
    assert data["versions"]["layer"] == "4.5"
    assert "techniques" in data

def test_create_yara_rule():
    payload = {
        "name": "Test_Yara_Rule",
        "rule_content": "rule Test_Yara_Rule { condition: true }",
        "category": "APT"
    }
    response = client.post("/api/yara/", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "Test_Yara_Rule"
    
    # Check listing
    list_response = client.get("/api/yara/")
    assert list_response.status_code == 200
    assert len(list_response.json()) >= 1
