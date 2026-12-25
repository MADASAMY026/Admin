import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DomainHeadState,
  PortalId,
  TaskTag,
  TaskVerificationState,
  TrackerConfig,
  TrackerState,
  TrackerTask,
  UnifiedTask,
} from '../types';
import { TRACKER_CONFIGS } from '../data/trackersData';
import { genId } from '../utils/formatters';

const ACTIVE_PORTAL_KEY = 'adminPortalActiveView_v1';
const UNIFIED_TASKS_KEY = 'adminPortalUnifiedTasks_v1';
const DOMAIN_HEAD_PREFS_KEY = 'domainHeadUiPrefs_v1';

type TasksListener = (tasks: UnifiedTask[]) => void;

const listeners = new Set<TasksListener>();
let memoryTasks: UnifiedTask[] | null = null;
let storageEventBound = false;

function notifyListeners(tasks: UnifiedTask[]): void {
  listeners.forEach((cb) => {
    try {
      cb(tasks);
    } catch {
      // ignore subscriber errors
    }
  });
}

function bindWebStorageListener(): void {
  if (storageEventBound) return;
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    storageEventBound = true;
    window.addEventListener('storage', (event: StorageEvent) => {
      if (event.key === UNIFIED_TASKS_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as UnifiedTask[];
          if (Array.isArray(parsed)) {
            memoryTasks = parsed;
            notifyListeners(parsed);
          }
        } catch {
          // ignore malformed storage event
        }
      }
    });
  }
}

export function subscribeUnifiedTasks(listener: TasksListener): () => void {
  bindWebStorageListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTaskVerificationState(
  task: Pick<UnifiedTask, 'completed' | 'verified'>,
): TaskVerificationState {
  if (!task.completed) return 'NOT_COMPLETED';
  if (!task.verified) return 'COMPLETED_PENDING_VERIFICATION';
  return 'VERIFIED';
}

/* =========================================================
 * ACTIVE PORTAL PERSISTENCE
 * ========================================================= */
export async function loadActivePortal(): Promise<PortalId> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_PORTAL_KEY);
    if (raw === 'pro-daily' || raw === 'pro-scholarships') {
      return 'pro';
    }
    if (
      raw === 'domain-head' ||
      raw === 'student-affairs' ||
      raw === 'receptionist' ||
      raw === 'cashier' ||
      raw === 'pro' ||
      raw === 'principals-pa' ||
      raw === 'stationery'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'domain-head';
}

export async function saveActivePortal(portalId: PortalId): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVE_PORTAL_KEY, portalId);
  } catch {
    // ignore
  }
}

/* =========================================================
 * UNIFIED TASK STORE & LEGACY MIGRATION
 * ========================================================= */
function buildDefaultUnifiedTasks(): UnifiedTask[] {
  const now = new Date().toISOString();
  const tasks: UnifiedTask[] = [];

  TRACKER_CONFIGS.forEach((cfg) => {
    cfg.sections.forEach((sec) => {
      sec.defaults.forEach((title) => {
        tasks.push({
          id: genId('task'),
          departmentId: cfg.id,
          departmentName: cfg.name,
          staffName: cfg.staffMember || cfg.name,
          sectionId: sec.id,
          sectionTitle: sec.title,
          title,
          tag: 'Default',
          completed: false,
          verified: false,
          createdAt: now,
          completedAt: null,
          verifiedAt: null,
        });
      });
    });
  });

  return tasks;
}

const LEGACY_PRO_SECTION_MAP: Record<string, string> = {
  daily: 'daily_ops',
  monthly: 'monthly_seasonal',
  portal: 'admissions_portals',
  scholarship_cases: 'scholarships_reimbursements',
  peak_workload: 'monthly_seasonal',
};

async function migrateFromLegacyTrackers(): Promise<UnifiedTask[]> {
  const tasks = buildDefaultUnifiedTasks();
  const indexByDeptAndTitle = new Map<string, number>();

  tasks.forEach((t, idx) => {
    indexByDeptAndTitle.set(
      `${t.departmentId}::${t.sectionId}::${t.title.trim().toLowerCase()}`,
      idx,
    );
  });

  const mergeTrackerJson = (
    cfg: TrackerConfig,
    rawJson: string | null,
    sectionMapper?: Record<string, string>,
  ) => {
    if (!rawJson) return;
    try {
      const parsed = JSON.parse(rawJson) as {
        sections?: Record<string, Partial<TrackerTask>[]>;
      };
      if (!parsed?.sections || typeof parsed.sections !== 'object') return;

      Object.entries(parsed.sections).forEach(([rawSecId, arr]) => {
        if (!Array.isArray(arr)) return;
        const targetSecId = sectionMapper?.[rawSecId] || rawSecId;
        const secDef = cfg.sections.find((s) => s.id === targetSecId);
        if (!secDef) return;

        arr.forEach((rawTask) => {
          const title = String(rawTask.title || '').trim();
          if (!title) return;
          const completed = Boolean(rawTask.completed);
          const verified = completed && Boolean(rawTask.verified);
          const tag: TaskTag =
            rawTask.tag === 'Default' ||
            rawTask.tag === 'Added' ||
            rawTask.tag === 'Custom'
              ? rawTask.tag
              : 'Added';

          const key = `${cfg.id}::${secDef.id}::${title.toLowerCase()}`;
          const existingIdx = indexByDeptAndTitle.get(key);
          if (existingIdx !== undefined) {
            tasks[existingIdx] = {
              ...tasks[existingIdx],
              id: rawTask.id || tasks[existingIdx].id,
              completed,
              verified,
              completedAt: completed
                ? rawTask.completedAt || new Date().toISOString()
                : null,
              verifiedAt: verified
                ? rawTask.verifiedAt || new Date().toISOString()
                : null,
            };
          } else {
            indexByDeptAndTitle.set(key, tasks.length);
            tasks.push({
              id: rawTask.id || genId('task'),
              departmentId: cfg.id,
              departmentName: cfg.name,
              staffName: cfg.staffMember || cfg.name,
              sectionId: secDef.id,
              sectionTitle: secDef.title,
              title,
              tag,
              completed,
              verified,
              createdAt: rawTask.createdAt || new Date().toISOString(),
              completedAt: completed
                ? rawTask.completedAt || new Date().toISOString()
                : null,
              verifiedAt: verified
                ? rawTask.verifiedAt || new Date().toISOString()
                : null,
            });
          }
        });
      });
    } catch {
      // ignore malformed legacy entry
    }
  };

  for (const cfg of TRACKER_CONFIGS) {
    try {
      const raw = await AsyncStorage.getItem(cfg.storageKey);
      mergeTrackerJson(cfg, raw);
      if (cfg.id === 'pro') {
        const [dailyRaw, scholRaw] = await Promise.all([
          AsyncStorage.getItem('publicRelationsOfficerTracker_v2'),
          AsyncStorage.getItem('proScholarshipsTracker_v1'),
        ]);
        mergeTrackerJson(cfg, dailyRaw, LEGACY_PRO_SECTION_MAP);
        mergeTrackerJson(cfg, scholRaw, LEGACY_PRO_SECTION_MAP);
      }
    } catch {
      // ignore per-key errors
    }
  }

  return tasks;
}

async function persistUnifiedTasks(tasks: UnifiedTask[]): Promise<void> {
  memoryTasks = tasks;
  notifyListeners(tasks);
  try {
    await AsyncStorage.setItem(UNIFIED_TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // ignore storage errors
  }
}

export async function loadUnifiedTasks(): Promise<UnifiedTask[]> {
  bindWebStorageListener();
  if (memoryTasks) return memoryTasks;

  try {
    const raw = await AsyncStorage.getItem(UNIFIED_TASKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UnifiedTask[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const staffByDept = new Map(
          TRACKER_CONFIGS.map((c) => [c.id, c.staffMember || c.name]),
        );
        let changed = false;
        const normalized = parsed.map((t) => {
          const expectedStaff = staffByDept.get(t.departmentId);
          if (expectedStaff && t.staffName !== expectedStaff) {
            changed = true;
            return { ...t, staffName: expectedStaff };
          }
          return t;
        });
        memoryTasks = normalized;
        if (changed) {
          void AsyncStorage.setItem(
            UNIFIED_TASKS_KEY,
            JSON.stringify(normalized),
          );
        }
        return normalized;
      }
    }
  } catch {
    // fallback to migration/defaults
  }

  const migrated = await migrateFromLegacyTrackers();
  await persistUnifiedTasks(migrated);
  return migrated;
}

export async function setUnifiedTaskCompleted(
  taskId: string,
  completed: boolean,
): Promise<UnifiedTask | null> {
  const tasks = await loadUnifiedTasks();
  let updatedTask: UnifiedTask | null = null;
  const now = new Date().toISOString();

  const next = tasks.map((t) => {
    if (t.id !== taskId) return t;
    updatedTask = {
      ...t,
      completed,
      completedAt: completed ? t.completedAt || now : null,
      // If staff reverts to Not Completed, clear verification
      verified: completed ? t.verified : false,
      verifiedAt: completed ? t.verifiedAt : null,
    };
    return updatedTask;
  });

  if (updatedTask) {
    await persistUnifiedTasks(next);
  }
  return updatedTask;
}

export async function verifyUnifiedTask(
  taskId: string,
): Promise<{ updated: boolean; task: UnifiedTask | null }> {
  const tasks = await loadUnifiedTasks();
  const target = tasks.find((t) => t.id === taskId) || null;

  // Prevent verifying uncompleted tasks or duplicate verification submissions
  if (!target || !target.completed || target.verified) {
    return { updated: false, task: target };
  }

  const now = new Date().toISOString();
  let updatedTask: UnifiedTask | null = null;
  const next = tasks.map((t) => {
    if (t.id !== taskId) return t;
    updatedTask = {
      ...t,
      verified: true,
      verifiedAt: now,
    };
    return updatedTask;
  });

  await persistUnifiedTasks(next);
  return { updated: true, task: updatedTask };
}

export async function unverifyUnifiedTask(
  taskId: string,
): Promise<UnifiedTask | null> {
  const tasks = await loadUnifiedTasks();
  let updatedTask: UnifiedTask | null = null;

  const next = tasks.map((t) => {
    if (t.id !== taskId) return t;
    updatedTask = {
      ...t,
      verified: false,
      verifiedAt: null,
    };
    return updatedTask;
  });

  if (updatedTask) {
    await persistUnifiedTasks(next);
  }
  return updatedTask;
}

export async function verifyAllInDepartment(
  departmentId: string,
  eligibleTaskIds?: Set<string>,
): Promise<string[]> {
  const tasks = await loadUnifiedTasks();
  const now = new Date().toISOString();
  const verifiedIds: string[] = [];

  const next = tasks.map((t) => {
    if (
      t.departmentId === departmentId &&
      t.completed &&
      !t.verified &&
      (!eligibleTaskIds || eligibleTaskIds.has(t.id))
    ) {
      verifiedIds.push(t.id);
      return {
        ...t,
        verified: true,
        verifiedAt: now,
      };
    }
    return t;
  });

  if (verifiedIds.length > 0) {
    await persistUnifiedTasks(next);
  }
  return verifiedIds;
}

export async function restoreVerificationSnapshot(
  taskIds: string[],
): Promise<void> {
  if (taskIds.length === 0) return;
  const idSet = new Set(taskIds);
  const tasks = await loadUnifiedTasks();
  const next = tasks.map((t) =>
    idSet.has(t.id) ? { ...t, verified: false, verifiedAt: null } : t,
  );
  await persistUnifiedTasks(next);
}

export async function addUnifiedTask(
  config: TrackerConfig,
  sectionId: string,
  title: string,
  isCustom: boolean,
): Promise<UnifiedTask> {
  const tasks = await loadUnifiedTasks();
  const sec = config.sections.find((s) => s.id === sectionId);
  const newTask: UnifiedTask = {
    id: genId('task'),
    departmentId: config.id,
    departmentName: config.name,
    staffName: config.staffMember || config.name,
    sectionId,
    sectionTitle: sec?.title || sectionId,
    title: title.trim(),
    tag: isCustom ? 'Custom' : 'Added',
    completed: false,
    verified: false,
    createdAt: new Date().toISOString(),
    completedAt: null,
    verifiedAt: null,
  };

  await persistUnifiedTasks([...tasks, newTask]);
  return newTask;
}

export async function removeUnifiedTask(
  taskId: string,
): Promise<{ removed: UnifiedTask | null; index: number }> {
  const tasks = await loadUnifiedTasks();
  const idx = tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return { removed: null, index: -1 };
  const removed = tasks[idx];
  const next = tasks.filter((t) => t.id !== taskId);
  await persistUnifiedTasks(next);
  return { removed, index: idx };
}

export async function restoreUnifiedTask(
  task: UnifiedTask,
  index: number,
): Promise<void> {
  const tasks = await loadUnifiedTasks();
  if (tasks.some((t) => t.id === task.id)) return;
  const next = [...tasks];
  next.splice(Math.min(Math.max(0, index), next.length), 0, task);
  await persistUnifiedTasks(next);
}

export async function renameUnifiedTask(
  taskId: string,
  nextTitle: string,
): Promise<void> {
  const trimmed = nextTitle.trim();
  if (!trimmed) return;
  const tasks = await loadUnifiedTasks();
  const next = tasks.map((t) =>
    t.id === taskId ? { ...t, title: trimmed } : t,
  );
  await persistUnifiedTasks(next);
}

/* =========================================================
 * UI PREFERENCES (NAVIGATION / FILTERS ONLY)
 * ========================================================= */
export function createDefaultDomainHeadState(): DomainHeadState {
  return {
    activePage: 'overview',
    searchQuery: '',
    statusFilter: 'all',
  };
}

export async function loadDomainHeadState(): Promise<DomainHeadState> {
  try {
    const raw = await AsyncStorage.getItem(DOMAIN_HEAD_PREFS_KEY);
    if (!raw) return createDefaultDomainHeadState();
    const parsed = JSON.parse(raw) as Partial<DomainHeadState>;
    const activePage =
      parsed.activePage === 'pro-daily' ||
      parsed.activePage === 'pro-scholarships'
        ? 'pro'
        : typeof parsed.activePage === 'string'
          ? parsed.activePage
          : 'overview';
    return {
      activePage,
      searchQuery: '',
      statusFilter: 'all',
    };
  } catch {
    return createDefaultDomainHeadState();
  }
}

export async function saveDomainHeadState(state: DomainHeadState): Promise<void> {
  try {
    await AsyncStorage.setItem(
      DOMAIN_HEAD_PREFS_KEY,
      JSON.stringify({ activePage: state.activePage }),
    );
  } catch {
    // ignore
  }
}

export function createDefaultTrackerState(config: TrackerConfig): TrackerState {
  const sections: Record<string, TrackerTask[]> = {};
  config.sections.forEach((s) => {
    sections[s.id] = [];
  });
  return {
    activeTab: 'active',
    completedFilter: 'all',
    completedSearch: '',
    sections,
  };
}

export async function loadTrackerUiPrefs(
  config: TrackerConfig,
): Promise<Pick<TrackerState, 'activeTab' | 'completedFilter' | 'completedSearch'>> {
  try {
    const raw = await AsyncStorage.getItem(`${config.storageKey}_uiPrefs`);
    if (!raw) {
      return { activeTab: 'active', completedFilter: 'all', completedSearch: '' };
    }
    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    return {
      activeTab: parsed.activeTab === 'completed' ? 'completed' : 'active',
      completedFilter:
        typeof parsed.completedFilter === 'string'
          ? parsed.completedFilter
          : 'all',
      completedSearch:
        typeof parsed.completedSearch === 'string' ? parsed.completedSearch : '',
    };
  } catch {
    return { activeTab: 'active', completedFilter: 'all', completedSearch: '' };
  }
}

export async function saveTrackerUiPrefs(
  config: TrackerConfig,
  prefs: Pick<TrackerState, 'activeTab' | 'completedFilter' | 'completedSearch'>,
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${config.storageKey}_uiPrefs`,
      JSON.stringify(prefs),
    );
  } catch {
    // ignore
  }
}
