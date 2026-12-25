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
  FileText,
  Menu,
  Search,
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
import { exportDomainHeadOverviewPdf } from '../utils/exportPdf';
import { useResponsive } from '../hooks/useResponsive';
import { CircularProgressRing } from '../components/CircularProgressRing';
import { LanguageSelector } from '../components/LanguageSelector';
import { SelectModal, SelectOption } from '../components/SelectModal';
import { ToastBanner } from '../components/ToastBanner';
import { useLanguage } from '../i18n/LanguageContext';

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
  const { isMobile, isDesktop } = useResponsive();
  const { t } = useLanguage();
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

  const submittedTasks = useMemo(
    () => allTasks.filter((t) => t.completed),
    [allTasks],
  );

  const departments = useMemo(
    () =>
      TRACKER_CONFIGS.map((cfg) => ({
        id: cfg.id,
        name: cfg.name,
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
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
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

  const handleExportPdf = useCallback(() => {
    const deptSummaries = departments.map((d) => ({
      ...d,
      stats: getTotalsForSubmittedTasks(d.tasks),
    }));
    const ok = exportDomainHeadOverviewPdf(globalTotals, deptSummaries);
    if (ok) {
      showToast('Print / Save as PDF dialog opened', {
        dotColor: '#7b0323',
        duration: 3000,
      });
    } else {
      showToast('PDF export is available on Web browsers', {
        dotColor: '#c26a0a',
        duration: 3000,
      });
    }
  }, [departments, globalTotals, showToast]);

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

  const statusFilterOptions: SelectOption[] = useMemo(
    () => [
      { label: t.allStatus, value: 'all' },
      { label: t.pendingVerification, value: 'not-verified' },
      { label: t.verified, value: 'verified' },
    ],
    [t],
  );

  const statusFilterLabel =
    statusFilterOptions.find((o) => o.value === statusFilter)?.label ||
    t.allStatus;

  if (loading) {
    return (
      <View className="flex-1 bg-canvas-head items-center justify-center">
        <ActivityIndicator size="large" color="#7b0323" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas-head">
      {/* Top 3px Maroon Bar */}
      <View className="h-[3px] w-full bg-maroon" />

      {/* Top Navigation Bar */}
      <View className="bg-white border-b border-slate-200 px-4 sm:px-6">
        <View className="w-full max-w-[1280px] mx-auto h-16 flex-row items-center justify-between gap-3">
          <View className="flex-row items-center gap-3 flex-1 min-w-0">
            {!isDesktop && onOpenPortalDrawer ? (
              <Pressable
                onPress={onOpenPortalDrawer}
                className="w-10 h-10 rounded-lg border border-slate-200 bg-white items-center justify-center"
                accessibilityLabel="Open navigation menu"
              >
                <Menu size={20} color="#0f172a" />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => setDeptDrawerOpen(true)}
                className="w-10 h-10 rounded-lg border border-slate-200 bg-white items-center justify-center"
                accessibilityLabel="Open departments menu"
              >
                <Menu size={20} color="#0f172a" />
              </Pressable>
            )}

            <Pressable onPress={() => selectPage('overview')} className="shrink">
              <Text
                numberOfLines={1}
                className="text-[17px] font-bold text-slate-900"
              >
                {t.domainHead}
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-center gap-2 shrink-0">
            <LanguageSelector />

            {isOverview ? (
              <Pressable
                onPress={handleExportPdf}
                className="px-3 h-9 rounded-full bg-maroon-soft border border-maroon-border flex-row items-center gap-1.5"
                accessibilityLabel={t.exportPdf}
              >
                <FileText size={15} color="#7b0323" />
                <Text className="text-xs font-bold text-maroon">
                  {t.exportPdf}
                </Text>
              </Pressable>
            ) : null}

            <View className="w-9 h-9 rounded-full bg-maroon items-center justify-center shrink-0">
              <Text className="text-white text-xs font-bold">DH</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 pt-5">
          {/* Page Header Row & Controls */}
          <View
            className={`gap-3 mb-5 ${
              isDesktop ? 'flex-row items-center justify-between' : 'flex-col'
            }`}
          >
            <View className="gap-1.5">
              {!isOverview ? (
                <Pressable
                  onPress={() => selectPage('overview')}
                  className="self-start flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                >
                  <ChevronLeft size={14} color="#7b0323" />
                  <Text className="text-xs font-semibold text-maroon">
                    {t.backToOverview}
                  </Text>
                </Pressable>
              ) : null}
              <Text className="text-[22px] font-bold text-slate-900">
                {isOverview ? t.overview : currentDept?.name || t.overview}
              </Text>
            </View>

            <View
              className={`gap-2.5 ${
                isMobile ? 'flex-col' : 'flex-row items-center'
              }`}
            >
              <View
                className={`flex-row items-center bg-white border border-slate-200 rounded-lg px-3 h-10 ${
                  isDesktop ? 'w-[280px]' : isMobile ? 'w-full' : 'flex-1'
                }`}
              >
                <Search size={16} color="#64748b" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t.searchPlaceholder}
                  placeholderTextColor="#94a3b8"
                  className="flex-1 ml-2 text-[13.5px] text-slate-900 outline-none"
                />
                {searchQuery.length > 0 ? (
                  <Pressable
                    onPress={() => setSearchQuery('')}
                    className="p-1"
                    accessibilityLabel="Clear search"
                  >
                    <X size={12} color="#475569" />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                onPress={() => setFilterModalOpen(true)}
                className="h-10 px-3 bg-white border border-slate-200 rounded-lg flex-row items-center justify-between gap-2 min-w-[160px]"
                accessibilityLabel="Filter by status"
              >
                <Text className="text-[13.5px] font-medium text-slate-700">
                  {statusFilterLabel}
                </Text>
                <ChevronDown size={15} color="#64748b" />
              </Pressable>
            </View>
          </View>

          {/* 3 KPI Stat Cards */}
          <View className={`gap-3 mb-5 ${isMobile ? 'flex-col' : 'flex-row'}`}>
            <View className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between">
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-xs font-semibold text-slate-500">
                  {t.totalVerifications}
                </Text>
                <Text className="text-[24px] font-bold text-slate-900">
                  {activeStats.total}
                </Text>
                <Text className="text-xs text-slate-500">
                  {isOverview
                    ? `${departments.length} ${t.acrossDepartments}`
                    : `${activeStats.total} ${t.tasksInDepartment}`}
                </Text>
              </View>
              <View className="w-11 h-11 rounded-xl bg-maroon-soft border border-maroon-border items-center justify-center">
                <ClipboardCheck size={21} color="#7b0323" />
              </View>
            </View>

            <View className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between">
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-xs font-semibold text-slate-500">
                  {t.verified}
                </Text>
                <View className="flex-row items-baseline gap-1">
                  <Text className="text-[24px] font-bold text-slate-900">
                    {activeStats.verified}
                  </Text>
                  <Text className="text-sm font-medium text-slate-400">
                    / {activeStats.total}
                  </Text>
                </View>
                <Text className="text-xs text-slate-500">
                  {activeStats.notVerified === 0
                    ? t.allTasksVerified
                    : `${activeStats.notVerified} ${t.remaining}`}
                </Text>
              </View>
              <CircularProgressRing pct={activeStats.pct} />
            </View>

            <View className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between">
              <View className="gap-0.5 flex-1 pr-2">
                <Text className="text-xs font-semibold text-slate-500">
                  {t.notVerified}
                </Text>
                <Text className="text-[24px] font-bold text-brandAmber">
                  {activeStats.notVerified}
                </Text>
                <Text className="text-xs text-slate-500">
                  {activeStats.notVerified === 0
                    ? t.allCaughtUp
                    : t.actionPending}
                </Text>
              </View>
              <View className="w-11 h-11 rounded-xl bg-brandAmber-soft border border-brandAmber-border items-center justify-center">
                <Clock size={21} color="#c26a0a" />
              </View>
            </View>
          </View>

          {/* Dynamic Page Content */}
          {isOverview ? (
            filteredOverviewDepts.length === 0 ? (
              <View className="bg-white rounded-2xl border border-slate-200 p-8 items-center">
                <Text className="text-base font-bold text-slate-900 mb-1">
                  No matching tasks found
                </Text>
                <Text className="text-[13px] text-slate-500 text-center mb-4">
                  Try adjusting your search query or switching the status filter
                  back to All status.
                </Text>
                <Pressable
                  onPress={resetFilters}
                  className="px-4 py-2 rounded-lg bg-maroon"
                >
                  <Text className="text-white text-xs font-semibold">
                    Reset filters
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <View className="px-5 py-3 bg-slate-50 border-b border-slate-200">
                  <Text className="text-xs font-semibold text-slate-500">
                    {t.department}
                  </Text>
                </View>

                {filteredOverviewDepts.map(({ dept, stats, chips }, idx) => (
                  <Pressable
                    key={dept.id}
                    onPress={() => selectPage(dept.id)}
                    className={`px-5 py-4 flex-row items-center justify-between gap-3 ${
                      idx < filteredOverviewDepts.length - 1
                        ? 'border-b border-slate-100'
                        : ''
                    }`}
                  >
                    <View className="flex-1 min-w-0 gap-2">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-[14.5px] font-semibold text-slate-900 flex-1">
                          {dept.name}
                        </Text>
                        <Text className="text-xs font-medium text-slate-500">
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
                        <Text className="text-xs font-semibold text-slate-700 w-9 text-right">
                          {stats.pct}%
                        </Text>
                      </View>

                      {chips.length > 0 ? (
                        <View className="flex-row flex-wrap gap-1.5 pt-0.5">
                          {chips.map((c) => (
                            <View
                              key={c.id}
                              className="px-2 py-0.5 rounded bg-maroon-soft border border-maroon-border"
                            >
                              <Text className="text-[11px] font-medium text-maroon">
                                {c.title}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>

                    <ChevronRight size={17} color="#94a3b8" />
                  </Pressable>
                ))}
              </View>
            )
          ) : currentDept ? (
            <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <View className="p-5 border-b border-slate-200 flex-row items-center justify-between gap-3 flex-wrap">
                <View className="flex-1 min-w-[200px]">
                  <View className="flex-row items-center gap-2 flex-wrap">
                    <Text className="text-[16px] font-bold text-slate-900">
                      {t.taskCompletedList}
                    </Text>
                    <View
                      className={`px-2.5 py-0.5 rounded-full border ${
                        activeStats.total > 0 && activeStats.notVerified === 0
                          ? 'bg-verified-soft border-verified-border'
                          : 'bg-amber-50 border-amber-200'
                      }`}
                    >
                      <Text
                        className={`text-[11.5px] font-semibold ${
                          activeStats.total > 0 &&
                          activeStats.notVerified === 0
                            ? 'text-verified'
                            : 'text-brandAmber'
                        }`}
                      >
                        {activeStats.total === 0
                          ? `0 ${t.submitted}`
                          : activeStats.notVerified === 0
                            ? t.allVerified
                            : `${activeStats.verified} / ${activeStats.total} ${t.verified}`}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[12.5px] text-slate-500 mt-0.5">
                    Completed tasks submitted for verification ({currentDept.staffName})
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
                    className="px-3.5 py-2 rounded-lg bg-verified flex-row items-center gap-1.5"
                  >
                    <CheckCheck size={15} color="#ffffff" />
                    <Text className="text-white text-xs font-semibold">
                      {t.verifyAll}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {filteredDeptTasks.length === 0 ? (
                <View className="p-8 items-center">
                  <Text className="text-base font-bold text-slate-900 mb-1">
                    {currentDept.tasks.length === 0
                      ? 'No completed tasks submitted yet'
                      : 'No matching tasks found'}
                  </Text>
                  <Text className="text-[13px] text-slate-500 text-center mb-4">
                    {currentDept.tasks.length === 0
                      ? `Tasks marked Completed in ${currentDept.name} will appear here for verification.`
                      : `No tasks in ${currentDept.name} match your current search or filter.`}
                  </Text>
                  {currentDept.tasks.length > 0 ? (
                    <Pressable
                      onPress={resetFilters}
                      className="px-4 py-2 rounded-lg bg-maroon"
                    >
                      <Text className="text-white text-xs font-semibold">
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
                      <Text className="text-[14.5px] font-semibold text-slate-900">
                        {task.title}
                      </Text>

                      <View className="flex-row items-center flex-wrap gap-2">
                        <View className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                          <Text className="text-[11px] font-medium text-slate-600">
                            {task.departmentName} • {task.sectionTitle}
                          </Text>
                        </View>

                        <Text className="text-[11.5px] font-medium text-slate-700">
                          {task.staffName}
                        </Text>

                        <Text className="text-[11.5px] text-slate-500">
                          {formatFullTime(task.completedAt)}
                        </Text>

                        {task.verified && task.verifiedAt ? (
                          <View className="px-2 py-0.5 rounded bg-verified-soft border border-verified-border">
                            <Text className="text-[11px] font-medium text-verified">
                              Verified • {formatFullTime(task.verifiedAt)}
                            </Text>
                          </View>
                        ) : (
                          <View className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200">
                            <Text className="text-[11px] font-medium text-amber-700">
                              Completed – Pending Verification
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {task.verified ? (
                      <View className="px-4 py-2 rounded-lg flex-row items-center justify-center gap-1.5 border bg-verified-soft border-verified-border">
                        <Check size={15} color="#0a8754" strokeWidth={2.4} />
                        <Text className="text-xs font-semibold text-verified">
                          {t.verified}
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => void handleVerifyTask(task)}
                        className="px-4 py-2 rounded-lg flex-row items-center justify-center gap-1.5 border bg-maroon border-maroon"
                      >
                        <Check size={15} color="#ffffff" strokeWidth={2.4} />
                        <Text className="text-xs font-semibold text-white">
                          {t.verify}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))
              )}
            </View>
          ) : null}

          <Text className="text-center text-xs text-slate-400 mt-6">
            All verifications are automatically saved in your browser • Domain
            Head Verification Portal
          </Text>
        </View>
      </ScrollView>

      {/* Department Drawer Modal */}
      <Modal
        visible={deptDrawerOpen}
        transparent
        animationType="none"
        onRequestClose={() => setDeptDrawerOpen(false)}
      >
        <View className="flex-1 flex-row">
          <SafeAreaView className="w-[290px] max-w-[85%] h-full bg-white border-r border-slate-200">
            <View className="px-4 py-4 border-b border-slate-200 flex-row items-center justify-between">
              <View className="flex-row items-center gap-2.5">
                <View className="w-9 h-9 rounded-full bg-maroon items-center justify-center">
                  <Text className="text-white text-xs font-bold">DH</Text>
                </View>
                <View>
                  <Text className="text-[15px] font-bold text-slate-900">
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
                    className={`px-3 py-2.5 rounded-lg mb-1 flex-row items-center justify-between gap-2 ${
                      active
                        ? 'bg-maroon-soft border border-maroon-border'
                        : ''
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
                        className={`text-[11px] font-semibold ${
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
            className="flex-1 bg-slate-900/40"
          />
        </View>
      </Modal>

      {/* Status Filter Modal */}
      <SelectModal
        visible={filterModalOpen}
        title={t.filterByStatus}
        options={statusFilterOptions}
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
