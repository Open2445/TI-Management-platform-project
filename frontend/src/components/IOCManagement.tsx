import React, { useState, useEffect } from 'react';
import { Search, Plus, Upload, Download, Globe, Shield, Activity, Calendar, MapPin, HardDrive, Trash2, Edit } from 'lucide-react';

interface IOCManagementProps {
  apiBase: string;
}

export default function IOCManagement({ apiBase }: IOCManagementProps) {
  const [iocs, setIocs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [minConf, setMinConf] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedIoc, setSelectedIoc] = useState<any>(null);
  
  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  
  // Form fields
  const [editingId, setEditingId] = useState<number | null>(null);
  const [value, setValue] = useState('');
  const [type, setType] = useState('ipv4');
  const [hashType, setHashType] = useState('sha256');
  const [reliability, setReliability] = useState('C');
  const [sightings, setSightings] = useState(1);
  const [validated, setValidated] = useState(false);
  const [tagsStr, setTagsStr] = useState('');
  
  // CSV Upload state
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);

  // Fetch IOCs
  const fetchIocs = async () => {
    try {
      setLoading(true);
      let query = `?skip=0&limit=100`;
      if (typeFilter) query += `&ioc_type=${typeFilter}`;
      if (search) query += `&search=${encodeURIComponent(search)}`;
      if (minConf > 0) query += `&min_confidence=${minConf}`;
      
      const res = await fetch(`${apiBase}/api/iocs/${query}`);
      if (!res.ok) throw new Error("Failed to load indicators");
      const data = await res.json();
      setIocs(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIocs();
  }, [typeFilter, minConf]);

  // Handle Search submit
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchIocs();
  };

  // Dynamic Confidence Preview in UI
  const calculateConfidencePreview = () => {
    const reliabilityMapping: Record<string, number> = { A: 85, B: 70, C: 55, D: 40, E: 25, F: 45 };
    const base = reliabilityMapping[reliability.toUpperCase()] || 55;
    const sightingsBoost = Math.min((sightings - 1) * 4, 20);
    const validationBoost = validated ? 15 : 0;
    // Initial age score is 0 decay since newly added
    const score = base + sightingsBoost + validationBoost;
    return Math.max(0, Math.min(100, score));
  };

  // Submit Add / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tags = tagsStr.split(',').map(t => t.trim()).filter(t => t);
      const iocPayload = {
        value: value.trim(),
        type,
        hash_type: type === 'file_hash' ? hashType : null,
        confidence: calculateConfidencePreview(),
        source_reliability: reliability,
        sightings_count: sightings,
        analyst_validated: validated,
        tags
      };

      let res;
      if (editingId) {
        // Edit IOC
        res = await fetch(`${apiBase}/api/iocs/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            confidence: iocPayload.confidence,
            source_reliability: iocPayload.source_reliability,
            sightings_count: iocPayload.sightings_count,
            analyst_validated: iocPayload.analyst_validated,
            tags: iocPayload.tags
          })
        });
      } else {
        // Add IOC
        res = await fetch(`${apiBase}/api/iocs/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(iocPayload)
        });
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Request failed");
      }
      
      setShowAddModal(false);
      resetForm();
      fetchIocs();
    } catch (err: any) {
      alert(`Error saving IOC: ${err.message}`);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setValue('');
    setType('ipv4');
    setHashType('sha256');
    setReliability('C');
    setSightings(1);
    setValidated(false);
    setTagsStr('');
  };

  // Open Edit Modal
  const handleEditClick = (ioc: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(ioc.id);
    setValue(ioc.value);
    setType(ioc.type);
    setHashType(ioc.hash_type || 'sha256');
    setReliability(ioc.source_reliability);
    setSightings(ioc.sightings_count);
    setValidated(ioc.analyst_validated);
    setTagsStr(ioc.tags.join(', '));
    setShowAddModal(true);
  };

  // Delete IOC
  const handleDeleteClick = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this indicator?")) return;
    try {
      const res = await fetch(`${apiBase}/api/iocs/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Delete failed");
      if (selectedIoc && selectedIoc.id === id) setSelectedIoc(null);
      fetchIocs();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Run Enrichment
  const handleEnrich = async (id: number) => {
    try {
      setEnriching(true);
      const res = await fetch(`${apiBase}/api/iocs/${id}/enrich`, { method: 'POST' });
      if (!res.ok) throw new Error("Enrichment failed");
      const updated = await res.json();
      setSelectedIoc(updated);
      fetchIocs(); // refresh list
    } catch (err: any) {
      alert(`Enrichment Error: ${err.message}`);
    } finally {
      setEnriching(false);
    }
  };

  // Handle CSV Import
  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFile) return;
    try {
      setImportStatus("Importing indicators, please wait...");
      const formData = new FormData();
      formData.append('file', csvFile);
      
      const res = await fetch(`${apiBase}/api/iocs/bulk-import`, {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error("Bulk import failed");
      const result = await res.json();
      
      setImportStatus(`Successfully imported ${result.imported} indicators! Errors: ${result.errors.length}`);
      if (result.errors.length > 0) {
        console.error("Import errors:", result.errors);
      }
      setCsvFile(null);
      fetchIocs();
      setTimeout(() => setShowImportModal(false), 2000);
    } catch (err: any) {
      setImportStatus(`Import Error: ${err.message}`);
    }
  };

  return (
    <div style={{ display: 'flex', gap: '1.5rem', position: 'relative' }}>
      
      {/* List Container */}
      <div style={{ flexGrow: 1, minWidth: '0' }}>
        
        {/* Controls row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Indicator Registry (IOCs)</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Catalog, validate, and enrich system-wide observables</p>
          </div>
          
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-secondary" onClick={() => setShowImportModal(true)}>
              <Upload size={16} /> Import CSV
            </button>
            <a href={`${apiBase}/api/iocs/export`} className="btn btn-secondary" style={{ textDecoration: 'none' }}>
              <Download size={16} /> Export CSV
            </a>
            <a href={`${apiBase}/api/exports/stix`} className="btn btn-secondary" style={{ textDecoration: 'none' }} download="stix_threat_intel.json">
              <Download size={16} /> Export STIX 2.1
            </a>
            <button className="btn btn-primary" onClick={() => { resetForm(); setShowAddModal(true); }}>
              <Plus size={16} /> Add IOC
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="card" style={{ padding: '1rem', marginBottom: '1.5rem' }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ flexGrow: 1, position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                className="form-input" 
                placeholder="Search values, tags..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: '2.25rem' }} 
              />
            </div>
            
            <div style={{ width: '150px' }}>
              <select className="form-select" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
                <option value="">All Types</option>
                <option value="ipv4">IPv4 Address</option>
                <option value="ipv6">IPv6 Address</option>
                <option value="domain">Domain</option>
                <option value="url">URL</option>
                <option value="email">Email</option>
                <option value="file_hash">File Hash</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Min Confidence:</span>
              <input 
                type="range" 
                min="0" 
                max="100" 
                value={minConf}
                onChange={e => setMinConf(Number(e.target.value))}
                style={{ width: '100px' }}
              />
              <span style={{ fontSize: '0.85rem', fontWeight: 'bold', width: '35px' }}>{minConf}%</span>
            </div>

            <button type="submit" className="btn btn-secondary">Filter</button>
          </form>
        </div>

        {/* Table list */}
        {loading && iocs.length === 0 ? (
          <div className="empty-state">Querying active indicators...</div>
        ) : (
          <div className="table-container">
            <table className="ti-table">
              <thead>
                <tr>
                  <th>Value</th>
                  <th>Type</th>
                  <th>Confidence</th>
                  <th>Reliability</th>
                  <th>Sightings</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {iocs.map(ioc => {
                  const confColor = ioc.confidence >= 75 ? 'var(--danger)' : ioc.confidence >= 50 ? 'var(--warning)' : 'var(--success)';
                  return (
                    <tr 
                      key={ioc.id} 
                      onClick={() => setSelectedIoc(ioc)}
                      style={{ cursor: 'pointer', backgroundColor: selectedIoc?.id === ioc.id ? 'rgba(59, 130, 246, 0.1)' : 'transparent' }}
                    >
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '0.85rem' }}>{ioc.value}</td>
                      <td>
                        <span className="badge badge-primary">{ioc.type}</span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: confColor }}>{ioc.confidence}%</span>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{ioc.source_reliability}</td>
                      <td>{ioc.sightings_count}</td>
                      <td>
                        {ioc.analyst_validated ? (
                          <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Validated</span>
                        ) : (
                          <span className="badge badge-warning" style={{ fontSize: '0.65rem' }}>Pending</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                          <button className="btn btn-secondary" style={{ padding: '0.35rem' }} onClick={(e) => handleEditClick(ioc, e)}>
                            <Edit size={14} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '0.35rem', color: 'var(--danger)' }} onClick={(e) => handleDeleteClick(ioc.id, e)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {iocs.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No indicators matching criteria</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspector Sidebar panel */}
      {selectedIoc && (
        <div className="card" style={{ width: '380px', flexShrink: 0, alignSelf: 'flex-start', position: 'sticky', top: '90px', padding: '1.5rem', overflowY: 'auto', maxHeight: 'calc(100vh - 120px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Observable Details</h3>
            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setSelectedIoc(null)}>
              Close
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>IOC Observable:</span>
              <span style={{ fontSize: '1rem', fontWeight: 'bold', fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>{selectedIoc.value}</span>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem' }}>
              <div>
                <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Confidence:</span>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: selectedIoc.confidence >= 75 ? 'var(--danger)' : selectedIoc.confidence >= 50 ? 'var(--warning)' : 'var(--success)' }}>
                  {selectedIoc.confidence}%
                </span>
              </div>
              <div>
                <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Reliability:</span>
                <span style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--accent)' }}>
                  {selectedIoc.source_reliability}
                </span>
              </div>
              <div>
                <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Sightings:</span>
                <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>
                  {selectedIoc.sightings_count}
                </span>
              </div>
            </div>

            {selectedIoc.tags && selectedIoc.tags.length > 0 && (
              <div>
                <span className="form-label" style={{ display: 'block', marginBottom: '0.35rem' }}>Tags:</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {selectedIoc.tags.map((t: string) => (
                    <span className="badge badge-secondary" key={t} style={{ fontSize: '0.65rem' }}>{t}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Enrichment Action Block */}
            <div style={{ marginTop: '0.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
              <button 
                className="btn btn-primary" 
                style={{ width: '100%', display: 'flex', gap: '0.5rem', justifyContent: 'center' }} 
                onClick={() => handleEnrich(selectedIoc.id)}
                disabled={enriching}
              >
                <Activity size={16} />
                {enriching ? "Running OSINT Check..." : "Enrich Observable"}
              </button>
            </div>

            {/* Enrichment Details View */}
            {selectedIoc.enrichment_data && Object.keys(selectedIoc.enrichment_data).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <Shield size={14} /> Reputation Scoring
                  </h4>
                  <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span>Scanner Hits:</span>
                      <span style={{ fontWeight: 'bold' }}>{selectedIoc.enrichment_data.reputation.malicious_hits} / 64</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span>Threat Classification:</span>
                      <span style={{ fontWeight: 'bold', color: selectedIoc.enrichment_data.reputation.level === 'malicious' ? 'var(--danger)' : 'var(--warning)', textTransform: 'capitalize' }}>
                        {selectedIoc.enrichment_data.reputation.level}
                      </span>
                    </div>
                    {selectedIoc.enrichment_data.reputation.details?.length > 0 && (
                      <ul style={{ paddingLeft: '1rem', color: 'var(--text-secondary)' }}>
                        {selectedIoc.enrichment_data.reputation.details.map((d: string, i: number) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {selectedIoc.enrichment_data.geolocation && (
                  <div>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--info)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <MapPin size={14} /> Geolocation & Provider
                    </h4>
                    <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div>Host Country: <b>{selectedIoc.enrichment_data.geolocation.country_name} ({selectedIoc.enrichment_data.geolocation.country_code})</b></div>
                      <div>City Location: <b>{selectedIoc.enrichment_data.geolocation.city}</b></div>
                      {selectedIoc.enrichment_data.asn && (
                        <>
                          <div>ASN: <b>{selectedIoc.enrichment_data.asn.asn}</b></div>
                          <div>ISP: <b>{selectedIoc.enrichment_data.asn.org}</b></div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {selectedIoc.enrichment_data.whois && (
                  <div>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Globe size={14} /> WHOIS Information
                    </h4>
                    <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div>Registrar: <b>{selectedIoc.enrichment_data.whois.registrar}</b></div>
                      <div>Registration Date: <b>{selectedIoc.enrichment_data.whois.created_date}</b></div>
                      <div>Expiration Date: <b>{selectedIoc.enrichment_data.whois.expires_date}</b></div>
                    </div>
                  </div>
                )}

                {selectedIoc.enrichment_data.dns && (
                  <div>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Activity size={14} /> DNS Record
                    </h4>
                    <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div>Resolved IP: <b>{selectedIoc.enrichment_data.dns.resolved_ips?.join(', ')}</b></div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{selectedIoc.enrichment_data.dns.resolved_at_str}</div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '6px' }}>
                Observable has not been enriched yet. Trigger enrichment to gather WHOIS registries, active DNS resolutions, ASN, and reputation analyzer blocks.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit IOC Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{editingId ? "Update Indicator Settings" : "Record New Threat Indicator"}</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowAddModal(false)}>X</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {!editingId && (
                  <div className="grid-container grid-cols-2" style={{ gap: '1rem', marginBottom: 0 }}>
                    <div className="form-group">
                      <label className="form-label">Indicator Type</label>
                      <select className="form-select" value={type} onChange={e => setType(e.target.value)}>
                        <option value="ipv4">IPv4 Address</option>
                        <option value="ipv6">IPv6 Address</option>
                        <option value="domain">Domain Name</option>
                        <option value="url">URL observable</option>
                        <option value="email">Email address</option>
                        <option value="file_hash">File Hash</option>
                      </select>
                    </div>

                    {type === 'file_hash' && (
                      <div className="form-group">
                        <label className="form-label">Hash Encoding</label>
                        <select className="form-select" value={hashType} onChange={e => setHashType(e.target.value)}>
                          <option value="sha256">SHA-256 (64 hex characters)</option>
                          <option value="sha1">SHA-1 (40 hex characters)</option>
                          <option value="md5">MD5 (32 hex characters)</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {!editingId && (
                  <div className="form-group">
                    <label className="form-label">Observable Value</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder={type === 'ipv4' ? "185.112.144.65" : type === 'domain' ? "evil-domain.com" : "Enter observable value..."}
                      value={value}
                      onChange={e => setValue(e.target.value)}
                      required 
                    />
                  </div>
                )}

                <div className="grid-container grid-cols-2" style={{ gap: '1rem', marginBottom: 0 }}>
                  <div className="form-group">
                    <label className="form-label">Source Reliability (Admiralty Scale)</label>
                    <select className="form-select" value={reliability} onChange={e => setReliability(e.target.value)}>
                      <option value="A">A - Completely reliable</option>
                      <option value="B">B - Usually reliable</option>
                      <option value="C">C - Fairly reliable</option>
                      <option value="D">D - Not usually reliable</option>
                      <option value="E">E - Unreliable</option>
                      <option value="F">F - Cannot be judged</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Sightings Count</label>
                    <input 
                      type="number" 
                      min="1" 
                      className="form-input" 
                      value={sightings}
                      onChange={e => setSightings(Number(e.target.value))}
                      required 
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Tags (Comma separated)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="c2, cozy-bear, malware, campaign-1" 
                    value={tagsStr}
                    onChange={e => setTagsStr(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0' }}>
                  <input 
                    type="checkbox" 
                    id="validated-check" 
                    checked={validated}
                    onChange={e => setValidated(e.target.checked)}
                    style={{ width: '16px', height: '16px' }}
                  />
                  <label htmlFor="validated-check" className="form-label" style={{ cursor: 'pointer', marginBottom: 0 }}>
                    IOC Manually Validated by Analyst
                  </label>
                </div>

                {/* Score Preview Box */}
                <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '1rem', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                  <div>
                    <h5 style={{ fontSize: '0.85rem', fontWeight: 700 }}>Confidence Score Preview</h5>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Calculated dynamically based on reliability + sightings + validation</p>
                  </div>
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent)' }}>
                    {calculateConfidencePreview()}%
                  </span>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Indicator</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Bulk CSV Indicator Import</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowImportModal(false)}>X</button>
            </div>
            
            <form onSubmit={handleImportSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  Upload a CSV file containing columns <b>value</b> and <b>type</b>. Optional fields: <i>hash_type, confidence, source_reliability, sightings_count, analyst_validated, tags</i>.
                </p>
                <div className="form-group">
                  <label className="form-label">Select CSV File</label>
                  <input 
                    type="file" 
                    accept=".csv" 
                    onChange={e => setCsvFile(e.target.files ? e.target.files[0] : null)}
                    required 
                  />
                </div>

                {importStatus && (
                  <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--accent)', marginTop: '1rem' }}>
                    {importStatus}
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowImportModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={!csvFile}>Upload & Process</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
