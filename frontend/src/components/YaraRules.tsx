import React, { useEffect, useState } from 'react';
import { Terminal, Plus, Trash2, Search, HelpCircle } from 'lucide-react';

interface YaraRulesProps {
  apiBase: string;
}

export default function YaraRules({ apiBase }: YaraRulesProps) {
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedRule, setSelectedRule] = useState<any>(null);

  // Form states
  const [name, setName] = useState('');
  const [category, setCategory] = useState('APT');
  const [content, setContent] = useState('');

  const fetchRules = async () => {
    try {
      setLoading(true);
      let query = '';
      if (search) query = `?search=${encodeURIComponent(search)}`;
      
      const res = await fetch(`${apiBase}/api/yara/${query}`);
      if (!res.ok) throw new Error("Failed to load YARA rules");
      const data = await res.json();
      setRules(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, [search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: name.trim(),
        rule_content: content,
        category: category
      };
      
      const res = await fetch(`${apiBase}/api/yara/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to save YARA rule");
      }
      
      setShowAddModal(false);
      setName('');
      setContent('');
      fetchRules();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this YARA rule?")) return;
    try {
      const res = await fetch(`${apiBase}/api/yara/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Delete failed");
      if (selectedRule && selectedRule.id === id) setSelectedRule(null);
      fetchRules();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', gap: '1.5rem' }}>
      
      <div style={{ flexGrow: 1, minWidth: '0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>YARA Rule Repository</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Categorize and catalog detection patterns for endpoints and servers</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={16} /> Add YARA Rule
          </button>
        </div>

        {/* Search */}
        <div className="card" style={{ padding: '1rem', marginBottom: '1.5rem' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              type="text" 
              className="form-input" 
              placeholder="Search YARA rules by name, category, or code content..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ paddingLeft: '2.25rem' }} 
            />
          </div>
        </div>

        {/* List */}
        {loading && rules.length === 0 ? (
          <div className="empty-state">Loading rules list...</div>
        ) : (
          <div className="grid-container grid-cols-2">
            {rules.map(rule => (
              <div 
                key={rule.id} 
                className="card" 
                onClick={() => setSelectedRule(rule)}
                style={{ cursor: 'pointer', borderLeft: selectedRule?.id === rule.id ? '4px solid var(--accent)' : '1px solid var(--border-color)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Terminal size={16} style={{ color: 'var(--accent)' }} /> {rule.name}
                    </h3>
                    <span className="badge badge-primary" style={{ fontSize: '0.65rem', marginTop: '0.35rem' }}>
                      {rule.category || 'General'}
                    </span>
                  </div>
                  <button className="btn btn-secondary" style={{ padding: '0.35rem', color: 'var(--danger)' }} onClick={(e) => handleDelete(rule.id, e)}>
                    <Trash2 size={14} />
                  </button>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Created on: {new Date(rule.created_at).toLocaleDateString()}
                </div>
              </div>
            ))}
            {rules.length === 0 && (
              <div className="card empty-state" style={{ gridColumn: 'span 2', padding: '3rem' }}>
                <Terminal size={40} style={{ color: 'var(--text-muted)' }} />
                <h3>No YARA Rules Configured</h3>
                <p>Register rules to catalog signatures and classify threat binaries.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Editor/Viewer Panel */}
      {selectedRule && (
        <div className="card" style={{ width: '450px', alignSelf: 'flex-start', position: 'sticky', top: '90px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: 'calc(100vh - 120px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{selectedRule.name}</h3>
              <span className="badge badge-success" style={{ fontSize: '0.65rem', marginTop: '0.25rem' }}>{selectedRule.category}</span>
            </div>
            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setSelectedRule(null)}>
              Close
            </button>
          </div>

          <div style={{ flexGrow: 1, overflowY: 'auto' }}>
            <span className="form-label">YARA Rule Syntax:</span>
            <pre style={{ 
              backgroundColor: '#05070c', 
              border: '1px solid var(--border-color)', 
              borderRadius: '6px', 
              padding: '1rem', 
              color: '#a6accd', 
              fontFamily: 'var(--font-mono)', 
              fontSize: '0.75rem', 
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              marginTop: '0.5rem',
              lineHeight: '1.4'
            }}>
              {selectedRule.rule_content}
            </pre>
          </div>
        </div>
      )}

      {/* Add Rule Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '700px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Add YARA Rule Profile</h3>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setShowAddModal(false)}>X</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="grid-container grid-cols-2" style={{ gap: '1rem', marginBottom: 0 }}>
                  <div className="form-group">
                    <label className="form-label">Rule Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="CozyBear_Downloader_PE" 
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required 
                    />
                  </div>
                  
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
                      <option value="APT">APT / Espionage</option>
                      <option value="ransomware">Ransomware</option>
                      <option value="infostealer">Infostealer</option>
                      <option value="trojan">Trojan / Backdoor</option>
                      <option value="adware">Adware / Potentially Unwanted Program</option>
                      <option value="exploits">Exploit Payloads</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Rule Content (YARA Syntax)</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <HelpCircle size={12} /> Must be valid YARA code
                    </span>
                  </label>
                  <textarea 
                    className="form-textarea" 
                    rows={12}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', backgroundColor: '#05070c' }}
                    placeholder={`rule Malicious_Sample {\n    meta:\n        author = "Security Team"\n    strings:\n        $hex_str = { 4D 5A 90 00 }\n        $sig_str = "malicious_string"\n    condition:\n        all of them\n}`}
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Rule</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
