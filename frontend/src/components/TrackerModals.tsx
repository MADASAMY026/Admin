import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Check,
  ChevronDown,
  Clock,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react-native';
import {
  TrackerConfig,
  TrackerSectionDef,
  TrackerSectionStats,
  TrackerTask,
} from '../types';
import { formatShortTime } from '../utils/formatters';
import { SelectModal, SelectOption } from './SelectModal';

const CUSTOM_SENTINEL = '__CUSTOM_TASK__';

/* =========================================================
 * 1. SECTION TASKS POP-UP MODAL
 * ========================================================= */
interface SectionTasksModalProps {
  visible: boolean;
  config: TrackerConfig;
  section: TrackerSectionDef | null;
  tasks: TrackerTask[];
  stats: TrackerSectionStats;
  onClose: () => void;
  onSetStatus: (secId: string, taskId: string, completed: boolean) => void;
  onToggleVerified: (secId: string, taskId: string) => void;
  onRemoveTask: (secId: string, taskId: string) => void;
  onRenameTask: (secId: string, taskId: string, nextTitle: string) => void;
  onQuickAssign: (secId: string, title: string) => void;
  onRequestCustomAdd: (secId: string) => void;
}

export const SectionTasksModal: React.FC<SectionTasksModalProps> = ({
  visible,
  config,
  section,
  tasks,
  stats,
  onClose,
  onSetStatus,
  onToggleVerified,
  onRemoveTask,
  onRenameTask,
  onQuickAssign,
  onRequestCustomAdd,
}) => {
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [quickAssignVal, setQuickAssignVal] = useState('');
  const [quickPickerOpen, setQuickPickerOpen] = useState(false);
  const [statusPickerTask, setStatusPickerTask] = useState<TrackerTask | null>(
    null,
  );

  const unusedPresets = useMemo(() => {
    if (!section) return [];
    const existingLower = new Set(
      tasks.map((t) => t.title.trim().toLowerCase()),
    );
    return section.presets.filter(
      (p) => !existingLower.has(p.trim().toLowerCase()),
    );
  }, [section, tasks]);

  const quickAssignOptions = useMemo<SelectOption[]>(() => {
    const opts: SelectOption[] = unusedPresets.map((p) => ({
      label: p,
      value: p,
    }));
    opts.push({ label: '+ Add custom task...', value: CUSTOM_SENTINEL });
    return opts;
  }, [unusedPresets]);

  if (!section) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 bg-slate-900/50 justify-end sm:justify-center items-center sm:p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full sm:max-w-[640px] max-h-[90%] bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <View className="px-5 pt-4 pb-3.5 border-b border-slate-200 flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-3 flex-1 min-w-0">
              <View className="w-11 h-11 rounded-2xl bg-trackerBlue-soft border border-trackerBlue-border items-center justify-center shrink-0">
                <Text className="text-trackerBlue text-sm font-extrabold">
                  {section.badge}
                </Text>
              </View>
              <View className="flex-1 min-w-0">
                <Text
                  numberOfLines={2}
                  className="text-[16px] font-extrabold text-slate-900"
                >
                  {section.title}
                </Text>
                <Text className="text-[11.5px] font-semibold text-trackerBlue mt-0.5">
                  {config.showSectionCodeBadge
                    ? `Section ${section.id}`
                    : config.shortName}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              className="w-9 h-9 rounded-full bg-slate-100 items-center justify-center active:bg-slate-200"
              accessibilityLabel="Close section modal"
            >
              <X size={18} color="#475569" />
            </Pressable>
          </View>

          {/* 4 KPI Cards Row */}
          <View className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex-row gap-2">
            <View className="flex-1 bg-white rounded-xl border border-slate-200 p-2.5 items-center">
              <Text className="text-[10.5px] font-bold uppercase text-slate-400">
                Total
              </Text>
              <Text className="text-base font-extrabold text-slate-900">
                {stats.total}
              </Text>
            </View>
            <View className="flex-1 bg-emerald-50 rounded-xl border border-emerald-200 p-2.5 items-center">
              <Text className="text-[10.5px] font-bold uppercase text-emerald-700">
                Done
              </Text>
              <Text className="text-base font-extrabold text-emerald-700">
                {stats.done}
              </Text>
            </View>
            <View className="flex-1 bg-amber-50 rounded-xl border border-amber-200 p-2.5 items-center">
              <Text className="text-[10.5px] font-bold uppercase text-amber-700">
                Awaiting
              </Text>
              <Text className="text-base font-extrabold text-amber-700">
                {stats.awaiting}
              </Text>
            </View>
            <View className="flex-1 bg-violet-50 rounded-xl border border-violet-200 p-2.5 items-center">
              <Text className="text-[10.5px] font-bold uppercase text-violet-700">
                Verified
              </Text>
              <Text className="text-base font-extrabold text-violet-700">
                {stats.verified}
              </Text>
            </View>
          </View>

          {/* Scrollable Task Cards */}
          <ScrollView
            className="px-5 py-4 max-h-[420px]"
            contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
            showsVerticalScrollIndicator
          >
            {tasks.length === 0 ? (
              <View className="bg-slate-50 rounded-2xl border border-dashed border-slate-300 p-6 items-center">
                <Text className="text-sm font-bold text-slate-800 mb-1">
                  No tasks in this section yet
                </Text>
                <Text className="text-xs text-slate-500 text-center">
                  Use Quick assign below or tap Add Task on the main page to add
                  one.
                </Text>
              </View>
            ) : (
              tasks.map((task) => {
                const isEditing = editingTaskId === task.id;
                const bothDone = task.completed && task.verified;
                const metaParts = [
                  config.shortName,
                  config.showSectionCodeBadge
                    ? `${section.id} ${section.title}`
                    : section.title,
                ];
                if (task.completed && task.completedAt) {
                  metaParts.push(`Done ${formatShortTime(task.completedAt)}`);
                }
                if (task.verified && task.verifiedAt) {
                  metaParts.push(
                    `Verified ${formatShortTime(task.verifiedAt)}`,
                  );
                }

                return (
                  <View
                    key={task.id}
                    className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm gap-2.5"
                  >
                    {isEditing ? (
                      <View className="gap-2">
                        <TextInput
                          value={editDraft}
                          onChangeText={setEditDraft}
                          autoFocus
                          className="border border-trackerBlue rounded-xl px-3 py-2 text-sm text-slate-900 bg-white"
                          onSubmitEditing={() => {
                            const trimmed = editDraft.trim();
                            if (trimmed) {
                              onRenameTask(section.id, task.id, trimmed);
                              setEditingTaskId(null);
                            }
                          }}
                        />
                        <View className="flex-row gap-2">
                          <Pressable
                            onPress={() => {
                              const trimmed = editDraft.trim();
                              if (trimmed) {
                                onRenameTask(section.id, task.id, trimmed);
                                setEditingTaskId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-trackerBlue"
                          >
                            <Text className="text-white text-xs font-bold">
                              Save
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setEditingTaskId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100"
                          >
                            <Text className="text-slate-700 text-xs font-semibold">
                              Cancel
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <View className="flex-row items-center flex-wrap gap-1.5">
                        <Text className="text-[14.5px] font-bold text-slate-900 flex-1 min-w-[140px]">
                          {task.title}
                        </Text>
                        <View className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                          <Text className="text-[11px] font-semibold text-slate-600">
                            {task.tag}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            setEditingTaskId(task.id);
                            setEditDraft(task.title);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 active:bg-slate-200"
                          accessibilityLabel="Edit task name"
                        >
                          <Pencil size={13} color="#475569" />
                        </Pressable>
                        {bothDone ? (
                          <View className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200">
                            <Text className="text-[11px] font-bold text-emerald-700">
                              Completed Page
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    )}

                    <Text className="text-[11.5px] text-slate-500">
                      {metaParts.join(' • ')}
                    </Text>

                    <Pressable
                      onPress={() => onRemoveTask(section.id, task.id)}
                      className="self-start"
                    >
                      <Text className="text-xs font-semibold text-rose-600">
                        Remove task
                      </Text>
                    </Pressable>

                    {/* Controls */}
                    <View className="flex-row gap-2 pt-0.5">
                      <Pressable
                        onPress={() => setStatusPickerTask(task)}
                        className={`flex-1 h-10 px-3 rounded-xl border flex-row items-center justify-between ${
                          task.completed
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-amber-50 border-amber-200'
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            task.completed
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {task.completed ? 'Completed' : 'Not Completed'}
                        </Text>
                        <ChevronDown
                          size={14}
                          color={task.completed ? '#047857' : '#b45309'}
                        />
                      </Pressable>

                      <Pressable
                        onPress={() => onToggleVerified(section.id, task.id)}
                        className={`flex-1 h-10 px-3 rounded-xl border flex-row items-center justify-center gap-1.5 ${
                          task.verified
                            ? 'bg-violet-50 border-violet-300'
                            : task.completed
                              ? 'bg-blue-50 border-blue-200'
                              : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {task.verified ? (
                          <Check size={14} color="#7c3aed" strokeWidth={2.6} />
                        ) : (
                          <Clock
                            size={14}
                            color={task.completed ? '#2563eb' : '#64748b'}
                          />
                        )}
                        <Text
                          className={`text-xs font-bold ${
                            task.verified
                              ? 'text-violet-700'
                              : task.completed
                                ? 'text-trackerBlue'
                                : 'text-slate-600'
                          }`}
                        >
                          {task.verified ? 'Verified' : 'Pending Verification'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Sticky Footer: Quick assign */}
          <View className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 gap-2">
            <Text className="text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
              Quick assign:
            </Text>
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setQuickPickerOpen(true)}
                className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-200 flex-row items-center justify-between"
              >
                <Text
                  numberOfLines={1}
                  className={`text-xs flex-1 ${
                    quickAssignVal
                      ? 'font-semibold text-slate-900'
                      : 'text-slate-500'
                  }`}
                >
                  {quickAssignVal ||
                    (unusedPresets.length > 0
                      ? `Select an available task (${unusedPresets.length})...`
                      : 'All preset tasks added')}
                </Text>
                <ChevronDown size={14} color="#64748b" />
              </Pressable>

              <Pressable
                disabled={!quickAssignVal}
                onPress={() => {
                  if (!quickAssignVal) return;
                  onQuickAssign(section.id, quickAssignVal);
                  setQuickAssignVal('');
                }}
                className={`px-4 h-10 rounded-xl items-center justify-center ${
                  quickAssignVal ? 'bg-trackerBlue' : 'bg-slate-200'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    quickAssignVal ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  Assign
                </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>

      {/* Quick Assign Picker */}
      <SelectModal
        visible={quickPickerOpen}
        title="Quick Assign Task"
        options={quickAssignOptions}
        selectedValue={quickAssignVal}
        onSelect={(val) => {
          if (val === CUSTOM_SENTINEL) {
            setQuickAssignVal('');
            onRequestCustomAdd(section.id);
          } else {
            setQuickAssignVal(val);
          }
        }}
        onClose={() => setQuickPickerOpen(false)}
      />

      {/* Completion Status Picker */}
      <SelectModal
        visible={Boolean(statusPickerTask)}
        title="Completion Status"
        options={[
          { label: 'Not Completed', value: 'not_completed' },
          { label: 'Completed', value: 'completed' },
        ]}
        selectedValue={
          statusPickerTask?.completed ? 'completed' : 'not_completed'
        }
        onSelect={(val) => {
          if (statusPickerTask) {
            onSetStatus(section.id, statusPickerTask.id, val === 'completed');
          }
        }}
        onClose={() => setStatusPickerTask(null)}
      />
    </Modal>
  );
};

/* =========================================================
 * 2. ADD TASK MODAL
 * ========================================================= */
interface AddTaskModalProps {
  visible: boolean;
  config: TrackerConfig;
  initialSectionId?: string | null;
  forceCustom?: boolean;
  onClose: () => void;
  onSubmit: (secId: string, title: string, isCustom: boolean) => void;
}

export const AddTaskModal: React.FC<AddTaskModalProps> = ({
  visible,
  config,
  initialSectionId,
  forceCustom = false,
  onClose,
  onSubmit,
}) => {
  const defaultSec =
    initialSectionId && config.sections.some((s) => s.id === initialSectionId)
      ? initialSectionId
      : config.sections[0]?.id || '';

  const [secId, setSecId] = useState(defaultSec);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customError, setCustomError] = useState(false);
  const [listPickerOpen, setListPickerOpen] = useState(false);
  const [taskPickerOpen, setTaskPickerOpen] = useState(false);

  React.useEffect(() => {
    if (!visible) return;
    const nextSec =
      initialSectionId && config.sections.some((s) => s.id === initialSectionId)
        ? initialSectionId
        : config.sections[0]?.id || '';
    setSecId(nextSec);
    const def = config.sections.find((s) => s.id === nextSec);
    setSelectedPreset(forceCustom ? CUSTOM_SENTINEL : def?.presets[0] || CUSTOM_SENTINEL);
    setCustomTitle('');
    setCustomError(false);
  }, [visible, initialSectionId, forceCustom, config]);

  const currentSection = config.sections.find((s) => s.id === secId);

  const sectionOptions = useMemo<SelectOption[]>(
    () =>
      config.sections.map((s) => ({
        label: config.showSectionCodeBadge ? `${s.id} ${s.title}` : s.title,
        value: s.id,
      })),
    [config],
  );

  const taskOptions = useMemo<SelectOption[]>(() => {
    const presets = (currentSection?.presets || []).map((p) => ({
      label: p,
      value: p,
    }));
    presets.push({ label: '+ Add custom task...', value: CUSTOM_SENTINEL });
    return presets;
  }, [currentSection]);

  const isCustomMode = selectedPreset === CUSTOM_SENTINEL;

  const handleSubmit = () => {
    if (isCustomMode) {
      const trimmed = customTitle.trim();
      if (!trimmed) {
        setCustomError(true);
        return;
      }
      onSubmit(secId, trimmed, true);
    } else {
      onSubmit(secId, selectedPreset, false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-[440px] bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl"
        >
          <View className="px-5 py-4 border-b border-slate-200 flex-row items-center justify-between">
            <View>
              <Text className="text-[17px] font-extrabold text-slate-900">
                Add Task
              </Text>
              <Text className="text-xs text-slate-500 mt-0.5">
                Select List Name and Task List Name
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={16} color="#475569" />
            </Pressable>
          </View>

          <View className="p-5 gap-4">
            <View className="gap-1.5">
              <Text className="text-xs font-bold text-slate-700">
                List Name
              </Text>
              <Pressable
                onPress={() => setListPickerOpen(true)}
                className="h-11 px-3.5 rounded-xl bg-white border border-slate-200 flex-row items-center justify-between"
              >
                <Text numberOfLines={1} className="text-sm text-slate-900 flex-1">
                  {currentSection
                    ? config.showSectionCodeBadge
                      ? `${currentSection.id} ${currentSection.title}`
                      : currentSection.title
                    : 'Select list'}
                </Text>
                <ChevronDown size={15} color="#64748b" />
              </Pressable>
            </View>

            <View className="gap-1.5">
              <Text className="text-xs font-bold text-slate-700">
                Task List Name
              </Text>
              <Pressable
                onPress={() => setTaskPickerOpen(true)}
                className="h-11 px-3.5 rounded-xl bg-white border border-slate-200 flex-row items-center justify-between"
              >
                <Text numberOfLines={1} className="text-sm text-slate-900 flex-1">
                  {isCustomMode ? '+ Add custom task...' : selectedPreset}
                </Text>
                <ChevronDown size={15} color="#64748b" />
              </Pressable>
            </View>

            {isCustomMode ? (
              <View className="gap-1.5">
                <Text className="text-xs font-bold text-slate-700">
                  Custom task name
                </Text>
                <TextInput
                  value={customTitle}
                  onChangeText={(val) => {
                    setCustomTitle(val);
                    if (customError && val.trim()) setCustomError(false);
                  }}
                  placeholder="Type custom task name..."
                  placeholderTextColor="#94a3b8"
                  autoFocus
                  onSubmitEditing={handleSubmit}
                  className="h-11 px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
                {customError ? (
                  <Text className="text-xs font-semibold text-rose-600">
                    Please enter a task name.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex-row justify-end gap-2.5">
            <Pressable
              onPress={onClose}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200"
            >
              <Text className="text-xs font-bold text-slate-700">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              className="px-5 py-2.5 rounded-xl bg-trackerBlue"
            >
              <Text className="text-xs font-bold text-white">Add</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>

      <SelectModal
        visible={listPickerOpen}
        title="Select List Name"
        options={sectionOptions}
        selectedValue={secId}
        onSelect={(val) => {
          setSecId(val);
          const nextDef = config.sections.find((s) => s.id === val);
          setSelectedPreset(nextDef?.presets[0] || CUSTOM_SENTINEL);
          setCustomError(false);
        }}
        onClose={() => setListPickerOpen(false)}
      />

      <SelectModal
        visible={taskPickerOpen}
        title="Select Task List Name"
        options={taskOptions}
        selectedValue={selectedPreset}
        onSelect={(val) => {
          setSelectedPreset(val);
          setCustomError(false);
        }}
        onClose={() => setTaskPickerOpen(false)}
      />
    </Modal>
  );
};

/* =========================================================
 * 3. RESET CONFIRMATION MODAL
 * ========================================================= */
interface ResetConfirmModalProps {
  visible: boolean;
  config: TrackerConfig;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ResetConfirmModal: React.FC<ResetConfirmModalProps> = ({
  visible,
  config,
  onCancel,
  onConfirm,
}) => {
  const defaultCount = config.sections.reduce(
    (sum, s) => sum + s.defaults.length,
    0,
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        onPress={onCancel}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-[400px] bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl"
        >
          <View className="p-5 gap-3">
            <View className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 items-center justify-center">
              <RotateCcw size={20} color="#be123c" />
            </View>
            <View>
              <Text className="text-[17px] font-extrabold text-slate-900">
                Reset all data?
              </Text>
              <Text className="text-[13px] text-slate-500 mt-1.5 leading-5">
                This restores all {config.sections.length} sections in{' '}
                {config.name} to their {defaultCount} default tasks and clears
                the Completed Page.
              </Text>
            </View>
          </View>

          <View className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex-row justify-end gap-2.5">
            <Pressable
              onPress={onCancel}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200"
            >
              <Text className="text-xs font-bold text-slate-700">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              className="px-4 py-2.5 rounded-xl bg-rose-600"
            >
              <Text className="text-xs font-bold text-white">Reset All</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};
