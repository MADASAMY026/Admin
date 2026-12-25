import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  Menu,
  Search,
  TrendingUp,
  User,
  X,
} from 'lucide-react-native';
import { ToastOptions, ToastState, UnifiedTask } from '../types';
import { TRACKER_CONFIGS } from '../data/trackersData';
import {
  loadDomainHeadState,
  loadUnifiedTasks,
  restoreVerificationSnapshot,
  saveDomainHeadState,
  subscribeUnifiedTasks,
  unverifyUnifiedTask,
  verifyAllInDepartment,
  verifyUnifiedTask,
} from '../services/storage';
import { formatFullTime } from '../utils/formatters';
import { exportTasksToExcel, exportTasksToPdf } from '../utils/exportReports';
import { useResponsive } from '../hooks/useResponsive';
import { CircularProgressRing } from '../components/CircularProgressRing';
import { SelectModal, SelectOption } from '../components/SelectModal';
import { ToastBanner } from '../components/ToastBanner';
import { DomainHeadAnalytics } from '../components/DomainHeadAnalytics';
import {
  DepartmentPerfSummary,
  DepartmentPerformanceGrid,
  PendingVerificationCenter,
  QuickActionsBar,
  TaskDetailsModal,
  VerificationHistoryModal,
} from '../components/DomainHeadOverviewWidgets';

interface DomainHeadScreenProps {
  onOpenPortalDrawer?: () => void;
}

type OverviewStatusFilter =
  | 'all'
  | 'not-completed'
  | 'pending-verification'
  | 'verified';
type DateRangeFilter = 'all' | 'today' | 'week' | 'month' | 'custom';

const OVERVIEW_STATUS_OPTIONS: SelectOption[] = [
  { label: 'All Status', value: 'all' },
  { label: 'Not Completed', value: 'not-completed' },
  { label: 'Pending Verification', value: 'pending-verification' },
  { label: 'Verified', value: 'verified' },
];

const DEPT_STATUS_OPTIONS: SelectOption[] = [
  { label: 'All Status', value: 'all' },
  { label: 'Pending Verification', value: 'pending-verification' },
  { label: 'Verified', value: 'verified' },
];

const DATE_FILTER_OPTIONS: SelectOption[] = [
  { label: 'All Dates', value: 'all' },
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'Custom Date Range', value: 'custom' },
];

function isWithinDateRange(
  task: UnifiedTask,
  range: DateRangeFilter,
  customStart: string,
  customEnd: string,
): boolean {
  if (range === 'all') return true;
  const refIso = task.verifiedAt || task.completedAt || task.createdAt;
  const d = new Date(refIso);
  if (Number.isNaN(d.getTime())) return true;

  const now = new Date();
  if (range === 'today') {
    return d.toDateString() === now.toDateString();
  }
  if (range === 'week') {
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    return d >= startOfWeek;
  }
  if (range === 'month') {
    return (
      d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    );
  }
  if (range === 'custom') {
    if (customStart) {
      const start = new Date(`${customStart}T00:00:00`);
      if (!Number.isNaN(start.getTime()) && d < start) return false;
    }
    if (customEnd) {
      const end = new Date(`${customEnd}T23:59:59`);
      if (!Number.isNaN(end.getTime()) && d > end) return false;
    }
    return true;
  }
  return true;
}

export const DomainHeadScreen: React.FC<DomainHeadScreenProps> = ({
  onOpenPortalDrawer,
}) => {
  const { isMobile, isTablet, isDesktop } = useResponsive();
  const [allTasks, setAllTasks] = useState<UnifiedTask[]>([]);
  const [activePage, setActivePage] = useState<string>('overview');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<OverviewStatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [deptDrawerOpen, setDeptDrawerOpen] = useState(false);
  const [deptPickerOpen, setDeptPickerOpen] = useState(false);
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [detailTask, setDetailTask] = useState<UnifiedTask | null>(null);

  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: '',
    dotColor: '#0a8754',
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pendingY, setPendingY] = useState<number>(0);
  const [deptGridY, setDeptGridY] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadUnifiedTasks(), loadDomainHeadState()]).then(
      ([tasks, prefs]) => {
        if (!mounted) return;
        setAllTasks(tasks);
        setActivePage(prefs.activePage);
        setLoading(false);
      },
    );

    const unsubscribe = subscribeUnifiedTasks((nextTasks) => {
      if (mounted) {
        setAllTasks(nextTasks);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string, options: ToastOptions = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({
      visible: true,
      message,
      dotColor: options.dotColor || '#0a8754',
      actionLabel: options.actionLabel,
      onAction: options.onAction,
      onUndo: options.onUndo,
    });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, options.duration || 4500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast((prev) => ({ ...prev, visible: false }));
  }, []);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    [],
  );

  const isOverview = activePage === 'overview';
  const currentDeptConfig = useMemo(
    () =>
      isOverview
        ? undefined
        : TRACKER_CONFIGS.find((c) => c.id === activePage),
    [isOverview, activePage],
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((t) => {
      if (deptFilter !== 'all' && t.departmentId !== deptFilter) return false;
      if (
        !isWithinDateRange(t, dateFilter, customStartDate, customEndDate)
      ) {
        return false;
      }
      if (statusFilter === 'not-completed' && t.completed) return false;
      if (
        statusFilter === 'pending-verification' &&
        (!t.completed || t.verified)
      ) {
        return false;
      }
      if (statusFilter === 'verified' && (!t.completed || !t.verified)) {
        return false;
      }
      if (q) {
        const match =
          t.title.toLowerCase().includes(q) ||
          t.staffName.toLowerCase().includes(q) ||
          t.departmentName.toLowerCase().includes(q) ||
          t.sectionTitle.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    allTasks,
    deptFilter,
    dateFilter,
    customStartDate,
    customEndDate,
    statusFilter,
    searchQuery,
  ]);

  // Overall KPI metrics connected directly to allTasks (or current department tasks)
  const kpiScopeTasks = useMemo(
    () =>
      isOverview
        ? filteredTasks
        : allTasks.filter((t) => t.departmentId === activePage),
    [isOverview, filteredTasks, allTasks, activePage],
  );

  const kpis = useMemo(() => {
    const total = kpiScopeTasks.length;
    const completed = kpiScopeTasks.filter((t) => t.completed).length;
    const verified = kpiScopeTasks.filter(
      (t) => t.completed && t.verified,
    ).length;
    const pending = kpiScopeTasks.filter(
      (t) => t.completed && !t.verified,
    ).length;
    const verPct =
      total > 0 ? Math.round((verified / total) * 100) : 0;
    const compPct =
      total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, verified, pending, verPct, compPct };
  }, [kpiScopeTasks]);

  const departmentSummaries = useMemo<DepartmentPerfSummary[]>(() => {
    const baseConfigs =
      deptFilter === 'all'
        ? TRACKER_CONFIGS
        : TRACKER_CONFIGS.filter((c) => c.id === deptFilter);

    return baseConfigs.map((cfg) => {
      const tasks = filteredTasks.filter((t) => t.departmentId === cfg.id);
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.completed).length;
      const verifiedTasks = tasks.filter(
        (t) => t.completed && t.verified,
      ).length;
      const pendingVerification = tasks.filter(
        (t) => t.completed && !t.verified,
      ).length;
      const compPct =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
      const verPct =
        totalTasks > 0 ? Math.round((verifiedTasks / totalTasks) * 100) : 0;

      return {
        id: cfg.id,
        name: cfg.name,
        staffName: cfg.staffMember || cfg.name,
        icon: cfg.icon,
        totalTasks,
        completedTasks,
        verifiedTasks,
        pendingVerification,
        compPct,
        verPct,
      };
    });
  }, [deptFilter, filteredTasks]);

  const pendingVerificationTasks = useMemo(
    () =>
      filteredTasks
        .filter((t) => t.completed && !t.verified)
        .sort((a, b) => {
          const ta = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const tb = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return tb - ta;
        }),
    [filteredTasks],
  );

  const verifiedHistoryTasks = useMemo(
    () =>
      allTasks
        .filter((t) => t.completed && t.verified)
        .sort((a, b) => {
          const ta = a.verifiedAt ? new Date(a.verifiedAt).getTime() : 0;
          const tb = b.verifiedAt ? new Date(b.verifiedAt).getTime() : 0;
          return tb - ta;
        }),
    [allTasks],
  );

  const deptDetailSubmittedTasks = useMemo(() => {
    if (isOverview) return [];
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((t) => {
      if (t.departmentId !== activePage || !t.completed) return false;
      if (statusFilter === 'pending-verification' && t.verified) return false;
      if (statusFilter === 'verified' && !t.verified) return false;
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.sectionTitle.toLowerCase().includes(q) ||
          t.staffName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [isOverview, allTasks, activePage, statusFilter, searchQuery]);

  const eligiblePendingInDept = useMemo(
    () =>
      new Set(
        deptDetailSubmittedTasks.filter((t) => !t.verified).map((t) => t.id),
      ),
    [deptDetailSubmittedTasks],
  );

  const selectPage = useCallback((pageId: string) => {
    setActivePage(pageId);
    setStatusFilter('all');
    void saveDomainHeadState({
      activePage: pageId,
      searchQuery: '',
      statusFilter: 'all',
    });
    setDeptDrawerOpen(false);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setDeptFilter('all');
    setStatusFilter('all');
    setDateFilter('all');
    setCustomStartDate('');
    setCustomEndDate('');
  }, []);

  const handleVerifyTask = useCallback(
    async (task: UnifiedTask) => {
      if (task.verified) return;
      const { updated } = await verifyUnifiedTask(task.id);
      if (!updated) return;

      showToast(`Verified "${task.title}"`, {
        dotColor: '#0a8754',
        onUndo: () => {
          void unverifyUnifiedTask(task.id);
        },
      });
    },
    [showToast],
  );

  const handleVerifyAllInDept = useCallback(
    async (deptId: string, deptName: string, eligibleIds: Set<string>) => {
      const verifiedIds = await verifyAllInDepartment(deptId, eligibleIds);
      if (verifiedIds.length === 0) return;

      showToast(
        `Verified ${verifiedIds.length} ${
          verifiedIds.length === 1 ? 'task' : 'tasks'
        } in ${deptName}`,
        {
          dotColor: '#0a8754',
          onUndo: () => {
            void restoreVerificationSnapshot(verifiedIds);
          },
        },
      );
    },
    [showToast],
  );

  const handleExportExcel = useCallback(async () => {
    try {
      await exportTasksToExcel(filteredTasks);
      showToast('Exported Excel (CSV) report', { dotColor: '#0a8754' });
    } catch {
      showToast('Could not export Excel report', { dotColor: '#ef4444' });
    }
  }, [filteredTasks, showToast]);

  const handleExportPdf = useCallback(async () => {
    try {
      await exportTasksToPdf(filteredTasks);
      showToast('Prepared PDF report', { dotColor: '#7b0323' });
    } catch {
      showToast('Could not export PDF report', { dotColor: '#ef4444' });
    }
  }, [filteredTasks, showToast]);

  const deptPickerOptions = useMemo<SelectOption[]>(
    () => [
      { label: 'All Departments', value: 'all' },
      ...TRACKER_CONFIGS.map((c) => ({ label: c.name, value: c.id })),
    ],
    [],
  );

  const totalPendingGlobal = useMemo(
    () => allTasks.filter((t) => t.completed && !t.verified).length,
    [allTasks],
  );

  if (loading) {
    return (
      <View className="flex-1 bg-canvas-head p-4 sm:p-6 gap-4">
        <View className="h-16 rounded-2xl bg-white border border-slate-200" />
        <View className="flex-row flex-wrap gap-3">
          {[1, 2, 3, 4].map((k) => (
            <View
              key={k}
              className="flex-1 min-w-[160px] h-28 rounded-2xl bg-white border border-slate-200"
            />
          ))}
        </View>
        <View className="h-64 rounded-2xl bg-white border border-slate-200" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas-head">
      {/* Top 3px Maroon Accent Bar */}
      <View className="h-[3px] w-full bg-maroon" />

      {/* Top Navigation Bar */}
      <View className="bg-white/95 border-b border-slate-200 px-4 sm:px-6">
        <View className="w-full max-w-[1280px] mx-auto h-16 flex-row items-center justify-between gap-2.5">
          <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
            {!isDesktop && onOpenPortalDrawer ? (
              <Pressable
                onPress={onOpenPortalDrawer}
                className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center active:bg-slate-100 shrink-0"
                accessibilityLabel="Open portal switcher"
              >
                <Menu size={19} color="#0f172a" />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => setDeptDrawerOpen(true)}
              className="px-3 h-10 rounded-xl border border-maroon-border bg-maroon-soft flex-row items-center gap-1.5 active:opacity-80 shrink-0"
              accessibilityLabel="Browse Domain Head departments"
            >
              <Text className="text-maroon text-xs font-bold">Departments</Text>
              <ChevronDown size={14} color="#7b0323" />
            </Pressable>

            <Pressable
              onPress={() => selectPage('overview')}
              className="active:opacity-75 shrink"
            >
              <Text
                numberOfLines={1}
                className="text-[16px] sm:text-[17px] font-extrabold text-slate-900 tracking-tight"
              >
                Domain Head
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-center gap-2 shrink-0">
            {/* Live Indicator */}
            {!isMobile ? (
              <View className="px-2.5 py-1 rounded-full bg-verified-soft border border-verified-border flex-row items-center gap-1.5">
                <View className="w-2 h-2 rounded-full bg-verified" />
                <Text className="text-[11px] font-bold text-verified">
                  Live
                </Text>
              </View>
            ) : null}

            {/* Notification Bell */}
            <Pressable
              onPress={() => {
                if (!isOverview) selectPage('overview');
                setTimeout(() => {
                  scrollRef.current?.scrollTo({
                    y: pendingY,
                    animated: true,
                  });
                }, 100);
              }}
              className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center relative active:bg-slate-100"
              accessibilityLabel="Pending verification notifications"
            >
              <Bell size={18} color="#334155" />
              {totalPendingGlobal > 0 ? (
                <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-maroon items-center justify-center">
                  <Text className="text-[10px] font-extrabold text-white">
                    {totalPendingGlobal}
                  </Text>
                </View>
              ) : null}
            </Pressable>

            {/* Profile Menu Button */}
            <Pressable
              onPress={() => setProfileMenuOpen(true)}
              className="w-10 h-10 rounded-full bg-maroon items-center justify-center active:opacity-85"
              accessibilityLabel="Domain Head profile menu"
            >
              <Text className="text-white text-xs font-extrabold">DH</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Main Scrollable Content */}
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 56 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 pt-5 gap-5">
          {/* 1. DASHBOARD HEADER */}
          <View className="gap-3">
            {!isOverview ? (
              <Pressable
                onPress={() => selectPage('overview')}
                className="self-start flex-row items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 active:bg-slate-50"
              >
                <ChevronLeft size={14} color="#7b0323" />
                <Text className="text-xs font-bold text-maroon">
                  Back to Overview
                </Text>
              </Pressable>
            ) : null}

            <View
              className={`gap-3 ${
                isDesktop
                  ? 'flex-row items-end justify-between'
                  : 'flex-col'
              }`}
            >
              <View className="flex-1 min-w-0 gap-1">
                <View className="flex-row items-center gap-2.5 flex-wrap">
                  <Text className="text-[22px] sm:text-[26px] font-extrabold text-slate-900 tracking-tight">
                    {isOverview
                      ? 'Domain Head Overview'
                      : currentDeptConfig?.name || 'Department'}
                  </Text>
                  <View className="px-2.5 py-1 rounded-full bg-white border border-slate-200 flex-row items-center gap-1.5">
                    <Calendar size={12} color="#7b0323" />
                    <Text className="text-[11px] font-bold text-slate-600">
                      {todayFormatted}
                    </Text>
                  </View>
                </View>
                <Text className="text-[13px] text-slate-500">
                  {isOverview
                    ? 'Monitor department performance, staff activities and task verification in one place.'
                    : `Review and verify completed tasks submitted by ${
                        currentDeptConfig?.staffMember || 'staff'
                      }.`}
                </Text>
              </View>

              {/* Global Search */}
              <View
                className={`flex-row items-center bg-white border border-slate-200 rounded-xl px-3 h-11 shadow-sm ${
                  isDesktop ? 'w-[300px]' : 'w-full'
                }`}
              >
                <Search size={16} color="#64748b" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search task, staff or department..."
                  placeholderTextColor="#94a3b8"
                  className="flex-1 ml-2 text-[13.5px] text-slate-900 outline-none"
                />
                {searchQuery.length > 0 ? (
                  <Pressable
                    onPress={() => setSearchQuery('')}
                    className="p-1 rounded-full bg-slate-100"
                    accessibilityLabel="Clear search"
                  >
                    <X size={12} color="#475569" />
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>

          {/* 2. 4 KPI STATISTICS CARDS */}
          <View className="flex-row flex-wrap gap-3">
            {/* Card 1: Total Verifications */}
            <View
              style={{
                width: isMobile ? '100%' : isTablet ? '48.5%' : '23.8%',
              }}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between shadow-sm"
            >
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Total Verifications
                </Text>
                <Text className="text-[26px] font-extrabold text-slate-900">
                  {kpis.total}
                </Text>
                <Text className="text-xs font-medium text-slate-500">
                  {isOverview
                    ? `Across ${TRACKER_CONFIGS.length} departments`
                    : 'Department tasks'}
                </Text>
              </View>
              <View className="w-11 h-11 rounded-xl bg-maroon-soft border border-maroon-border items-center justify-center">
                <ClipboardCheck size={22} color="#7b0323" />
              </View>
            </View>

            {/* Card 2: Verified */}
            <View
              style={{
                width: isMobile ? '100%' : isTablet ? '48.5%' : '23.8%',
              }}
              className="bg-white rounded-2xl border border-verified-border p-4 flex-row items-center justify-between shadow-sm"
            >
              <View className="gap-0.5 flex-1 pr-2">
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2 h-2 rounded-full bg-verified" />
                  <Text className="text-[11px] font-bold text-verified uppercase tracking-wider">
                    Verified
                  </Text>
                </View>
                <View className="flex-row items-baseline gap-1">
                  <Text className="text-[26px] font-extrabold text-slate-900">
                    {kpis.verified}
                  </Text>
                  <Text className="text-sm font-bold text-slate-400">
                    / {kpis.total}
                  </Text>
                </View>
                <Text className="text-xs font-medium text-slate-500">
                  {kpis.verPct}% verified
                </Text>
              </View>
              <CircularProgressRing pct={kpis.verPct} />
            </View>

            {/* Card 3: Not Verified */}
            <View
              style={{
                width: isMobile ? '100%' : isTablet ? '48.5%' : '23.8%',
              }}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between shadow-sm"
            >
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Not Verified
                </Text>
                <Text className="text-[26px] font-extrabold text-brandAmber">
                  {kpis.pending}
                </Text>
                <Text className="text-xs font-medium text-slate-500">
                  {kpis.pending === 0 ? 'All caught up' : 'Pending action'}
                </Text>
              </View>
              <View className="w-11 h-11 rounded-xl bg-brandAmber-soft border border-brandAmber-border items-center justify-center">
                <Clock size={22} color="#c26a0a" />
              </View>
            </View>

            {/* Card 4: Completion Rate */}
            <View
              style={{
                width: isMobile ? '100%' : isTablet ? '48.5%' : '23.8%',
              }}
              className="bg-white rounded-2xl border border-slate-200 p-4 justify-between shadow-sm gap-2"
            >
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Completion Rate
                  </Text>
                  <View className="flex-row items-baseline gap-1.5 mt-0.5">
                    <Text className="text-[26px] font-extrabold text-slate-900">
                      {kpis.compPct}%
                    </Text>
                    <Text className="text-xs font-bold text-slate-400">
                      ({kpis.completed}/{kpis.total})
                    </Text>
                  </View>
                </View>
                <View className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 items-center justify-center">
                  <TrendingUp size={19} color="#7b0323" />
                </View>
              </View>
              <View className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <View
                  style={{ width: `${kpis.compPct}%` }}
                  className="h-full rounded-full bg-maroon"
                />
              </View>
            </View>
          </View>

          {isOverview ? (
            <>
              {/* 3. ADVANCED FILTERS BAR */}
              <View className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm gap-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Filters
                  </Text>
                  {deptFilter !== 'all' ||
                  statusFilter !== 'all' ||
                  dateFilter !== 'all' ||
                  searchQuery.length > 0 ? (
                    <Pressable onPress={resetFilters}>
                      <Text className="text-xs font-bold text-maroon">
                        Reset All
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View
                  className={`gap-2.5 ${isMobile ? 'flex-col' : 'flex-row'}`}
                >
                  <Pressable
                    onPress={() => setDeptPickerOpen(true)}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-between"
                  >
                    <Text
                      numberOfLines={1}
                      className="text-xs font-semibold text-slate-700 flex-1"
                    >
                      {deptPickerOptions.find((o) => o.value === deptFilter)
                        ?.label || 'All Departments'}
                    </Text>
                    <ChevronDown size={14} color="#64748b" />
                  </Pressable>

                  <Pressable
                    onPress={() => setStatusPickerOpen(true)}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-between"
                  >
                    <Text
                      numberOfLines={1}
                      className="text-xs font-semibold text-slate-700 flex-1"
                    >
                      {OVERVIEW_STATUS_OPTIONS.find(
                        (o) => o.value === statusFilter,
                      )?.label || 'All Status'}
                    </Text>
                    <ChevronDown size={14} color="#64748b" />
                  </Pressable>

                  <Pressable
                    onPress={() => setDatePickerOpen(true)}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-between"
                  >
                    <Text
                      numberOfLines={1}
                      className="text-xs font-semibold text-slate-700 flex-1"
                    >
                      {DATE_FILTER_OPTIONS.find((o) => o.value === dateFilter)
                        ?.label || 'All Dates'}
                    </Text>
                    <ChevronDown size={14} color="#64748b" />
                  </Pressable>
                </View>

                {dateFilter === 'custom' ? (
                  <View
                    className={`gap-2.5 pt-1 ${
                      isMobile ? 'flex-col' : 'flex-row'
                    }`}
                  >
                    <View className="flex-1 gap-1">
                      <Text className="text-[11px] font-bold text-slate-500">
                        From (YYYY-MM-DD)
                      </Text>
                      <TextInput
                        value={customStartDate}
                        onChangeText={setCustomStartDate}
                        placeholder="2026-12-01"
                        placeholderTextColor="#94a3b8"
                        className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none"
                      />
                    </View>
                    <View className="flex-1 gap-1">
                      <Text className="text-[11px] font-bold text-slate-500">
                        To (YYYY-MM-DD)
                      </Text>
                      <TextInput
                        value={customEndDate}
                        onChangeText={setCustomEndDate}
                        placeholder="2026-12-31"
                        placeholderTextColor="#94a3b8"
                        className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none"
                      />
                    </View>
                  </View>
                ) : null}
              </View>

              {/* 4. QUICK ACTIONS */}
              <QuickActionsBar
                pendingCount={totalPendingGlobal}
                onReviewPending={() =>
                  scrollRef.current?.scrollTo({ y: pendingY, animated: true })
                }
                onViewAllDepartments={() =>
                  scrollRef.current?.scrollTo({ y: deptGridY, animated: true })
                }
                onOpenHistory={() => setHistoryModalOpen(true)}
                onExportExcel={() => void handleExportExcel()}
                onExportPdf={() => void handleExportPdf()}
              />

              {/* 5. PENDING VERIFICATION CENTER */}
              <View
                onLayout={(e) => setPendingY(e.nativeEvent.layout.y)}
              >
                <PendingVerificationCenter
                  pendingTasks={pendingVerificationTasks}
                  onVerifyTask={(t) => void handleVerifyTask(t)}
                  onViewTaskDetails={setDetailTask}
                  onOpenHistory={() => setHistoryModalOpen(true)}
                />
              </View>

              {/* 6. DEPARTMENT PERFORMANCE GRID */}
              <View
                onLayout={(e) => setDeptGridY(e.nativeEvent.layout.y)}
              >
                <DepartmentPerformanceGrid
                  departments={departmentSummaries}
                  onSelectDepartment={selectPage}
                />
              </View>

              {/* 7. ANALYTICS & RECENT ACTIVITY */}
              <DomainHeadAnalytics tasks={filteredTasks} />
            </>
          ) : currentDeptConfig ? (
            /* DEPARTMENT DETAIL VERIFICATION PAGE */
            <View className="gap-4">
              <View className="bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between gap-3 flex-wrap">
                <Pressable
                  onPress={() => setStatusPickerOpen(true)}
                  className="h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-2"
                >
                  <Text className="text-xs font-bold text-slate-700">
                    {DEPT_STATUS_OPTIONS.find((o) => o.value === statusFilter)
                      ?.label || 'All Status'}
                  </Text>
                  <ChevronDown size={14} color="#64748b" />
                </Pressable>

                {eligiblePendingInDept.size > 0 ? (
                  <Pressable
                    onPress={() =>
                      void handleVerifyAllInDept(
                        currentDeptConfig.id,
                        currentDeptConfig.name,
                        eligiblePendingInDept,
                      )
                    }
                    className="px-4 py-2.5 rounded-xl bg-verified flex-row items-center gap-1.5 active:opacity-85"
                  >
                    <CheckCheck size={15} color="#ffffff" />
                    <Text className="text-white text-xs font-bold">
                      Verify All ({eligiblePendingInDept.size})
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <View className="p-5 border-b border-slate-200">
                  <Text className="text-[17px] font-extrabold text-slate-900">
                    Task Completed List
                  </Text>
                  <Text className="text-xs text-slate-500 mt-0.5">
                    Completed tasks submitted by{' '}
                    {currentDeptConfig.staffMember || currentDeptConfig.name}
                  </Text>
                </View>

                {deptDetailSubmittedTasks.length === 0 ? (
                  <View className="p-8 items-center">
                    <ClipboardCheck size={24} color="#64748b" />
                    <Text className="text-sm font-bold text-slate-900 mt-2">
                      No submitted tasks found
                    </Text>
                    <Text className="text-xs text-slate-500 text-center mt-1">
                      Tasks marked Completed in {currentDeptConfig.name} appear
                      here for verification.
                    </Text>
                  </View>
                ) : (
                  deptDetailSubmittedTasks.map((task, idx) => (
                    <View
                      key={task.id}
                      className={`p-4 sm:p-5 ${
                        isMobile
                          ? 'flex-col gap-3'
                          : 'flex-row items-center justify-between gap-4'
                      } ${
                        idx < deptDetailSubmittedTasks.length - 1
                          ? 'border-b border-slate-100'
                          : ''
                      }`}
                    >
                      <View className="flex-1 min-w-0 gap-1.5">
                        <Text className="text-[14.5px] font-bold text-slate-900">
                          {task.title}
                        </Text>
                        <View className="flex-row items-center flex-wrap gap-2">
                          <View className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                            <Text className="text-[11px] font-semibold text-slate-600">
                              {task.sectionTitle}
                            </Text>
                          </View>
                          <View className="flex-row items-center gap-1">
                            <User size={12} color="#475569" />
                            <Text className="text-xs font-semibold text-slate-700">
                              {task.staffName}
                            </Text>
                          </View>
                          <Text className="text-[11.5px] text-slate-500">
                            Completed: {formatFullTime(task.completedAt)}
                          </Text>
                          {task.verified && task.verifiedAt ? (
                            <View className="px-2 py-0.5 rounded-md bg-verified-soft border border-verified-border">
                              <Text className="text-[11px] font-semibold text-verified">
                                Verified • {formatFullTime(task.verifiedAt)}
                              </Text>
                            </View>
                          ) : (
                            <View className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                              <Text className="text-[11px] font-semibold text-amber-700">
                                Completed – Pending Verification
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      {task.verified ? (
                        <View className="px-4 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 border bg-verified-soft border-verified-border">
                          <Check size={15} color="#0a8754" strokeWidth={2.6} />
                          <Text className="text-xs font-bold text-verified">
                            Verified
                          </Text>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => void handleVerifyTask(task)}
                          className="px-4 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 border bg-maroon border-maroon active:opacity-85"
                        >
                          <Check size={15} color="#ffffff" strokeWidth={2.6} />
                          <Text className="text-xs font-bold text-white">
                            Verify
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  ))
                )}
              </View>
            </View>
          ) : null}

          <Text className="text-center text-xs text-slate-400 mt-2">
            All verifications are automatically saved • Domain Head Verification
            Portal
          </Text>
        </View>
      </ScrollView>

      {/* Department Drawer Modal */}
      <Modal
        visible={deptDrawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDeptDrawerOpen(false)}
      >
        <View className="flex-1 flex-row">
          <SafeAreaView className="w-[300px] max-w-[85%] h-full bg-white shadow-2xl">
            <View className="px-4 py-4 border-b border-slate-200 flex-row items-center justify-between">
              <View className="flex-row items-center gap-2.5">
                <View className="w-9 h-9 rounded-xl bg-maroon items-center justify-center">
                  <Text className="text-white text-xs font-extrabold">DH</Text>
                </View>
                <View>
                  <Text className="text-[15px] font-extrabold text-slate-900">
                    Domain Head
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    Verification Portal
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setDeptDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <X size={16} color="#475569" />
              </Pressable>
            </View>

            <ScrollView className="flex-1 p-3">
              {[
                {
                  id: 'overview',
                  name: 'Overview',
                  ratio: `${
                    allTasks.filter((t) => t.completed && t.verified).length
                  }/${allTasks.filter((t) => t.completed).length}`,
                },
                ...TRACKER_CONFIGS.map((c) => {
                  const sub = allTasks.filter(
                    (t) => t.departmentId === c.id && t.completed,
                  );
                  const ver = sub.filter((t) => t.verified).length;
                  return {
                    id: c.id,
                    name: c.name,
                    ratio: `${ver}/${sub.length}`,
                  };
                }),
              ].map((item) => {
                const active = activePage === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => selectPage(item.id)}
                    className={`px-3 py-2.5 rounded-xl mb-1 flex-row items-center justify-between gap-2 ${
                      active
                        ? 'bg-maroon-soft border border-maroon-border'
                        : 'active:bg-slate-100'
                    }`}
                  >
                    <Text
                      numberOfLines={1}
                      className={`text-[13.5px] flex-1 ${
                        active
                          ? 'font-bold text-maroon'
                          : 'font-medium text-slate-700'
                      }`}
                    >
                      {item.name}
                    </Text>
                    <View
                      className={`px-2 py-0.5 rounded-full ${
                        active ? 'bg-maroon' : 'bg-slate-100'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-bold ${
                          active ? 'text-white' : 'text-slate-600'
                        }`}
                      >
                        {item.ratio}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </SafeAreaView>
          <Pressable
            onPress={() => setDeptDrawerOpen(false)}
            className="flex-1 bg-slate-900/45"
          />
        </View>
      </Modal>

      {/* Profile Menu Modal */}
      <Modal
        visible={profileMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileMenuOpen(false)}
      >
        <Pressable
          onPress={() => setProfileMenuOpen(false)}
          className="flex-1 bg-slate-900/40 items-center justify-center p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] bg-white rounded-3xl border border-slate-200 p-5 gap-4 shadow-2xl"
          >
            <View className="flex-row items-center gap-3">
              <View className="w-12 h-12 rounded-2xl bg-maroon items-center justify-center">
                <Text className="text-white text-sm font-extrabold">DH</Text>
              </View>
              <View className="flex-1">
                <Text className="text-base font-extrabold text-slate-900">
                  Domain Head
                </Text>
                <Text className="text-xs text-slate-500">
                  Administration &amp; Verification Portal
                </Text>
              </View>
            </View>

            <View className="p-3 rounded-2xl bg-slate-50 border border-slate-200 gap-1">
              <Text className="text-xs font-bold text-slate-700">
                Pending Verifications: {totalPendingGlobal}
              </Text>
              <Text className="text-xs text-slate-500">
                Total Verified: {verifiedHistoryTasks.length}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                setProfileMenuOpen(false);
                setHistoryModalOpen(true);
              }}
              className="py-2.5 px-4 rounded-xl bg-maroon-soft border border-maroon-border items-center"
            >
              <Text className="text-xs font-bold text-maroon">
                View Verification History
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setProfileMenuOpen(false)}
              className="py-2.5 px-4 rounded-xl bg-slate-100 items-center"
            >
              <Text className="text-xs font-bold text-slate-700">Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Pickers & Modals */}
      <SelectModal
        visible={deptPickerOpen}
        title="Filter by Department"
        options={deptPickerOptions}
        selectedValue={deptFilter}
        onSelect={setDeptFilter}
        onClose={() => setDeptPickerOpen(false)}
        accentColor="#7b0323"
      />

      <SelectModal
        visible={statusPickerOpen}
        title="Filter by Status"
        options={isOverview ? OVERVIEW_STATUS_OPTIONS : DEPT_STATUS_OPTIONS}
        selectedValue={statusFilter}
        onSelect={(val) => setStatusFilter(val as OverviewStatusFilter)}
        onClose={() => setStatusPickerOpen(false)}
        accentColor="#7b0323"
      />

      <SelectModal
        visible={datePickerOpen}
        title="Filter by Date"
        options={DATE_FILTER_OPTIONS}
        selectedValue={dateFilter}
        onSelect={(val) => setDateFilter(val as DateRangeFilter)}
        onClose={() => setDatePickerOpen(false)}
        accentColor="#7b0323"
      />

      <TaskDetailsModal
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onVerify={(t) => void handleVerifyTask(t)}
      />

      <VerificationHistoryModal
        visible={historyModalOpen}
        verifiedTasks={verifiedHistoryTasks}
        onClose={() => setHistoryModalOpen(false)}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} accentColor="#7b0323" />
    </View>
  );
};
