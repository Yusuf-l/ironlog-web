import React, { useRef, useState } from 'react';
import {
  Download,
  Dumbbell,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Share,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AndroidCompatibleBackupPayload,
  BackupPreview,
  buildBackupPayload,
  exportWorkoutsCsv,
  exportWorkoutsXlsx,
  inspectBackup,
  openPrintablePdfReport,
  parseBackupJson,
  triggerDownload,
} from '../data/backupExport';
import {
  ALL_CATEGORIES,
  ALL_EQUIPMENT,
  ALL_LOAD_TYPES,
  ALL_MUSCLE_GROUPS,
  ALL_TARGET_MUSCLES,
  APP_THEMES,
  CARDIO_DISTANCE_UNITS,
  CARDIO_SPEED_UNITS,
  CATEGORY_META,
  EQUIPMENT_LABEL,
  EquipmentType,
  Exercise,
  ExerciseLoadType,
  ImportConflictPolicy,
  IronLogState,
  LOAD_TYPE_META,
  MUSCLE_GROUP_LABEL,
  MuscleGroup,
  TARGET_MUSCLE_META,
  TargetMuscle,
  WorkoutCategory,
  dateToEpochDay,
  defaultMusclesForGroup,
  formatEpochDayIso,
  todayEpochDay,
} from '../types/models';
import { MuscleTagRow } from '../components/MuscleBadges';

interface Props {
  state: IronLogState;
  onUpdateSettings: (patch: Partial<IronLogState['settings']>) => void;
  onRestoreBackup: (payload: AndroidCompatibleBackupPayload, policy: ImportConflictPolicy) => void;
  onCreateExercise: (input: {
    name: string;
    muscleGroup: MuscleGroup;
    equipment: EquipmentType;
    category: WorkoutCategory;
    loadType: ExerciseLoadType;
    primaryMuscles: TargetMuscle[];
    secondaryMuscles: TargetMuscle[];
  }) => Exercise | null;
  onUpdateExercise: (updated: Exercise) => void;
  onArchiveExercise: (id: number) => void;
  onToast: (msg: string) => void;
}

export const SettingsScreen: React.FC<Props> = ({
  state,
  onUpdateSettings,
  onRestoreBackup,
  onCreateExercise,
  onUpdateExercise,
  onArchiveExercise,
  onToast,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [exportStart, setExportStart] = useState('');
  const [exportEnd, setExportEnd] = useState('');
  const [pendingRestore, setPendingRestore] = useState<{
    payload: AndroidCompatibleBackupPayload;
    preview: BackupPreview;
  } | null>(null);
  const [policy, setPolicy] = useState<ImportConflictPolicy>('SKIP_DUPLICATES');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [editingEx, setEditingEx] = useState<Exercise | null>(null);
  const [bwInput, setBwInput] = useState<string>(
    state.settings.bodyweightKg !== null ? String(state.settings.bodyweightKg) : ''
  );

  const parseIsoEpoch = (iso: string): number | null => {
    if (!iso) return null;
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return null;
    return dateToEpochDay(new Date(Date.UTC(y, m - 1, d)));
  };

  const getFilteredWorkouts = () => {
    const s = parseIsoEpoch(exportStart);
    const e = parseIsoEpoch(exportEnd);
    return state.workouts.filter(
      (w) => (s === null || w.dateEpochDay >= s) && (e === null || w.dateEpochDay <= e)
    );
  };

  const stamp = formatEpochDayIso(todayEpochDay());

  const handleJsonBackup = () => {
    const payload = buildBackupPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `ironlog-backup-${stamp}.json`);
    onUpdateSettings({ lastBackupAtMillis: Date.now() });
    onToast('JSON backup saved (Android & iPhone compatible)');
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const payload = parseBackupJson(text);
      const preview = inspectBackup(payload, state);
      setPolicy('SKIP_DUPLICATES');
      setPendingRestore({ payload, preview });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to parse backup JSON');
    }
  };

  const handleCsvExport = () => {
    const ws = getFilteredWorkouts();
    const csv = exportWorkoutsCsv(ws, state.settings.dumbbellVolumeMode);
    triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `ironlog-export-${stamp}.csv`);
    onToast(`Exported ${ws.length} workouts to CSV`);
  };

  const handleXlsxExport = () => {
    const ws = getFilteredWorkouts();
    const bytes = exportWorkoutsXlsx(
      ws,
      state.exercises,
      state.personalRecords,
      state.settings.dumbbellVolumeMode
    );
    const buf = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buf).set(bytes);
    triggerDownload(
      new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `ironlog-workbook-${stamp}.xlsx`
    );
    onToast('Exported 4-sheet Excel workbook (.xlsx)');
  };

  const handlePdfExport = () => {
    const ws = getFilteredWorkouts();
    const sub =
      exportStart || exportEnd
        ? `Range: ${exportStart || 'Beginning'} → ${exportEnd || 'Present'}`
        : 'Complete Training Report';
    openPrintablePdfReport(
      'IronLog Workout Report',
      sub,
      ws,
      state.personalRecords,
      state.settings.dumbbellVolumeMode
    );
  };

  const handleJsonRangeExport = () => {
    const payload = buildBackupPayload(state, parseIsoEpoch(exportStart), parseIsoEpoch(exportEnd));
    triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `ironlog-data-${stamp}.json`
    );
    onToast('Exported JSON data');
  };

  const activeExercises = state.exercises
    .filter((e) => !e.isArchived)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-4 pb-8">
      <div className="pt-1">
        <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
          Preferences &amp; Data
        </div>
        <h1 className="text-2xl font-extrabold text-white">Settings</h1>
      </div>

      {/* iPhone Add to Home Screen tip */}
      <div className="rounded-2xl bg-sky-500/10 border border-sky-500/30 p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
          <Smartphone className="w-4 h-4" />
          Install on iPhone (Full-Screen Offline App)
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Open in <span className="font-semibold text-white">Safari</span> → tap the{' '}
          <Share className="w-3.5 h-3.5 inline text-sky-300 -mt-0.5" />{' '}
          <span className="font-semibold text-white">Share</span> button →{' '}
          <span className="font-semibold text-white">Add to Home Screen</span>. Works 100% offline with local IndexedDB storage.
        </p>
      </div>

      {/* Training Preferences */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
        <h2 className="text-sm font-bold text-white">Workout Preferences</h2>

        <div>
          <div className="text-xs font-medium text-slate-400 mb-1.5">Quick Stepper Increment</div>
          <div className="grid grid-cols-3 gap-2">
            {[1.25, 2.5, 5].map((inc) => (
              <button
                key={inc}
                onClick={() => onUpdateSettings({ weightIncrementKg: inc })}
                className={`py-2 rounded-xl text-xs font-bold tabular-nums border transition ${
                  state.settings.weightIncrementKg === inc
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                ±{inc} kg
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-400 mb-1.5">
            Single-Dumbbell Volume Calculation
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onUpdateSettings({ dumbbellVolumeMode: 'SINGLE_AS_ENTERED' })}
              className={`p-2.5 rounded-xl text-xs font-semibold border text-left ${
                state.settings.dumbbellVolumeMode === 'SINGLE_AS_ENTERED'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              As Entered (1×)
              <span className="block text-[10px] font-normal opacity-75">e.g. 17.5 × reps</span>
            </button>
            <button
              onClick={() => onUpdateSettings({ dumbbellVolumeMode: 'DOUBLE_PER_DUMBBELL' })}
              className={`p-2.5 rounded-xl text-xs font-semibold border text-left ${
                state.settings.dumbbellVolumeMode === 'DOUBLE_PER_DUMBBELL'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              Pair Total (2×)
              <span className="block text-[10px] font-normal opacity-75">e.g. 17.5 × 2 × reps</span>
            </button>
          </div>
        </div>

        {/* Bodyweight (BW) Setting */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-white">Bodyweight (BW)</div>
              <div className="text-[11px] text-slate-400">
                Added to volume only for full-BW bar/dip moves (Pull-ups, Chin-ups, Dips, Muscle-up); sets still show as BW
              </div>
            </div>
            {state.settings.bodyweightKg !== null && (
              <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-sky-500/15 text-sky-300 tabular-nums shrink-0">
                {state.settings.bodyweightKg} kg
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              value={bwInput}
              onChange={(e) => setBwInput(e.target.value)}
              placeholder="e.g. 79"
              className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-bold text-white tabular-nums focus:border-sky-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = parseFloat(bwInput.replace(',', '.'));
                if (!Number.isNaN(parsed) && parsed > 0) {
                  onUpdateSettings({ bodyweightKg: parsed });
                  onToast(`Bodyweight saved: ${parsed} kg`);
                } else {
                  onUpdateSettings({ bodyweightKg: null });
                  setBwInput('');
                  onToast('Bodyweight cleared');
                }
              }}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
            >
              Save
            </button>
            {state.settings.bodyweightKg !== null && (
              <button
                type="button"
                onClick={() => {
                  setBwInput('');
                  onUpdateSettings({ bodyweightKg: null });
                  onToast('Bodyweight cleared');
                }}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-rose-400 text-xs font-semibold"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Cardio Speed & Distance Units */}
        <div className="pt-2 border-t border-slate-800 space-y-2.5">
          <div>
            <div className="text-xs font-semibold text-white">Cardio Units</div>
            <div className="text-[11px] text-slate-400">
              Choose speed and distance display units for Cardio sessions
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400">Speed Unit</div>
            <div className="grid grid-cols-3 gap-2">
              {CARDIO_SPEED_UNITS.map((u) => {
                const active = (state.settings.cardioSpeedUnit ?? 'KMH') === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ cardioSpeedUnit: u.id });
                      onToast(`Speed unit: ${u.label}`);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {u.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400">Distance Unit</div>
            <div className="grid grid-cols-3 gap-2">
              {CARDIO_DISTANCE_UNITS.map((u) => {
                const active = (state.settings.cardioDistanceUnit ?? 'KM') === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ cardioDistanceUnit: u.id });
                      onToast(`Distance unit: ${u.label}`);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {u.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* App Theme Switcher Menu */}
        <div className="pt-2 border-t border-slate-800">
          <div className="text-xs font-semibold text-white mb-1">App Theme</div>
          <div className="text-[11px] text-slate-400 mb-2.5">
            Choose a color palette for the entire app
          </div>
          <div className="grid grid-cols-2 gap-2">
            {APP_THEMES.map((t) => {
              const currentTheme =
                state.settings.appTheme ??
                (state.settings.useAmoledBlack ? 'AMOLED' : 'MIDNIGHT');
              const selected = currentTheme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() =>
                    onUpdateSettings({
                      appTheme: t.id,
                      useAmoledBlack: t.id === 'AMOLED',
                    })
                  }
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition ${
                    selected
                      ? 'bg-sky-500/15 border-sky-400 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg border border-slate-600/60 flex items-center justify-center shrink-0"
                    style={{ backgroundColor: t.bg }}
                  >
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: t.accent }}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{t.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">{t.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Exercise Library Manager */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
            <Dumbbell className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-white">Exercise Library</div>
            <div className="text-xs text-slate-400">
              {activeExercises.length} exercises with 23 anatomical muscles
            </div>
          </div>
        </div>
        <button
          onClick={() => setLibraryOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
        >
          Manage
        </button>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white">Backup &amp; Restore</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Full JSON backup compatible between iPhone PWA and Android IronLog. Never silently overwrites workouts.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={handleJsonBackup}
            className="py-3 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Backup JSON
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-700"
          >
            <Upload className="w-4 h-4" /> Restore JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFilePick}
            className="hidden"
          />
        </div>
        {state.settings.lastBackupAtMillis && (
          <div className="text-[11px] text-slate-500">
            Last backup: {new Date(state.settings.lastBackupAtMillis).toLocaleString()}
          </div>
        )}
      </div>

      {/* Multi-format Export */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white">Export Workout Data</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Optional date range filter applies to all four formats below.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">From Date</label>
            <input
              type="date"
              value={exportStart}
              onChange={(e) => setExportStart(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">To Date</label>
            <input
              type="date"
              value={exportEnd}
              onChange={(e) => setExportEnd(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleCsvExport}
            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-sky-400" /> Export CSV
          </button>
          <button
            onClick={handleXlsxExport}
            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Excel (.xlsx)
          </button>
          <button
            onClick={handlePdfExport}
            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-rose-400" /> Print / PDF
          </button>
          <button
            onClick={handleJsonRangeExport}
            className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4 text-amber-400" /> Export JSON
          </button>
        </div>
      </div>

      {/* App Footer */}
      <div className="text-center text-[11px] text-slate-500 pt-2">
        IronLog PWA v1.6.1 · 100% Offline-First · Zero Cloud Tracking
      </div>

      {/* Restore Conflict Preview Modal */}
      {pendingRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Restore Backup Preview</h3>
              <button
                onClick={() => setPendingRestore(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs space-y-1 text-slate-300">
              <div>Schema Version: v{pendingRestore.preview.schemaVersion}</div>
              <div>
                Incoming: <b className="text-white">{pendingRestore.preview.workoutCount}</b> workouts,{' '}
                <b className="text-white">{pendingRestore.preview.exerciseCount}</b> exercises,{' '}
                <b className="text-white">{pendingRestore.preview.setCount}</b> sets
              </div>
              <div>
                Conflicts with local history:{' '}
                <b className="text-amber-400">{pendingRestore.preview.conflictingWorkoutCount}</b>
              </div>
            </div>

            <div className="space-y-2">
              {(
                [
                  ['SKIP_DUPLICATES', 'Keep existing & import only new (Safe)'],
                  ['UPDATE_MATCHING', 'Merge & update matching sessions'],
                  ['REPLACE_ALL', 'Replace entire local database'],
                ] as [ImportConflictPolicy, string][]
              ).map(([id, label]) => (
                <label
                  key={id}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${
                    policy === id
                      ? 'bg-sky-500/15 border-sky-400 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    checked={policy === id}
                    onChange={() => setPolicy(id)}
                    className="accent-sky-500"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setPendingRestore(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onRestoreBackup(pendingRestore.payload, policy);
                  setPendingRestore(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm"
              >
                Confirm Restore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Library Modal */}
      {libraryOpen && (
        <ExerciseLibraryModal
          exercises={activeExercises}
          editing={editingEx}
          onEdit={setEditingEx}
          onClose={() => {
            setLibraryOpen(false);
            setEditingEx(null);
          }}
          onCreate={onCreateExercise}
          onUpdate={onUpdateExercise}
          onArchive={onArchiveExercise}
        />
      )}
    </div>
  );
};

const ExerciseLibraryModal: React.FC<{
  exercises: Exercise[];
  editing: Exercise | null;
  onEdit: (ex: Exercise | null) => void;
  onClose: () => void;
  onCreate: Props['onCreateExercise'];
  onUpdate: Props['onUpdateExercise'];
  onArchive: Props['onArchiveExercise'];
}> = ({ exercises, editing, onEdit, onClose, onCreate, onUpdate, onArchive }) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [cat, setCat] = useState<WorkoutCategory>('PUSH');
  const [group, setGroup] = useState<MuscleGroup>('CHEST');
  const [equip, setEquip] = useState<EquipmentType>('MACHINE');
  const [load, setLoad] = useState<ExerciseLoadType>('STANDARD');
  const [primary, setPrimary] = useState<TargetMuscle[]>(['MID_CHEST']);
  const [secondary, setSecondary] = useState<TargetMuscle[]>([]);

  const startEdit = (ex: Exercise) => {
    setCreating(false);
    onEdit(ex);
    setName(ex.name);
    setCat(ex.category);
    setGroup(ex.muscleGroup);
    setEquip(ex.equipment);
    setLoad(ex.loadType);
    setPrimary([...ex.primaryMuscles]);
    setSecondary([...ex.secondaryMuscles]);
  };

  const startCreate = () => {
    onEdit(null);
    setCreating(true);
    setName('');
    setCat('PUSH');
    setGroup('CHEST');
    setEquip('MACHINE');
    setLoad('STANDARD');
    setPrimary(['MID_CHEST']);
    setSecondary([]);
  };

  const toggleM = (m: TargetMuscle, isP: boolean) => {
    if (isP) {
      setPrimary((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));
      setSecondary((s) => s.filter((x) => x !== m));
    } else {
      setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));
      setPrimary((p) => p.filter((x) => x !== m));
    }
  };

  const saveForm = () => {
    if (!name.trim()) return;
    if (editing) {
      onUpdate({
        ...editing,
        name: name.trim(),
        category: cat,
        muscleGroup: group,
        equipment: equip,
        loadType: load,
        primaryMuscles: primary.length ? primary : defaultMusclesForGroup(group),
        secondaryMuscles: secondary,
      });
      onEdit(null);
    } else {
      onCreate({
        name: name.trim(),
        category: cat,
        muscleGroup: group,
        equipment: equip,
        loadType: load,
        primaryMuscles: primary.length ? primary : defaultMusclesForGroup(group),
        secondaryMuscles: secondary,
      });
      setCreating(false);
    }
  };

  const inForm = creating || editing !== null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:items-center sm:justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800">
          <h3 className="text-base font-bold text-white">
            {editing ? `Edit ${editing.name}` : creating ? 'New Exercise' : 'Exercise Library'}
          </h3>
          <div className="flex items-center gap-2">
            {!inForm ? (
              <button
                onClick={startCreate}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-sky-500 text-slate-950"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            ) : (
              <button
                onClick={() => {
                  setCreating(false);
                  onEdit(null);
                }}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-200"
              >
                Back
              </button>
            )}
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {inForm ? (
          <div className="p-4 overflow-y-auto space-y-3 safe-bottom">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Exercise name"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value as WorkoutCategory)}
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_META[c].label}</option>
                ))}
              </select>
              <select
                value={group}
                onChange={(e) => setGroup(e.target.value as MuscleGroup)}
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {ALL_MUSCLE_GROUPS.map((g) => (
                  <option key={g} value={g}>{MUSCLE_GROUP_LABEL[g]}</option>
                ))}
              </select>
              <select
                value={equip}
                onChange={(e) => setEquip(e.target.value as EquipmentType)}
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {ALL_EQUIPMENT.map((eq) => (
                  <option key={eq} value={eq}>{EQUIPMENT_LABEL[eq]}</option>
                ))}
              </select>
              <select
                value={load}
                onChange={(e) => setLoad(e.target.value as ExerciseLoadType)}
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {ALL_LOAD_TYPES.map((lt) => (
                  <option key={lt} value={lt}>{LOAD_TYPE_META[lt].label}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs font-semibold text-sky-300 mb-1.5">Primary Muscles</div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_TARGET_MUSCLES.map((m) => (
                  <button
                    key={`ep-${m}`}
                    type="button"
                    onClick={() => toggleM(m, true)}
                    className={`px-2 py-1 rounded-lg text-[11px] border ${
                      primary.includes(m)
                        ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {TARGET_MUSCLE_META[m].short}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-amber-300 mb-1.5">Secondary Muscles</div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_TARGET_MUSCLES.map((m) => (
                  <button
                    key={`es-${m}`}
                    type="button"
                    onClick={() => toggleM(m, false)}
                    className={`px-2 py-1 rounded-lg text-[11px] border ${
                      secondary.includes(m)
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {TARGET_MUSCLE_META[m].short}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={saveForm}
              className="w-full py-3 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm"
            >
              {editing ? 'Save Exercise' : 'Create Exercise'}
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3 space-y-2 safe-bottom">
            {exercises.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">{ex.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {CATEGORY_META[ex.category].label} · {EQUIPMENT_LABEL[ex.equipment]}
                  </div>
                  <MuscleTagRow primary={ex.primaryMuscles} secondary={ex.secondaryMuscles} maxSecondary={3} />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => startEdit(ex)}
                    className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800"
                    aria-label="Edit exercise"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onArchive(ex.id)}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                    aria-label="Archive exercise"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
