import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Search, X } from 'lucide-react';
import {
  CATEGORY_META,
  EQUIPMENT_LABEL,
  Exercise,
  MUSCLE_GROUP_LABEL,
  MuscleGroup,
  WorkoutCategory,
  WorkoutPlan,
} from '../types/models';

interface Props {
  open: boolean;
  editingPlan: WorkoutPlan | null;
  exercises: Exercise[];
  onClose: () => void;
  onSave: (input: {
    name: string;
    category: WorkoutCategory;
    customSplitLabel: string;
    exerciseIds: number[];
    notes: string;
  }) => void;
}

const SPLIT_PRESETS: { label: string; category: WorkoutCategory }[] = [
  { label: 'Push', category: 'PUSH' },
  { label: 'Pull', category: 'PULL' },
  { label: 'Leg & Abs', category: 'LEG_ABS' },
  { label: 'Cardio', category: 'CARDIO' },
  { label: 'Legs', category: 'LEG_ABS' },
  { label: 'Abs', category: 'LEG_ABS' },
  { label: 'Chest', category: 'PUSH' },
  { label: 'Back', category: 'PULL' },
  { label: 'Shoulders', category: 'PUSH' },
  { label: 'Arms', category: 'PULL' },
  { label: 'Upper', category: 'PUSH' },
  { label: 'Lower', category: 'LEG_ABS' },
  { label: 'Full Body', category: 'PUSH' },
];

function inferCategoryFromLabel(label: string, fallback: WorkoutCategory): WorkoutCategory {
  const l = label.trim().toLowerCase().replace(/ı/g, 'i');
  if (!l) return fallback;
  if (l.includes('cardio') || l.includes('kardiyo') || l.includes('kardio') || l.includes('run') || l.includes('kosu') || l.includes('koşu') || l.includes('jump rope') || l.includes('ip')) {
    return 'CARDIO';
  }
  if (l.includes('pull') || l.includes('back') || l.includes('sırt') || l.includes('sirt') || l.includes('bicep')) {
    return 'PULL';
  }
  if (l.includes('leg') || l.includes('bacak') || l.includes('abs') || l.includes('core') || l.includes('karın') || l.includes('karin') || l.includes('lower')) {
    return 'LEG_ABS';
  }
  if (l.includes('push') || l.includes('chest') || l.includes('göğüs') || l.includes('gogus') || l.includes('shoulder') || l.includes('omuz') || l.includes('tricep')) {
    return 'PUSH';
  }
  return fallback;
}

export function matchesSplitForPlan(
  exercise: Pick<Exercise, 'muscleGroup' | 'category'>,
  splitLabel: string,
  fallbackCategory: WorkoutCategory
): boolean {
  const l = splitLabel.trim().toLowerCase().replace(/ı/g, 'i');
  if (!l || l.includes('full body') || l.includes('fullbody') || l.includes('tüm vücut') || l.includes('tum vucut')) {
    return false;
  }

  const targetGroups = new Set<MuscleGroup>();
  if (l.includes('chest') || l.includes('göğüs') || l.includes('gogus')) targetGroups.add('CHEST');
  if (l.includes('back') || l.includes('sırt') || l.includes('sirt')) targetGroups.add('BACK');
  if (l.includes('shoulder') || l.includes('delt') || l.includes('omuz')) targetGroups.add('SHOULDERS');
  if (l.includes('bicep')) targetGroups.add('BICEPS');
  if (l.includes('tricep')) targetGroups.add('TRICEPS');
  if (l.includes('arm') || l.includes('kol')) {
    targetGroups.add('BICEPS');
    targetGroups.add('TRICEPS');
  }
  if (l.includes('leg') || l.includes('bacak') || l.includes('quad') || l.includes('hamstring') || l.includes('glute') || l.includes('calf')) {
    targetGroups.add('LEGS');
  }
  if (l.includes('abs') || l.includes('core') || l.includes('karın') || l.includes('karin')) {
    targetGroups.add('ABS');
  }
  if (l.includes('lower')) {
    targetGroups.add('LEGS');
    targetGroups.add('ABS');
  }
  if (l.includes('upper')) {
    targetGroups.add('CHEST');
    targetGroups.add('BACK');
    targetGroups.add('SHOULDERS');
    targetGroups.add('BICEPS');
    targetGroups.add('TRICEPS');
  }

  if (targetGroups.size > 0) {
    return targetGroups.has(exercise.muscleGroup);
  }

  const resolvedCategory = inferCategoryFromLabel(l, fallbackCategory);
  return exercise.category === resolvedCategory;
}

export const WorkoutPlanModal: React.FC<Props> = ({
  open,
  editingPlan,
  exercises,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WorkoutCategory>('PUSH');
  const [splitLabel, setSplitLabel] = useState('Push');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingPlan) {
      setName(editingPlan.name);
      setCategory(editingPlan.category);
      setSplitLabel(editingPlan.customSplitLabel?.trim() || CATEGORY_META[editingPlan.category].label);
      setSelectedIds([...editingPlan.exerciseIds]);
      setNotes(editingPlan.notes);
    } else {
      setName('');
      setCategory('PUSH');
      setSplitLabel('Push');
      setSelectedIds([]);
      setNotes('');
    }
    setQuery('');
  }, [open, editingPlan]);

  const activeExercises = useMemo(
    () => exercises.filter((e) => !e.isArchived).sort((a, b) => a.name.localeCompare(b.name)),
    [exercises]
  );

  const exMap = useMemo(() => new Map(activeExercises.map((e) => [e.id, e])), [activeExercises]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeExercises.filter((e) => {
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        MUSCLE_GROUP_LABEL[e.muscleGroup].toLowerCase().includes(q) ||
        EQUIPMENT_LABEL[e.equipment].toLowerCase().includes(q) ||
        CATEGORY_META[e.category].label.toLowerCase().includes(q)
      );
    });
  }, [activeExercises, query]);

  const { matchingExercises, otherExercises } = useMemo(() => {
    const matching: Exercise[] = [];
    const other: Exercise[] = [];
    for (const ex of filtered) {
      if (matchesSplitForPlan(ex, splitLabel, category)) matching.push(ex);
      else other.push(ex);
    }
    return { matchingExercises: matching, otherExercises: other };
  }, [filtered, splitLabel, category]);

  const activeSplitHeader = splitLabel.trim() || CATEGORY_META[category].label;

  if (!open) return null;

  const toggleId = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const moveSelected = (idx: number, up: boolean) => {
    const target = up ? idx - 1 : idx + 1;
    if (target < 0 || target >= selectedIds.length) return;
    setSelectedIds((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:items-center sm:justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800">
          <h3 className="text-base font-bold text-white">
            {editingPlan ? 'Edit Workout Plan' : 'Create Workout Plan'}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Plan Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Heavy Push A, Arms & Back..."
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">
              Split / Category (type your own or pick a preset)
            </label>
            <input
              type="text"
              value={splitLabel}
              onChange={(e) => {
                const v = e.target.value;
                setSplitLabel(v);
                setCategory(inferCategoryFromLabel(v, category));
              }}
              placeholder="e.g. Shoulders, Back, Chest, Upper A, Omuz..."
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none mb-2"
            />
            <div className="flex flex-wrap gap-1.5">
              {SPLIT_PRESETS.map((p) => {
                const active = splitLabel.trim().toLowerCase() === p.label.toLowerCase();
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setSplitLabel(p.label);
                      setCategory(p.category);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      active
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                Selected Exercises ({selectedIds.length})
              </div>
              {selectedIds.map((id, idx) => {
                const ex = exMap.get(id);
                if (!ex) return null;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 text-xs text-white bg-slate-900 rounded-lg px-2.5 py-1.5"
                  >
                    <span className="truncate">
                      <span className="text-slate-500 mr-1.5">{idx + 1}.</span>
                      {ex.name}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSelected(idx, true)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSelected(idx, false)}
                        disabled={idx === selectedIds.length - 1}
                        className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleId(id)}
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">
              Pick Exercises
            </label>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search exercises..."
                className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
              {matchingExercises.length > 0 && (
                <>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400 pt-0.5">
                    {activeSplitHeader} Exercises ({matchingExercises.length})
                  </div>
                  {matchingExercises.map((ex) => {
                    const picked = selectedIds.includes(ex.id);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => toggleId(ex.id)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                          picked
                            ? 'bg-sky-500/15 border-sky-400/60 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{ex.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {MUSCLE_GROUP_LABEL[ex.muscleGroup]} · {CATEGORY_META[ex.category].label} · {EQUIPMENT_LABEL[ex.equipment]}
                          </div>
                        </div>
                        {picked && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </>
              )}
              {otherExercises.length > 0 && (
                <>
                  {matchingExercises.length > 0 && (
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 pt-2">
                      Other Exercises ({otherExercises.length})
                    </div>
                  )}
                  {otherExercises.map((ex) => {
                    const picked = selectedIds.includes(ex.id);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => toggleId(ex.id)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                          picked
                            ? 'bg-sky-500/15 border-sky-400/60 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{ex.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {MUSCLE_GROUP_LABEL[ex.muscleGroup]} · {CATEGORY_META[ex.category].label} · {EQUIPMENT_LABEL[ex.equipment]}
                          </div>
                        </div>
                        {picked && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Target rep range, focus..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 safe-bottom">
          <button
            disabled={!name.trim() || selectedIds.length === 0}
            onClick={() => {
              const cleanedSplit = splitLabel.trim() || CATEGORY_META[category].label;
              onSave({
                name: name.trim(),
                category: inferCategoryFromLabel(cleanedSplit, category),
                customSplitLabel: cleanedSplit,
                exerciseIds: selectedIds,
                notes: notes.trim(),
              });
              onClose();
            }}
            className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
          >
            {editingPlan ? 'Save Plan Changes' : 'Save Workout Plan'}
          </button>
        </div>
      </div>
    </div>
  );
};
