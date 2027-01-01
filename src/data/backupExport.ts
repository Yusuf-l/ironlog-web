import { defaultPrimaryFor, defaultSecondaryFor } from '../data/exerciseCatalog';
import {
  calculateBestSet1Rm,
  calculateEpley1Rm,
  calculateExerciseTotalReps,
  calculateExerciseVolume,
  calculateSetVolume,
  calculateWorkoutVolume,
  computeAllPersonalRecords,
  detectCardioType,
  dumbbellMultiplier,
  formatSetSummary,
  formatWeight,
  isTimedHoldExercise,
} from '../domain/engines';
import {
  CATEGORY_META,
  DropSetStage,
  DumbbellVolumeMode,
  EQUIPMENT_LABEL,
  Exercise,
  ExerciseSet,
  ImportConflictPolicy,
  IronLogState,
  LOAD_TYPE_META,
  MUSCLE_GROUP_LABEL,
  PR_TYPE_LABEL,
  PersonalRecord,
  UserSettings,
  Workout,
  WorkoutExercise,
  WorkoutPlan,
  formatEpochDay,
  formatEpochDayIso,
  normalizeExerciseName,
} from '../types/models';

export interface AndroidCompatibleBackupPayload {
  schemaVersion: number;
  appVersion: string;
  exportedAtIso: string;
  exercises: Exercise[];
  workouts: Omit<Workout, 'exercises'>[];
  workoutExercises: Omit<WorkoutExercise, 'sets'>[];
  exerciseSets: Omit<ExerciseSet, 'stages'>[];
  dropSetStages: DropSetStage[];
  personalRecords: PersonalRecord[];
  workoutPlans?: WorkoutPlan[];
  settings: UserSettings;
}

export interface BackupPreview {
  schemaVersion: number;
  exportedAtIso: string;
  exerciseCount: number;
  workoutCount: number;
  setCount: number;
  dropStageCount: number;
  existingWorkoutCount: number;
  conflictingWorkoutCount: number;
}

export function buildBackupPayload(
  state: IronLogState,
  startEpochDay: number | null = null,
  endEpochDay: number | null = null
): AndroidCompatibleBackupPayload {
  const workoutsFiltered = state.workouts.filter(
    (w) => (startEpochDay === null || w.dateEpochDay >= startEpochDay) && (endEpochDay === null || w.dateEpochDay <= endEpochDay)
  );
  const flatWorkouts: Omit<Workout, 'exercises'>[] = [];
  const flatWes: Omit<WorkoutExercise, 'sets'>[] = [];
  const flatSets: Omit<ExerciseSet, 'stages'>[] = [];
  const flatStages: DropSetStage[] = [];
  const wIds = new Set<number>();

  for (const w of workoutsFiltered) {
    wIds.add(w.id);
    const { exercises: wes, ...wHead } = w;
    flatWorkouts.push(wHead);
    for (const we of wes) {
      const { sets, ...weHead } = we;
      flatWes.push({ ...weHead, workoutId: w.id });
      for (const s of sets) {
        const { stages, ...sHead } = s;
        flatSets.push({ ...sHead, workoutExerciseId: we.id });
        for (const st of stages) flatStages.push({ ...st, setId: s.id });
      }
    }
  }

  return {
    schemaVersion: 2,
    appVersion: '1.5.0-pwa',
    exportedAtIso: new Date().toISOString(),
    exercises: state.exercises,
    workouts: flatWorkouts,
    workoutExercises: flatWes,
    exerciseSets: flatSets,
    dropSetStages: flatStages,
    personalRecords: state.personalRecords.filter((pr) => pr.workoutId === null || wIds.has(pr.workoutId)),
    workoutPlans: state.workoutPlans ?? [],
    settings: state.settings,
  };
}

export function parseBackupJson(raw: string): AndroidCompatibleBackupPayload {
  const parsed = JSON.parse(raw) as AndroidCompatibleBackupPayload;
  if (!parsed || typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion < 1 || parsed.schemaVersion > 2) {
    throw new Error('Unsupported or invalid IronLog backup file.');
  }
  if (!Array.isArray(parsed.exercises) || !Array.isArray(parsed.workouts)) {
    throw new Error('Backup is missing exercises or workouts arrays.');
  }
  return parsed;
}

function workoutSignature(w: { dateEpochDay: number; category: string; startedAtMillis: number }): string {
  return `${w.dateEpochDay}|${w.category}|${w.startedAtMillis}`;
}

export function inspectBackup(payload: AndroidCompatibleBackupPayload, current: IronLogState): BackupPreview {
  const existingSigs = new Set(current.workouts.map(workoutSignature));
  const conflicts = payload.workouts.filter((w) => existingSigs.has(workoutSignature(w))).length;
  return {
    schemaVersion: payload.schemaVersion,
    exportedAtIso: payload.exportedAtIso ?? '',
    exerciseCount: payload.exercises.length,
    workoutCount: payload.workouts.length,
    setCount: payload.exerciseSets?.length ?? 0,
    dropStageCount: payload.dropSetStages?.length ?? 0,
    existingWorkoutCount: current.workouts.length,
    conflictingWorkoutCount: conflicts,
  };
}

export function applyBackupRestore(
  payload: AndroidCompatibleBackupPayload,
  current: IronLogState,
  policy: ImportConflictPolicy
): { nextState: IronLogState; summary: string } {
  let idCounter = Math.max(current.nextId, 1000);
  const alloc = () => idCounter++;

  const exercises: Exercise[] = policy === 'REPLACE_ALL' ? [] : [...current.exercises];
  const exByKey = new Map<string, Exercise>(exercises.map((e) => [`${normalizeExerciseName(e.name)}|${e.category}`, e]));
  const exIdMap = new Map<number, number>();
  let exImported = 0;

  for (const inc of payload.exercises) {
    const key = `${normalizeExerciseName(inc.name)}|${inc.category}`;
    const existing = exByKey.get(key);
    const prim = inc.primaryMuscles?.length ? inc.primaryMuscles : defaultPrimaryFor(inc.name, inc.muscleGroup);
    const sec = inc.secondaryMuscles?.length ? inc.secondaryMuscles : defaultSecondaryFor(inc.name);

    if (!existing) {
      const created: Exercise = {
        ...inc,
        id: alloc(),
        normalizedName: normalizeExerciseName(inc.name),
        primaryMuscles: prim,
        secondaryMuscles: sec,
      };
      exercises.push(created);
      exByKey.set(key, created);
      exIdMap.set(inc.id, created.id);
      exImported++;
    } else {
      exIdMap.set(inc.id, existing.id);
      if (policy === 'UPDATE_MATCHING') {
        const idx = exercises.findIndex((e) => e.id === existing.id);
        if (idx >= 0) {
          exercises[idx] = {
            ...existing,
            muscleGroup: inc.muscleGroup,
            equipment: inc.equipment,
            loadType: inc.loadType,
            primaryMuscles: prim,
            secondaryMuscles: sec,
            notes: inc.notes || existing.notes,
            updatedAt: Date.now(),
          };
        }
      }
    }
  }

  let workouts: Workout[] = policy === 'REPLACE_ALL' ? [] : [...current.workouts];
  const existingBySig = new Map<string, Workout>(workouts.map((w) => [workoutSignature(w), w]));

  const weByW = new Map<number, Omit<WorkoutExercise, 'sets'>[]>();
  for (const we of payload.workoutExercises ?? []) {
    const arr = weByW.get(we.workoutId) ?? [];
    arr.push(we);
    weByW.set(we.workoutId, arr);
  }
  const setsByWe = new Map<number, Omit<ExerciseSet, 'stages'>[]>();
  for (const s of payload.exerciseSets ?? []) {
    const arr = setsByWe.get(s.workoutExerciseId) ?? [];
    arr.push(s);
    setsByWe.set(s.workoutExerciseId, arr);
  }
  const stagesBySet = new Map<number, DropSetStage[]>();
  for (const st of payload.dropSetStages ?? []) {
    const arr = stagesBySet.get(st.setId) ?? [];
    arr.push(st);
    stagesBySet.set(st.setId, arr);
  }

  let imported = 0;
  let skipped = 0;
  let updated = 0;

  for (const incW of payload.workouts) {
    const sig = workoutSignature(incW);
    const match = existingBySig.get(sig);
    if (match) {
      if (policy === 'SKIP_DUPLICATES') {
        skipped++;
        continue;
      }
      if (policy === 'UPDATE_MATCHING') {
        workouts = workouts.filter((w) => w.id !== match.id);
        updated++;
      }
    } else {
      imported++;
    }

    const newWId = alloc();
    const incWes = (weByW.get(incW.id) ?? []).sort((a, b) => a.orderIndex - b.orderIndex);
    const rebuiltWes: WorkoutExercise[] = incWes.map((we) => {
      const newWeId = alloc();
      const incSets = (setsByWe.get(we.id) ?? []).sort((a, b) => a.setNumber - b.setNumber);
      const rebuiltSets: ExerciseSet[] = incSets.map((s) => {
        const newSId = alloc();
        const incStages = (stagesBySet.get(s.id) ?? []).sort((a, b) => a.stageOrder - b.stageOrder);
        return {
          ...s,
          id: newSId,
          workoutExerciseId: newWeId,
          stages: incStages.map((st) => ({ ...st, id: alloc(), setId: newSId })),
        };
      });
      const prim = we.primaryMusclesSnapshot?.length
        ? we.primaryMusclesSnapshot
        : defaultPrimaryFor(we.exerciseNameSnapshot, we.muscleGroupSnapshot);
      const sec = we.secondaryMusclesSnapshot?.length
        ? we.secondaryMusclesSnapshot
        : defaultSecondaryFor(we.exerciseNameSnapshot);
      return {
        ...we,
        id: newWeId,
        workoutId: newWId,
        exerciseId: we.exerciseId !== null ? exIdMap.get(we.exerciseId) ?? null : null,
        primaryMusclesSnapshot: prim,
        secondaryMusclesSnapshot: sec,
        sets: rebuiltSets,
      };
    });

    workouts.push({ ...incW, id: newWId, exercises: rebuiltWes });
  }

  const nextSettings =
    policy === 'REPLACE_ALL' && payload.settings
      ? { ...current.settings, ...payload.settings, id: 1, isSeedInitialized: true }
      : current.settings;

  const nextPlans: WorkoutPlan[] =
    policy === 'REPLACE_ALL'
      ? (payload.workoutPlans ?? []).map((p) => ({
          ...p,
          id: alloc(),
          exerciseIds: p.exerciseIds.map((eid) => exIdMap.get(eid) ?? eid),
        }))
      : [
          ...(current.workoutPlans ?? []),
          ...(payload.workoutPlans ?? [])
            .filter(
              (p) =>
                !(current.workoutPlans ?? []).some(
                  (ep) => ep.name.trim().toLowerCase() === p.name.trim().toLowerCase()
                )
            )
            .map((p) => ({
              ...p,
              id: alloc(),
              exerciseIds: p.exerciseIds.map((eid) => exIdMap.get(eid) ?? eid),
            })),
        ];

  const prs = computeAllPersonalRecords(workouts, nextSettings.dumbbellVolumeMode);
  return {
    nextState: {
      exercises,
      workouts,
      personalRecords: prs,
      workoutPlans: nextPlans,
      settings: nextSettings,
      nextId: idCounter,
    },
    summary: `Restore complete: ${imported} imported, ${updated} updated, ${skipped} skipped (${exImported} new exercises).`,
  };
}

// ==================== CSV EXPORTER ====================
function escCsv(val: string): string {
  return /[,"\n\r]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
}

export function exportWorkoutsCsv(workouts: Workout[], mode: DumbbellVolumeMode): string {
  const rows: string[][] = [
    [
      'Date',
      'Category',
      'Status',
      'Exercise',
      'Muscle Group',
      'Equipment',
      'Load Type',
      'Set #',
      'Set Type',
      'Stage #',
      'Weight (kg)',
      'Additional Weight (kg)',
      'Reps',
      'Approximate',
      'Volume (kg)',
      'Estimated 1RM (kg)',
      'Exercise Notes',
      'Set Notes',
      'Workout Notes',
    ],
  ];

  const sorted = [...workouts].sort((a, b) => a.dateEpochDay - b.dateEpochDay);
  for (const w of sorted) {
    const dateStr = formatEpochDayIso(w.dateEpochDay);
    const cat = CATEGORY_META[w.category].label;
    for (const we of w.exercises) {
      const lt = we.loadTypeSnapshot;
      if (we.hasNoPerformanceRecord || we.sets.length === 0) {
        rows.push([
          dateStr,
          cat,
          w.status,
          we.exerciseNameSnapshot,
          MUSCLE_GROUP_LABEL[we.muscleGroupSnapshot],
          EQUIPMENT_LABEL[we.equipmentSnapshot],
          LOAD_TYPE_META[lt].label,
          '',
          'No Record',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          we.notes,
          '',
          w.notes,
        ]);
        continue;
      }
      for (const s of we.sets) {
        if (s.setType === 'DROP_SET' && s.stages.length > 0) {
          const mult = dumbbellMultiplier(lt, mode);
          for (const st of [...s.stages].sort((a, b) => a.stageOrder - b.stageOrder)) {
            const vol = st.weightKg && st.reps ? formatWeight(st.weightKg * mult * st.reps) : '';
            const e1 = calculateEpley1Rm(st.weightKg, st.reps);
            rows.push([
              dateStr,
              cat,
              w.status,
              we.exerciseNameSnapshot,
              MUSCLE_GROUP_LABEL[we.muscleGroupSnapshot],
              EQUIPMENT_LABEL[we.equipmentSnapshot],
              LOAD_TYPE_META[lt].label,
              String(s.setNumber),
              'Drop Set',
              String(st.stageOrder),
              st.weightKg !== null ? formatWeight(st.weightKg) : '',
              '',
              st.reps !== null ? String(st.reps) : '',
              st.isApproximate ? 'Yes' : 'No',
              vol,
              e1 !== null ? formatWeight(e1) : '',
              we.notes,
              s.notes,
              w.notes,
            ]);
          }
        } else {
          const vol = calculateSetVolume(s, lt, mode).weightedVolumeKg;
          const e1 = calculateBestSet1Rm(s, lt);
          rows.push([
            dateStr,
            cat,
            w.status,
            we.exerciseNameSnapshot,
            MUSCLE_GROUP_LABEL[we.muscleGroupSnapshot],
            EQUIPMENT_LABEL[we.equipmentSnapshot],
            LOAD_TYPE_META[lt].label,
            String(s.setNumber),
            s.setType,
            '1',
            s.weightKg !== null ? formatWeight(s.weightKg) : '',
            s.additionalWeightKg !== null ? formatWeight(s.additionalWeightKg) : '',
            s.reps !== null ? String(s.reps) : '',
            s.isApproximate ? 'Yes' : 'No',
            vol !== null ? formatWeight(vol) : '',
            e1 !== null ? formatWeight(e1) : '',
            we.notes,
            s.notes,
            w.notes,
          ]);
        }
      }
    }
  }
  return '\uFEFF' + rows.map((r) => r.map(escCsv).join(',')).join('\r\n');
}

// ==================== PURE-TS 4-SHEET OOXML (.XLSX) EXPORTER ====================
// Zero external dependencies; creates a standard Store-ZIP OOXML workbook compatible with Excel, Numbers & Sheets.
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createStoredZip(files: { name: string; content: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const data = enc.encode(f.content);
    const crc = crc32(data);

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true); // stored
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    localParts.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centralParts.push(ch);

    offset += lh.length + data.length;
  }

  const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of [...localParts, ...centralParts, eocd]) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function colRef(idx: number): string {
  let n = idx;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

type Cell = string | number | null;
function sheetXml(rows: Cell[][]): string {
  let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
  rows.forEach((cols, rIdx) => {
    const r = rIdx + 1;
    xml += `<row r="${r}">`;
    cols.forEach((cell, cIdx) => {
      if (cell === null || cell === '') return;
      const ref = `${colRef(cIdx)}${r}`;
      if (typeof cell === 'number' && Number.isFinite(cell)) {
        xml += `<c r="${ref}"><v>${Math.round(cell * 100) / 100}</v></c>`;
      } else {
        const sAttr = rIdx === 0 ? ' s="1"' : '';
        xml += `<c r="${ref}" t="inlineStr"${sAttr}><is><t>${escXml(String(cell))}</t></is></c>`;
      }
    });
    xml += '</row>';
  });
  return xml + '</sheetData></worksheet>';
}

export function exportWorkoutsXlsx(
  workouts: Workout[],
  exercises: Exercise[],
  prs: PersonalRecord[],
  mode: DumbbellVolumeMode
): Uint8Array {
  const s1: Cell[][] = [['Date', 'Category', 'Status', 'Exercises', 'Total Sets', 'Total Volume (kg)', 'Notes']];
  for (const w of [...workouts].sort((a, b) => b.dateEpochDay - a.dateEpochDay)) {
    s1.push([
      formatEpochDayIso(w.dateEpochDay),
      CATEGORY_META[w.category].label,
      w.status,
      w.exercises.length,
      w.exercises.reduce((a, we) => a + we.sets.length, 0),
      calculateWorkoutVolume(w, mode),
      w.notes,
    ]);
  }

  const s2: Cell[][] = [['Date', 'Category', 'Exercise', 'Set #', 'Summary', 'Volume (kg)', 'Notes']];
  for (const w of [...workouts].sort((a, b) => a.dateEpochDay - b.dateEpochDay)) {
    const dt = formatEpochDayIso(w.dateEpochDay);
    for (const we of w.exercises) {
      if (we.hasNoPerformanceRecord || we.sets.length === 0) {
        s2.push([dt, CATEGORY_META[w.category].label, we.exerciseNameSnapshot, null, 'No Record', null, we.notes]);
      } else {
        for (const s of we.sets) {
          const vol = calculateSetVolume(s, we.loadTypeSnapshot, mode).weightedVolumeKg;
          s2.push([
            dt,
            CATEGORY_META[w.category].label,
            we.exerciseNameSnapshot,
            s.setNumber,
            formatSetSummary(
              s,
              we.loadTypeSnapshot,
              isTimedHoldExercise(we.exerciseNameSnapshot),
              detectCardioType(we.exerciseNameSnapshot, w.category)
            ),
            vol,
            s.notes || we.notes,
          ]);
        }
      }
    }
  }

  const s3: Cell[][] = [['Exercise', 'Record Type', 'Value', 'Date Achieved']];
  for (const pr of prs) {
    s3.push([pr.exerciseNameSnapshot, PR_TYPE_LABEL[pr.recordType], pr.value, formatEpochDayIso(pr.achievedDateEpochDay)]);
  }

  const s4: Cell[][] = [['Exercise', 'Category', 'Sessions', 'Total Reps', 'Cumulative Volume (kg)']];
  for (const ex of exercises) {
    const apps = workouts.flatMap((w) =>
      w.exercises.filter((we) => we.exerciseId === ex.id || normalizeExerciseName(we.exerciseNameSnapshot) === ex.normalizedName)
    );
    if (apps.length === 0) continue;
    const totalReps = apps.reduce((a, we) => a + (calculateExerciseTotalReps(we) ?? 0), 0);
    const totalVol = apps.reduce((a, we) => a + (calculateExerciseVolume(we, mode) ?? 0), 0);
    s4.push([ex.name, CATEGORY_META[ex.category].label, apps.length, totalReps || null, totalVol || null]);
  }

  const names = ['Workout History', 'Exercise Records', 'Personal Records', 'Progress Statistics'];
  const sheets = [s1, s2, s3, s4];
  const files = [
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        names.map((n, i) => `<sheet name="${escXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
        '</sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>',
    },
    ...sheets.map((rows, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, content: sheetXml(rows) })),
  ];
  return createStoredZip(files);
}

// ==================== PRINTABLE PDF REPORT (iOS Share / Print to PDF) ====================
export function openPrintablePdfReport(
  title: string,
  subtitle: string,
  workouts: Workout[],
  prs: PersonalRecord[],
  mode: DumbbellVolumeMode
): void {
  const totalVol = workouts.reduce((a, w) => a + calculateWorkoutVolume(w, mode), 0);
  const totalSets = workouts.reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0);
  const sessionsHtml = [...workouts]
    .sort((a, b) => b.dateEpochDay - a.dateEpochDay)
    .map((w) => {
      const vol = calculateWorkoutVolume(w, mode);
      const exHtml = w.exercises
        .map((we) => {
          const s =
            we.hasNoPerformanceRecord || we.sets.length === 0
              ? we.notes || 'No record'
              : we.sets
                  .map((set) =>
                    formatSetSummary(
                      set,
                      we.loadTypeSnapshot,
                      isTimedHoldExercise(we.exerciseNameSnapshot),
                      detectCardioType(we.exerciseNameSnapshot, w.category)
                    )
                  )
                  .join(', ');
          return `<li><b>${escXml(we.exerciseNameSnapshot)}</b>: ${escXml(s)}</li>`;
        })
        .join('');
      return `<div class="session"><h3>${formatEpochDay(w.dateEpochDay)} — ${CATEGORY_META[w.category].label} (${formatWeight(vol)} kg)</h3><ul>${exHtml}</ul></div>`;
    })
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escXml(title)}</title>
  <style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:28px;color:#0f172a}
  h1{margin:0 0 4px} .sub{color:#475569;margin-bottom:16px} .kpi{display:flex;gap:16px;background:#f1f5f9;padding:12px 16px;border-radius:10px;margin-bottom:20px}
  .session{border-bottom:1px solid #e2e8f0;padding:10px 0} h3{margin:0 0 6px;font-size:15px} ul{margin:0;padding-left:18px;font-size:13px}</style></head>
  <body><h1>${escXml(title)}</h1><div class="sub">${escXml(subtitle)}</div>
  <div class="kpi"><div><b>Workouts:</b> ${workouts.length}</div><div><b>Total Sets:</b> ${totalSets}</div><div><b>Volume:</b> ${formatWeight(totalVol)} kg</div><div><b>PRs:</b> ${prs.length}</div></div>
  ${sessionsHtml || '<p>No workouts in this date range.</p>'}
  <script>window.onload=()=>window.print()</script></body></html>`;

  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
