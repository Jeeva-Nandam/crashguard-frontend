import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import './History.css';

const riskColor = { 'HIGH RISK':'var(--ember)', 'MEDIUM RISK':'var(--amber)', 'LOW RISK':'var(--acid)' };
const riskBadgeClass = { 'HIGH RISK':'badge-red', 'MEDIUM RISK':'badge-amber', 'LOW RISK':'badge-green' };

export default function History() {
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const toast = useToast();
  const nav = useNavigate();

  const load = () => {
    setLoading(true);
    API.get('/analysis/history?limit=50')
      .then(({ data }) => setAnalyses(data.analyses))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this analysis?')) return;
    setDeleting(id);
    try {
      await API.delete(`/analysis/${id}`);
      setAnalyses(prev => prev.filter(a => a.id !== id));
      if (expanded === id) setExpanded(null);
      toast('Analysis deleted.', 'info');
    } catch { toast('Delete failed.', 'error'); }
    finally { setDeleting(null); }
  };

  const toggle = (id) => setExpanded(prev => prev === id ? null : id);

  if (loading) return (
    <div className="history-page">
      <div className="page-header"><h1>History</h1></div>
      <div className="history-skeleton">{[1,2,3,4,5].map(i=><div key={i} className="skeleton-card" style={{height:80}}/>)}</div>
    </div>
  );

  return (
    <div className="history-page animate-fadeUp">
      <div className="page-header">
        <h1>Analysis History</h1>
        <p>{analyses.length} saved {analyses.length===1?'analysis':'analyses'} — click any row to expand</p>
      </div>

      {analyses.length === 0 ? (
        <div className="empty-state card">
          <div className="empty-icon">◷</div>
          <h3>No history yet</h3>
          <p>Your saved analyses will appear here after you run your first report.</p>
          <button className="btn btn-primary" onClick={()=>nav('/dashboard/analyze')}>Run analysis →</button>
        </div>
      ) : (
        <div className="history-list">
          {analyses.map((a, idx) => {
            const isOpen = expanded === a.id;
            const r = a.result;
            const isSaaS = r.analysis_type === 'saas_v2';
            const score = r.crash_score;
            const col = riskColor[r.risk_level];

            // Resolve sub scores from either shape
            const subScores = r.sub_scores || r.risk_sub_scores || {};

            // Resolve historical data for mini chart
            const hist = r.historical || {};
            const chartMonths = hist.months || r.months || [];
            const chartRevenue = hist.revenue || r.revenue || [];
            const chartExpenses = hist.expenses || r.expenses || [];

            const miniData = chartMonths.map((mo, i) => ({
              m: mo,
              rev: chartRevenue[i] ?? 0,
              exp: chartExpenses[i] ?? 0,
            }));

            // Key metrics depending on type
            const burnRate = isSaaS
              ? r.metrics?.cash?.monthly_burn
              : r.metrics?.burn_rate?.amount_per_month;
            const runway = isSaaS
              ? (r.metrics?.cash?.runway_months != null ? `${r.metrics.cash.runway_months}mo` : '∞')
              : (r.metrics?.runway?.days_remaining != null ? `${r.metrics.runway.days_remaining}d` : '∞');

            // Actions / recommendations
            const actions = isSaaS
              ? (r.ai_analysis?.recommendations?.map(rec => rec.action) || r.recommended_actions || [])
              : (r.recommended_actions || []);

            // Explanation
            const explanation = isSaaS
              ? (r.ai_analysis?.executive_summary || r.explanation || '')
              : (r.explanation || '');

            return (
              <div key={a.id}
                className={`history-item card animate-fadeUp delay-${Math.min(idx+1,5)} ${isOpen?'open':''}`}
                onClick={() => toggle(a.id)}>

                {/* Summary row */}
                <div className="history-row">
                  <div className="history-left">
                    <div className="history-score-ring" style={{'--ring-color':col}}>
                      <span style={{color:col}} className="mono">{score}</span>
                    </div>
                    <div className="history-meta">
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <span className="history-label">{a.label}</span>
                        {isSaaS && <span className="badge badge-blue" style={{fontSize:9}}>SaaS v2</span>}
                      </div>
                      <span className="history-date">
                        {new Date(a.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}
                      </span>
                    </div>
                  </div>
                  <div className="history-right">
                    <span className={`badge ${riskBadgeClass[r.risk_level]}`}>{r.risk_level}</span>
                    <span className="history-burn mono">
                      ₹{burnRate?.toLocaleString('en-IN')??'—'}/mo
                    </span>
                    <span className="history-runway">{runway}</span>
                    <button className="btn btn-danger btn-sm"
                      onClick={e=>handleDelete(a.id,e)} disabled={deleting===a.id}>
                      {deleting===a.id?'…':'✕'}
                    </button>
                    <span className="expand-chevron">{isOpen?'▲':'▼'}</span>
                  </div>
                </div>

                {/* Expanded detail */}
                {isOpen && (
                  <div className="history-detail" onClick={e=>e.stopPropagation()}>
                    <div className="divider"/>

                    {/* Sub scores */}
                    <div className="detail-scores">
                      {Object.entries(subScores).map(([k,v])=>{
                        const lbl={revenue_risk:'Revenue',expense_risk:'Expense',runway_risk:'Runway',churn_risk:'Churn'}[k];
                        const c=v>=70?'var(--ember)':v>=40?'var(--amber)':'var(--acid)';
                        return (
                          <div key={k} className="detail-score-chip">
                            <span className="dsc-label">{lbl}</span>
                            <span className="dsc-val mono" style={{color:c}}>{v}</span>
                            <div className="score-bar-track"><div className="score-bar-fill" style={{width:`${v}%`,background:c}}/></div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Weight reason for SaaS */}
                    {isSaaS && r.weight_reason && (
                      <div style={{fontSize:12,color:'var(--text-3)',fontFamily:'var(--font-mono)',marginBottom:12,
                        background:'var(--surface-2)',padding:'8px 12px',borderRadius:'var(--radius-sm)',
                        border:'1px solid var(--border)'}}>
                        ⚖ {r.weight_reason}
                      </div>
                    )}

                    <div className="detail-body">
                      {/* Mini chart */}
                      {miniData.length > 0 && (
                        <div className="mini-chart">
                          <h4>Revenue vs Expenses</h4>
                          <ResponsiveContainer width="100%" height={160}>
                            <AreaChart data={miniData} margin={{top:5,right:5,bottom:0,left:0}}>
                              <defs>
                                <linearGradient id={`revG${a.id}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#00ff87" stopOpacity={0.3}/>
                                  <stop offset="95%" stopColor="#00ff87" stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
                              <XAxis dataKey="m" tick={{fill:'#5a6882',fontSize:10}}/>
                              <YAxis tick={{fill:'#5a6882',fontSize:10}}/>
                              <Tooltip contentStyle={{background:'var(--surface-2)',border:'1px solid var(--border)',borderRadius:8,fontSize:12}}/>
                              <Area type="monotone" dataKey="rev" stroke="#00ff87" fill={`url(#revG${a.id})`} strokeWidth={1.5} name="Revenue"/>
                              <Area type="monotone" dataKey="exp" stroke="#ff4d4d" fill="none" strokeWidth={1.5} name="Expenses"/>
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      )}

                      <div className="detail-text">
                        <div className="detail-explanation">
                          <span className="detail-section-label">{isSaaS?'AI Summary':'Analysis'}</span>
                          <p>{explanation}</p>
                        </div>
                        <div className="detail-actions-list">
                          <span className="detail-section-label">{isSaaS?'AI Recommendations':'Actions'}</span>
                          {actions.slice(0,3).map((a2,i)=>(
                            <div key={i} className="detail-action-item">
                              <span style={{color:'var(--acid)'}}>→</span> {a2}
                            </div>
                          ))}
                        </div>

                        {/* SaaS: key metrics */}
                        {isSaaS && r.metrics && (
                          <div className="detail-saas-metrics">
                            {[
                              ['Revenue Growth', r.metrics.growth?.revenue_growth_mom!=null?`${r.metrics.growth.revenue_growth_mom}%`:'—'],
                              ['Profit Margin', r.metrics.profitability?.profit_margin_pct!=null?`${r.metrics.profitability.profit_margin_pct}%`:'—'],
                              ['Cash Trend', r.metrics.cash?.cash_trend||'—'],
                              ['Churn Rate', r.metrics.customers?.churn_rate_pct!=null?`${r.metrics.customers.churn_rate_pct}%`:'—'],
                            ].map(([k,v])=>(
                              <div key={k} className="dsm-chip">
                                <span className="dsm-label">{k}</span>
                                <span className="dsm-val">{v}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Legacy: crash date + improvement */}
                        {!isSaaS && r.predicted_zero_cash_date && (
                          <div className="crash-date-tag">⚠ Predicted zero cash: <strong>{r.predicted_zero_cash_date}</strong></div>
                        )}
                        {!isSaaS && r.improvement_projection && (
                          <div className="detail-improvement">
                            <span>📈</span> {r.improvement_projection}
                          </div>
                        )}

                        {/* SaaS: AI one thing */}
                        {isSaaS && r.ai_analysis?.one_thing_to_fix && (
                          <div className="detail-improvement">
                            <span>🎯</span> {r.ai_analysis.one_thing_to_fix}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
