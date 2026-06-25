import React, { useEffect, useState, useRef } from 'react';
import { Network, RefreshCw, Layers, Shield, Users, Target, Info } from 'lucide-react';

interface RelationshipGraphProps {
  apiBase: string;
}

interface Node {
  id: string; // e.g. "actor_1", "ioc_3", "technique_T1059"
  dbId: string;
  label: string;
  type: 'ioc' | 'actor' | 'campaign' | 'technique';
  x: number;
  y: number;
  details?: any;
}

interface Link {
  id: string;
  source: string;
  target: string;
  type: string;
}

export default function RelationshipGraph({ apiBase }: RelationshipGraphProps) {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<Node | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const fetchGraphData = async () => {
    try {
      setLoading(true);
      
      const [resIocs, resActors, resCampaigns, resTechniques, resRels] = await Promise.all([
        fetch(`${apiBase}/api/iocs/?limit=100`),
        fetch(`${apiBase}/api/actors/`),
        fetch(`${apiBase}/api/campaigns/`),
        fetch(`${apiBase}/api/techniques/`),
        fetch(`${apiBase}/api/relationships/`)
      ]);

      const iocs = resIocs.ok ? await resIocs.json() : [];
      const actors = resActors.ok ? await resActors.json() : [];
      const campaigns = resCampaigns.ok ? await resCampaigns.json() : [];
      const techniques = resTechniques.ok ? await resTechniques.json() : [];
      const relationships = resRels.ok ? await resRels.json() : [];

      // 1. Build Nodes
      const tempNodes: Node[] = [];
      const width = 800;
      const height = 450;

      // Arrange nodes in clusters or circles based on type
      let nodeIdx = 0;
      
      // Actors: Left
      actors.forEach((act: any, idx: number) => {
        tempNodes.push({
          id: `actor_${act.id}`,
          dbId: String(act.id),
          label: act.name,
          type: 'actor',
          x: 150,
          y: 80 + idx * 80,
          details: act
        });
      });

      // Campaigns: Center-left
      campaigns.forEach((camp: any, idx: number) => {
        tempNodes.push({
          id: `campaign_${camp.id}`,
          dbId: String(camp.id),
          label: camp.name,
          type: 'campaign',
          x: 350,
          y: 80 + idx * 100,
          details: camp
        });
      });

      // Techniques: Center-right
      techniques.forEach((tech: any, idx: number) => {
        // Only map technique if it has active links (or limit to prevent overcrowding)
        const hasRel = relationships.some((r: any) => r.target_id === tech.id && r.target_type === 'technique');
        if (hasRel) {
          tempNodes.push({
            id: `technique_${tech.id}`,
            dbId: String(tech.id),
            label: `[${tech.id}] ${tech.name}`,
            type: 'technique',
            x: 550,
            y: 70 + idx * 70,
            details: tech
          });
        }
      });

      // IOCs: Right
      iocs.forEach((ioc: any, idx: number) => {
        // Limit IOCs displayed to prevent chaotic clutter
        if (idx < 15) {
          tempNodes.push({
            id: `ioc_${ioc.id}`,
            dbId: String(ioc.id),
            label: ioc.value,
            type: 'ioc',
            x: 720,
            y: 50 + idx * 45,
            details: ioc
          });
        }
      });

      // 2. Build Links
      const tempLinks: Link[] = [];
      relationships.forEach((rel: any) => {
        const srcNodeId = `${rel.source_type}_${rel.source_id}`;
        const tgtNodeId = `${rel.target_type}_${rel.target_id}`;

        // Check if both source and target nodes exist in our node list
        const srcExists = tempNodes.some(n => n.id === srcNodeId);
        const tgtExists = tempNodes.some(n => n.id === tgtNodeId);

        if (srcExists && tgtExists) {
          tempLinks.push({
            id: String(rel.id),
            source: srcNodeId,
            target: tgtNodeId,
            type: rel.relationship_type
          });
        }
      });

      setNodes(tempNodes);
      setLinks(tempLinks);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGraphData();
  }, [apiBase]);

  // Drag and Drop Node logic
  const handleMouseDown = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setActiveDragId(id);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!activeDragId || !svgRef.current) return;
    
    // Get mouse coordinates relative to SVG container
    const rect = svgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Update node coordinate
    setNodes(prevNodes => 
      prevNodes.map(node => 
        node.id === activeDragId ? { ...node, x: Math.max(20, Math.min(rect.width - 20, x)), y: Math.max(20, Math.min(rect.height - 20, y)) } : node
      )
    );
  };

  const handleMouseUpOrLeave = () => {
    setActiveDragId(null);
  };

  // Node highlight logic
  const isNodeHighlighted = (nodeId: string) => {
    if (!selectedNodeId) return true;
    if (selectedNodeId === nodeId) return true;
    
    // Check if there is an active link between selectedNodeId and nodeId
    return links.some(l => 
      (l.source === selectedNodeId && l.target === nodeId) ||
      (l.source === nodeId && l.target === selectedNodeId)
    );
  };

  const isLinkHighlighted = (link: Link) => {
    if (!selectedNodeId) return true;
    return link.source === selectedNodeId || link.target === selectedNodeId;
  };

  const getNodeColor = (type: string) => {
    if (type === 'actor') return '#f59e0b'; // Amber
    if (type === 'campaign') return '#10b981'; // Emerald
    if (type === 'ioc') return '#f43f5e'; // Rose
    return '#06b6d4'; // Cyan (technique)
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Interactive Relationship Graph</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Visualize links across actors, campaigns, techniques, and indicators. Drag nodes to customize layout.</p>
        </div>
        <button className="btn btn-secondary" onClick={fetchGraphData}>
          <RefreshCw size={16} /> Re-Align Graph
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Mapping relational graph vectors...</div>
      ) : (
        <div className="grid-container grid-cols-3" style={{ gridTemplateColumns: '2fr 1fr' }}>
          
          {/* SVG Canvas */}
          <div 
            className="visualizer-container" 
            style={{ padding: 0 }}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
          >
            <svg ref={svgRef} className="graph-svg">
              <defs>
                {/* Neon Glow filters */}
                <filter id="glow-actor" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
                {/* Arrow markers */}
                <marker id="arrow" viewBox="0 0 10 10" refX="18" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#1f2d47" />
                </marker>
              </defs>

              {/* Render Links */}
              {links.map(link => {
                const sourceNode = nodes.find(n => n.id === link.source);
                const targetNode = nodes.find(n => n.id === link.target);
                if (!sourceNode || !targetNode) return null;

                const isHighlighted = isLinkHighlighted(link);
                
                return (
                  <g key={link.id} className="graph-link" style={{ opacity: isHighlighted ? 1 : 0.15 }}>
                    <line 
                      x1={sourceNode.x} 
                      y1={sourceNode.y} 
                      x2={targetNode.x} 
                      y2={targetNode.y} 
                      stroke={selectedNodeId ? '#00f0ff' : '#1f2d47'} 
                      strokeWidth={selectedNodeId ? 2 : 1.5}
                      markerEnd="url(#arrow)"
                    />
                    {/* Tiny relationship label text in center */}
                    {isHighlighted && selectedNodeId && (
                      <text
                        x={(sourceNode.x + targetNode.x) / 2}
                        y={(sourceNode.y + targetNode.y) / 2 - 4}
                        fill="var(--text-muted)"
                        fontSize="8px"
                        textAnchor="middle"
                      >
                        {link.type}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Render Nodes */}
              {nodes.map(node => {
                const color = getNodeColor(node.type);
                const isHighlighted = isNodeHighlighted(node.id);
                const isSelected = selectedNodeId === node.id;
                
                return (
                  <g 
                    key={node.id} 
                    className="graph-node"
                    onMouseDown={(e) => handleMouseDown(node.id, e)}
                    onMouseEnter={() => setHoveredNode(node)}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                    style={{ opacity: isHighlighted ? 1 : 0.2 }}
                  >
                    <circle 
                      cx={node.x} 
                      cy={node.y} 
                      r={node.type === 'actor' ? 14 : node.type === 'campaign' ? 12 : 9} 
                      fill="#0b0f19" 
                      stroke={color} 
                      strokeWidth={isSelected ? 4 : 2}
                      style={{ filter: isSelected ? 'drop-shadow(0 0 8px ' + color + ')' : 'none' }}
                    />
                    <text 
                      x={node.x} 
                      y={node.y + (node.type === 'actor' ? 24 : 18)} 
                      fill={isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
                      className="graph-text"
                      textAnchor="middle"
                      fontWeight={isSelected ? 'bold' : 'normal'}
                    >
                      {node.label.length > 18 ? node.label.substring(0, 16) + '...' : node.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Hover Tooltip inside canvas */}
            {hoveredNode && (
              <div style={{ 
                position: 'absolute', 
                top: '10px', 
                left: '10px', 
                backgroundColor: 'rgba(15, 21, 36, 0.9)', 
                border: '1px solid var(--border-color)', 
                padding: '0.75rem', 
                borderRadius: '6px',
                fontSize: '0.8rem',
                pointerEvents: 'none',
                maxWidth: '240px'
              }}>
                <span className="badge badge-primary" style={{ fontSize: '0.6rem', marginBottom: '0.25rem', backgroundColor: getNodeColor(hoveredNode.type) + '30', color: getNodeColor(hoveredNode.type) }}>
                  {hoveredNode.type.toUpperCase()}
                </span>
                <div style={{ fontWeight: 'bold', color: 'var(--text-primary)', wordBreak: 'break-all' }}>{hoveredNode.label}</div>
                {hoveredNode.type === 'ioc' && (
                  <div style={{ marginTop: '0.25rem', color: 'var(--text-secondary)' }}>
                    Confidence: <b>{hoveredNode.details.confidence}%</b>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Details Sidebar */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Graph Inspector</h3>
            
            {selectedNodeId ? (
              (() => {
                const node = nodes.find(n => n.id === selectedNodeId);
                if (!node) return null;
                const relations = links.filter(l => l.source === node.id || l.target === node.id);
                
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div>
                      <span className="form-label" style={{ textTransform: 'capitalize' }}>{node.type} Node:</span>
                      <div style={{ fontSize: '1.1rem', fontWeight: 'bold', color: getNodeColor(node.type), marginTop: '0.25rem' }}>{node.label}</div>
                    </div>

                    {node.type === 'ioc' && (
                      <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                        <div>Type: <b>{node.details.type.toUpperCase()}</b></div>
                        <div>Confidence Score: <b>{node.details.confidence}%</b></div>
                        <div>Reliability: <b>{node.details.source_reliability}</b></div>
                        <div>Sightings: <b>{node.details.sightings_count}</b></div>
                      </div>
                    )}

                    {node.type === 'actor' && (
                      <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                        <div>Country Code: <b>{node.details.country}</b></div>
                        <div>Motivation: <b>{node.details.motivation}</b></div>
                        <div>Sophistication: <b>{node.details.sophistication}</b></div>
                      </div>
                    )}

                    {node.type === 'campaign' && (
                      <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
                        <p>{node.details.description}</p>
                      </div>
                    )}

                    <div>
                      <span className="form-label">Active Graph Connections ({relations.length}):</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.5rem' }}>
                        {relations.map(rel => {
                          const src = nodes.find(n => n.id === rel.source);
                          const tgt = nodes.find(n => n.id === rel.target);
                          const isSrc = rel.source === node.id;
                          const other = isSrc ? tgt : src;
                          if (!other) return null;

                          return (
                            <div key={rel.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', padding: '0.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px' }}>
                              <span>{rel.type}</span>
                              <span style={{ fontWeight: 'bold', color: getNodeColor(other.type) }}>{other.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <Info size={24} />
                Click on any node in the relationship layout to inspect its database attributes and filter connecting edges.
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
