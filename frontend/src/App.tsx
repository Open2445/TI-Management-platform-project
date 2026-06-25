import React, { useState } from 'react';
import { 
  Shield, 
  Terminal, 
  Users, 
  Layers, 
  FileText, 
  Network, 
  LayoutDashboard,
  Cpu
} from 'lucide-react';
import Dashboard from './components/Dashboard';
import IOCManagement from './components/IOCManagement';
import YaraRules from './components/YaraRules';
import ThreatActors from './components/ThreatActors';
import MitreAttack from './components/MitreAttack';
import ThreatReports from './components/ThreatReports';
import RelationshipGraph from './components/RelationshipGraph';

// Base API URL for backend calls
const API_BASE = 'http://localhost:8000';

function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard apiBase={API_BASE} onNavigate={setActiveTab} />;
      case 'iocs':
        return <IOCManagement apiBase={API_BASE} />;
      case 'yara':
        return <YaraRules apiBase={API_BASE} />;
      case 'actors':
        return <ThreatActors apiBase={API_BASE} />;
      case 'mitre':
        return <MitreAttack apiBase={API_BASE} />;
      case 'reports':
        return <ThreatReports apiBase={API_BASE} />;
      case 'graph':
        return <RelationshipGraph apiBase={API_BASE} />;
      default:
        return <Dashboard apiBase={API_BASE} onNavigate={setActiveTab} />;
    }
  };

  const getHeaderTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Threat Intelligence Dashboard';
      case 'iocs': return 'Indicators of Compromise (IOCs)';
      case 'yara': return 'YARA Detection Rules';
      case 'actors': return 'Threat Actor & Campaign Profiles';
      case 'mitre': return 'MITRE ATT&CK Behavioral Coverage';
      case 'reports': return 'Threat Intelligence Bulletins';
      case 'graph': return 'Relational Network Map';
      default: return 'Threat Intelligence Platform';
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <Cpu size={24} style={{ color: 'var(--accent)' }} />
          <span>AegisThreat</span>
        </div>
        
        <nav className="sidebar-nav">
          <div 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </div>

          <div 
            className={`nav-item ${activeTab === 'iocs' ? 'active' : ''}`}
            onClick={() => setActiveTab('iocs')}
          >
            <Shield size={18} />
            Indicators (IOCs)
          </div>

          <div 
            className={`nav-item ${activeTab === 'yara' ? 'active' : ''}`}
            onClick={() => setActiveTab('yara')}
          >
            <Terminal size={18} />
            YARA Rules
          </div>

          <div 
            className={`nav-item ${activeTab === 'actors' ? 'active' : ''}`}
            onClick={() => setActiveTab('actors')}
          >
            <Users size={18} />
            Actors & Campaigns
          </div>

          <div 
            className={`nav-item ${activeTab === 'mitre' ? 'active' : ''}`}
            onClick={() => setActiveTab('mitre')}
          >
            <Layers size={18} />
            MITRE ATT&CK
          </div>

          <div 
            className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            <FileText size={18} />
            Threat Reports
          </div>

          <div 
            className={`nav-item ${activeTab === 'graph' ? 'active' : ''}`}
            onClick={() => setActiveTab('graph')}
          >
            <Network size={18} />
            Relationship Graph
          </div>
        </nav>
        
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
          SOC Portal v1.0.0
        </div>
      </aside>

      {/* Main Panel Content Area */}
      <main className="main-content">
        <header className="header">
          <h1 className="header-title">{getHeaderTitle()}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>API Connected</span>
          </div>
        </header>

        <div className="content-body">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}

export default App;
