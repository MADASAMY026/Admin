import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DomainHeadState,
  PortalId,
  TaskTag,
  TrackerConfig,
  TrackerState,
  TrackerTask,
} from '../types';
import {
  DOMAIN_HEAD_STORAGE_KEY,
  INITIAL_DOMAIN_HEAD_DEPARTMENTS,
} from '../data/domainHeadData';
import { genId } from '../utils/formatters';

const ACTIVE_PORTAL_KEY = 'adminPortalActiveView_v1';

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

/* =========================================================
 * ACTIVE PORTAL PERSISTENCE
 * ========================================================= */
export async function loadActivePortal(): Promise<PortalId> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_PORTAL_KEY);
    if (
      raw === 'domain-head' ||
      raw === 'student-affairs' ||
      raw === 'receptionist' ||
      raw === 'cashier' ||
      raw === 'pro-daily' ||
      raw === 'pro-scholarships' ||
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
 * DOMAIN HEAD STORAGE
 * ========================================================= */
export function createDefaultDomainHeadState(): DomainHeadState {
  return {
    activePage: 'overview',
    searchQuery: '',
    statusFilter: 'all',
    departments: deepClone(INITIAL_DOMAIN_HEAD_DEPARTMENTS),
  };
}

export async function loadDomainHeadState(): Promise<DomainHeadState> {
  try {
    const raw = await AsyncStorage.getItem(DOMAIN_HEAD_STORAGE_KEY);
    if (!raw) return createDefaultDomainHeadState();
    const parsed = JSON.parse(raw) as Partial<DomainHeadState>;
    if (
      !parsed ||
      !Array.isArray(parsed.departments) ||
      parsed.departments.length !== INITIAL_DOMAIN_HEAD_DEPARTMENTS.length
    ) {
      return createDefaultDomainHeadState();
    }
    return {
      activePage: typeof parsed.activePage === 'string' ? parsed.activePage : 'overview',
      searchQuery: '',
      statusFilter: 'all',
      departments: parsed.departments,
    };
  } catch {
    return createDefaultDomainHeadState();
  }
}

export async function saveDomainHeadState(state: DomainHeadState): Promise<void> {
  try {
    await AsyncStorage.setItem(
      DOMAIN_HEAD_STORAGE_KEY,
      JSON.stringify({
        activePage: state.activePage,
        departments: state.departments,
      }),
    );
  } catch {
    // ignore
  }
}

/* =========================================================
 * DEPARTMENT TRACKER STORAGE
 * ========================================================= */
function sanitizeTask(
  raw: Partial<TrackerTask>,
  fallbackTitle: string,
  defaultTag: TaskTag,
): TrackerTask {
  const completed = Boolean(raw.completed);
  const verified = Boolean(raw.verified);
  const tag: TaskTag =
    raw.tag === 'Default' || raw.tag === 'Added' || raw.tag === 'Custom'
      ? raw.tag
      : defaultTag;

  return {
    id: raw.id || genId('t'),
    title: String(raw.title || '').trim() || fallbackTitle,
    tag,
    completed,
    verified,
    createdAt: raw.createdAt || new Date().toISOString(),
    completedAt: completed ? raw.completedAt || new Date().toISOString() : null,
    verifiedAt: verified ? raw.verifiedAt || new Date().toISOString() : null,
  };
}

export function createDefaultTrackerState(config: TrackerConfig): TrackerState {
  const sections: Record<string, TrackerTask[]> = {};
  const now = new Date().toISOString();

  config.sections.forEach((def) => {
    sections[def.id] = def.defaults.map((title) => ({
      id: genId('t'),
      title,
      tag: 'Default',
      completed: false,
      verified: false,
      createdAt: now,
      completedAt: null,
      verifiedAt: null,
    }));
  });

  return {
    activeTab: 'active',
    completedFilter: 'all',
    completedSearch: '',
    sections,
  };
}

export async function loadTrackerState(config: TrackerConfig): Promise<TrackerState> {
  try {
    const raw = await AsyncStorage.getItem(config.storageKey);
    if (!raw) return createDefaultTrackerState(config);

    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    if (!parsed || !parsed.sections || typeof parsed.sections !== 'object') {
      return createDefaultTrackerState(config);
    }

    const sections: Record<string, TrackerTask[]> = {};
    config.sections.forEach((def) => {
      const arr = Array.isArray(parsed.sections?.[def.id])
        ? parsed.sections[def.id]
        : [];
      sections[def.id] = arr.map((t) =>
        sanitizeTask(t, def.presets[0] || 'Task', 'Default'),
      );
    });

    return {
      activeTab: parsed.activeTab === 'completed' ? 'completed' : 'active',
      completedFilter:
        typeof parsed.completedFilter === 'string' ? parsed.completedFilter : 'all',
      completedSearch:
        typeof parsed.completedSearch === 'string' ? parsed.completedSearch : '',
      sections,
    };
  } catch {
    return createDefaultTrackerState(config);
  }
}

export async function saveTrackerState(
  config: TrackerConfig,
  state: TrackerState,
): Promise<void> {
  try {
    await AsyncStorage.setItem(config.storageKey, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function resetTrackerStorage(config: TrackerConfig): Promise<TrackerState> {
  const fresh = createDefaultTrackerState(config);
  await saveTrackerState(config, fresh);
  return fresh;
}
