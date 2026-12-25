import React, { useEffect, useState } from 'react';
import { BarChart3, Clock, Dumbbell, Home, Settings } from 'lucide-react';
import { PrCelebrationModal } from './components/MuscleBadges';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { WorkoutScreen } from './screens/WorkoutScreen';
import { useIronLogStore } from './store/useIronLogStore';
import { WorkoutCategory } from './types/models';

type NavTab = 'HOME' | 'WORKOUT' | 'HISTORY' | 'PROGRESS' | 'SETTINGS';

export default function App() {
  const store = useIronLogStore();
  const [tab, setTab] = useState<NavTab>('HOME');
  const [activeWorkoutId, setActiveWorkoutId] = useState<number | null>(null);
  const [showWorkoutLauncher, setShowWorkoutLauncher] = useState(false);

  const activeTheme =
    store.state.settings.appTheme ??
    (store.state.settings.useAmoledBlack ? 'AMOLED' : 'MIDNIGHT');

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
  }, [activeTheme]);

  const bgClass = activeTheme === 'AMOLED' ? 'bg-black' : 'bg-[#0B0E14]';
  const hasInProgress = store.state.workouts.some((w) => w.status === 'IN_PROGRESS');

  const handleStartFromHome = (cat: WorkoutCategory, prefill: boolean) => {
    const id = store.startWorkout(cat, prefill);
    setActiveWorkoutId(id);
    setShowWorkoutLauncher(false);
    setTab('WORKOUT');
  };

  const handleEditWorkout = (workoutId: number) => {
    setActiveWorkoutId(workoutId);
    setShowWorkoutLauncher(false);
    setTab('WORKOUT');
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; dot?: boolean }[] = [
    { id: 'HOME', label: 'Home', icon: <Home className="w-5 h-5" /> },
    {
      id: 'WORKOUT',
      label: 'Workout',
      icon: <Dumbbell className="w-5 h-5" />,
      dot: hasInProgress,
    },
    { id: 'HISTORY', label: 'History', icon: <Clock className="w-5 h-5" /> },
    { id: 'PROGRESS', label: 'Progress', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'SETTINGS', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  return (
    <div className={`app-shell-bg min-h-screen w-full overflow-x-hidden ${bgClass} text-slate-100 flex flex-col`}>
      {/* Main scrollable content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 safe-top pb-24">
        {!store.loaded ? (
          <div className="flex items-center justify-center h-[70vh] text-sm text-slate-400">
            Loading IronLog...
          </div>
        ) : (
          <>
            {tab === 'HOME' && (
              <HomeScreen
                state={store.state}
                activeWorkoutId={activeWorkoutId}
                onStartWorkout={handleStartFromHome}
                onResumeWorkout={(id) => {
                  setActiveWorkoutId(id);
                  setShowWorkoutLauncher(false);
                  setTab('WORKOUT');
                }}
                onOpenProgressAnatomy={() => setTab('PROGRESS')}
                onOpenHistory={() => setTab('HISTORY')}
              />
            )}

            {tab === 'WORKOUT' && (
              <WorkoutScreen
                state={store.state}
                activeWorkoutId={activeWorkoutId}
                showLauncher={showWorkoutLauncher}
                onSetShowLauncher={setShowWorkoutLauncher}
                onSelectActiveWorkout={setActiveWorkoutId}
                onStartWorkout={store.startWorkout}
                onStartWorkoutFromPlan={store.startWorkoutFromPlan}
                onCreateWorkoutPlan={store.createWorkoutPlan}
                onUpdateWorkoutPlan={store.updateWorkoutPlan}
                onDeleteWorkoutPlan={store.deleteWorkoutPlan}
                onDeleteWorkout={store.deleteWorkout}
                findPreviousExerciseRecord={store.findPreviousExerciseRecord}
                onAddExercise={store.addExerciseToWorkout}
                onCreateExercise={store.createExercise}
                onAddQuickSet={store.addQuickSet}
                onDuplicateSet={store.duplicateSet}
                onUpdateNormalSet={store.updateNormalSet}
                onSaveDropSetStages={store.saveDropSetStages}
                onDeleteSet={store.deleteSet}
                onReorderSet={store.reorderSet}
                onUpdateExerciseMeta={store.updateWorkoutExerciseMeta}
                onRemoveExercise={store.removeExerciseFromWorkout}
                onMoveExercise={store.moveExerciseInWorkout}
                onUpdateWorkoutNotes={store.updateWorkoutNotes}
                onFinishWorkout={store.finishWorkout}
              />
            )}

            {tab === 'HISTORY' && (
              <HistoryScreen
                state={store.state}
                onEditWorkout={handleEditWorkout}
                onDeleteWorkout={store.deleteWorkout}
              />
            )}

            {tab === 'PROGRESS' && <ProgressScreen state={store.state} />}

            {tab === 'SETTINGS' && (
              <SettingsScreen
                state={store.state}
                onUpdateSettings={store.updateSettings}
                onRestoreBackup={store.restoreFromBackup}
                onCreateExercise={store.createExercise}
                onUpdateExercise={store.updateExercise}
                onArchiveExercise={store.archiveExercise}
                onToast={store.showToast}
              />
            )}
          </>
        )}
      </main>

      {/* Toast notification */}
      {store.toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-full bg-slate-800/95 border border-slate-700 text-xs font-semibold text-white shadow-xl backdrop-blur-md whitespace-nowrap">
          {store.toast}
        </div>
      )}

      {/* Bottom 5-tab Navigation Bar */}
      <nav
        className={`app-nav-bg fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/90 backdrop-blur-lg ${
          activeTheme === 'AMOLED' ? 'bg-black/92' : 'bg-[#0E131D]/92'
        } safe-bottom`}
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 px-2 pt-2">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition ${
                  active ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  {item.icon}
                  {item.dot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
                  )}
                </div>
                <span className="text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* PR Celebration Modal */}
      <PrCelebrationModal alerts={store.prAlerts} onClose={store.dismissPrAlerts} />
    </div>
  );
}
