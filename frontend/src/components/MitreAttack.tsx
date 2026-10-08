import { useEffect, useState } from 'react';
import { Download, Layers, Info, ExternalLink, Copy, Check, Filter } from 'lucide-react';

interface MitreAttackProps {
  apiBase: string;
}

const ALL_TACTICS = [
  "Initial Access",
  "Execution",
  "Persistence",
  "Privilege Escalation",
  "Defense Evasion",
  "Credential Access",
  "Discovery",
  "Lateral Movement",
  "Collection",
  "Command and Control",
  "Exfiltration",
  "Impact",
  "Reconnaissance",
  "Resource Development"
];

export default function MitreAttack({ apiBase }: MitreAttackProps) {
  const [techniques, setTechniques] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTech, setSelectedTech] = useState<any>(null);
  const [techRelations, setTechRelations] = useState<any[]>([]);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [showAllTactics, setShowAllTactics] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch techniques
      const resTech = await fetch(`${apiBase}/api/techniques/`);
      const dataTech = resTech.ok ? await resTech.json() : [];
      setTechniques(dataTech);

      // Fetch relationships to map highlights
      const resRel = await fetch(`${apiBase}/api/relationships/`);
      const dataRel = resRel.ok ? await resRel.json() : [];
      setRelationships(dataRel);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [apiBase]);

  // Determine active tactics from loaded techniques
  const activeTacticsSet = new Set(
    techniques.map(t => t.tactic?.trim()).filter(Boolean)
  );

  // Filter tactics based on user preference
  const visibleTactics = showAllTactics
    ? ALL_TACTICS
    : ALL_TACTICS.filter(t => activeTacticsSet.has(t) || techniques.some(tech => tech.tactic?.toLowerCase() === t.toLowerCase()));

  // Get active mapping count for a technique (checking both target and source mappings)
  const getMappingCount = (techId: string) => {
    return relationships.filter(
      r => (r.target_id === techId && r.target_type?.toLowerCase() === "technique") ||
           (r.source_id === techId && r.source_type?.toLowerCase() === "technique")
    ).length;
  };

  // Click on a technique to inspect
  const handleTechClick = async (tech: any) => {
    setSelectedTech(tech);

    // Find all relationships involving this technique
    const filteredRels = relationships.filter(
      r => (r.target_id === tech.id && r.target_type?.toLowerCase() === "technique") ||
           (r.source_id === tech.id && r.source_type?.toLowerCase() === "technique")
    );

    // Resolve human-readable labels for linked entities
    const resolved = [];
    for (const rel of filteredRels) {
      const isTarget = rel.target_id === tech.id && rel.target_type?.toLowerCase() === "technique";
      const otherType = (isTarget ? rel.source_type : rel.target_type)?.toLowerCase() || "";
      const otherId = isTarget ? rel.source_id : rel.target_id;

      let label = `${otherType.toUpperCase()} (ID: ${otherId})`;
      if (otherType === "actor") {
        try {
          const res = await fetch(`${apiBase}/api/actors/${otherId}`);
          if (res.ok) {
            const actor = await res.json();
            label = `Actor: ${actor.name}`;
          }
        } catch { }
      } else if (otherType === "campaign") {
        try {
          const res = await fetch(`${apiBase}/api/campaigns/${otherId}`);
          if (res.ok) {
            const camp = await res.json();
            label = `Campaign: ${camp.name}`;
          }
        } catch { }
      } else if (otherType === "report") {
        try {
          const res = await fetch(`${apiBase}/api/reports/${otherId}`);
          if (res.ok) {
            const rep = await res.json();
            label = `Threat Report: ${rep.title}`;
          }
        } catch { }
      } else if (otherType === "ioc") {
        try {
          const res = await fetch(`${apiBase}/api/iocs/${otherId}`);
          if (res.ok) {
            const ioc = await res.json();
            label = `IOC: ${ioc.value} (${ioc.type})`;
          }
        } catch { }
      }
      resolved.push({ ...rel, resolvedLabel: label });
    }
    setTechRelations(resolved);
  };

  // Safe file export using Blob to work across any domain or origin
  const handleExportLayer = async () => {
    try {
      setExporting(true);
      const res = await fetch(`${apiBase}/api/exports/navigator`);
      if (!res.ok) throw new Error("Failed to export layer from server");
      const data = await res.json();
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "attack_navigator_layer.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err: any) {
      alert(`Export error: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  // Copy layer JSON directly to clipboard
  const handleCopyJSON = async () => {
    try {
      const res = await fetch(`${apiBase}/api/exports/navigator`);
      if (!res.ok) throw new Error("Failed to fetch layer JSON");
      const data = await res.json();
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err: any) {
      alert(`Clipboard copy failed: ${err.message}`);
    }
  };

  return (
    <div>
      {/* Header & Actions Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>MITRE ATT&CK Matrix Mapping</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Map threat actor behaviors and export compatible layers directly to the official MITRE ATT&CK Navigator.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary"
            onClick={() => setShowAllTactics(!showAllTactics)}
            title="Toggle between active tactics and all 14 Enterprise tactics"
          >
            <Filter size={15} /> {showAllTactics ? "Showing All 14 Tactics" : "Showing Active Tactics"}
          </button>

          <button
            className="btn btn-secondary"
            onClick={handleCopyJSON}
            title="Copy formatted Navigator Layer JSON to clipboard"
          >
            {copied ? <Check size={15} style={{ color: 'var(--success)' }} /> : <Copy size={15} />}
            {copied ? "JSON Copied!" : "Copy JSON"}
          </button>

          <button
            className="btn btn-primary"
            onClick={handleExportLayer}
            disabled={exporting}
            title="Download attack_navigator_layer.json compliant with Navigator spec v4.5"
          >
            {downloadSuccess ? <Check size={16} /> : <Download size={16} />}
            {downloadSuccess ? "Layer Exported!" : exporting ? "Exporting..." : "Export Navigator Layer"}
          </button>

          <a
            href="https://mitre-attack.github.io/attack-navigator/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
            style={{ textDecoration: 'none' }}
            title="Open official MITRE ATT&CK Navigator in a new tab"
          >
            <ExternalLink size={15} /> Open MITRE Navigator
          </a>
        </div>
      </div>

      {/* Info Banner on how to use with MITRE ATT&CK Navigator */}
      <div style={{
        backgroundColor: 'rgba(59, 130, 246, 0.08)',
        border: '1px solid rgba(59, 130, 246, 0.25)',
        borderRadius: '8px',
        padding: '0.75rem 1rem',
        marginBottom: '1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.85rem',
        color: 'var(--text-secondary)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Info size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span>
            <strong>How to use with ATT&CK Navigator:</strong> Click <em>Export Navigator Layer</em> to download <code style={{ color: 'var(--accent)' }}>attack_navigator_layer.json</code>, then in the <a href="https://mitre-attack.github.io/attack-navigator/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>MITRE Navigator web app</a>, click <strong>Open Existing Layer &gt; Upload from local</strong> to view coverage heat-maps.
          </span>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Structuring MITRE ATT&CK coverage maps...</div>
      ) : (
        <div style={{ display: 'flex', gap: '1.5rem' }}>

          {/* Matrix Grid */}
          <div style={{ flexGrow: 1, minWidth: '0' }}>
            <div className="attack-matrix">
              {visibleTactics.map(tactic => {
                const tacticTechs = techniques.filter(
                  tech => tech.tactic?.trim().toLowerCase() === tactic.toLowerCase()
                );
                return (
                  <div className="attack-tactic-col" key={tactic}>
                    <div className="attack-tactic-header">{tactic}</div>

                    {tacticTechs.map(tech => {
                      const count = getMappingCount(tech.id);
                      const isMapped = count > 0;
                      let intensityClass = '';
                      if (count >= 5) intensityClass = 'high';
                      else if (count >= 3) intensityClass = 'medium';

                      return (
                        <div
                          key={tech.id}
                          className={`attack-technique-cell ${isMapped ? 'mapped' : ''} ${intensityClass}`}
                          onClick={() => handleTechClick(tech)}
                        >
                          <div className="attack-technique-id">{tech.id}</div>
                          <div style={{ fontWeight: 600 }}>{tech.name}</div>
                          {isMapped && (
                            <div style={{ fontSize: '0.65rem', marginTop: '0.35rem', opacity: 0.8, display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                              <Layers size={10} /> {count} active mapping{count !== 1 ? 's' : ''}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {tacticTechs.length === 0 && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1rem', border: '1px dashed var(--border-color)', borderRadius: '6px' }}>
                        No techniques loaded
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Details inspector */}
          {selectedTech && (
            <div className="card" style={{ width: '400px', flexShrink: 0, alignSelf: 'flex-start', position: 'sticky', top: '90px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
                <div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 'bold' }}>{selectedTech.id}</span>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '0.15rem' }}>{selectedTech.name}</h3>
                  <span className="badge badge-secondary" style={{ fontSize: '0.6rem', marginTop: '0.35rem' }}>Tactic: {selectedTech.tactic}</span>
                </div>
                <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={() => setSelectedTech(null)}>
                  Close
                </button>
              </div>

              <div>
                <span className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>Technique Description:</span>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                  {selectedTech.description}
                </p>
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <span className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Active Adversary Mappings:</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {techRelations.map((rel, idx) => (
                    <div key={idx} style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.65rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                      <div style={{ fontWeight: 'bold', color: 'var(--text-primary)', marginBottom: '0.15rem' }}>
                        {rel.resolvedLabel}
                      </div>
                      {rel.description && (
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                          Note: {rel.description}
                        </div>
                      )}
                    </div>
                  ))}
                  {techRelations.length === 0 && (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Info size={12} /> No active threat groups or campaigns currently mapped to this behavior.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
