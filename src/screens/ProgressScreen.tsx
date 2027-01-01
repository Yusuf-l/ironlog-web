import React, { useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import { BodyAnatomyMap } from '../components/BodyAnatomyMap';
import { BarChartCard, LineChartCard } from '../components/Charts';
import {
  calculateWorkoutVolume,
  computeExerciseProgressCharts,
  computeWeeklyMuscleAnatomy,
  formatWeight,
  isTimedHoldExercise,
  mondayBoundsFor,
} from '../domain/engines';
import {
  AnatomyPeriodMode,
  IronLogState,
  PR_TYPE_LABEL,
  TimeRangeFilter,
  formatEpochDayShort,
  todayEpochDay,
} from '../types/models';

type ProgressTab = 'ANATOMY' | 'CHARTS' | 'PRS' | 'WEEKLY';

interface Props {
  state: IronLogState;
  initialTab?: ProgressTab;
}

const TIME_RANGES: TimeRangeFilter[] = ['1M', '3M', '6M', '1Y', 'ALL'];

export const ProgressScreen: React.FC<Props> = ({ state, initialTab = 'ANATOMY' }) => {
  const [tab, setTab] = useState<ProgressTab>(initialTab);
  const [periodMode, setPeriodMode] = useState<AnatomyPeriodMode>('WEEK');
  const [weekOffset, setWeekOffset] = useState(0);
  const [range, setRange] = useState<TimeRangeFilter>('ALL');

  const activeExercises = useMemo(
    () => state.exercises.filter((e) => !e.isArchived).sort((a, b) => a.name.localeCompare(b.name)),
    [state.exercises]
  );

  const [selectedExId, setSelectedExId] = useState<number>(() => activeExercises[0]?.id ?? 0);
  const selectedExercise =
    activeExercises.find((e) => e.id === selectedExId) ?? activeExercises[0] ?? null;

  const today = todayEpochDay();
  const anatomy = useMemo(
    () => computeWeeklyMuscleAnatomy(state.workouts, today, weekOffset, periodMode),
    [state.workouts, today, weekOffset, periodMode]
  );

  const charts = useMemo(() => {
    if (!selectedExercise) return null;
    return computeExerciseProgressCharts(
      selectedExercise.id,
      selectedExercise.name,
      state.workouts,
      range,
      state.settings.dumbbellVolumeMode,
      state.settings.bodyweightKg
    );
  }, [selectedExercise, state.workouts, range, state.settings.dumbbellVolumeMode, state.settings.bodyweightKg]);

  const weeklyStats = useMemo(() => {
    const completed = state.workouts.filter((w) => w.status === 'COMPLETED');
    const weeks: { label: string; count: number; volume: number }[] = [];
    for (let offset = -7; offset <= 0; offset++) {
      const [s, e] = mondayBoundsFor(today, offset);
      const ws = completed.filter((w) => w.dateEpochDay >= s && w.dateEpochDay <= e);
      weeks.push({
        label: formatEpochDayShort(s),
        count: ws.length,
        volume: ws.reduce(
          (sum, w) =>
            sum +
            calculateWorkoutVolume(
              w,
              state.settings.dumbbellVolumeMode,
              state.settings.bodyweightKg
            ),
          0
        ),
      });
    }
    return weeks;
  }, [state.workouts, state.settings.dumbbellVolumeMode, state.settings.bodyweightKg, today]);

  const tabs: { id: ProgressTab; label: string }[] = [
    { id: 'ANATOMY', label: 'Anatomy' },
    { id: 'CHARTS', label: 'Charts' },
    { id: 'PRS', label: 'PRs' },
    { id: 'WEEKLY', label: 'Weekly' },
  ];

  return (
    <div className="space-y-4 pb-6">
      <div className="pt-1">
        <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
          Analytics
        </div>
        <h1 className="text-2xl font-extrabold text-white">Progress</h1>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-4 rounded-2xl bg-slate-900 border border-slate-800 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              tab === t.id
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'ANATOMY' && (
        <BodyAnatomyMap
          summary={anatomy}
          periodMode={periodMode}
          onPeriodModeChange={setPeriodMode}
          weekOffset={weekOffset}
          onWeekOffsetChange={setWeekOffset}
        />
      )}

      {tab === 'CHARTS' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Exercise
              </label>
              <select
                value={selectedExercise?.id ?? ''}
                onChange={(e) => setSelectedExId(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm font-semibold text-white"
              >
                {activeExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-1.5">
              {TIME_RANGES.map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition ${
                    range === r
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-950 border border-slate-800 text-slate-400'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {charts && (
            <>
              <LineChartCard
                title="Top Weight Progression"
                unit="kg"
                points={charts.weightPoints}
                accent="#38BDF8"
              />
              <LineChartCard
                title="Estimated 1RM (Epley)"
                unit="kg"
                points={charts.oneRmPoints}
                accent="#F59E0B"
              />
              <LineChartCard
                title="Session Volume"
                unit="kg"
                points={charts.volumePoints}
                accent="#34D399"
              />
              <LineChartCard
                title="Total Reps per Session"
                unit="reps"
                points={charts.repsPoints}
                accent="#A78BFA"
              />
            </>
          )}
        </div>
      )}

      {tab === 'PRS' && (
        <div className="space-y-2.5">
          {state.personalRecords.length === 0 ? (
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
              <Award className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <div className="text-sm font-semibold text-white">No Personal Records yet</div>
              <div className="text-xs text-slate-400 mt-1">
                IronLog automatically tracks Max Weight, Max Reps, Max Set Volume, and Estimated 1RM.
              </div>
            </div>
          ) : (
            state.personalRecords.map((pr) => (
              <div
                key={pr.id}
                className="rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {pr.exerciseNameSnapshot}
                  </div>
                  <div className="text-xs text-slate-400">
                    {PR_TYPE_LABEL[pr.recordType]} · {formatEpochDayShort(pr.achievedDateEpochDay)}
                  </div>
                </div>
                <div className="text-base font-extrabold text-amber-400 tabular-nums shrink-0">
                  {pr.recordType === 'MAX_REPS'
                    ? isTimedHoldExercise(pr.exerciseNameSnapshot)
                      ? `${Math.round(pr.value)}s`
                      : `${Math.round(pr.value)} reps`
                    : `${formatWeight(pr.value)} kg`}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'WEEKLY' && (
        <div className="space-y-3">
          <BarChartCard
            title="Workouts per Week"
            subtitle="Last 8 Monday-to-Sunday weeks"
            unit="workouts"
            bars={weeklyStats.map((w) => ({ label: w.label, value: w.count }))}
            accent="#38BDF8"
          />
          <BarChartCard
            title="Weekly Training Volume"
            subtitle="Total weight × reps lifted per week"
            unit="kg"
            bars={weeklyStats.map((w) => ({ label: w.label, value: w.volume }))}
            accent="#34D399"
          />
        </div>
      )}
    </div>
  );
};
