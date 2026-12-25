export type PortalId =
  | 'domain-head'
  | 'student-affairs'
  | 'receptionist'
  | 'cashier'
  | 'pro'
  | 'principals-pa'
  | 'stationery';

export type ViewportCategory = 'mobile' | 'tablet' | 'desktop';

/* =========================================================
 * DOMAIN HEAD PORTAL TYPES (head.html)
 * ========================================================= */
export type DomainHeadStatusFilter = 'all' | 'verified' | 'not-verified';

export type TaskVerificationState =
  | 'NOT_COMPLETED'
  | 'COMPLETED_PENDING_VERIFICATION'
  | 'VERIFIED';

export interface UnifiedTask {
  id: string;
  departmentId: Exclude<PortalId, 'domain-head'>;
  departmentName: string;
  staffName: string;
  sectionId: string;
  sectionTitle: string;
  title: string;
  tag: TaskTag;
  completed: boolean;
  verified: boolean;
  createdAt: string;
  completedAt: string | null;
  verifiedAt: string | null;
}

export interface DomainHeadState {
  activePage: string; // 'overview' or department id
  searchQuery: string;
  statusFilter: DomainHeadStatusFilter;
}

export interface DomainHeadStats {
  total: number;
  verified: number;
  notVerified: number;
  pct: number;
}

/* =========================================================
 * DEPARTMENT TRACKER TYPES (7 HTML Trackers)
 * ========================================================= */
export type TrackerTab = 'active' | 'completed';
export type TaskTag = 'Default' | 'Added' | 'Custom';
export type SectionIconKey =
  | 'graduation'
  | 'repeat'
  | 'calendar'
  | 'layers'
  | 'package'
  | 'globe'
  | 'file'
  | 'clock'
  | 'award'
  | 'clipboard';

export interface TrackerTask {
  id: string;
  departmentId?: Exclude<PortalId, 'domain-head'>;
  departmentName?: string;
  staffName?: string;
  sectionId?: string;
  sectionTitle?: string;
  title: string;
  tag: TaskTag;
  completed: boolean;
  verified: boolean;
  createdAt: string;
  completedAt: string | null;
  verifiedAt: string | null;
}

export interface TrackerSectionDef {
  id: string;
  badge: string; // e.g. '1.1', 'SR', or short label
  title: string;
  icon: SectionIconKey;
  defaults: string[];
  presets: string[];
}

export interface TrackerConfig {
  id: Exclude<PortalId, 'domain-head'>;
  name: string;
  shortName: string;
  subtitle: string;
  staffMember?: string;
  peakSeason?: string;
  storageKey: string;
  icon: SectionIconKey;
  showSectionCodeBadge: boolean;
  sections: TrackerSectionDef[];
}

export interface TrackerState {
  activeTab: TrackerTab;
  completedFilter: string;
  completedSearch: string;
  sections: Record<string, TrackerTask[]>;
}

export interface TrackerOverallStats {
  total: number;
  completed: number;
  notCompleted: number;
  pendingVerification: number;
  verified: number;
  bothDone: number;
  activeCount: number;
}

export interface TrackerSectionStats {
  total: number;
  done: number;
  awaiting: number;
  verified: number;
}

/* =========================================================
 * TOAST TYPES
 * ========================================================= */
export interface ToastOptions {
  dotColor?: string;
  actionLabel?: string;
  onAction?: () => void;
  onUndo?: () => void;
  duration?: number;
}

export interface ToastState {
  visible: boolean;
  message: string;
  dotColor: string;
  actionLabel?: string;
  onAction?: () => void;
  onUndo?: () => void;
}
