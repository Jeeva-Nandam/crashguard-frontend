import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, API } from '../context/AuthContext';
import './Overview.css';

const riskColor = { 'HIGH RISK':'var(--ember)', 'MEDIUM RISK':'var(--amber)', 'LOW RISK':'var(--acid)' };
const riskBadge = { 'HIGH RISK':'badge-red', 'MEDIUM RISK':'badge-amber', 'LOW RISK':'badge-green' };

function MetricCard({ label, value, sub, color }) {
  return (
    <div className="metric-card card">
      <span className="metric-label">{label}</span>
      <span className="metric-value mono" style={{color}}>{value}</span>
      <span className="metric-sub">{sub}</span>
    </div>
  );
}

// Renders the latest result — handles both legacy & SaaS v2 result shapes
function LatestResult({ latest }) {
  const r = latest.result;
  const isSaaS = r.analysis_type === 'saas_v2';
  const score = r.crash_score;
  const scoreAngle = score ? (score / 100) * 180 : 0;
  const ai = r.ai_analysis || {};

  // Resolve sub-scores from either shape
  const subScores = r.sub_scores || r.risk_sub_scores || {};

  // Resolve metrics from either shape
  const m = r.metrics || {};
  const growth = m.growth || {};
  const cash = m.cash || {};
  const profitability = m.profitability || {};
  const customers = m.customers || {};
  const saas = m.saas_metrics || {};

  const metricCards = isSaaS ? [
    { label:'Revenue Growth', value: growth.revenue_growth_mom != null ? `${growth.revenue_growth_mom}%` : '—', sub:'Month-over-month', color: (growth.revenue_growth_mom??0)>=0?'var(--acid)':'var(--ember)' },
    { label:'Burn Rate', value: cash.monthly_burn ? `₹${Number(cash.monthly_burn).toLocaleString('en-IN')}` : '—', sub:'Per month', color:'var(--amber)' },
    { label:'Runway', value: cash.runway_months!=null ? `${cash.runway_months}mo` : '∞', sub: cash.runway_status||'Profitable', color:'var(--blue)' },
    { label:'Churn Rate', value: customers.churn_rate_pct!=null ? `${customers.churn_rate_pct}%` : '—', sub:'Monthly customer churn', color:'var(--ember)' },
  ] : [
    { label:'Revenue Trend', value:`${m.revenue_trend?.percentage??'—'}%`, sub:m.revenue_trend?.status||'', color:(m.revenue_trend?.status==='Growing')?'var(--acid)':'var(--ember)' },
    { label:'Burn Rate / mo', value:`₹${m.burn_rate?.amount_per_month?.toLocaleString('en-IN')??'—'}`, sub:'Monthly net burn', color:'var(--amber)' },
    { label:'Runway', value:m.runway?.days_remaining?`${m.runway.days_remaining}d`:'∞', sub:m.runway?.status||'', color:'var(--blue)' },
    { label:'Expense Trend', value:`${m.expense_trend?.percentage??'—'}%`, sub:m.expense_trend?.status||'', color:(m.expense_trend?.status==='Reducing')?'var(--acid)':'var(--ember)' },
  ];

  // Explanation text
  const explanation = isSaaS
    ? (ai.executive_summary || ai.detailed_explanation || r.explanation || '')
    : (r.explanation || '');

  // Actions
  const actions = isSaaS
    ? (ai.recommendations?.map(rec => rec.action) || r.recommended_actions || [])
    : (r.recommended_actions || []);

  return (
    <>
      <div className="overview-grid">
        {/* Gauge */}
        <div className="gauge-card card animate-fadeUp delay-1">
          <div className="gauge-label">Crash Risk Score</div>
          <div className="gauge-wrap">
            <svg viewBox="0 0 200 110" className="gauge-svg">
              <defs>
                <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00ff87"/>
                  <stop offset="50%" stopColor="#f59e0b"/>
                  <stop offset="100%" stopColor="#ff4d4d"/>
                </linearGradient>
              </defs>
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" strokeLinecap="round"/>
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="url(#gaugeGrad)" strokeWidth="14" strokeLinecap="round"
                strokeDasharray={`${(score/100)*251} 251`}/>
              <g transform={`rotate(${scoreAngle - 90}, 100, 100)`}>
                <line x1="100" y1="100" x2="100" y2="32" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="100" cy="100" r="5" fill="white"/>
              </g>
              <text x="100" y="92" textAnchor="middle" fill="white" fontSize="28" fontFamily="Syne" fontWeight="800">{score}</text>
              <text x="100" y="108" textAnchor="middle" fill="#5a6882" fontSize="10" fontFamily="DM Mono">/100</text>
            </svg>
          </div>
          <div className="gauge-risk" style={{color:riskColor[r.risk_level]}}>{r.risk_level}</div>
          {isSaaS && r.metrics?.cash?.runway_months != null && (
            <div className="gauge-date">
              <span>Cash runway</span>
              <strong style={{color:riskColor[r.risk_level]}}>{r.metrics.cash.runway_months} months</strong>
            </div>
          )}
          {!isSaaS && r.predicted_zero_cash_date && (
            <div className="gauge-date">
              <span>Predicted crash</span>
              <strong>{r.predicted_zero_cash_date}</strong>
            </div>
          )}
          {isSaaS && <div className="gauge-tag badge badge-blue" style={{marginTop:8,alignSelf:'center'}}>SaaS Analysis v2</div>}
        </div>

        {/* Sub scores */}
        <div className="sub-scores">
          {Object.entries(subScores).map(([key,val],i) => {
            const label = {revenue_risk:'Revenue',expense_risk:'Expense',runway_risk:'Runway',churn_risk:'Churn'}[key] || key;
            const col = val>=70?'var(--ember)':val>=40?'var(--amber)':'var(--acid)';
            return (
              <div key={key} className={`score-chip card animate-fadeUp delay-${i+2}`}>
                <div className="score-chip-top">
                  <span className="score-chip-label">{label} Risk</span>
                  <span className="score-chip-val mono" style={{color:col}}>{val}</span>
                </div>
                <div className="score-bar-track">
                  <div className="score-bar-fill" style={{width:`${val}%`,background:col}}/>
                </div>
              </div>
            );
          })}
          {isSaaS && r.weight_reason && (
            <div className="weight-reason-chip card" style={{gridColumn:'1/-1'}}>
              <span className="weight-reason-label">Why these weights?</span>
              <span className="weight-reason-text">{r.weight_reason}</span>
            </div>
          )}
        </div>
      </div>

      {/* Metrics row */}
      <div className="metrics-row animate-fadeUp delay-3">
        {metricCards.map(mc=><MetricCard key={mc.label} {...mc}/>)}
      </div>

      {/* SaaS extra metrics */}
      {isSaaS && (
        <div className="saas-extra-row animate-fadeUp delay-3">
          {[
            { label:'Profit Margin', value: profitability.profit_margin_pct!=null?`${profitability.profit_margin_pct}%`:'—', color: (profitability.profit_margin_pct??0)>0?'var(--acid)':'var(--ember)' },
            { label:'ARR', value: saas.arr!=null?`₹${Number(saas.arr).toLocaleString('en-IN')}`:'N/A', color:'var(--acid)' },
            { label:'CAC', value: saas.cac!=null?`₹${Number(saas.cac).toLocaleString('en-IN')}`:'N/A', color:'var(--amber)' },
            { label:'ARPU', value: customers.arpu!=null?`₹${Number(customers.arpu).toLocaleString('en-IN')}`:'N/A', color:'var(--blue)' },
          ].map(mm=>(
            <div key={mm.label} className="saas-extra-chip card">
              <span className="metric-label">{mm.label}</span>
              <span className="metric-value mono" style={{color:mm.color,fontSize:18}}>{mm.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Explanation + Actions */}
      <div className="insight-row animate-fadeUp delay-4">
        <div className="insight-card card">
          <div className="insight-icon">{isSaaS?'✦':'💡'}</div>
          <div>
            <h4>{isSaaS?'AI Analysis Summary':'Why is this the risk level?'}</h4>
            <p>{explanation || 'No explanation available.'}</p>
            {isSaaS && ai.one_thing_to_fix && (
              <div className="one-thing-tag">🎯 {ai.one_thing_to_fix}</div>
            )}
          </div>
        </div>
        <div className="actions-card card">
          <h4>{isSaaS?'AI Recommendations':'Recommended actions'}</h4>
          <ul className="action-list">
            {actions.slice(0,4).map((a,i)=>(
              <li key={i}><span className="action-dot">→</span>{a}</li>
            ))}
          </ul>
          {!isSaaS && r.improvement_projection && (
            <div className="improvement-tag"><span>📈</span><span>{r.improvement_projection}</span></div>
          )}
        </div>
      </div>
    </>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const [latest, setLatest] = useState(null);
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/analysis/history?limit=5')
      .then(({ data }) => {
        setAnalyses(data.analyses);
        if (data.analyses.length > 0) setLatest(data.analyses[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  const fname = user?.full_name?.split(' ')[0] || 'there';
  const hours = new Date().getHours();
  const greeting = hours < 12 ? 'Good morning' : hours < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="overview-page animate-fadeUp">
      <div className="greeting-section">
        <h1>{greeting}, {fname}. <span className="wave">👋</span></h1>
        <p style={{color:'var(--text-3)',marginTop:4}}>
          {latest
            ? `Last analysis: ${new Date(latest.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}`
            : 'Run your first SaaS analysis to see insights here.'}
        </p>
      </div>

      {loading ? (
        <div className="loading-grid">{[1,2,3,4].map(i=><div key={i} className="skeleton-card"/>)}</div>
      ) : latest ? (
        <>
          <LatestResult latest={latest}/>
          {analyses.length > 1 && (
            <div className="recent-section animate-fadeUp delay-5">
              <div className="section-header">
                <h3>Recent analyses</h3>
                <Link to="/dashboard/history" className="see-all">View all →</Link>
              </div>
              <div className="recent-list">
                {analyses.slice(1).map(a=>(
                  <div key={a.id} className="recent-item card">
                    <div className="recent-info">
                      <span className="recent-label">{a.label}</span>
                      <div style={{display:'flex',gap:8,alignItems:'center',marginTop:2}}>
                        <span className="recent-date">{new Date(a.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</span>
                        {a.result?.analysis_type==='saas_v2' && <span className="badge badge-blue" style={{fontSize:9}}>SaaS v2</span>}
                      </div>
                    </div>
                    <span className={`badge ${riskBadge[a.result?.risk_level]}`}>{a.result?.crash_score}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state card">
          <div className="empty-icon">⬡</div>
          <h3>No analyses yet</h3>
          <p>Upload your SaaS financial data to see AI-powered crash predictions and risk analysis.</p>
          <Link to="/dashboard/analyze" className="btn btn-primary">Run SaaS analysis →</Link>
        </div>
      )}
    </div>
  );
}
