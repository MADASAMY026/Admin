import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Menu,
  Search,
  X,
} from 'lucide-react-native';
import {
  DomainHeadDepartment,
  DomainHeadState,
  DomainHeadStats,
  DomainHeadStatusFilter,
  DomainHeadTask,
  ToastOptions,
  ToastState,
} from '../types';
import {
  createDefaultDomainHeadState,
  loadDomainHeadState,
  saveDomainHeadState,
} from '../services/storage';
import { formatNowTime } from '../utils/formatters';
import { useResponsive } from '../hooks/useResponsive';
import { CircularProgressRing } from '../components/CircularProgressRing';
import { SelectModal, SelectOption } from '../components/SelectModal';
import { ToastBanner } from '../components/ToastBanner';

interface DomainHeadScreenProps {
  onOpenPortalDrawer?: () => void;
}

const STATUS_OPTIONS: SelectOption[] = [
  { label: 'All status', value: 'all' },
  { label: 'Verified', value: 'verified' },
  { label: 'Not Verified', value: 'not-verified' },
];

function getTotalsForTasks(tasks: DomainHeadTask[]): DomainHeadStats {
  const total = tasks.length;
  const verified = tasks.filter((t) => t.verified).length;
  const notVerified = total - verified;
  const pct = total > 0 ? Math.round((verified / total) * 100) : 0;
  return { total, verified, notVerified, pct };
}

export const DomainHeadScreen: React.FC<DomainHeadScreenProps> = ({
  onOpenPortalDrawer,
}) => {
  const { isMobile, isDesktop } = useResponsive();
  const [state, setState] = useState<DomainHeadState>(createDefaultDomainHeadState);
  const [loading, setLoading] = useState(true);
  const [deptDrawerOpen, setDeptDrawerOpen] = useState(false);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: '',
    dotColor: '#0a8754',
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let mounted = true;
    loadDomainHeadState().then((loaded) => {
      if (mounted) {
        setState(loaded);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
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

  const updateAndSave = useCallback(
    (updater: (prev: DomainHeadState) => DomainHeadState) => {
      setState((prev) => {
        const next = updater(prev);
        void saveDomainHeadState(next);
        return next;
      });
    },
    [],
  );

  const isOverview = state.activePage === 'overview';
  const currentDept = useMemo<DomainHeadDepartment | undefined>(
    () =>
      isOverview
        ? undefined
        : state.departments.find((d) => d.id === state.activePage),
    [isOverview, state.activePage, state.departments],
  );

  const globalTotals = useMemo(
    () => getTotalsForTasks(state.departments.flatMap((d) => d.tasks)),
    [state.departments],
  );

  const activeStats = useMemo(
    () =>
      isOverview
        ? globalTotals
        : getTotalsForTasks(currentDept ? currentDept.tasks : []),
    [isOverview, globalTotals, currentDept],
  );

  const taskMatchesFilters = useCallback(
    (task: DomainHeadTask) => {
      const q = state.searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        task.name.toLowerCase().includes(q) ||
        task.section.toLowerCase().includes(q);
      const matchesStatus =
        state.statusFilter === 'all' ||
        (state.statusFilter === 'verified' && task.verified) ||
        (state.statusFilter === 'not-verified' && !task.verified);
      return matchesQuery && matchesStatus;
    },
    [state.searchQuery, state.statusFilter],
  );

  const selectPage = useCallback(
    (pageId: string) => {
      updateAndSave((prev) => ({ ...prev, activePage: pageId }));
      setDeptDrawerOpen(false);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    [updateAndSave],
  );

  const resetFilters = useCallback(() => {
    setState((prev) => ({ ...prev, searchQuery: '', statusFilter: 'all' }));
  }, []);

  const toggleVerifyTask = useCallback(
    (deptId: string, taskId: string) => {
      let toastMsg = '';
      let dotColor = '#0a8754';
      let prevVerified = false;
      let prevVerifiedAt: string | null = null;

      updateAndSave((prev) => {
        const nextDepts = prev.departments.map((d) => {
          if (d.id !== deptId) return d;
          return {
            ...d,
            tasks: d.tasks.map((t) => {
              if (t.id !== taskId) return t;
              prevVerified = t.verified;
              prevVerifiedAt = t.verifiedAt;
              const nextVerified = !t.verified;
              const nextVerifiedAt = nextVerified ? formatNowTime() : null;
              toastMsg = nextVerified
                ? `Verified "${t.name}"`
                : `Marked "${t.name}" Not Verified`;
              dotColor = nextVerified ? '#0a8754' : '#c26a0a';
              return {
                ...t,
                verified: nextVerified,
                verifiedAt: nextVerifiedAt,
              };
            }),
          };
        });
        return { ...prev, departments: nextDepts };
      });

      if (toastMsg) {
        showToast(toastMsg, {
          dotColor,
          onUndo: () => {
            updateAndSave((prev) => ({
              ...prev,
              departments: prev.departments.map((d) =>
                d.id !== deptId
                  ? d
                  : {
                      ...d,
                      tasks: d.tasks.map((t) =>
                        t.id !== taskId
                          ? t
                          : {
                              ...t,
                              verified: prevVerified,
                              verifiedAt: prevVerifiedAt,
                            },
                      ),
                    },
              ),
            }));
          },
        });
      }
    },
    [updateAndSave, showToast],
  );

  const verifyAllInDept = useCallback(
    (deptId: string) => {
      const dept = state.departments.find((d) => d.id === deptId);
      if (!dept) return;
      const targets = dept.tasks.filter(
        (t) => !t.verified && taskMatchesFilters(t),
      );
      if (targets.length === 0) return;

      const snapshot = targets.map((t) => ({
        id: t.id,
        verified: t.verified,
        verifiedAt: t.verifiedAt,
      }));
      const now = formatNowTime();
      const targetIds = new Set(targets.map((t) => t.id));

      updateAndSave((prev) => ({
        ...prev,
        departments: prev.departments.map((d) =>
          d.id !== deptId
            ? d
            : {
                ...d,
                tasks: d.tasks.map((t) =>
                  targetIds.has(t.id)
                    ? { ...t, verified: true, verifiedAt: now }
                    : t,
                ),
              },
        ),
      }));

      showToast(
        `Verified ${targets.length} ${targets.length === 1 ? 'task' : 'tasks'} in ${dept.name}`,
        {
          dotColor: '#0a8754',
          onUndo: () => {
            const snapMap = new Map(snapshot.map((s) => [s.id, s]));
            updateAndSave((prev) => ({
              ...prev,
              departments: prev.departments.map((d) =>
                d.id !== deptId
                  ? d
                  : {
                      ...d,
                      tasks: d.tasks.map((t) => {
                        const s = snapMap.get(t.id);
                        return s
                          ? {
                              ...t,
                              verified: s.verified,
                              verifiedAt: s.verifiedAt,
                            }
                          : t;
                      }),
                    },
              ),
            }));
          },
        },
      );
    },
    [state.departments, taskMatchesFilters, updateAndSave, showToast],
  );

  const filteredOverviewDepts = useMemo(() => {
    const q = state.searchQuery.trim().toLowerCase();
    const hasFilter = Boolean(q) || state.statusFilter !== 'all';

    return state.departments
      .map((dept) => {
        const deptNameMatch = !q || dept.name.toLowerCase().includes(q);
        const matchingTasks = dept.tasks.filter((t) => {
          const tQuery =
            !q ||
            deptNameMatch ||
            t.name.toLowerCase().includes(q) ||
            t.section.toLowerCase().includes(q);
          const tStatus =
            state.statusFilter === 'all' ||
            (state.statusFilter === 'verified' && t.verified) ||
            (state.statusFilter === 'not-verified' && !t.verified);
          return tQuery && tStatus;
        });

        if (hasFilter && matchingTasks.length === 0) return null;

        const chips = q
          ? dept.tasks
              .filter(
                (t) =>
                  t.name.toLowerCase().includes(q) ||
                  t.section.toLowerCase().includes(q),
              )
              .slice(0, 3)
          : [];

        return {
          dept,
          stats: getTotalsForTasks(dept.tasks),
          chips,
        };
      })
      .filter(
        (
          item,
        ): item is {
          dept: DomainHeadDepartment;
          stats: DomainHeadStats;
          chips: DomainHeadTask[];
        } => item !== null,
      );
  }, [state.departments, state.searchQuery, state.statusFilter]);

  const filteredDeptTasks = useMemo(
    () => (currentDept ? currentDept.tasks.filter(taskMatchesFilters) : []),
    [currentDept, taskMatchesFilters],
  );

  const unverifiedInDeptView = useMemo(
    () => filteredDeptTasks.filter((t) => !t.verified).length,
    [filteredDeptTasks],
  );

  const statusFilterLabel =
    STATUS_OPTIONS.find((o) => o.value === state.statusFilter)?.label ||
    'All status';

  if (loading) {
    return (
      <View className="flex-1 bg-canvas-head items-center justify-center">
        <ActivityIndicator size="large" color="#7b0323" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas-head">
      {/* Top 3px Maroon Accent Bar */}
      <View className="h-[3px] w-full bg-maroon" />

      {/* Top Navigation Bar */}
      <View className="bg-white/95 border-b border-slate-200 px-4 sm:px-6">
        <View className="w-full max-w-[1280px] mx-auto h-16 flex-row items-center justify-between gap-3">
          <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
            {!isDesktop && onOpenPortalDrawer ? (
              <Pressable
                onPress={onOpenPortalDrawer}
                className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center active:bg-slate-100"
                accessibilityLabel="Open portal switcher"
              >
                <Menu size={19} color="#0f172a" />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => setDeptDrawerOpen(true)}
              className="px-3 h-10 rounded-xl border border-maroon-border bg-maroon-soft flex-row items-center gap-1.5 active:opacity-80"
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
                className="text-[17px] font-extrabold text-slate-900 tracking-tight"
              >
                Domain Head
              </Text>
            </Pressable>
          </View>

          <View className="w-9 h-9 rounded-full bg-maroon items-center justify-center shrink-0">
            <Text className="text-white text-xs font-extrabold">DH</Text>
          </View>
        </View>
      </View>

      {/* Main Scrollable Content */}
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 pt-5">
          {/* Page Header & Controls */}
          <View
            className={`gap-3 mb-5 ${
              isDesktop
                ? 'flex-row items-center justify-between'
                : 'flex-col'
            }`}
          >
            <View className="gap-1.5">
              {!isOverview ? (
                <Pressable
                  onPress={() => selectPage('overview')}
                  className="self-start flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 active:bg-slate-50"
                >
                  <ChevronLeft size={14} color="#7b0323" />
                  <Text className="text-xs font-bold text-maroon">
                    Back to Overview
                  </Text>
                </Pressable>
              ) : null}
              <Text className="text-[22px] sm:text-[24px] font-extrabold text-slate-900 tracking-tight">
                {isOverview ? 'Overview' : currentDept?.name || 'Overview'}
              </Text>
            </View>

            {/* Search & Status Filter */}
            <View
              className={`gap-2.5 ${
                isMobile ? 'flex-col' : 'flex-row items-center'
              }`}
            >
              <View
                className={`flex-row items-center bg-white border border-slate-200 rounded-xl px-3 h-11 ${
                  isDesktop ? 'w-[280px]' : isMobile ? 'w-full' : 'flex-1'
                }`}
              >
                <Search size={16} color="#64748b" />
                <TextInput
                  value={state.searchQuery}
                  onChangeText={(val) =>
                    setState((prev) => ({ ...prev, searchQuery: val }))
                  }
                  placeholder="Search tasks or responsibilities..."
                  placeholderTextColor="#94a3b8"
                  className="flex-1 ml-2 text-[13.5px] text-slate-900 outline-none"
                />
                {state.searchQuery.length > 0 ? (
                  <Pressable
                    onPress={() =>
                      setState((prev) => ({ ...prev, searchQuery: '' }))
                    }
                    className="p-1 rounded-full bg-slate-100"
                    accessibilityLabel="Clear search"
                  >
                    <X size={12} color="#475569" />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                onPress={() => setFilterModalOpen(true)}
                className="h-11 px-3.5 bg-white border border-slate-200 rounded-xl flex-row items-center justify-between gap-2 active:bg-slate-50 min-w-[148px]"
                accessibilityLabel="Filter by status"
              >
                <Text className="text-[13.5px] font-semibold text-slate-700">
                  {statusFilterLabel}
                </Text>
                <ChevronDown size={15} color="#64748b" />
              </Pressable>
            </View>
          </View>

          {/* 3 KPI Stat Cards */}
          <View
            className={`gap-3 mb-5 ${
              isMobile ? 'flex-col' : 'flex-row'
            }`}
          >
            {/* Card 1: Total Verifications */}
            <View className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between shadow-sm">
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Verifications
                </Text>
                <Text className="text-[26px] font-extrabold text-slate-900">
                  {activeStats.total}
                </Text>
                <Text className="text-xs font-medium text-slate-500">
                  {isOverview
                    ? `Across ${state.departments.length} departments`
                    : `${activeStats.total} ${
                        activeStats.total === 1 ? 'task' : 'tasks'
                      } in department`}
                </Text>
              </View>
              <View className="w-11 h-11 rounded-xl bg-maroon-soft border border-maroon-border items-center justify-center">
                <ClipboardCheck size={22} color="#7b0323" />
              </View>
            </View>

            {/* Card 2: Verified Hero Card */}
            <View className="flex-1 bg-white rounded-2xl border border-verified-border p-4 flex-row items-center justify-between shadow-sm">
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-xs font-semibold text-verified uppercase tracking-wider">
                  Verified
                </Text>
                <View className="flex-row items-baseline gap-1">
                  <Text className="text-[26px] font-extrabold text-slate-900">
                    {activeStats.verified}
                  </Text>
                  <Text className="text-sm font-bold text-slate-400">
                    / {activeStats.total}
                  </Text>
                </View>
                <Text className="text-xs font-medium text-slate-500">
                  {activeStats.notVerified === 0
                    ? 'All tasks verified!'
                    : `${activeStats.notVerified} remaining`}
                </Text>
              </View>
              <CircularProgressRing pct={activeStats.pct} />
            </View>

            {/* Card 3: Not Verified */}
            <View className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between shadow-sm">
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Not Verified
                </Text>
                <Text className="text-[26px] font-extrabold text-brandAmber">
                  {activeStats.notVerified}
                </Text>
                <Text className="text-xs font-medium text-slate-500">
                  {activeStats.notVerified === 0
                    ? 'All caught up'
                    : 'Action pending'}
                </Text>
              </View>
              <View className="w-11 h-11 rounded-xl bg-brandAmber-soft border border-brandAmber-border items-center justify-center">
                <Clock size={22} color="#c26a0a" />
              </View>
            </View>
          </View>

          {/* Dynamic Page Content */}
          {isOverview ? (
            filteredOverviewDepts.length === 0 ? (
              <View className="bg-white rounded-2xl border border-slate-200 p-8 items-center">
                <View className="w-12 h-12 rounded-2xl bg-slate-100 items-center justify-center mb-3">
                  <Search size={22} color="#64748b" />
                </View>
                <Text className="text-base font-bold text-slate-900 mb-1">
                  No matching tasks found
                </Text>
                <Text className="text-[13px] text-slate-500 text-center mb-4 max-w-[360px]">
                  Try adjusting your search query or switching the status filter
                  back to All status.
                </Text>
                <Pressable
                  onPress={resetFilters}
                  className="px-4 py-2.5 rounded-xl bg-maroon active:opacity-85"
                >
                  <Text className="text-white text-xs font-bold">
                    Reset filters
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <View className="px-5 py-3 bg-slate-50 border-b border-slate-200">
                  <Text className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Department
                  </Text>
                </View>

                {filteredOverviewDepts.map(({ dept, stats, chips }, idx) => (
                  <Pressable
                    key={dept.id}
                    onPress={() => selectPage(dept.id)}
                    className={`px-5 py-4 flex-row items-center justify-between gap-3 active:bg-slate-50 ${
                      idx < filteredOverviewDepts.length - 1
                        ? 'border-b border-slate-100'
                        : ''
                    }`}
                  >
                    <View className="flex-1 min-w-0 gap-2">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-[15px] font-bold text-slate-900 flex-1">
                          {dept.name}
                        </Text>
                        <Text className="text-xs font-bold text-slate-500">
                          {stats.verified}/{stats.total}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-2.5">
                        <View className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <View
                            style={{ width: `${stats.pct}%` }}
                            className="h-full rounded-full bg-verified"
                          />
                        </View>
                        <Text className="text-xs font-bold text-slate-700 w-9 text-right">
                          {stats.pct}%
                        </Text>
                      </View>

                      {chips.length > 0 ? (
                        <View className="flex-row flex-wrap gap-1.5 pt-0.5">
                          {chips.map((c) => (
                            <View
                              key={c.id}
                              className="px-2 py-0.5 rounded-md bg-maroon-soft border border-maroon-border"
                            >
                              <Text className="text-[11px] font-semibold text-maroon">
                                {c.name}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>

                    <ChevronRight size={18} color="#94a3b8" />
                  </Pressable>
                ))}
              </View>
            )
          ) : currentDept ? (
            <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              {/* Department Header */}
              <View className="p-5 border-b border-slate-200 flex-row items-center justify-between gap-3 flex-wrap">
                <View className="flex-1 min-w-[200px]">
                  <View className="flex-row items-center gap-2.5 flex-wrap">
                    <Text className="text-[17px] font-extrabold text-slate-900">
                      Task Completed List
                    </Text>
                    <View
                      className={`px-2.5 py-0.5 rounded-full border ${
                        activeStats.notVerified === 0
                          ? 'bg-verified-soft border-verified-border'
                          : 'bg-amber-50 border-amber-200'
                      }`}
                    >
                      <Text
                        className={`text-[11.5px] font-bold ${
                          activeStats.notVerified === 0
                            ? 'text-verified'
                            : 'text-brandAmber'
                        }`}
                      >
                        {activeStats.notVerified === 0
                          ? 'All Verified'
                          : `${activeStats.verified} of ${activeStats.total} Verified`}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[12.5px] text-slate-500 mt-0.5">
                    Completed tasks submitted for verification
                  </Text>
                </View>

                {unverifiedInDeptView > 0 ? (
                  <Pressable
                    onPress={() => verifyAllInDept(currentDept.id)}
                    className="px-3.5 py-2.5 rounded-xl bg-verified flex-row items-center gap-1.5 active:opacity-85"
                  >
                    <CheckCheck size={15} color="#ffffff" />
                    <Text className="text-white text-xs font-bold">
                      Verify All
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Department Task Rows */}
              {filteredDeptTasks.length === 0 ? (
                <View className="p-8 items-center">
                  <View className="w-12 h-12 rounded-2xl bg-slate-100 items-center justify-center mb-3">
                    <Search size={22} color="#64748b" />
                  </View>
                  <Text className="text-base font-bold text-slate-900 mb-1">
                    No matching tasks found
                  </Text>
                  <Text className="text-[13px] text-slate-500 text-center mb-4">
                    No tasks in {currentDept.name} match your current search or
                    filter.
                  </Text>
                  <Pressable
                    onPress={resetFilters}
                    className="px-4 py-2.5 rounded-xl bg-maroon active:opacity-85"
                  >
                    <Text className="text-white text-xs font-bold">
                      Reset filters
                    </Text>
                  </Pressable>
                </View>
              ) : (
                filteredDeptTasks.map((task, idx) => (
                  <View
                    key={task.id}
                    className={`p-4 sm:p-5 ${
                      isMobile
                        ? 'flex-col gap-3'
                        : 'flex-row items-center justify-between gap-4'
                    } ${
                      idx < filteredDeptTasks.length - 1
                        ? 'border-b border-slate-100'
                        : ''
                    }`}
                  >
                    <View className="flex-1 min-w-0 gap-1.5">
                      <Text className="text-[14.5px] font-bold text-slate-900">
                        {task.name}
                      </Text>

                      <View className="flex-row items-center flex-wrap gap-2">
                        <View className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                          <Text className="text-[11px] font-semibold text-slate-600">
                            {task.section}
                          </Text>
                        </View>

                        <View className="flex-row items-center gap-1">
                          <Check size={12} color="#0a8754" strokeWidth={2.8} />
                          <Text className="text-[11.5px] font-semibold text-verified">
                            Completed by staff
                          </Text>
                        </View>

                        <Text className="text-[11.5px] text-slate-500">
                          {task.completedAt}
                        </Text>

                        {task.verified && task.verifiedAt ? (
                          <View className="px-2 py-0.5 rounded-md bg-verified-soft border border-verified-border">
                            <Text className="text-[11px] font-semibold text-verified">
                              Verified • {task.verifiedAt}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    <Pressable
                      onPress={() => toggleVerifyTask(currentDept.id, task.id)}
                      className={`px-4 py-2.5 rounded-xl flex-row items-center justify-center gap-1.5 border ${
                        task.verified
                          ? 'bg-verified-soft border-verified-border active:opacity-80'
                          : 'bg-maroon border-maroon active:opacity-85'
                      }`}
                    >
                      <Check
                        size={15}
                        color={task.verified ? '#0a8754' : '#ffffff'}
                        strokeWidth={2.6}
                      />
                      <Text
                        className={`text-xs font-bold ${
                          task.verified ? 'text-verified' : 'text-white'
                        }`}
                      >
                        {task.verified ? 'Verified' : 'Verify'}
                      </Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          ) : null}

          <Text className="text-center text-xs text-slate-400 mt-6">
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
                  ratio: `${globalTotals.verified}/${globalTotals.total}`,
                },
                ...state.departments.map((d) => {
                  const st = getTotalsForTasks(d.tasks);
                  return {
                    id: d.id,
                    name: d.name,
                    ratio: `${st.verified}/${st.total}`,
                  };
                }),
              ].map((item) => {
                const active = state.activePage === item.id;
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

      {/* Status Filter Modal */}
      <SelectModal
        visible={filterModalOpen}
        title="Filter by Verification Status"
        options={STATUS_OPTIONS}
        selectedValue={state.statusFilter}
        onSelect={(val) =>
          setState((prev) => ({
            ...prev,
            statusFilter: val as DomainHeadStatusFilter,
          }))
        }
        onClose={() => setFilterModalOpen(false)}
        accentColor="#7b0323"
      />

      {/* Toast Notification */}
      <ToastBanner toast={toast} onDismiss={dismissToast} accentColor="#7b0323" />
    </View>
  );
};
