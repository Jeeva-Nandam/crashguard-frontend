import { useState, useRef } from 'react';
import { API } from '../context/AuthContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts';
import './Analyze.css';

const fmt = (n) => n != null ? Number(n).toLocaleString('en-IN', {maximumFractionDigits:2}) : '—';
const fmtPct = (n) => n != null ? `${n}%` : '—';

const CT = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="ct-label">{label}</div>
      {payload.map(p => (
        <div key={p.dataKey} className="ct-row">
          <span className="ct-dot" style={{background:p.color}}/>
          <span>{p.name}</span>
          <span className="ct-val">{typeof p.value==='number' ? fmt(p.value) : p.value}</span>
        </div>
      ))}
    </div>
  );
};

const riskColor = { 'HIGH RISK':'var(--ember)', 'MEDIUM RISK':'var(--amber)', 'LOW RISK':'var(--acid)' };

// ─── SaaS Result display ──────────────────────────────────────────────────────
function SaaSResult({ result, onReset }) {
  const [chartFilter, setChartFilter] = useState(12);
  const m = result.metrics || {};
  const ai = result.ai_analysis || {};
  const hist = m.historical || {};
  const months = hist.months || result.months || [];
  const total = months.length;
  const filterOpts = [6,12,24,total].filter((v,i,a)=>a.indexOf(v)===i && v<=total);

  const chartData = months.map((mo,i) => ({
    month: mo,
    revenue: hist.revenue?.[i] ?? null,
    expenses: hist.expenses?.[i] ?? null,
    profit: hist.profit?.[i] ?? null,
    cash: hist.cash?.[i] ?? null,
    customers: hist.customers?.[i] ?? null,
    mrr: hist.mrr?.[i] ?? null,
  }));
  const filtered = chartData.slice(-Math.min(chartFilter, total));

  const subScores = result.sub_scores || {};
  const radarData = [
    { subject:'Revenue', value: subScores.revenue_risk ?? 0 },
    { subject:'Expense', value: subScores.expense_risk ?? 0 },
    { subject:'Runway',  value: subScores.runway_risk  ?? 0 },
    { subject:'Churn',   value: subScores.churn_risk   ?? 0 },
  ];

  const statusColor = {HEALTHY:'var(--acid)',AT_RISK:'var(--amber)',CRITICAL:'var(--ember)',UNAVAILABLE:'var(--text-3)'};
  const dq = result.data_quality || {};

  return (
    <div className="results-section animate-fadeUp">
      <div className="results-header">
        <div>
          <h2>SaaS Analysis <span className="badge badge-green" style={{fontSize:11}}>Saved</span></h2>
          <p style={{color:'var(--text-3)',fontSize:13}}>{result.label} · {result.months_of_data} months of data</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onReset}>← New analysis</button>
      </div>

      {/* Score banner */}
      <div className="score-banner card" style={{
        borderColor: riskColor[result.risk_level],
        background: result.risk_level==='HIGH RISK'?'var(--ember-dim)':result.risk_level==='MEDIUM RISK'?'var(--amber-dim)':'var(--acid-dim)'
      }}>
        <div className="score-left">
          <div className="score-number mono" style={{color:riskColor[result.risk_level]}}>{result.crash_score}</div>
          <div className="score-out">/ 100</div>
        </div>
        <div className="score-mid">
          <div className="score-risk" style={{color:riskColor[result.risk_level]}}>{result.risk_level}</div>
          <p style={{fontSize:13,color:'var(--text-2)',marginTop:4}}>{result.weight_reason}</p>
          {ai.executive_summary && <p style={{marginTop:8,fontSize:14,color:'var(--text-1)',lineHeight:1.6}}>{ai.executive_summary}</p>}
        </div>
        {/* Weights used */}
        <div className="score-actions">
          <div style={{fontSize:11,color:'var(--text-3)',fontFamily:'var(--font-mono)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:6}}>Weights used</div>
          {Object.entries(result.weights_used||{}).map(([k,v])=>(
            <div key={k} className="action-pill" style={{display:'flex',justifyContent:'space-between'}}>
              <span>{k.charAt(0).toUpperCase()+k.slice(1)}</span>
              <span style={{color:'var(--acid)',fontFamily:'var(--font-mono)'}}>{Math.round(v*100)}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Sub scores */}
      <div className="metric-tiles">
        {Object.entries(subScores).map(([k,v])=>{
          const lbl={revenue_risk:'Revenue',expense_risk:'Expense',runway_risk:'Runway',churn_risk:'Churn'}[k];
          const col=v>=70?'var(--ember)':v>=40?'var(--amber)':'var(--acid)';
          return (
            <div key={k} className="metric-tile card">
              <span className="tile-label">{lbl} Risk</span>
              <span className="tile-val mono" style={{color:col}}>{v}</span>
              <div className="score-bar-track" style={{marginTop:4}}>
                <div className="score-bar-fill" style={{width:`${v}%`,background:col}}/>
              </div>
            </div>
          );
        })}
      </div>

      {/* Key metrics grid */}
      <div className="saas-metrics-grid">
        {[
          {l:'Revenue',v:`₹${fmt(m.profitability?.revenue)}`,s:'Latest month',c:'var(--acid)'},
          {l:'Profit Margin',v:fmtPct(m.profitability?.profit_margin_pct),s:'Net margin',c:m.profitability?.profit_margin_pct>0?'var(--acid)':'var(--ember)'},
          {l:'Gross Margin',v:m.profitability?.gross_margin_pct!=null?fmtPct(m.profitability.gross_margin_pct):'N/A',s:'Requires COGS',c:'var(--blue)'},
          {l:'Cash Runway',v:m.cash?.runway_months!=null?`${m.cash.runway_months}mo`:'∞',s:m.cash?.runway_status||'Profitable',c:'var(--amber)'},
          {l:'Burn Rate',v:`₹${fmt(m.cash?.monthly_burn)}`,s:'Per month',c:'var(--ember)'},
          {l:'Churn Rate',v:fmtPct(m.customers?.churn_rate_pct),s:'Monthly customer churn',c:'var(--blue)'},
          {l:'ARPU',v:`₹${fmt(m.customers?.arpu)}`,s:'Avg revenue per user',c:'var(--acid)'},
          {l:'CAC',v:m.saas_metrics?.cac!=null?`₹${fmt(m.saas_metrics.cac)}`:'N/A',s:m.saas_metrics?.cac_source||'',c:'var(--amber)'},
          {l:'ARR',v:m.saas_metrics?.arr!=null?`₹${fmt(m.saas_metrics.arr)}`:'N/A',s:'Annualised MRR',c:'var(--acid)'},
        ].map(mm=>(
          <div key={mm.l} className="metric-tile card">
            <span className="tile-label">{mm.l}</span>
            <span className="tile-val mono" style={{color:mm.c,fontSize:20}}>{mm.v}</span>
            <span className="tile-sub">{mm.s}</span>
          </div>
        ))}
      </div>

      {/* AI Analysis panel */}
      {ai.overall_status && ai.overall_status !== 'UNAVAILABLE' && (
        <div className="ai-panel card">
          <div className="ai-panel-header">
            <span className="ai-badge">✦ Gemini AI Analysis</span>
            <span className="ai-status" style={{color:statusColor[ai.overall_status]||'var(--text-2)'}}>
              {ai.overall_status}
            </span>
          </div>

          {ai.detailed_explanation && (
            <div className="ai-section">
              <h4>Detailed explanation</h4>
              <p>{ai.detailed_explanation}</p>
            </div>
          )}

          {ai.risks?.length > 0 && (
            <div className="ai-section">
              <h4>Key risks identified</h4>
              <div className="ai-risks">
                {ai.risks.map((r,i)=>(
                  <div key={i} className={`ai-risk-item severity-${r.severity}`}>
                    <div className="risk-title-row">
                      <span className="risk-title">{r.title}</span>
                      <span className={`badge ${r.severity==='critical'||r.severity==='high'?'badge-red':r.severity==='medium'?'badge-amber':'badge-green'}`}>
                        {r.severity}
                      </span>
                    </div>
                    <p className="risk-evidence">Evidence: {r.evidence}</p>
                    <p className="risk-explanation">{r.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {ai.recommendations?.length > 0 && (
            <div className="ai-section">
              <h4>AI Recommendations</h4>
              <div className="ai-recs">
                {ai.recommendations.map((r,i)=>(
                  <div key={i} className="ai-rec-item">
                    <div className="rec-priority-row">
                      <span className={`badge ${r.priority==='immediate'?'badge-red':r.priority==='30_days'?'badge-amber':'badge-blue'}`}>
                        {r.priority?.replace('_',' ')}
                      </span>
                    </div>
                    <p className="rec-action"><strong>→</strong> {r.action}</p>
                    <p className="rec-reason">{r.reason}</p>
                    {r.expected_impact && <p className="rec-impact">Impact: {r.expected_impact}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {ai.positive_signals?.length > 0 && (
            <div className="ai-section">
              <h4>✦ Positive signals</h4>
              <ul className="ai-positives">
                {ai.positive_signals.map((s,i)=><li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {ai.one_thing_to_fix && (
            <div className="ai-one-thing">
              <span>🎯 One thing to fix now:</span>
              <p>{ai.one_thing_to_fix}</p>
            </div>
          )}

          {ai.data_limitations?.length > 0 && (
            <div className="ai-limitations">
              {ai.data_limitations.map((l,i)=>(
                <span key={i} className="limitation-tag">⚠ {l}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Data quality */}
      {dq.warnings?.length > 0 && (
        <div className="dq-panel card">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
            <h4 style={{fontSize:14,color:'var(--text-2)'}}>Data quality</h4>
            <span className="badge badge-blue">{dq.optional_pct}% optional data available</span>
          </div>
          <div className="dq-warnings">
            {dq.warnings.map((w,i)=><span key={i} className="dq-warning">⚠ {w}</span>)}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="charts-block">
        <div className="chart-filter-row">
          <span>Filter</span>
          {filterOpts.map(v=>(
            <button key={v} className={`filter-chip ${chartFilter===v?'active':''}`} onClick={()=>setChartFilter(v)}>
              {v===total?'All':`${v}M`}
            </button>
          ))}
        </div>

        <div className="chart-card card">
          <h3>📈 Revenue vs Expenses</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={filtered} margin={{top:10,right:10,bottom:0,left:0}}>
              <defs>
                <linearGradient id="rG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00ff87" stopOpacity={0.3}/><stop offset="95%" stopColor="#00ff87" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="eG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff4d4d" stopOpacity={0.3}/><stop offset="95%" stopColor="#ff4d4d" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="month" tick={{fill:'#5a6882',fontSize:11}}/>
              <YAxis tick={{fill:'#5a6882',fontSize:11}}/>
              <Tooltip content={<CT/>}/><Legend/>
              <Area type="monotone" dataKey="revenue" stroke="#00ff87" fill="url(#rG)" strokeWidth={2} name="Revenue"/>
              <Area type="monotone" dataKey="expenses" stroke="#ff4d4d" fill="url(#eG)" strokeWidth={2} name="Expenses"/>
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card card">
          <h3>🔥 Monthly Profit / Loss</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={filtered} margin={{top:10,right:10,bottom:0,left:0}}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="month" tick={{fill:'#5a6882',fontSize:11}}/>
              <YAxis tick={{fill:'#5a6882',fontSize:11}}/>
              <Tooltip content={<CT/>}/>
              <Bar dataKey="profit" name="Profit/Loss" radius={[6,6,0,0]}>
                {filtered.map((e,i)=><Cell key={i} fill={e.profit>=0?'#00ff87':'#ff4d4d'}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="charts-two-col">
          <div className="chart-card card">
            <h3>💰 Cash Balance Trend</h3>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={filtered} margin={{top:10,right:10,bottom:0,left:0}}>
                <defs>
                  <linearGradient id="cG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
                <XAxis dataKey="month" tick={{fill:'#5a6882',fontSize:11}}/>
                <YAxis tick={{fill:'#5a6882',fontSize:11}}/>
                <Tooltip content={<CT/>}/>
                <Area type="monotone" dataKey="cash" stroke="#3b82f6" fill="url(#cG)" strokeWidth={2} name="Cash Balance"/>
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card card">
            <h3>👥 Customer Growth</h3>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={filtered} margin={{top:10,right:10,bottom:0,left:0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
                <XAxis dataKey="month" tick={{fill:'#5a6882',fontSize:11}}/>
                <YAxis tick={{fill:'#5a6882',fontSize:11}}/>
                <Tooltip content={<CT/>}/>
                <Line type="monotone" dataKey="customers" stroke="#f59e0b" strokeWidth={2.5} dot={{r:4,fill:'#f59e0b'}} name="Customers"/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {filtered.some(d=>d.mrr!=null) && (
          <div className="chart-card card">
            <h3>📊 MRR Trend</h3>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={filtered} margin={{top:10,right:10,bottom:0,left:0}}>
                <defs>
                  <linearGradient id="mG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00ff87" stopOpacity={0.2}/><stop offset="95%" stopColor="#00ff87" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
                <XAxis dataKey="month" tick={{fill:'#5a6882',fontSize:11}}/>
                <YAxis tick={{fill:'#5a6882',fontSize:11}}/>
                <Tooltip content={<CT/>}/>
                <Area type="monotone" dataKey="mrr" stroke="#00ff87" fill="url(#mG)" strokeWidth={2} name="MRR"/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="chart-card card">
          <h3>⬡ Risk Radar</h3>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radarData} margin={{top:10,right:20,bottom:10,left:20}}>
              <PolarGrid stroke="rgba(255,255,255,0.08)"/>
              <PolarAngleAxis dataKey="subject" tick={{fill:'#9ba8c0',fontSize:12}}/>
              <PolarRadiusAxis angle={30} domain={[0,100]} tick={{fill:'#5a6882',fontSize:10}}/>
              <Radar name="Risk" dataKey="value" stroke="#ff4d4d" fill="#ff4d4d" fillOpacity={0.25} strokeWidth={2}/>
              <Legend/>
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ─── Main Analyze page ────────────────────────────────────────────────────────
const SAAS_MONTHS_TEMPLATE = `month,revenue,expenses,cash_balance,customers,mrr,new_customers,churned_customers,cogs,debt,sales_marketing_spend
Jan-2026,500000,420000,1000000,120,480000,18,3,120000,500000,100000
Feb-2026,550000,440000,950000,135,530000,21,4,130000,520000,110000
Mar-2026,620000,470000,900000,150,600000,25,3,145000,550000,120000`;

export default function Analyze() {
  const toast = useToast();
  const { user } = useAuth();
  const [tab, setTab] = useState('saas-upload');
  const [label, setLabel] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [validation, setValidation] = useState(null);
  const fileRef = useRef();

  // SaaS manual entry state
  const [numMonths, setNumMonths] = useState(0);
  const [saasRows, setSaasRows] = useState([]);

  const handleNumMonths = (v) => {
    const m = Number(v);
    setNumMonths(m);
    setSaasRows(Array.from({length:m},(_,i)=>({
      month:`2026-0${i+1}`,revenue:'',expenses:'',cash_balance:'',customers:'',
      mrr:'',new_customers:'',churned_customers:'',cogs:'',debt:'',sales_marketing_spend:''
    })));
  };

  const updateRow = (i, field, val) => {
    setSaasRows(prev=>{const r=[...prev];r[i]={...r[i],[field]:val};return r;});
  };

  // Validate file before upload
  const validateFile = async (f) => {
    const fd = new FormData(); fd.append('file', f);
    try {
      const { data } = await API.post('/saas/validate', fd);
      setValidation(data);
    } catch { setValidation(null); }
  };

  const handleFileChange = (e) => {
    const f = e.target.files[0];
    setFile(f);
    setValidation(null);
    if (f) validateFile(f);
  };

  // Run SaaS upload analysis
  const runSaaSUpload = async () => {
    if (!file) return toast('Select a file.', 'error');
    setLoading(true);
    const fd = new FormData();
    fd.append('file', file);
    if (label) fd.append('label', label);
    try {
      const { data } = await API.post('/saas/upload', fd);
      setResult(data);
      toast('SaaS analysis complete!', 'success');
    } catch (e) {
      const issues = e.response?.data?.issues;
      toast(issues ? issues.join(' | ') : (e.response?.data?.message || 'Upload failed.'), 'error');
    } finally { setLoading(false); }
  };

  // Run SaaS manual analysis
  const runSaaSManual = async () => {
    const hasEmpty = saasRows.some(r=>!r.revenue||!r.expenses||!r.cash_balance||!r.customers);
    if (hasEmpty) return toast('Fill revenue, expenses, cash balance, and customers for every month.', 'error');
    setLoading(true);
    const records = saasRows.map(r=>({
      month: r.month || `M${saasRows.indexOf(r)+1}`,
      revenue: Number(r.revenue),
      expenses: Number(r.expenses),
      cash_balance: Number(r.cash_balance),
      customers: Number(r.customers),
      mrr: r.mrr ? Number(r.mrr) : null,
      new_customers: r.new_customers ? Number(r.new_customers) : null,
      churned_customers: r.churned_customers ? Number(r.churned_customers) : null,
      cogs: r.cogs ? Number(r.cogs) : null,
      debt: r.debt ? Number(r.debt) : null,
      sales_marketing_spend: r.sales_marketing_spend ? Number(r.sales_marketing_spend) : null,
    }));
    try {
      const { data } = await API.post('/saas/analyze', { label: label||undefined, records });
      setResult(data);
      toast('Analysis complete!', 'success');
    } catch (e) {
      toast(e.response?.data?.detail || 'Analysis failed.', 'error');
    } finally { setLoading(false); }
  };

  const downloadTemplate = () => {
    const blob = new Blob([SAAS_MONTHS_TEMPLATE], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href=url; a.setAttribute('download','saas_template.csv');
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  if (result) return <SaaSResult result={result} onReset={()=>{setResult(null);setFile(null);setValidation(null);setLabel('');}} />;

  return (
    <div className="analyze-page">
      <div className="page-header">
        <h1>Run SaaS Analysis</h1>
        <p>Upload your Excel/CSV or enter data manually. 15 financial metrics calculated automatically + Gemini AI analysis.</p>
      </div>

      <div className="tab-bar animate-fadeUp">
        {[
          {k:'saas-upload', label:'📊 Upload Excel / CSV'},
          {k:'saas-manual', label:'⌨ Manual SaaS entry'},
        ].map(t=>(
          <button key={t.k} className={`tab-btn ${tab===t.k?'active':''}`}
            onClick={()=>{setTab(t.k);setResult(null);setValidation(null);}}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="input-panel card animate-fadeUp delay-1">
        <div className="field">
          <label>Analysis label <span className="optional-tag">optional</span></label>
          <input placeholder="e.g. Q1 2026 SaaS review" value={label} onChange={e=>setLabel(e.target.value)}/>
        </div>

        {/* ── Upload tab ── */}
        {tab==='saas-upload' && (
          <>
            <div className="info-box">
              <strong>Flexible column mapping</strong> — your headers don't need to match exactly.
              We recognise 40+ column name variants (e.g. "Total Revenue", "Sales", "Cash Available" etc.).
              <br/><br/>
              <strong>Required:</strong> Month, Revenue, Expenses, Cash Balance, Customers<br/>
              <strong>Optional:</strong> MRR, New Customers, Churned Customers, COGS, Debt, Sales &amp; Marketing Spend, CAC, NRR, GRR
            </div>

            <div className="csv-upload-zone" onClick={()=>fileRef.current?.click()}>
              <div className="csv-icon">📊</div>
              <p>{file ? file.name : 'Click to upload Excel (.xlsx) or CSV (.csv)'}</p>
              <span>Supports both formats — any column naming convention</span>
              <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" style={{display:'none'}} onChange={handleFileChange}/>
            </div>

            {/* Validation result */}
            {validation && (
              <div className={`validation-box ${validation.status==='ok'?'valid':'invalid'}`}>
                {validation.status==='ok' ? (
                  <>
                    <div className="val-header">✅ File validated — {validation.row_count} rows detected</div>
                    <div className="val-mapping">
                      <div className="val-section">
                        <strong>Columns mapped:</strong>
                        {Object.entries(validation.detected_mapping||{}).map(([raw,canon])=>(
                          <span key={raw} className="col-chip col-mapped">{raw} → {canon}</span>
                        ))}
                      </div>
                      {validation.required_fields_missing?.length > 0 && (
                        <div className="val-section">
                          <strong style={{color:'var(--ember)'}}>Missing required:</strong>
                          {validation.required_fields_missing.map(f=>(
                            <span key={f} className="col-chip col-missing">{f}</span>
                          ))}
                        </div>
                      )}
                      {validation.optional_fields_found?.length > 0 && (
                        <div className="val-section">
                          <strong>Optional fields found:</strong>
                          {validation.optional_fields_found.map(f=>(
                            <span key={f} className="col-chip col-optional">{f}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="val-header">❌ Validation issues</div>
                    {validation.issues?.map((issue,i)=><p key={i} className="val-issue">{issue}</p>)}
                  </>
                )}
              </div>
            )}

            <div style={{display:'flex',gap:12}}>
              <button className="btn btn-ghost btn-sm" onClick={downloadTemplate}>⬇ Download template CSV</button>
              <button className="btn btn-primary btn-lg" onClick={runSaaSUpload}
                disabled={loading||!file||(validation&&validation.status!=='ok')}>
                {loading?<><span className="spinner" style={{width:16,height:16}}/> Analyzing…</>:'⬡ Run SaaS analysis →'}
              </button>
            </div>
          </>
        )}

        {/* ── Manual SaaS entry ── */}
        {tab==='saas-manual' && (
          <>
            <div className="field">
              <label>Number of months (min 2)</label>
              <input type="number" min="2" max="36" placeholder="e.g. 6"
                value={numMonths||''} onChange={e=>handleNumMonths(e.target.value)}/>
            </div>

            {numMonths > 0 && (
              <div className="saas-manual-grid">
                <div className="saas-col-headers">
                  <span>Month</span><span>Revenue *</span><span>Expenses *</span>
                  <span>Cash Balance *</span><span>Customers *</span><span>MRR</span>
                  <span>New Custs</span><span>Churned</span><span>COGS</span>
                  <span>Debt</span><span>S&amp;M Spend</span>
                </div>
                {saasRows.map((row,i)=>(
                  <div key={i} className="saas-row">
                    <input placeholder={`M${i+1}`} value={row.month} onChange={e=>updateRow(i,'month',e.target.value)}/>
                    <input type="number" placeholder="₹" value={row.revenue} onChange={e=>updateRow(i,'revenue',e.target.value)}/>
                    <input type="number" placeholder="₹" value={row.expenses} onChange={e=>updateRow(i,'expenses',e.target.value)}/>
                    <input type="number" placeholder="₹" value={row.cash_balance} onChange={e=>updateRow(i,'cash_balance',e.target.value)}/>
                    <input type="number" placeholder="0" value={row.customers} onChange={e=>updateRow(i,'customers',e.target.value)}/>
                    <input type="number" placeholder="optional" value={row.mrr} onChange={e=>updateRow(i,'mrr',e.target.value)}/>
                    <input type="number" placeholder="optional" value={row.new_customers} onChange={e=>updateRow(i,'new_customers',e.target.value)}/>
                    <input type="number" placeholder="optional" value={row.churned_customers} onChange={e=>updateRow(i,'churned_customers',e.target.value)}/>
                    <input type="number" placeholder="optional" value={row.cogs} onChange={e=>updateRow(i,'cogs',e.target.value)}/>
                    <input type="number" placeholder="optional" value={row.debt} onChange={e=>updateRow(i,'debt',e.target.value)}/>
                    <input type="number" placeholder="optional" value={row.sales_marketing_spend} onChange={e=>updateRow(i,'sales_marketing_spend',e.target.value)}/>
                  </div>
                ))}
              </div>
            )}

            {numMonths >= 2 && (
              <button className="btn btn-primary btn-lg" onClick={runSaaSManual} disabled={loading}>
                {loading?<><span className="spinner" style={{width:16,height:16}}/> Analyzing…</>:'⬡ Run SaaS analysis →'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
