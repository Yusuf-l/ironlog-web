import React, { useEffect, useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { DropStageDraft } from '../store/useIronLogStore';
import { ExerciseSet } from '../types/models';

interface Props {
  set: ExerciseSet | null;
  weightIncrement: number;
  isBodyweight?: boolean;
  isTimed?: boolean;
  onClose: () => void;
  onSave: (stages: DropStageDraft[], notes: string) => void;
}

export const DropSetModal: React.FC<Props> = ({
  set,
  weightIncrement,
  isBodyweight = false,
  isTimed = false,
  onClose,
  onSave,
}) => {
  const [stages, setStages] = useState<DropStageDraft[]>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!set) return;
    if (set.stages.length > 0) {
      setStages(
        [...set.stages]
          .sort((a, b) => a.stageOrder - b.stageOrder)
          .map((st) => ({
            weightKg: isBodyweight ? Math.max(0, st.weightKg ?? 0) : st.weightKg,
            reps: st.reps,
          }))
      );
    } else if (isBodyweight) {
      const base = Math.max(0, set.additionalWeightKg ?? 0);
      setStages([
        { weightKg: base, reps: set.reps ?? 10 },
        { weightKg: Math.max(0, base - 10), reps: 8 },
      ]);
    } else {
      const base = set.weightKg ?? 30;
      setStages([
        { weightKg: base, reps: set.reps ?? 12 },
        { weightKg: Math.max(0, base - 10), reps: 8 },
      ]);
    }
    setNotes(set.notes ?? '');
  }, [set, isBodyweight]);

  if (!set) return null;

  const updateStage = (idx: number, patch: Partial<DropStageDraft>) => {
    setStages((prev) => prev.map((st, i) => (i === idx ? { ...st, ...patch } : st)));
  };

  const addStage = () => {
    const last = stages[stages.length - 1];
    const lastW = last?.weightKg ?? (isBodyweight ? 0 : 20);
    setStages((prev) => [
      ...prev,
      { weightKg: Math.max(0, lastW - 5), reps: last?.reps ?? 8 },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:items-center sm:justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full sm:max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white">Drop Set Stages · Set {set.setNumber}</h3>
            <p className="text-xs text-slate-400">Each drop stage is stored and calculated independently</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 safe-bottom">
          {stages.map((st, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  {idx === 0 ? 'Stage 1 (Initial)' : `Drop ${idx}`}
                </span>
                {stages.length > 1 && (
                  <button
                    onClick={() => setStages((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-slate-500 hover:text-rose-400"
                    aria-label="Remove stage"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {isBodyweight ? '+kg (0=BW)' : 'Weight (kg)'}
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateStage(idx, {
                          weightKg: Math.max(0, (st.weightKg ?? 0) - weightIncrement),
                        })
                      }
                      className="w-9 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      step="0.5"
                      inputMode="decimal"
                      value={st.weightKg ?? ''}
                      onChange={(e) =>
                        updateStage(idx, {
                          weightKg: e.target.value === '' ? null : parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-10 rounded-lg bg-slate-900 border border-slate-700 text-center text-sm font-bold text-white tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateStage(idx, { weightKg: (st.weightKg ?? 0) + weightIncrement })
                      }
                      className="w-9 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {isTimed ? 'Sec' : 'Reps'}
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateStage(idx, { reps: Math.max(0, (st.reps ?? 0) - 1) })
                      }
                      className="w-9 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={st.reps ?? ''}
                      onChange={(e) =>
                        updateStage(idx, {
                          reps: e.target.value === '' ? null : parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full h-10 rounded-lg bg-slate-900 border border-slate-700 text-center text-sm font-bold text-white tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => updateStage(idx, { reps: (st.reps ?? 0) + 1 })}
                      className="w-9 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addStage}
            className="w-full py-2.5 rounded-xl border border-dashed border-amber-500/50 text-amber-300 text-xs font-semibold hover:bg-amber-500/10 flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Another Drop Stage
          </button>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Set Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. strict form, rest-pause"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <button
            onClick={() => {
              const normalized = isBodyweight
                ? stages.map((st) => ({ ...st, weightKg: Math.max(0, st.weightKg ?? 0) }))
                : stages;
              onSave(normalized, notes);
              onClose();
            }}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
          >
            Save Drop Set
          </button>
        </div>
      </div>
    </div>
  );
};
