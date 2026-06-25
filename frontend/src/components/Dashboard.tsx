import React, { useEffect, useState } from 'react';
import { Shield, Eye, Users, Layers, FileText, AlertTriangle, Play } from 'lucide-react';

interface DashboardProps {
  apiBase: string;
  onNavigate: (tab: string) => void;
}

export default function Dashboard({ apiBase, onNavigate }: DashboardProps) {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${apiBase}/api/dashboard/stats`);
      if (!res.ok) throw new Error("Failed to fetch dashboard statistics");
      const data = await res.json();
      setStats(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [apiBase]);

  const handleSeed = async () => {
    try {
      setSeeding(true);
      const res = await fetch(`${apiBase}/api/seed`, { method: 'POST' });
      if (!res.ok) throw new Error("Failed to seed database");
      alert("Sample threat data seeded successfully!");
      fetchStats();
    } catch (err: any) {
      alert(`Error seeding data: ${err.message}`);
    } finally {
      setSeeding(false);
    }
  };

  if (loading) return <div className="empty-state">Loading dashboard telemetry...</div>;

  if (error) {
    return (
      <div className="empty-state">
        <AlertTriangle size={48} className="badge-danger" style={{ padding: '8px', borderRadius: '50%' }} />
        <h3>Failed to load Dashboard</h3>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={fetchStats}>Retry</button>
      </div>
    );
  }

  // Handle empty state if no IOCs exist
  const hasData = stats && stats.total_iocs > 0;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Security Operations Center</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Real-time threat intelligence aggregate metrics</p>
        </div>
        {!hasData && (
          <button className="btn btn-primary" onClick={handleSeed} disabled={seeding}>
            <Play size={16} />
            {seeding ? "Seeding Database..." : "Seed Sample Threat Intel"}
          </button>
        )}
      </div>

      {!hasData ? (
        <div className="card empty-state" style={{ padding: '4rem' }}>
          <Shield size={64} style={{ color: 'var(--text-muted)' }} />
          <h3>No Threat Data Found</h3>
          <p style={{ maxWidth: '400px' }}>Your database is currently empty. Click the button to populate the system with detailed sample threat data including APT profiles, campaigns, indicators, and MITRE maps.</p>
          <button className="btn btn-primary" onClick={handleSeed} disabled={seeding}>
            <Play size={16} />
            {seeding ? "Seeding Database..." : "Seed Sample Threat Intel"}
          </button>
        </div>
      ) : (
        <>
          {/* KPI Cards Row */}
          <div className="grid-container grid-cols-4">
            <div className="card" onClick={() => onNavigate('iocs')} style={{ cursor: 'pointer' }}>
              <div className="card-header">
                <span className="card-title">Total Indicators (IOCs)</span>
                <Shield size={20} style={{ color: 'var(--accent)' }} />
              </div>
              <div className="card-stat">{stats.total_iocs}</div>
              <div className="card-subtitle">Active items in storage</div>
            </div>

            <div className="card" onClick={() => onNavigate('actors')} style={{ cursor: 'pointer' }}>
              <div className="card-header">
                <span className="card-title">Threat Actors</span>
                <Users size={20} style={{ color: 'var(--warning)' }} />
              </div>
              <div className="card-stat">{stats.total_actors}</div>
              <div className="card-subtitle">Monitored profiling sets</div>
            </div>

            <div className="card" onClick={() => onNavigate('actors')} style={{ cursor: 'pointer' }}>
              <div className="card-header">
                <span className="card-title">Campaigns</span>
                <Layers size={20} style={{ color: 'var(--success)' }} />
              </div>
              <div className="card-stat">{stats.total_campaigns}</div>
              <div className="card-subtitle">Active intruder campaigns</div>
            </div>

            <div className="card" onClick={() => onNavigate('reports')} style={{ cursor: 'pointer' }}>
              <div className="card-header">
                <span className="card-title">Threat Reports</span>
                <FileText size={20} style={{ color: 'var(--info)' }} />
              </div>
              <div className="card-stat">{stats.recent_reports?.length || 0}</div>
              <div className="card-subtitle">Published reports</div>
            </div>
          </div>

          <div className="grid-container grid-cols-2">
            {/* IOC Freshness Metrics */}
            <div className="card">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>IOC Freshness & Age</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                Distribution of threat indicators based on age since observation (decay tracking)
              </p>
              <div className="freshness-grid">
                <div className="freshness-bucket">
                  <div className="freshness-circle fresh">
                    {stats.freshness_metrics?.["0-30"] || 0}
                  </div>
                  <span className="freshness-label">0-30 Days</span>
                </div>
                <div className="freshness-bucket">
                  <div className="freshness-circle stale">
                    {stats.freshness_metrics?.["31-90"] || 0}
                  </div>
                  <span className="freshness-label">31-90 Days</span>
                </div>
                <div className="freshness-bucket">
                  <div className="freshness-circle expired">
                    {stats.freshness_metrics?.["90+"] || 0}
                  </div>
                  <span className="freshness-label">90+ Days</span>
                </div>
              </div>
            </div>

            {/* IOC Types Breakdown */}
            <div className="card">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>Indicator Types</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                Breakdown of threat data by technical classification
              </p>
              <div className="chart-bar-container">
                {Object.entries(stats.ioc_types_breakdown || {}).map(([type, val]: [string, any]) => {
                  const pct = stats.total_iocs > 0 ? (val / stats.total_iocs) * 100 : 0;
                  let color = 'var(--primary)';
                  if (type === 'ipv4' || type === 'ipv6') color = 'var(--accent)';
                  if (type === 'domain') color = 'var(--info)';
                  if (type === 'file_hash') color = 'var(--warning)';
                  if (type === 'url') color = 'var(--danger)';

                  return (
                    <div className="chart-bar-row" key={type}>
                      <div className="chart-bar-label" style={{ textTransform: 'capitalize' }}>
                        {type.replace('_', ' ')}
                      </div>
                      <div className="chart-bar-track">
                        <div className="chart-bar-fill" style={{ width: `${pct}%`, backgroundColor: color }}></div>
                      </div>
                      <div className="chart-bar-value">{val}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid-container grid-cols-2">
            {/* Top Threat Actors */}
            <div className="card">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>Top Threat Actors</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                Actors with highest campaign and mapped indicator counts
              </p>
              <div className="table-container" style={{ border: 'none', marginTop: 0 }}>
                <table className="ti-table">
                  <thead>
                    <tr>
                      <th>Actor Name</th>
                      <th>Origin</th>
                      <th style={{ textAlign: 'right' }}>Weight Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.top_actors?.map((actor: any) => (
                      <tr key={actor.id}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{actor.name}</td>
                        <td>
                          <span className="badge badge-primary">{actor.country || 'Global'}</span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--accent)' }}>
                          {actor.weight}
                        </td>
                      </tr>
                    ))}
                    {!stats.top_actors?.length && (
                      <tr>
                        <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No actors mapped</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* MITRE ATT&CK Coverage */}
            <div className="card">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>MITRE ATT&CK Matrix Coverage</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                Techniques and mappings configured per high-level tactic
              </p>
              <div className="table-container" style={{ border: 'none', marginTop: 0 }}>
                <table className="ti-table">
                  <thead>
                    <tr>
                      <th>Tactic</th>
                      <th style={{ textAlign: 'center' }}>Techniques Mapped</th>
                      <th style={{ textAlign: 'right' }}>Active Links</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.attack_coverage?.map((cov: any) => (
                      <tr key={cov.tactic}>
                        <td style={{ fontWeight: 600 }}>{cov.tactic}</td>
                        <td style={{ textAlign: 'center' }}>{cov.technique_count}</td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--success)' }}>
                          {cov.active_mappings}
                        </td>
                      </tr>
                    ))}
                    {!stats.attack_coverage?.length && (
                      <tr>
                        <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No techniques mapped</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="grid-container grid-cols-2">
            {/* Recent Threat Reports */}
            <div className="card">
              <div className="card-header" style={{ marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Recent Intelligence Bulletins</h3>
                <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => onNavigate('reports')}>
                  View All
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {stats.recent_reports?.map((rep: any) => (
                  <div key={rep.id} style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>
                      {rep.title}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {rep.summary}
                    </div>
                  </div>
                ))}
                {!stats.recent_reports?.length && (
                  <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>No intelligence reports compiled yet</div>
                )}
              </div>
            </div>

            {/* Trending Indicators */}
            <div className="card">
              <div className="card-header" style={{ marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>High-Priority Trending IOCs</h3>
                <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => onNavigate('iocs')}>
                  Manage IOCs
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {stats.trending_indicators?.map((ioc: any) => (
                  <div key={ioc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', fontFamily: 'var(--font-mono)' }}>{ioc.value}</div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                        <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>{ioc.type}</span>
                        {ioc.analyst_validated && <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Validated</span>}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Sightings: {ioc.sightings_count}</div>
                      <div style={{ fontWeight: 'bold', color: ioc.confidence >= 75 ? 'var(--danger)' : ioc.confidence >= 50 ? 'var(--warning)' : 'var(--success)', fontSize: '0.9rem', marginTop: '0.15rem' }}>
                        Score: {ioc.confidence}%
                      </div>
                    </div>
                  </div>
                ))}
                {!stats.trending_indicators?.length && (
                  <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>No indicators trending</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
