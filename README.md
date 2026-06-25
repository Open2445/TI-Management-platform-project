# Threat Intelligence Management Platform

An advanced, feature-rich Web Application designed for Cybersecurity Analysts to manage, analyze, and share Threat Intelligence. The platform supports managing Indicators of Compromise (IOCs), mapping to the MITRE ATT&CK framework, managing YARA rules, generating analyst PDF reports, exporting STIX 2.1-compliant bundles, and visualizing connections via an interactive relationship graph.

---

## 🚀 Key Features

*   **Dashboard**: Displays high-level threat intelligence metrics, counts, and interactive analytics.
*   **IOC Management**: 
    *   Create, read, update, and delete threat indicators (IPs, Domains, URLs, File Hashes).
    *   Perform automated intel enrichment (GeoIP, ISP, ASN, reputation scoring).
    *   Bulk import/export of IOC lists via CSV format.
*   **Threat Actors & Campaigns**: Catalog APT groups, threat actors, and associate them with specific campaign timelines.
*   **MITRE ATT&CK Mapping**: Map threat techniques to the MITRE ATT&CK framework and export custom layers directly to the [MITRE ATT&CK Navigator](https://mitre-attack.github.io/attack-navigator/).
*   **YARA Rules Management**: Write, store, and categorize YARA rules for endpoint/network detection.
*   **Relationship Graph**: Interactive node-based visualization mapping relationships between IOCs, threat actors, campaigns, techniques, and reports.
*   **STIX 2.1 Exporter**: Fully compliant export of all threat data (Actors, Campaigns, IOCs, Relationships) to a STIX 2.1 JSON bundle.
*   **PDF Threat Reports**: Draft reports containing narratives and link them to actors and IOCs, then generate clean, downloadable PDF summaries.

---

## 🛠️ Technology Stack

*   **Backend**: Python, [FastAPI](https://fastapi.tiangolo.com/), [SQLAlchemy](https://www.sqlalchemy.org/) ORM, PostgreSQL (via Docker) / SQLite (fallback).
*   **Frontend**: React (v19), TypeScript, [Vite](https://vite.dev/), [Lucide React](https://lucide.dev/) Icons.
*   **Deployment**: Docker & Docker Compose.

---

## 📁 Project Structure

```text
TI-Management-platform-project/
├── backend/
│   ├── app/
│   │   ├── attack_navigator.py   # MITRE ATT&CK layer generation
│   │   ├── config.py             # App configurations & settings
│   │   ├── crud.py               # Database queries (CRUD operations)
│   │   ├── database.py           # DB connection engine setup
│   │   ├── enrichment.py         # GeoIP and threat intelligence enrichment
│   │   ├── main.py               # FastAPI routers & application initialization
│   │   ├── models.py             # SQLAlchemy models
│   │   ├── pdf_generator.py      # PDF document compiler
│   │   ├── schemas.py            # Pydantic validation schemas
│   │   ├── seed.py               # Pre-populated threat intelligence data
│   │   └── stix_exporter.py      # STIX 2.1-compliant bundle parser
│   ├── tests/                    # Backend API test suites
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/           # UI Components (MitreAttack, RelationshipGraph, etc.)
│   │   ├── App.tsx               # Main application container
│   │   └── main.tsx              # Entry point
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml            # Multi-container local orchestration
└── .gitignore                    # Version control ignore lists
```

---

## ⚡ Getting Started

### Method 1: Using Docker Compose (Recommended)

To run the entire stack (PostgreSQL DB, FastAPI backend, and React frontend) automatically:

1.  **Start the environment**:
    ```bash
    docker-compose up --build
    ```
2.  **Access the application**:
    *   **Frontend**: Navigate to `http://localhost:3000`
    *   **Backend & Swagger API Docs**: Navigate to `http://localhost:8000/docs`

---

### Method 2: Manual Local Setup

If you prefer to run the services outside Docker (e.g., using SQLite as the database):

#### Backend Setup
1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the development server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   *Note: Without the `DATABASE_URL` environment variable pointing to Postgres, the app will automatically default to using a local SQLite database (`threat_intel.db`).*

#### Frontend Setup
1. Open a new terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Access the frontend locally at the address output in the terminal (usually `http://localhost:5173` or `http://localhost:3000`).

---

## 🌱 Seeding Demo Data

Once the backend is running, you can seed the database with structured mock threat intelligence (APT groups, IOCs, campaign relationships, YARA rules, and MITRE techniques) using the API endpoint:

*   **API Seeding Endpoint**: Send a POST request to `http://localhost:8000/api/seed` or trigger it via the interactive Swagger UI at `/docs`.
