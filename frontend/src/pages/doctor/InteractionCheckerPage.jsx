import React, { useState } from 'react';
import LoadingState from '../../components/shared/LoadingState.jsx';
import EmptyState from '../../components/shared/EmptyState.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { api } from '../../services/api.js';

const COMMON_DRUGS = ['Warfarin', 'Aspirin', 'Clopidogrel', 'Paracetamol', 'Ibuprofen', 'Metformin', 'Atorvastatin', 'Pantoprazole', 'Azithromycin', 'Sildenafil'];

function DoctorInteractionCheckerPage() {
  const [loading, setLoading] = useState(false);
  const [selectedDrugs, setSelectedDrugs] = useState([]);
  const [interactionResult, setInteractionResult] = useState(null);

  const toggleDrug = (drug) => {
    setSelectedDrugs((prev) =>
      prev.includes(drug) ? prev.filter((d) => d !== drug) : [...prev, drug]
    );
    setInteractionResult(null); // Reset on change
  };

  const [custom, setCustom] = useState('');
  const [error, setError] = useState(null);

  const addCustom = (e) => {
    e.preventDefault();
    const name = custom.trim();
    if (name && !selectedDrugs.includes(name)) setSelectedDrugs((p) => [...p, name]);
    setCustom('');
    setInteractionResult(null);
  };

  const handleCheck = async () => {
    if (selectedDrugs.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.checkInteractions(selectedDrugs);
      const pairs = res.data?.interactions || [];
      const rank = { High: 3, Moderate: 2, Low: 1 };
      const worst = pairs.reduce((w, p) => (rank[p.severity] > rank[w] ? p.severity : w), 'Low');
      setInteractionResult({
        level: worst === 'High' ? 'high' : worst === 'Moderate' ? 'medium' : 'low',
        riskLabel: worst === 'Low' ? 'No major interactions' : `${worst} interaction`,
        names: res.data?.drugs || selectedDrugs,
        pairs: pairs.sort((a, b) => (rank[b.severity] - rank[a.severity]) || (b.riskScore - a.riskScore)),
      });
    } catch (e) {
      setError(e.message || 'Could not check interactions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-serif text-[2.6rem] leading-none text-foreground">Drug‑drug interaction checker</h1>
        <p className="text-sm text-muted">
          Compare medications and review AI‑assisted clinical summaries before prescribing.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Drug Selection Panel */}
        <Card className="lg:col-span-1 space-y-6">
          <div>
            <h3 className="text-lg font-bold text-foreground">Select Drugs</h3>
            <p className="text-sm text-muted mt-1">Choose at least two medications to analyze.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[...new Set([...COMMON_DRUGS, ...selectedDrugs])].map((drug) => {
              const isSelected = selectedDrugs.includes(drug);
              return (
                <button
                  key={drug}
                  onClick={() => toggleDrug(drug)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${isSelected
                    ? 'bg-primary/10 border-primary text-primary'
                    : 'bg-surface-muted border-border text-foreground hover:border-muted'
                    }`}
                >
                  {drug}
                </button>
              );
            })}
          </div>

          <form onSubmit={addCustom} className="flex gap-2">
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Add another medicine…"
              className="flex-1 px-4 py-2 rounded-full border border-border bg-surface-muted text-sm text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15"
            />
            <Button type="submit" variant="secondary" size="sm" icon="add">Add</Button>
          </form>
          {error && <p className="text-xs text-danger">{error}</p>}

          <div className="pt-4 border-t border-border">
            <Button
              variant="primary"
              className="w-full"
              disabled={selectedDrugs.length < 2 || loading}
              onClick={handleCheck}
            >
              {loading ? 'Analyzing...' : 'Run Analysis'}
            </Button>
          </div>
        </Card>

        {/* Results Panel */}
        <div className="lg:col-span-2">
          {loading ? (
            <Card className="h-full min-h-[300px] flex items-center justify-center">
              <LoadingState label="Analyzing drug‑drug interactions…" />
            </Card>
          ) : interactionResult ? (
            <Card className={`space-y-6 border-2 ${interactionResult.level === 'high' ? 'border-danger/30' : 'border-success/30'
              }`}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    Analysis Complete
                  </h3>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {interactionResult.names.map(d => (
                      <span key={d} className="px-2 py-1 bg-surface-muted rounded-md text-xs font-semibold text-muted">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
                <RiskBadge level={interactionResult.level}>
                  {interactionResult.riskLabel}
                </RiskBadge>
              </div>

              <div className="space-y-3 pt-4 border-t border-border mt-4">
                {interactionResult.pairs.map((p) => (
                  <div
                    key={`${p.drug1}-${p.drug2}`}
                    className={`rounded-2xl p-4 ${p.severity === 'High' ? 'bg-peach' : p.severity === 'Moderate' ? 'bg-[#FBF1D6] dark:bg-[#3d3318]' : 'bg-surface-muted'}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-foreground">{p.drug1} + {p.drug2}</p>
                      <RiskBadge level={p.severity === 'High' ? 'high' : p.severity === 'Moderate' ? 'medium' : 'low'}>{p.severity}</RiskBadge>
                    </div>
                    <p className="text-sm text-foreground/70 mt-1.5">{p.description || 'No known interaction in the database.'}</p>
                    <p className="text-[11px] text-foreground/50 mt-2">Source: {p.source} · risk {Math.round(p.riskScore * 100)}/100</p>
                  </div>
                ))}
                <p className="text-[11px] text-muted pt-2">
                  Database lookup first, then Mahi's XGBoost model for unknown pairs. Decision support only — confirm clinically.
                </p>
              </div>
            </Card>
          ) : (
            <Card className="h-full min-h-[300px] flex items-center justify-center">
              <EmptyState
                title="No interaction analysis yet"
                description="Select at least two medications and click 'Run Analysis' to check against the clinical rules engine."
              />
            </Card>
          )}
        </div>
      </div>
    </section>
  );
}

export default DoctorInteractionCheckerPage;

