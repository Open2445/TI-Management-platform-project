import React, { useEffect, useState } from 'react';
import { FileText, Plus, Search, Download, Trash2, Shield, Users, Eye } from 'lucide-react';

interface ThreatReportsProps {
  apiBase: string;
}

export default function ThreatReports({ apiBase }: ThreatReportsProps) {
  const [reports, setReports] = useState<any[]>([]);
  const [iocs, setIocs] = useState<any[]>([]);
  const [actors, setActors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedReport, setSelectedReport] = useState<any>(null);

  // Modal / Add Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [selectedIocIds, setSelectedIocIds] = useState<number[]>([]);
  const [selectedActorIds, setSelectedActorIds] = useState<number[]>([]);

  // Fetch Reports
  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${apiBase}/api/reports/`);
      if (res.ok) {
        const data = await res.json();
        setReports(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch IOCs and Actors for dropdown selectors
  const fetchReferences = async () => {
    try {
      const resIocs = await fetch(`${apiBase}/api/iocs/?limit=200`);
      if (resIocs.ok) setIocs(await resIocs.json());

      const resActors = await fetch(`${apiBase}/api/actors/`);
      if (resActors.ok) setActors(await resActors.json());
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchReports();
    fetchReferences();
  }, [apiBase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: title.trim(),
        summary: summary.trim(),
        content: content,
        associated_ioc_ids: selectedIocIds,
        associated_actor_ids: selectedActorIds
      };

      const res = await fetch(`${apiBase}/api/reports/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Failed to publish report");

      setShowAddModal(false);
      resetForm();
      fetchReports();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const resetForm = () => {
    setTitle('');
    setSummary('');
    setContent('');
    setSelectedIocIds([]);
    setSelectedActorIds([]);
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this report?")) return;
    try {
      const res = await fetch(`${apiBase}/api/reports/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Delete failed");
      if (selectedReport && selectedReport.id === id) setSelectedReport(null);
      fetchReports();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const toggleIocSelection = (id: number) => {
    setSelectedIocIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleActorSelection = (id: number) => {
    setSelectedActorIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div style={{ display: 'flex', gap: '1.5rem' }}>
      
      {/* Reports Listing */}
      <div style={{ flexGrow: 1, minWidth: '0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Threat Intelligence Bulletins</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Compile analyses, link relevant indicators, and generate PDF exports</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={16} /> Compile Report
          </button>
        </div>

        {loading && reports.length === 0 ? (
          <div className="empty-state">Loading intelligence archives...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {reports.map(rep => (
              <div 
                key={rep.id} 
                className="card"
                onClick={() => setSelectedReport(rep)}
                style={{ cursor: 'pointer', borderLeft: selectedReport?.id === rep.id ? '4px solid var(--accent)' : '1px solid var(--border-color)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {rep.title}
                  </h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <a href={`${apiBase}/api/reports/${rep.id}/pdf`} className="btn btn-secondary" style={{ padding: '0.35rem' }} title="Download PDF" onClick={e => e.stopPropagation()}>
                      <Download size={14} />
                    </a>
                    <button className="btn btn-secondary" style={{ padding: '0.35rem', color: 'var(--danger)' }} onClick={(e) => handleDelete(rep.id, e)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', lineHeight: '1.4' }}>
                  {rep.summary}
                </p>

                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Published: {new Date(rep.created_at).toLocaleString()}
                </div>
              </div>
            ))}
            {reports.length === 0 && (
              <div className="card empty-state" style={{ padding: '4rem' }}>
                <FileText size={48} />
                <h3>No Threat Bulletins Compiled</h3>
                <p>Start writing analytical briefs and bind security observables to generate reports.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail / PDF download previewer */}
      {selectedReport && (
        <div className="card" style={{ width: '460px', alignSelf: 'flex-start', position: 'sticky', top: '90px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Bulletin Preview</h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Published {new Date(selectedReport.created_at).toLocaleDateString()}</span>
            </div>
            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setSelectedReport(null)}>
              Close
            </button>
          </div>

          <div>
            <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.35rem' }}>{selectedReport.title}</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: '1.4' }}>
              {selectedReport.summary}
            </p>
          </div>

          <div>
            <span className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Detailed Analysis Brief:</span>
            <div style={{ 
              fontSize: '0.85rem', 
              color: 'var(--text-primary)', 
              lineHeight: '1.5', 
              backgroundColor: 'var(--bg-tertiary)', 
              padding: '1rem', 
              borderRadius: '6px',
              whiteSpace: 'pre-wrap'
            }}>
              {selectedReport.content}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
            <a href={`${apiBase}/api/reports/${selectedReport.id}/pdf`} className="btn btn-primary" style={{ width: '100%', textDecoration: 'none' }}>
              <Download size={16} /> Export Styled PDF Brief
            </a>
          </div>
        </div>
      )}

      {/* Add Report Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '800px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Compile Threat Bulletin</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowAddModal(false)}>X</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Report Title</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. Cozy Bear Intrusion wave targeting government registries" 
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Executive Summary</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Provide a high-level summary of threat activities..." 
                    value={summary}
                    onChange={e => setSummary(e.target.value)}
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Detailed Analysis (Supporting Details)</label>
                  <textarea 
                    className="form-textarea" 
                    rows={6} 
                    placeholder="Enter detailed intelligence narrative, malware analysis, behaviors, and forensic observations..." 
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    required
                  />
                </div>

                {/* Links / Associations selectors */}
                <div className="grid-container grid-cols-2" style={{ gap: '1.5rem', marginBottom: 0 }}>
                  
                  {/* Select Indicators */}
                  <div>
                    <span className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Link Threat Indicators (IOCs)</span>
                    <div style={{ border: '1px solid var(--border-color)', borderRadius: '6px', height: '140px', overflowY: 'auto', backgroundColor: '#05070c', padding: '0.5rem' }}>
                      {iocs.map(ioc => (
                        <div 
                          key={ioc.id} 
                          onClick={() => toggleIocSelection(ioc.id)}
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '0.5rem', 
                            padding: '0.35rem', 
                            borderRadius: '4px', 
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            backgroundColor: selectedIocIds.includes(ioc.id) ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                            marginBottom: '2px'
                          }}
                        >
                          <input 
                            type="checkbox" 
                            checked={selectedIocIds.includes(ioc.id)} 
                            onChange={() => {}} // handled by div click
                          />
                          <span style={{ fontFamily: 'var(--font-mono)' }}>{ioc.value}</span>
                        </div>
                      ))}
                      {iocs.length === 0 && (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', padding: '1rem', textAlign: 'center' }}>
                          No indicators registered in system
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Select Threat Actors */}
                  <div>
                    <span className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Link Attributed Threat Groups</span>
                    <div style={{ border: '1px solid var(--border-color)', borderRadius: '6px', height: '140px', overflowY: 'auto', backgroundColor: '#05070c', padding: '0.5rem' }}>
                      {actors.map(actor => (
                        <div 
                          key={actor.id} 
                          onClick={() => toggleActorSelection(actor.id)}
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '0.5rem', 
                            padding: '0.35rem', 
                            borderRadius: '4px', 
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            backgroundColor: selectedActorIds.includes(actor.id) ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                            marginBottom: '2px'
                          }}
                        >
                          <input 
                            type="checkbox" 
                            checked={selectedActorIds.includes(actor.id)} 
                            onChange={() => {}} 
                          />
                          <span>{actor.name}</span>
                        </div>
                      ))}
                      {actors.length === 0 && (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', padding: '1rem', textAlign: 'center' }}>
                          No actors profiled in system
                        </div>
                      )}
                    </div>
                  </div>

                </div>

              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish bulletin</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
