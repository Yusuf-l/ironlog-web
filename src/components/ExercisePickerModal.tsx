import React, { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import {
  ALL_CATEGORIES,
  ALL_EQUIPMENT,
  ALL_LOAD_TYPES,
  ALL_MUSCLE_GROUPS,
  ALL_TARGET_MUSCLES,
  CATEGORY_META,
  EQUIPMENT_LABEL,
  EquipmentType,
  Exercise,
  ExerciseLoadType,
  LOAD_TYPE_META,
  MUSCLE_GROUP_LABEL,
  MuscleGroup,
  TARGET_MUSCLE_META,
  TargetMuscle,
  WorkoutCategory,
  defaultMusclesForGroup,
} from '../types/models';
import { MuscleTagRow } from './MuscleBadges';

interface Props {
  open: boolean;
  defaultCategory: WorkoutCategory;
  exercises: Exercise[];
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
  onCreate: (input: {
    name: string;
    muscleGroup: MuscleGroup;
    equipment: EquipmentType;
    category: WorkoutCategory;
    loadType: ExerciseLoadType;
    primaryMuscles: TargetMuscle[];
    secondaryMuscles: TargetMuscle[];
  }) => Exercise | null;
}

export const ExercisePickerModal: React.FC<Props> = ({
  open,
  defaultCategory,
  exercises,
  onClose,
  onSelect,
  onCreate,
}) => {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<WorkoutCategory | 'ALL'>(defaultCategory);
  const [creating, setCreating] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<WorkoutCategory>(defaultCategory);
  const [newGroup, setNewGroup] = useState<MuscleGroup>('CHEST');
  const [newEquip, setNewEquip] = useState<EquipmentType>('MACHINE');
  const [newLoad, setNewLoad] = useState<ExerciseLoadType>('STANDARD');
  const [newPrimary, setNewPrimary] = useState<TargetMuscle[]>(['MID_CHEST']);
  const [newSecondary, setNewSecondary] = useState<TargetMuscle[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => !e.isArchived)
      .filter((e) => catFilter === 'ALL' || e.category === catFilter)
      .filter((e) => {
        if (!q) return true;
        if (e.name.toLowerCase().includes(q)) return true;
        if (MUSCLE_GROUP_LABEL[e.muscleGroup].toLowerCase().includes(q)) return true;
        if (EQUIPMENT_LABEL[e.equipment].toLowerCase().includes(q)) return true;
        return [...e.primaryMuscles, ...e.secondaryMuscles].some((m) =>
          (TARGET_MUSCLE_META[m]?.name ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [exercises, catFilter, query]);

  if (!open) return null;

  const toggleMuscle = (m: TargetMuscle, isPrimary: boolean) => {
    if (isPrimary) {
      setNewPrimary((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
      setNewSecondary((prev) => prev.filter((x) => x !== m));
    } else {
      setNewSecondary((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
      setNewPrimary((prev) => prev.filter((x) => x !== m));
    }
  };

  const handleCreate = () => {
    const created = onCreate({
      name: newName,
      category: newCat,
      muscleGroup: newGroup,
      equipment: newEquip,
      loadType: newLoad,
      primaryMuscles: newPrimary.length ? newPrimary : defaultMusclesForGroup(newGroup),
      secondaryMuscles: newSecondary,
    });
    if (created) {
      onSelect(created);
      setNewName('');
      setCreating(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:items-center sm:justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800">
          <h3 className="text-base font-bold text-white">
            {creating ? 'New Custom Exercise' : 'Add Exercise'}
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30"
            >
              <Plus className="w-3.5 h-3.5" />
              {creating ? 'Back to List' : 'Custom'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {creating ? (
          <div className="p-4 overflow-y-auto space-y-3.5 safe-bottom">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Exercise Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Incline Machine Chest Press"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Split Category</label>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as WorkoutCategory)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{CATEGORY_META[c].label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Muscle Group</label>
                <select
                  value={newGroup}
                  onChange={(e) => {
                    const g = e.target.value as MuscleGroup;
                    setNewGroup(g);
                    setNewPrimary(defaultMusclesForGroup(g));
                  }}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white"
                >
                  {ALL_MUSCLE_GROUPS.map((g) => (
                    <option key={g} value={g}>{MUSCLE_GROUP_LABEL[g]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Equipment</label>
                <select
                  value={newEquip}
                  onChange={(e) => {
                    const eq = e.target.value as EquipmentType;
                    setNewEquip(eq);
                    if (eq === 'BODYWEIGHT') setNewLoad('BODYWEIGHT');
                    else if (eq === 'DUMBBELL') setNewLoad('DUMBBELL_SINGLE');
                    else setNewLoad('STANDARD');
                  }}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white"
                >
                  {ALL_EQUIPMENT.map((eq) => (
                    <option key={eq} value={eq}>{EQUIPMENT_LABEL[eq]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Weight Mode</label>
                <select
                  value={newLoad}
                  onChange={(e) => setNewLoad(e.target.value as ExerciseLoadType)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white"
                >
                  {ALL_LOAD_TYPES.map((lt) => (
                    <option key={lt} value={lt}>{LOAD_TYPE_META[lt].label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-sky-300 mb-1.5">
                Primary Muscles (+1.0 set / working set)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_TARGET_MUSCLES.map((m) => {
                  const active = newPrimary.includes(m);
                  return (
                    <button
                      type="button"
                      key={`np-${m}`}
                      onClick={() => toggleMuscle(m, true)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {TARGET_MUSCLE_META[m].short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Secondary Synergists (+0.5 set / working set)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_TARGET_MUSCLES.map((m) => {
                  const active = newSecondary.includes(m);
                  return (
                    <button
                      type="button"
                      key={`ns-${m}`}
                      onClick={() => toggleMuscle(m, false)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {TARGET_MUSCLE_META[m].short}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              disabled={!newName.trim()}
              onClick={handleCreate}
              className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
            >
              Create &amp; Add to Workout
            </button>
          </div>
        ) : (
          <>
            <div className="px-4 pt-3 pb-2 space-y-2.5 border-b border-slate-800/80">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search exercise, muscle, or equipment..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(['ALL', ...ALL_CATEGORIES] as const).map((cat) => {
                  const active = catFilter === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setCatFilter(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${
                        active
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Splits' : CATEGORY_META[cat].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2 safe-bottom">
              {filtered.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-400">
                  No exercises match &ldquo;{query}&rdquo;.
                  <button
                    onClick={() => {
                      setNewName(query);
                      setCreating(true);
                    }}
                    className="block mx-auto mt-2 text-sky-400 font-semibold"
                  >
                    + Create &ldquo;{query || 'Custom Exercise'}&rdquo;
                  </button>
                </div>
              ) : (
                filtered.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => {
                      onSelect(ex);
                      onClose();
                    }}
                    className="w-full text-left rounded-xl bg-slate-950/80 hover:bg-slate-800/80 active:scale-[0.99] border border-slate-800 p-3 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-sm text-white">{ex.name}</div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {EQUIPMENT_LABEL[ex.equipment]}
                      </span>
                    </div>
                    <MuscleTagRow primary={ex.primaryMuscles} secondary={ex.secondaryMuscles} maxSecondary={3} />
                  </button>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
