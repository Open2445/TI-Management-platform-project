import React, { useEffect, useState } from 'react';
import { Users, Plus, Target, Globe, AlertTriangle, Link as LinkIcon, Trash2 } from 'lucide-react';

interface ThreatActorsProps {
  apiBase: string;
}

export default function ThreatActors({ apiBase }: ThreatActorsProps) {
  const [actors, setActors] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [techniques, setTechniques] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'actors' | 'campaigns'>('actors');
  const [selectedActor, setSelectedActor] = useState<any>(null);

  // Modals state
  const [showActorModal, setShowActorModal] = useState(false);
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);

  // Actor Form Fields
  const [actorName, setActorName] = useState('');
  const [actorDesc, setActorDesc] = useState('');
  const [actorCountry, setActorCountry] = useState('US');
  const [actorMotivation, setActorMotivation] = useState('espionage');
  const [actorSophistication, setActorSophistication] = useState('expert');
  const [actorAliases, setActorAliases] = useState('');

  // Campaign Form Fields
  const [campaignName, setCampaignName] = useState('');
  const [campaignDesc, setCampaignDesc] = useState('');
  const [campaignActorId, setCampaignActorId] = useState('');

  // Link Form Fields
  const [linkType, setLinkType] = useState('uses'); // uses, associated-with
  const [linkTargetType, setLinkTargetType] = useState('technique'); // technique, campaign
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkDesc, setLinkDesc] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch actors
      const resActors = await fetch(`${apiBase}/api/actors/`);
      const dataActors = await resActors.json();
      setActors(dataActors);

      // Fetch campaigns
      const resCamps = await fetch(`${apiBase}/api/campaigns/`);
      const dataCamps = await resCamps.json();
      setCampaigns(dataCamps);

      // Fetch techniques for linking
      const resTech = await fetch(`${apiBase}/api/techniques/`);
      const dataTech = await resTech.json();
      setTechniques(dataTech);
      
      if (selectedActor) {
        // Refresh selected actor from fresh list
        const updated = dataActors.find((a: any) => a.id === selectedActor.id);
        if (updated) setSelectedActor(updated);
      }
    } catch (err) {
      console.error("Error loading actors/campaigns data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [apiBase]);

  const handleCreateActor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const aliases = actorAliases.split(',').map(a => a.trim()).filter(a => a);
      const payload = {
        name: actorName.trim(),
        description: actorDesc,
        country: actorCountry,
        motivation: actorMotivation,
        sophistication: actorSophistication,
        aliases
      };
      
      const res = await fetch(`${apiBase}/api/actors/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) throw new Error("Failed to create threat actor");
      
      setShowActorModal(false);
      resetActorForm();
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const resetActorForm = () => {
    setActorName('');
    setActorDesc('');
    setActorCountry('US');
    setActorMotivation('espionage');
    setActorSophistication('expert');
    setActorAliases('');
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: campaignName.trim(),
        description: campaignDesc,
        threat_actor_id: campaignActorId ? Number(campaignActorId) : null
      };

      const res = await fetch(`${apiBase}/api/campaigns/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Failed to create campaign");

      setShowCampaignModal(false);
      setCampaignName('');
      setCampaignDesc('');
      setCampaignActorId('');
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Submit Link (Create Relationship)
  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedActor || !linkTargetId) return;
    try {
      const payload = {
        source_id: String(selectedActor.id),
        source_type: "actor",
        target_id: linkTargetId,
        target_type: linkTargetType,
        relationship_type: linkType,
        description: linkDesc.trim() || `Threat Actor linked to ${linkTargetType}`
      };

      const res = await fetch(`${apiBase}/api/relationships/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Failed to map relationship link");

      setShowLinkModal(false);
      setLinkTargetId('');
      setLinkDesc('');
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteActor = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Deleting this Threat Actor will also remove their associated campaigns and relationships. Proceed?")) return;
    try {
      const res = await fetch(`${apiBase}/api/actors/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Delete failed");
      if (selectedActor && selectedActor.id === id) setSelectedActor(null);
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteCampaign = async (id: number) => {
    if (!confirm("Are you sure you want to delete this campaign?")) return;
    try {
      const res = await fetch(`${apiBase}/api/campaigns/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Delete failed");
      fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', gap: '1.5rem' }}>
      
      <div style={{ flexGrow: 1, minWidth: '0' }}>
        
        {/* Navigation Tabs Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', gap: '1rem', width: 'fit-content' }}>
            <button 
              className={`nav-item ${activeTab === 'actors' ? 'active' : ''}`}
              style={{ background: 'none', border: 'none', padding: '0.75rem 1rem', borderBottom: activeTab === 'actors' ? '2px solid var(--accent)' : 'none', borderRadius: 0 }}
              onClick={() => setActiveTab('actors')}
            >
              Threat Actor Profiles
            </button>
            <button 
              className={`nav-item ${activeTab === 'campaigns' ? 'active' : ''}`}
              style={{ background: 'none', border: 'none', padding: '0.75rem 1rem', borderBottom: activeTab === 'campaigns' ? '2px solid var(--accent)' : 'none', borderRadius: 0 }}
              onClick={() => setActiveTab('campaigns')}
            >
              Intrusion Campaigns
            </button>
          </div>

          <div>
            {activeTab === 'actors' ? (
              <button className="btn btn-primary" onClick={() => setShowActorModal(true)}>
                <Plus size={16} /> New Threat Actor
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => setShowCampaignModal(true)}>
                <Plus size={16} /> New Campaign
              </button>
            )}
          </div>
        </div>

        {/* Tab 1: Threat Actors */}
        {activeTab === 'actors' && (
          <div>
            {loading && actors.length === 0 ? (
              <div className="empty-state">Loading threat actors...</div>
            ) : (
              <div className="grid-container grid-cols-2">
                {actors.map(actor => (
                  <div 
                    key={actor.id} 
                    className="card"
                    onClick={() => setSelectedActor(actor)}
                    style={{ cursor: 'pointer', borderLeft: selectedActor?.id === actor.id ? '4px solid var(--accent)' : '1px solid var(--border-color)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                      <div>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Users size={18} style={{ color: 'var(--warning)' }} /> {actor.name}
                        </h3>
                        <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                          <span className="badge badge-primary" style={{ fontSize: '0.6rem' }}>Origin: {actor.country || 'Global'}</span>
                          <span className="badge badge-danger" style={{ fontSize: '0.6rem' }}>{actor.motivation}</span>
                        </div>
                      </div>
                      <button className="btn btn-secondary" style={{ padding: '0.35rem', color: 'var(--danger)' }} onClick={(e) => handleDeleteActor(actor.id, e)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', margin: '0.5rem 0' }}>
                      {actor.description}
                    </p>

                    {actor.aliases && actor.aliases.length > 0 && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        Aliases: {actor.aliases.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
                {actors.length === 0 && (
                  <div className="card empty-state" style={{ gridColumn: 'span 2' }}>
                    <Users size={40} />
                    <h3>No Threat Actor Profiles Mapped</h3>
                    <p>Add threat actor intelligence files to trace adversaries.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Campaigns */}
        {activeTab === 'campaigns' && (
          <div>
            {loading && campaigns.length === 0 ? (
              <div className="empty-state">Loading campaigns...</div>
            ) : (
              <div className="table-container" style={{ marginTop: 0 }}>
                <table className="ti-table">
                  <thead>
                    <tr>
                      <th>Campaign Name</th>
                      <th>Attributed Actor</th>
                      <th>Observations</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map(camp => {
                      const actor = actors.find(a => a.id === camp.threat_actor_id);
                      return (
                        <tr key={camp.id}>
                          <td style={{ fontWeight: 600 }}>{camp.name}</td>
                          <td>
                            {actor ? (
                              <span className="badge badge-primary">{actor.name}</span>
                            ) : (
                              <span className="badge badge-secondary" style={{ color: 'var(--text-muted)' }}>Unattributed</span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {camp.description}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="btn btn-secondary" style={{ padding: '0.35rem', color: 'var(--danger)' }} onClick={() => handleDeleteCampaign(camp.id)}>
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {campaigns.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No campaigns mapped</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Profile Details Panel (Only shown for Actor tab when selected) */}
      {activeTab === 'actors' && selectedActor && (
        <div className="card" style={{ width: '420px', alignSelf: 'flex-start', position: 'sticky', top: '90px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{selectedActor.name}</h3>
              <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>{selectedActor.sophistication}</span>
                <span className="badge badge-danger" style={{ fontSize: '0.65rem' }}>{selectedActor.motivation}</span>
              </div>
            </div>
            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setSelectedActor(null)}>
              Close
            </button>
          </div>

          <div>
            <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Country Origin:</span>
            <span style={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Globe size={16} /> {selectedActor.country || 'Global/Unknown'}
            </span>
          </div>

          {selectedActor.aliases && selectedActor.aliases.length > 0 && (
            <div>
              <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Tracked Aliases:</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.25rem' }}>
                {selectedActor.aliases.map((a: string) => (
                  <span className="badge badge-secondary" key={a} style={{ fontSize: '0.7rem' }}>{a}</span>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Detailed Profiling:</span>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
              {selectedActor.description || 'No description provided.'}
            </p>
          </div>

          {/* Active Campaigns attribute */}
          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
            <span className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Attributed Campaigns:</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {campaigns.filter(c => c.threat_actor_id === selectedActor.id).map(c => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', backgroundColor: 'var(--bg-tertiary)', padding: '0.5rem', borderRadius: '6px' }}>
                  <Target size={14} style={{ color: 'var(--success)' }} />
                  <b>{c.name}</b>
                </div>
              ))}
              {campaigns.filter(c => c.threat_actor_id === selectedActor.id).length === 0 && (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No active campaigns attributed</div>
              )}
            </div>
          </div>

          {/* Relationships Link Trigger */}
          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '0.5rem' }}>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => setShowLinkModal(true)}>
              <LinkIcon size={14} /> Map Threat Capability
            </button>
          </div>
        </div>
      )}

      {/* Add Actor Modal */}
      {showActorModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Profile Threat Actor</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowActorModal(false)}>X</button>
            </div>
            <form onSubmit={handleCreateActor}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Actor Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="APT29 (Cozy Bear)" 
                    value={actorName}
                    onChange={e => setActorName(e.target.value)}
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Aliases (Comma separated)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Midnight Blizzard, Nobelium, UNC2452" 
                    value={actorAliases}
                    onChange={e => setActorAliases(e.target.value)}
                  />
                </div>

                <div className="grid-container grid-cols-3" style={{ gap: '0.75rem', marginBottom: 0 }}>
                  <div className="form-group">
                    <label className="form-label">Country Code</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="RU" 
                      maxLength={4}
                      value={actorCountry}
                      onChange={e => setActorCountry(e.target.value)}
                      required 
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Motivation</label>
                    <select className="form-select" value={actorMotivation} onChange={e => setActorMotivation(e.target.value)}>
                      <option value="espionage">Espionage</option>
                      <option value="sabotage">Sabotage</option>
                      <option value="financial">Financial Gain</option>
                      <option value="hacktivism">Hacktivism</option>
                      <option value="destruction">Destruction</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Sophistication</label>
                    <select className="form-select" value={actorSophistication} onChange={e => setActorSophistication(e.target.value)}>
                      <option value="innovator">Innovator (Advanced)</option>
                      <option value="expert">Expert</option>
                      <option value="practitioner">Practitioner</option>
                      <option value="novice">Novice</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Detailed Description</label>
                  <textarea 
                    className="form-textarea" 
                    rows={4} 
                    placeholder="Enter actor description, threat indicators, targeted vectors..." 
                    value={actorDesc}
                    onChange={e => setActorDesc(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowActorModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Profile Actor</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Campaign Modal */}
      {showCampaignModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Map Threat Campaign</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowCampaignModal(false)}>X</button>
            </div>
            <form onSubmit={handleCreateCampaign}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Campaign Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Operation Ghost" 
                    value={campaignName}
                    onChange={e => setCampaignName(e.target.value)}
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Attributed Threat Actor</label>
                  <select className="form-select" value={campaignActorId} onChange={e => setCampaignActorId(e.target.value)}>
                    <option value="">Select Threat Actor (Optional)</option>
                    {actors.map(actor => (
                      <option key={actor.id} value={actor.id}>{actor.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Campaign Description</label>
                  <textarea 
                    className="form-textarea" 
                    rows={4} 
                    placeholder="Summary of campaign scope, victims, and dates..." 
                    value={campaignDesc}
                    onChange={e => setCampaignDesc(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCampaignModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Campaign</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link/Relationship Modal */}
      {showLinkModal && selectedActor && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Map Capability: {selectedActor.name}</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowLinkModal(false)}>X</button>
            </div>
            <form onSubmit={handleLinkSubmit}>
              <div className="modal-body">
                <div className="grid-container grid-cols-2" style={{ gap: '1rem', marginBottom: 0 }}>
                  <div className="form-group">
                    <label className="form-label">Link Type</label>
                    <select className="form-select" value={linkType} onChange={e => setLinkType(e.target.value)}>
                      <option value="uses">Uses (Technique)</option>
                      <option value="associated-with">Associated-with (Campaign/Actor)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Target Type</label>
                    <select className="form-select" value={linkTargetType} onChange={e => { setLinkTargetType(e.target.value); setLinkTargetId(''); }}>
                      <option value="technique">MITRE Technique</option>
                      <option value="campaign">Intrusion Campaign</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Select Mapped Target</label>
                  {linkTargetType === 'technique' ? (
                    <select className="form-select" value={linkTargetId} onChange={e => setLinkTargetId(e.target.value)} required>
                      <option value="">Select Technique...</option>
                      {techniques.map(tech => (
                        <option key={tech.id} value={tech.id}>[{tech.id}] {tech.name} - ({tech.tactic})</option>
                      ))}
                    </select>
                  ) : (
                    <select className="form-select" value={linkTargetId} onChange={e => setLinkTargetId(e.target.value)} required>
                      <option value="">Select Campaign...</option>
                      {campaigns.map(camp => (
                        <option key={camp.id} value={camp.id}>{camp.name}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Description (Optional)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. Deploys scheduled tasks for C2 persistence" 
                    value={linkDesc}
                    onChange={e => setLinkDesc(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowLinkModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Mapping Link</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
