import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Menu,
  Plus,
  RotateCcw,
} from 'lucide-react-native';
import {
  ToastOptions,
  ToastState,
  TrackerConfig,
  TrackerOverallStats,
  TrackerSectionStats,
  TrackerState,
  TrackerTask,
} from '../types';
import {
  createDefaultTrackerState,
  loadTrackerState,
  resetTrackerStorage,
  saveTrackerState,
} from '../services/storage';
import { formatFullTime, genId } from '../utils/formatters';
import { useResponsive } from '../hooks/useResponsive';
import { SectionIcon } from '../components/SectionIcon';
import { SelectModal, SelectOption } from '../components/SelectModal';
import { ToastBanner } from '../components/ToastBanner';
import {
  AddTaskModal,
  ResetConfirmModal,
  SectionTasksModal,
} from '../components/TrackerModals';

interface DepartmentTrackerScreenProps {
  config: TrackerConfig;
  onOpenPortalDrawer?: () => void;
}

export const DepartmentTrackerScreen: React.FC<
  DepartmentTrackerScreenProps
> = ({ config, onOpenPortalDrawer }) => {
  const { isMobile, isDesktop } = useResponsive();
  const [state, setState] = useState<TrackerState>(() =>
    createDefaultTrackerState(config),
  );
  const [loading, setLoading] = useState(true);
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [addModalConfig, setAddModalConfig] = useState<{
    open: boolean;
    secId: string | null;
    forceCustom: boolean;
  }>({ open: false, secId: null, forceCustom: false });
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [completedFilterOpen, setCompletedFilterOpen] = useState(false);
  const [statusPickerTarget, setStatusPickerTarget] = useState<{
    secId: string;
    task: TrackerTask;
  } | null>(null);

  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: '',
    dotColor: '#10b981',
  });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setOpenSectionId(null);
    loadTrackerState(config).then((loaded) => {
      if (mounted) {
        setState(loaded);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [config]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string, options: ToastOptions = {}) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({
      visible: true,
      message,
      dotColor: options.dotColor || '#10b981',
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
    (updater: (prev: TrackerState) => TrackerState) => {
      setState((prev) => {
        const next = updater(prev);
        void saveTrackerState(config, next);
        return next;
      });
    },
    [config],
  );

  const overallStats = useMemo<TrackerOverallStats>(() => {
    let total = 0;
    let completed = 0;
    let verified = 0;
    let bothDone = 0;

    config.sections.forEach((def) => {
      (state.sections[def.id] || []).forEach((t) => {
        total++;
        if (t.completed) completed++;
        if (t.verified) verified++;
        if (t.completed && t.verified) bothDone++;
      });
    });

    return {
      total,
      completed,
      notCompleted: total - completed,
      verified,
      bothDone,
      activeCount: total - bothDone,
    };
  }, [config.sections, state.sections]);

  const compPct =
    overallStats.total > 0
      ? Math.round((overallStats.completed / overallStats.total) * 100)
      : 0;
  const verPct =
    overallStats.total > 0
      ? Math.round((overallStats.verified / overallStats.total) * 100)
      : 0;

  const getSectionStats = useCallback(
    (secId: string): TrackerSectionStats => {
      const arr = state.sections[secId] || [];
      const total = arr.length;
      const done = arr.filter((t) => t.completed).length;
      const awaiting = arr.filter((t) => t.completed && !t.verified).length;
      const verified = arr.filter((t) => t.verified).length;
      return { total, done, awaiting, verified };
    },
    [state.sections],
  );

  const switchToCompleted = useCallback(() => {
    setOpenSectionId(null);
    updateAndSave((prev) => ({ ...prev, activeTab: 'completed' }));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [updateAndSave]);

  const switchToActive = useCallback(() => {
    setOpenSectionId(null);
    updateAndSave((prev) => ({
      ...prev,
      activeTab: 'active',
      completedFilter: 'all',
      completedSearch: '',
    }));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [updateAndSave]);

  const handleSetTaskStatus = useCallback(
    (secId: string, taskId: string, isNowCompleted: boolean) => {
      const currentTask = (state.sections[secId] || []).find(
        (t) => t.id === taskId,
      );
      if (!currentTask) return;
      const prevCompleted = currentTask.completed;
      const prevCompletedAt = currentTask.completedAt;

      updateAndSave((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [secId]: (prev.sections[secId] || []).map((t) =>
            t.id !== taskId
              ? t
              : {
                  ...t,
                  completed: isNowCompleted,
                  completedAt: isNowCompleted
                    ? new Date().toISOString()
                    : null,
                },
          ),
        },
      }));

      if (isNowCompleted && currentTask.verified) {
        showToast(`Added to Completed · ${currentTask.title}`, {
          dotColor: '#10b981',
          actionLabel: 'View Completed',
          onAction: switchToCompleted,
          onUndo: () => {
            updateAndSave((prev) => ({
              ...prev,
              sections: {
                ...prev.sections,
                [secId]: (prev.sections[secId] || []).map((t) =>
                  t.id !== taskId
                    ? t
                    : {
                        ...t,
                        completed: prevCompleted,
                        completedAt: prevCompletedAt,
                      },
                ),
              },
            }));
          },
        });
      } else if (!isNowCompleted && prevCompleted && currentTask.verified) {
        showToast(`Removed from Completed · ${currentTask.title}`, {
          dotColor: '#f59e0b',
          onUndo: () => {
            updateAndSave((prev) => ({
              ...prev,
              sections: {
                ...prev.sections,
                [secId]: (prev.sections[secId] || []).map((t) =>
                  t.id !== taskId
                    ? t
                    : {
                        ...t,
                        completed: true,
                        completedAt: prevCompletedAt || new Date().toISOString(),
                      },
                ),
              },
            }));
          },
        });
      }
    },
    [state.sections, updateAndSave, showToast, switchToCompleted],
  );

  const handleToggleVerified = useCallback(
    (secId: string, taskId: string) => {
      const currentTask = (state.sections[secId] || []).find(
        (t) => t.id === taskId,
      );
      if (!currentTask) return;
      const prevVerified = currentTask.verified;
      const prevVerifiedAt = currentTask.verifiedAt;
      const isNowVerified = !prevVerified;

      updateAndSave((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [secId]: (prev.sections[secId] || []).map((t) =>
            t.id !== taskId
              ? t
              : {
                  ...t,
                  verified: isNowVerified,
                  verifiedAt: isNowVerified ? new Date().toISOString() : null,
                },
          ),
        },
      }));

      if (isNowVerified && currentTask.completed) {
        showToast(`Added to Completed · ${currentTask.title}`, {
          dotColor: '#10b981',
          actionLabel: 'View Completed',
          onAction: switchToCompleted,
          onUndo: () => {
            updateAndSave((prev) => ({
              ...prev,
              sections: {
                ...prev.sections,
                [secId]: (prev.sections[secId] || []).map((t) =>
                  t.id !== taskId
                    ? t
                    : {
                        ...t,
                        verified: prevVerified,
                        verifiedAt: prevVerifiedAt,
                      },
                ),
              },
            }));
          },
        });
      } else if (!isNowVerified && prevVerified && currentTask.completed) {
        showToast(`Removed from Completed · ${currentTask.title}`, {
          dotColor: '#f59e0b',
          onUndo: () => {
            updateAndSave((prev) => ({
              ...prev,
              sections: {
                ...prev.sections,
                [secId]: (prev.sections[secId] || []).map((t) =>
                  t.id !== taskId
                    ? t
                    : {
                        ...t,
                        verified: true,
                        verifiedAt: prevVerifiedAt || new Date().toISOString(),
                      },
                ),
              },
            }));
          },
        });
      }
    },
    [state.sections, updateAndSave, showToast, switchToCompleted],
  );

  const handleRemoveTask = useCallback(
    (secId: string, taskId: string) => {
      const arr = state.sections[secId] || [];
      const idx = arr.findIndex((t) => t.id === taskId);
      if (idx === -1) return;
      const removed = arr[idx];

      updateAndSave((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [secId]: (prev.sections[secId] || []).filter((t) => t.id !== taskId),
        },
      }));

      showToast(`Removed · ${removed.title}`, {
        dotColor: '#ef4444',
        onUndo: () => {
          updateAndSave((prev) => {
            const list = [...(prev.sections[secId] || [])];
            list.splice(Math.min(idx, list.length), 0, removed);
            return {
              ...prev,
              sections: { ...prev.sections, [secId]: list },
            };
          });
        },
      });
    },
    [state.sections, updateAndSave, showToast],
  );

  const handleRenameTask = useCallback(
    (secId: string, taskId: string, nextTitle: string) => {
      updateAndSave((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [secId]: (prev.sections[secId] || []).map((t) =>
            t.id === taskId ? { ...t, title: nextTitle } : t,
          ),
        },
      }));
      showToast('Task renamed', { dotColor: '#2563eb', duration: 2200 });
    },
    [updateAndSave, showToast],
  );

  const handleAddTask = useCallback(
    (secId: string, title: string, isCustom: boolean) => {
      const newTask: TrackerTask = {
        id: genId('t'),
        title,
        tag: isCustom ? 'Custom' : 'Added',
        completed: false,
        verified: false,
        createdAt: new Date().toISOString(),
        completedAt: null,
        verifiedAt: null,
      };

      updateAndSave((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [secId]: [...(prev.sections[secId] || []), newTask],
        },
      }));

      setAddModalConfig({ open: false, secId: null, forceCustom: false });
      showToast(`Added · ${title}`, {
        dotColor: '#2563eb',
        actionLabel: openSectionId === secId ? undefined : 'Open',
        onAction:
          openSectionId === secId
            ? undefined
            : () => setOpenSectionId(secId),
      });
    },
    [updateAndSave, showToast, openSectionId],
  );

  const handleConfirmReset = useCallback(async () => {
    const fresh = await resetTrackerStorage(config);
    setState(fresh);
    setResetModalOpen(false);
    setOpenSectionId(null);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    showToast('Tracker reset to default tasks', {
      dotColor: '#2563eb',
      duration: 2800,
    });
  }, [config, showToast]);

  const activeModalSection = useMemo(
    () => config.sections.find((s) => s.id === openSectionId) || null,
    [config.sections, openSectionId],
  );

  const completedFilterOptions = useMemo<SelectOption[]>(
    () => [
      { label: 'All Sections', value: 'all' },
      ...config.sections.map((s) => ({
        label: s.title,
        value: s.id,
      })),
    ],
    [config],
  );

  const completedGroups = useMemo(() => {
    const defs =
      state.completedFilter === 'all'
        ? config.sections
        : config.sections.filter((d) => d.id === state.completedFilter);
    const q = state.completedSearch.trim().toLowerCase();

    return defs
      .map((def) => {
        const tasks = (state.sections[def.id] || []).filter(
          (t) =>
            t.completed &&
            t.verified &&
            (!q ||
              t.title.toLowerCase().includes(q) ||
              def.title.toLowerCase().includes(q)),
        );
        return { def, tasks };
      })
      .filter((g) => g.tasks.length > 0);
  }, [
    config.sections,
    state.completedFilter,
    state.completedSearch,
    state.sections,
  ]);

  if (loading) {
    return (
      <View className="flex-1 bg-canvas-tracker items-center justify-center">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas-tracker">
      {/* Top 3px Blue Scroll Progress Accent */}
      <View className="h-[3px] w-full bg-trackerBlue" />

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-4 sm:pt-5 gap-4">
          {/* 1. HEADER CARD */}
          <View className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm gap-4">
            {isMobile ? (
              <View className="gap-3">
                <View className="flex-row items-center justify-between">
                  {onOpenPortalDrawer ? (
                    <Pressable
                      onPress={onOpenPortalDrawer}
                      className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center active:bg-slate-100"
                      accessibilityLabel="Open portal switcher"
                    >
                      <Menu size={19} color="#0f172a" />
                    </Pressable>
                  ) : (
                    <View />
                  )}

                  <Pressable
                    onPress={() => setResetModalOpen(true)}
                    className="px-3 h-10 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1.5 active:bg-slate-100"
                  >
                    <RotateCcw size={14} color="#475569" />
                    <Text className="text-xs font-bold text-slate-700">
                      Reset
                    </Text>
                  </Pressable>
                </View>

                <View className="flex-row items-center gap-3">
                  <View className="w-11 h-11 rounded-2xl bg-trackerBlue-soft border border-trackerBlue-border items-center justify-center shrink-0">
                    <SectionIcon name={config.icon} size={22} color="#2563eb" />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text className="text-[19px] font-extrabold text-slate-900 tracking-tight">
                      {config.name}
                    </Text>
                    <Text className="text-[12.5px] text-slate-500 mt-0.5 leading-4">
                      {config.subtitle}
                    </Text>
                  </View>
                </View>
              </View>
            ) : (
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-row items-center gap-3 flex-1 min-w-0">
                  {!isDesktop && onOpenPortalDrawer ? (
                    <Pressable
                      onPress={onOpenPortalDrawer}
                      className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center active:bg-slate-100 shrink-0"
                      accessibilityLabel="Open portal switcher"
                    >
                      <Menu size={19} color="#0f172a" />
                    </Pressable>
                  ) : null}

                  <View className="w-11 h-11 rounded-2xl bg-trackerBlue-soft border border-trackerBlue-border items-center justify-center shrink-0">
                    <SectionIcon name={config.icon} size={22} color="#2563eb" />
                  </View>

                  <View className="flex-1 min-w-0">
                    <Text
                      numberOfLines={2}
                      className="text-[18px] sm:text-[20px] font-extrabold text-slate-900 tracking-tight"
                    >
                      {config.name}
                    </Text>
                    <Text
                      numberOfLines={2}
                      className="text-[12.5px] text-slate-500 mt-0.5"
                    >
                      {config.subtitle}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => setResetModalOpen(true)}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1.5 active:bg-slate-100 shrink-0"
                >
                  <RotateCcw size={14} color="#475569" />
                  <Text className="text-xs font-bold text-slate-700">Reset</Text>
                </Pressable>
              </View>
            )}

            {/* 4 KPI Counters (2x2 on mobile, 4-column on tablet/desktop) */}
            <View className="flex-row flex-wrap gap-2.5">
              <View
                className={`bg-slate-50 rounded-2xl border border-slate-200 p-3 ${
                  isMobile ? 'w-[48%]' : 'flex-1'
                }`}
              >
                <Text className="text-[11px] font-bold uppercase text-slate-500">
                  Total Tasks
                </Text>
                <Text className="text-[22px] font-extrabold text-slate-900 mt-0.5">
                  {overallStats.total}
                </Text>
              </View>

              <View
                className={`bg-emerald-50 rounded-2xl border border-emerald-200 p-3 ${
                  isMobile ? 'w-[48%]' : 'flex-1'
                }`}
              >
                <Text className="text-[11px] font-bold uppercase text-emerald-700">
                  Completed
                </Text>
                <Text className="text-[22px] font-extrabold text-emerald-700 mt-0.5">
                  {overallStats.completed}
                </Text>
              </View>

              <View
                className={`bg-amber-50 rounded-2xl border border-amber-200 p-3 ${
                  isMobile ? 'w-[48%]' : 'flex-1'
                }`}
              >
                <Text className="text-[11px] font-bold uppercase text-amber-700">
                  Not Completed
                </Text>
                <Text className="text-[22px] font-extrabold text-amber-700 mt-0.5">
                  {overallStats.notCompleted}
                </Text>
              </View>

              <View
                className={`bg-violet-50 rounded-2xl border border-violet-200 p-3 ${
                  isMobile ? 'w-[48%]' : 'flex-1'
                }`}
              >
                <Text className="text-[11px] font-bold uppercase text-violet-700">
                  Verified
                </Text>
                <Text className="text-[22px] font-extrabold text-violet-700 mt-0.5">
                  {overallStats.verified} / {overallStats.total}
                </Text>
              </View>
            </View>

            {/* Dual Progress Bars */}
            <View
              className={`gap-3 ${isMobile ? 'flex-col' : 'flex-row'}`}
            >
              <View className="flex-1 gap-1.5">
                <View className="flex-row justify-between items-center">
                  <Text className="text-xs font-semibold text-slate-600">
                    Completion Progress
                  </Text>
                  <Text className="text-xs font-extrabold text-emerald-700">
                    {compPct}%
                  </Text>
                </View>
                <View className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <View
                    style={{ width: `${compPct}%` }}
                    className="h-full rounded-full bg-emerald-500"
                  />
                </View>
              </View>

              <View className="flex-1 gap-1.5">
                <View className="flex-row justify-between items-center">
                  <Text className="text-xs font-semibold text-slate-600">
                    Verification Progress
                  </Text>
                  <Text className="text-xs font-extrabold text-violet-700">
                    {verPct}%
                  </Text>
                </View>
                <View className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <View
                    style={{ width: `${verPct}%` }}
                    className="h-full rounded-full bg-violet-600"
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 2. PRIMARY TABS */}
          <View className="bg-white rounded-2xl border border-slate-200 p-1.5 flex-row gap-1.5 shadow-sm">
            <Pressable
              onPress={switchToActive}
              className={`flex-1 py-2.5 px-3 rounded-xl flex-row items-center justify-center gap-2 ${
                state.activeTab === 'active'
                  ? 'bg-trackerBlue'
                  : 'active:bg-slate-100'
              }`}
            >
              <ClipboardList
                size={15}
                color={state.activeTab === 'active' ? '#ffffff' : '#475569'}
              />
              <Text
                className={`text-xs sm:text-[13px] font-bold ${
                  state.activeTab === 'active'
                    ? 'text-white'
                    : 'text-slate-600'
                }`}
              >
                Active Tasks
              </Text>
              <View
                className={`px-2 py-0.5 rounded-full ${
                  state.activeTab === 'active'
                    ? 'bg-white/20'
                    : 'bg-slate-100'
                }`}
              >
                <Text
                  className={`text-[11px] font-extrabold ${
                    state.activeTab === 'active'
                      ? 'text-white'
                      : 'text-slate-700'
                  }`}
                >
                  {overallStats.activeCount}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={switchToCompleted}
              className={`flex-1 py-2.5 px-3 rounded-xl flex-row items-center justify-center gap-2 ${
                state.activeTab === 'completed'
                  ? 'bg-emerald-600'
                  : 'active:bg-slate-100'
              }`}
            >
              <CheckCircle2
                size={15}
                color={state.activeTab === 'completed' ? '#ffffff' : '#475569'}
              />
              <Text
                className={`text-xs sm:text-[13px] font-bold ${
                  state.activeTab === 'completed'
                    ? 'text-white'
                    : 'text-slate-600'
                }`}
              >
                Completed
              </Text>
              <View
                className={`px-2 py-0.5 rounded-full ${
                  state.activeTab === 'completed'
                    ? 'bg-white/20'
                    : 'bg-emerald-50'
                }`}
              >
                <Text
                  className={`text-[11px] font-extrabold ${
                    state.activeTab === 'completed'
                      ? 'text-white'
                      : 'text-emerald-700'
                  }`}
                >
                  {overallStats.bothDone}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* 3. ACTIVE TASKS VIEW */}
          {state.activeTab === 'active' ? (
            <View className="gap-3">
              <View className="flex-row items-center justify-between gap-3 flex-wrap">
                <Pressable
                  onPress={() =>
                    setAddModalConfig({
                      open: true,
                      secId: null,
                      forceCustom: false,
                    })
                  }
                  className="px-4 py-2.5 rounded-xl bg-trackerBlue flex-row items-center gap-2 shadow-sm active:opacity-85"
                >
                  <Plus size={16} color="#ffffff" strokeWidth={2.5} />
                  <Text className="text-white text-[13.5px] font-bold">
                    Add Task
                  </Text>
                </Pressable>

                <Text className="text-xs font-medium text-slate-500">
                  Tap any list name below to view &amp; manage tasks
                </Text>
              </View>

              <View className="px-4 py-2.5 rounded-xl bg-slate-200/60">
                <Text className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  LIST NAME
                </Text>
              </View>

              <View className="gap-2.5">
                {config.sections.map((def) => {
                  const st = getSectionStats(def.id);
                  const countLabel =
                    st.total === 1 ? '1 task' : `${st.total} tasks`;
                  const dotColor =
                    st.total > 0 && st.done === st.total
                      ? '#10b981'
                      : st.done > 0
                        ? '#f59e0b'
                        : null;

                  return (
                    <Pressable
                      key={def.id}
                      onPress={() => setOpenSectionId(def.id)}
                      className="bg-white rounded-2xl border border-slate-200 px-4 py-4 flex-row items-center justify-between gap-3 shadow-sm active:bg-slate-50"
                    >
                      <Text className="text-[15px] font-bold text-slate-900 flex-1">
                        {def.title}
                      </Text>

                      <View className="flex-row items-center gap-2.5 shrink-0">
                        <View className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 flex-row items-center gap-1.5">
                          {dotColor ? (
                            <View
                              style={{ backgroundColor: dotColor }}
                              className="w-2 h-2 rounded-full"
                            />
                          ) : null}
                          <Text className="text-xs font-bold text-slate-700">
                            {countLabel}
                          </Text>
                        </View>
                        <ChevronRight size={18} color="#94a3b8" />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            /* 4. COMPLETED PAGE VIEW */
            <View className="gap-3">
              <View className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 gap-3.5 shadow-sm">
                <View className="flex-row items-center justify-between gap-3 flex-wrap">
                  <View className="flex-1 min-w-[200px]">
                    <View className="flex-row items-center gap-2 flex-wrap">
                      <Text className="text-[17px] font-extrabold text-slate-900">
                        Completed &amp; Verified
                      </Text>
                      <View className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                        <Text className="text-[11.5px] font-bold text-emerald-700">
                          {overallStats.bothDone}{' '}
                          {overallStats.bothDone === 1 ? 'task' : 'tasks'}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-[12.5px] text-slate-500 mt-0.5">
                      Tasks marked both Completed and Verified appear here in
                      real time.
                    </Text>
                  </View>

                  <Pressable
                    onPress={switchToActive}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 active:bg-slate-200"
                  >
                    <Text className="text-xs font-bold text-slate-700">
                      ← Back to Active Tasks
                    </Text>
                  </Pressable>
                </View>

                <View
                  className={`gap-2.5 ${isMobile ? 'flex-col' : 'flex-row'}`}
                >
                  <Pressable
                    onPress={() => setCompletedFilterOpen(true)}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-between"
                  >
                    <Text
                      numberOfLines={1}
                      className="text-[13.5px] font-semibold text-slate-700 flex-1"
                    >
                      {completedFilterOptions.find(
                        (o) => o.value === state.completedFilter,
                      )?.label || 'All Sections'}
                    </Text>
                    <ChevronDown size={15} color="#64748b" />
                  </Pressable>

                  <TextInput
                    value={state.completedSearch}
                    onChangeText={(val) =>
                      updateAndSave((prev) => ({
                        ...prev,
                        completedSearch: val,
                      }))
                    }
                    placeholder="Search completed tasks..."
                    placeholderTextColor="#94a3b8"
                    className={`${isMobile ? 'w-full' : 'flex-1'} h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[13.5px] text-slate-900 outline-none`}
                  />
                </View>
              </View>

              {overallStats.bothDone === 0 ? (
                <View className="bg-white rounded-2xl border border-slate-200 p-7 items-center">
                  <Text className="text-base font-bold text-slate-900 mb-1 text-center">
                    No completed &amp; verified tasks yet
                  </Text>
                  <Text className="text-[13px] text-slate-500 text-center mb-4 max-w-[380px]">
                    Tap any List Name button and mark a task as both Completed
                    and Verified to see it appear here.
                  </Text>
                  <Pressable
                    onPress={switchToActive}
                    className="px-4 py-2.5 rounded-xl bg-trackerBlue"
                  >
                    <Text className="text-white text-xs font-bold">
                      ← Go to Active Tasks
                    </Text>
                  </Pressable>
                </View>
              ) : completedGroups.length === 0 ? (
                <View className="bg-white rounded-2xl border border-slate-200 p-7 items-center">
                  <Text className="text-base font-bold text-slate-900 mb-1">
                    No matching completed tasks
                  </Text>
                  <Text className="text-[13px] text-slate-500 text-center mb-4">
                    Try clearing the search box or switching to All Sections.
                  </Text>
                  <Pressable
                    onPress={() =>
                      updateAndSave((prev) => ({
                        ...prev,
                        completedFilter: 'all',
                        completedSearch: '',
                      }))
                    }
                    className="px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200"
                  >
                    <Text className="text-xs font-bold text-slate-700">
                      Reset Filters
                    </Text>
                  </Pressable>
                </View>
              ) : (
                completedGroups.map(({ def, tasks }) => (
                  <View
                    key={def.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 gap-3 shadow-sm"
                  >
                    <View className="flex-row items-center justify-between gap-2 flex-wrap">
                      <Text className="text-[15px] font-bold text-slate-900 flex-1">
                        {def.title}
                      </Text>
                      <View className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                        <Text className="text-[11px] font-bold text-emerald-700">
                          {tasks.length} done &amp; verified
                        </Text>
                      </View>
                    </View>

                    <View className="gap-2.5">
                      {tasks.map((task) => (
                        <View
                          key={task.id}
                          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 gap-2.5"
                        >
                          <View className="gap-1">
                            <Text className="text-[14.5px] font-bold text-slate-900">
                              {task.title}
                            </Text>
                            <Text className="text-xs text-slate-500">
                              Done {formatFullTime(task.completedAt)} • Verified{' '}
                              {formatFullTime(task.verifiedAt)}
                            </Text>
                          </View>

                          <View className="flex-row gap-2">
                            <Pressable
                              onPress={() =>
                                setStatusPickerTarget({ secId: def.id, task })
                              }
                              className="flex-1 h-10 px-3 rounded-xl bg-emerald-50 border border-emerald-300 flex-row items-center justify-between"
                            >
                              <Text className="text-xs font-bold text-emerald-700">
                                Completed
                              </Text>
                              <ChevronDown size={14} color="#047857" />
                            </Pressable>

                            <Pressable
                              onPress={() =>
                                handleToggleVerified(def.id, task.id)
                              }
                              className="flex-1 h-10 px-3 rounded-xl bg-violet-50 border border-violet-300 flex-row items-center justify-center gap-1.5"
                            >
                              <Check size={14} color="#7c3aed" strokeWidth={2.6} />
                              <Text className="text-xs font-bold text-violet-700">
                                Verified
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          <Text className="text-center text-xs text-slate-400 mt-4">
            All changes are saved automatically • {config.name}
          </Text>
        </View>
      </ScrollView>

      {/* Modals */}
      <SectionTasksModal
        visible={Boolean(activeModalSection)}
        config={config}
        section={activeModalSection}
        tasks={
          activeModalSection ? state.sections[activeModalSection.id] || [] : []
        }
        stats={
          activeModalSection
            ? getSectionStats(activeModalSection.id)
            : { total: 0, done: 0, awaiting: 0, verified: 0 }
        }
        onClose={() => setOpenSectionId(null)}
        onSetStatus={handleSetTaskStatus}
        onToggleVerified={handleToggleVerified}
        onRemoveTask={handleRemoveTask}
        onRenameTask={handleRenameTask}
        onQuickAssign={(secId, title) => handleAddTask(secId, title, false)}
        onRequestCustomAdd={(secId) =>
          setAddModalConfig({ open: true, secId, forceCustom: true })
        }
      />

      <AddTaskModal
        visible={addModalConfig.open}
        config={config}
        initialSectionId={addModalConfig.secId}
        forceCustom={addModalConfig.forceCustom}
        onClose={() =>
          setAddModalConfig({ open: false, secId: null, forceCustom: false })
        }
        onSubmit={handleAddTask}
      />

      <ResetConfirmModal
        visible={resetModalOpen}
        config={config}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={handleConfirmReset}
      />

      <SelectModal
        visible={completedFilterOpen}
        title="Filter by Section"
        options={completedFilterOptions}
        selectedValue={state.completedFilter}
        onSelect={(val) =>
          updateAndSave((prev) => ({ ...prev, completedFilter: val }))
        }
        onClose={() => setCompletedFilterOpen(false)}
      />

      <SelectModal
        visible={Boolean(statusPickerTarget)}
        title="Completion Status"
        options={[
          { label: 'Completed', value: 'completed' },
          { label: 'Not Completed', value: 'not_completed' },
        ]}
        selectedValue={
          statusPickerTarget?.task.completed ? 'completed' : 'not_completed'
        }
        onSelect={(val) => {
          if (statusPickerTarget) {
            handleSetTaskStatus(
              statusPickerTarget.secId,
              statusPickerTarget.task.id,
              val === 'completed',
            );
          }
        }}
        onClose={() => setStatusPickerTarget(null)}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </View>
  );
};
