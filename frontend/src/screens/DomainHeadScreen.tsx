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
  User,
  X,
} from 'lucide-react-native';
import {
  DomainHeadStats,
  DomainHeadStatusFilter,
  ToastOptions,
  ToastState,
  UnifiedTask,
} from '../types';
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
import { useResponsive } from '../hooks/useResponsive';
import { CircularProgressRing } from '../components/CircularProgressRing';
import { SectionIcon } from '../components/SectionIcon';
import { SelectModal, SelectOption } from '../components/SelectModal';
import { ToastBanner } from '../components/ToastBanner';

interface DomainHeadScreenProps {
  onOpenPortalDrawer?: () => void;
}

const STATUS_OPTIONS: SelectOption[] = [
  { label: 'All status', value: 'all' },
  { label: 'Pending Verification', value: 'not-verified' },
  { label: 'Verified', value: 'verified' },
];

function getTotalsForSubmittedTasks(tasks: UnifiedTask[]): DomainHeadStats {
  const total = tasks.length;
  const verified = tasks.filter((t) => t.verified).length;
  const notVerified = total - verified;
  const pct = total > 0 ? Math.round((verified / total) * 100) : 0;
  return { total, verified, notVerified, pct };
}

export const DomainHeadScreen: React.FC<DomainHeadScreenProps> = ({
  onOpenPortalDrawer,
}) => {
  const { isMobile, isTablet, isDesktop } = useResponsive();
  const [allTasks, setAllTasks] = useState<UnifiedTask[]>([]);
  const [activePage, setActivePage] = useState<string>('overview');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] =
    useState<DomainHeadStatusFilter>('all');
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

  // Only completed tasks submitted by staff appear in Domain Head verification
  const submittedTasks = useMemo(
    () => allTasks.filter((t) => t.completed),
    [allTasks],
  );

  const departments = useMemo(
    () =>
      TRACKER_CONFIGS.map((cfg) => ({
        id: cfg.id,
        name: cfg.name,
        icon: cfg.icon,
        staffName: cfg.staffMember || cfg.name,
        tasks: submittedTasks.filter((t) => t.departmentId === cfg.id),
      })),
    [submittedTasks],
  );

  const isOverview = activePage === 'overview';
  const currentDept = useMemo(
    () =>
      isOverview
        ? undefined
        : departments.find((d) => d.id === activePage),
    [isOverview, activePage, departments],
  );

  const globalTotals = useMemo(
    () => getTotalsForSubmittedTasks(submittedTasks),
    [submittedTasks],
  );

  const activeStats = useMemo(
    () =>
      isOverview
        ? globalTotals
        : getTotalsForSubmittedTasks(currentDept ? currentDept.tasks : []),
    [isOverview, globalTotals, currentDept],
  );

  const taskMatchesFilters = useCallback(
    (task: UnifiedTask) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        task.title.toLowerCase().includes(q) ||
        task.sectionTitle.toLowerCase().includes(q) ||
        task.staffName.toLowerCase().includes(q) ||
        task.departmentName.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'verified' && task.verified) ||
        (statusFilter === 'not-verified' && !task.verified);
      return matchesQuery && matchesStatus;
    },
    [searchQuery, statusFilter],
  );

  const selectPage = useCallback((pageId: string) => {
    setActivePage(pageId);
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
    setStatusFilter('all');
  }, []);

  const handleVerifyTask = useCallback(
    async (task: UnifiedTask) => {
      if (task.verified) return; // Prevent duplicate verification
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

  const filteredOverviewDepts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hasFilter = Boolean(q) || statusFilter !== 'all';

    return departments
      .map((dept) => {
        const deptNameMatch = !q || dept.name.toLowerCase().includes(q);
        const matchingTasks = dept.tasks.filter((t) => {
          const tQuery =
            !q ||
            deptNameMatch ||
            t.title.toLowerCase().includes(q) ||
            t.sectionTitle.toLowerCase().includes(q) ||
            t.staffName.toLowerCase().includes(q);
          const tStatus =
            statusFilter === 'all' ||
            (statusFilter === 'verified' && t.verified) ||
            (statusFilter === 'not-verified' && !t.verified);
          return tQuery && tStatus;
        });

        if (hasFilter && matchingTasks.length === 0) return null;

        const chips = q
          ? dept.tasks
              .filter(
                (t) =>
                  t.title.toLowerCase().includes(q) ||
                  t.sectionTitle.toLowerCase().includes(q),
              )
              .slice(0, 3)
          : [];

        return {
          dept,
          stats: getTotalsForSubmittedTasks(dept.tasks),
          chips,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [departments, searchQuery, statusFilter]);

  const filteredDeptTasks = useMemo(
    () => (currentDept ? currentDept.tasks.filter(taskMatchesFilters) : []),
    [currentDept, taskMatchesFilters],
  );

  const eligiblePendingIds = useMemo(
    () =>
      new Set(
        filteredDeptTasks.filter((t) => !t.verified).map((t) => t.id),
      ),
    [filteredDeptTasks],
  );

  const statusFilterLabel =
    STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label || 'All status';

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
              isDesktop ? 'flex-row items-center justify-between' : 'flex-col'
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
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search tasks or staff..."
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

              <Pressable
                onPress={() => setFilterModalOpen(true)}
                className="h-11 px-3.5 bg-white border border-slate-200 rounded-xl flex-row items-center justify-between gap-2 active:bg-slate-50 min-w-[165px]"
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
          <View className={`gap-3 mb-5 ${isMobile ? 'flex-col' : 'flex-row'}`}>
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
                    ? `Across ${departments.length} departments`
                    : `${activeStats.total} submitted ${
                        activeStats.total === 1 ? 'task' : 'tasks'
                      }`}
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
                  {activeStats.total === 0
                    ? 'Awaiting staff submissions'
                    : activeStats.notVerified === 0
                      ? 'All tasks verified!'
                      : `${activeStats.notVerified} pending`}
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
                    : 'Pending verification'}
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
              <View className="flex-row flex-wrap gap-3.5">
                {filteredOverviewDepts.map(({ dept, stats, chips }) => {
                  const allDone = stats.total > 0 && stats.notVerified === 0;
                  const cardWidthClass = isDesktop
                    ? 'w-[32.1%]'
                    : isTablet
                      ? 'w-[48.7%]'
                      : 'w-full';

                  return (
                    <Pressable
                      key={dept.id}
                      onPress={() => selectPage(dept.id)}
                      className={`${cardWidthClass} bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm justify-between gap-3.5 active:bg-slate-50`}
                    >
                      {/* Top Row: Icon + Dept & Staff + Chevron */}
                      <View className="flex-row items-start justify-between gap-2.5">
                        <View className="flex-row items-center gap-3 flex-1 min-w-0">
                          <View className="w-10 h-10 rounded-xl bg-maroon-soft border border-maroon-border items-center justify-center shrink-0">
                            <SectionIcon
                              name={dept.icon}
                              size={19}
                              color="#7b0323"
                            />
                          </View>
                          <View className="flex-1 min-w-0">
                            <Text
                              numberOfLines={2}
                              className="text-[15px] font-extrabold text-slate-900 leading-5"
                            >
                              {dept.name}
                            </Text>
                            <View className="flex-row items-center gap-1 mt-1">
                              <User size={11} color="#64748b" />
                              <Text
                                numberOfLines={1}
                                className="text-[11.5px] font-semibold text-slate-500"
                              >
                                {dept.staffName}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <ChevronRight size={18} color="#94a3b8" />
                      </View>

                      {/* Status Pills */}
                      <View className="flex-row flex-wrap items-center gap-2">
                        <View className="px-2.5 py-1 rounded-full bg-verified-soft border border-verified-border flex-row items-center gap-1">
                          <Check size={11} color="#0a8754" strokeWidth={2.8} />
                          <Text className="text-[11px] font-bold text-verified">
                            Verified: {stats.verified}
                          </Text>
                        </View>

                        {stats.total === 0 ? (
                          <View className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200">
                            <Text className="text-[11px] font-semibold text-slate-500">
                              No Submissions
                            </Text>
                          </View>
                        ) : allDone ? (
                          <View className="px-2.5 py-1 rounded-full bg-verified-soft border border-verified-border">
                            <Text className="text-[11px] font-bold text-verified">
                              All Verified
                            </Text>
                          </View>
                        ) : (
                          <View className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 flex-row items-center gap-1">
                            <Clock size={11} color="#c26a0a" />
                            <Text className="text-[11px] font-bold text-brandAmber">
                              Pending: {stats.notVerified}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Progress Bar */}
                      <View className="gap-1.5">
                        <View className="flex-row items-center justify-between">
                          <Text className="text-[11.5px] font-semibold text-slate-500">
                            Verification Progress
                          </Text>
                          <Text className="text-[11.5px] font-extrabold text-slate-700">
                            {stats.verified}/{stats.total} ({stats.pct}%)
                          </Text>
                        </View>
                        <View className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <View
                            style={{ width: `${stats.pct}%` }}
                            className="h-full rounded-full bg-verified"
                          />
                        </View>
                      </View>

                      {/* Search Match Chips */}
                      {chips.length > 0 ? (
                        <View className="flex-row flex-wrap gap-1.5 pt-0.5">
                          {chips.map((c) => (
                            <View
                              key={c.id}
                              className="px-2 py-0.5 rounded-md bg-maroon-soft border border-maroon-border"
                            >
                              <Text className="text-[11px] font-semibold text-maroon">
                                {c.title}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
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
                        activeStats.total > 0 && activeStats.notVerified === 0
                          ? 'bg-verified-soft border-verified-border'
                          : 'bg-amber-50 border-amber-200'
                      }`}
                    >
                      <Text
                        className={`text-[11.5px] font-bold ${
                          activeStats.total > 0 &&
                          activeStats.notVerified === 0
                            ? 'text-verified'
                            : 'text-brandAmber'
                        }`}
                      >
                        {activeStats.total === 0
                          ? '0 Submitted'
                          : activeStats.notVerified === 0
                            ? 'All Verified'
                            : `${activeStats.verified} of ${activeStats.total} Verified`}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[12.5px] text-slate-500 mt-0.5">
                    Completed tasks submitted by {currentDept.staffName}
                  </Text>
                </View>

                {eligiblePendingIds.size > 0 ? (
                  <Pressable
                    onPress={() =>
                      void handleVerifyAllInDept(
                        currentDept.id,
                        currentDept.name,
                        eligiblePendingIds,
                      )
                    }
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
                    <ClipboardCheck size={22} color="#64748b" />
                  </View>
                  <Text className="text-base font-bold text-slate-900 mb-1">
                    {currentDept.tasks.length === 0
                      ? 'No completed tasks submitted yet'
                      : 'No matching tasks found'}
                  </Text>
                  <Text className="text-[13px] text-slate-500 text-center mb-4">
                    {currentDept.tasks.length === 0
                      ? `Tasks marked Completed in ${currentDept.name} will automatically appear here for verification.`
                      : `No submitted tasks in ${currentDept.name} match your current search or filter.`}
                  </Text>
                  {currentDept.tasks.length > 0 ? (
                    <Pressable
                      onPress={resetFilters}
                      className="px-4 py-2.5 rounded-xl bg-maroon active:opacity-85"
                    >
                      <Text className="text-white text-xs font-bold">
                        Reset filters
                      </Text>
                    </Pressable>
                  ) : null}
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
                        {task.title}
                      </Text>

                      <View className="flex-row items-center flex-wrap gap-2">
                        <View className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                          <Text className="text-[11px] font-semibold text-slate-600">
                            {task.departmentName} • {task.sectionTitle}
                          </Text>
                        </View>

                        <View className="flex-row items-center gap-1">
                          <User size={12} color="#475569" />
                          <Text className="text-[11.5px] font-semibold text-slate-700">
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
                ...departments.map((d) => {
                  const st = getTotalsForSubmittedTasks(d.tasks);
                  return {
                    id: d.id,
                    name: d.name,
                    ratio: `${st.verified}/${st.total}`,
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

      {/* Status Filter Modal */}
      <SelectModal
        visible={filterModalOpen}
        title="Filter by Verification Status"
        options={STATUS_OPTIONS}
        selectedValue={statusFilter}
        onSelect={(val) => setStatusFilter(val as DomainHeadStatusFilter)}
        onClose={() => setFilterModalOpen(false)}
        accentColor="#7b0323"
      />

      {/* Toast Notification */}
      <ToastBanner toast={toast} onDismiss={dismissToast} accentColor="#7b0323" />
    </View>
  );
};
