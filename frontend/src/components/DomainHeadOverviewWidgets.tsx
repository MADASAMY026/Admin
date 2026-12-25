import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  Layers,
  ShieldCheck,
  User,
  X,
} from 'lucide-react-native';
import { SectionIconKey, UnifiedTask } from '../types';
import { formatFullTime } from '../utils/formatters';
import { useResponsive } from '../hooks/useResponsive';
import { SectionIcon } from './SectionIcon';

export interface DepartmentPerfSummary {
  id: string;
  name: string;
  staffName: string;
  icon: SectionIconKey;
  totalTasks: number;
  completedTasks: number;
  verifiedTasks: number;
  pendingVerification: number;
  compPct: number;
  verPct: number;
}

function formatPendingDuration(completedAtIso: string | null): string {
  if (!completedAtIso) return 'Just now';
  const diffMs = Date.now() - new Date(completedAtIso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m pending`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h pending`;
  const days = Math.floor(hrs / 24);
  return `${days}d pending`;
}

/* =========================================================
 * 1. QUICK ACTIONS BAR
 * ========================================================= */
interface QuickActionsBarProps {
  pendingCount: number;
  onReviewPending: () => void;
  onViewAllDepartments: () => void;
  onOpenHistory: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
}

export const QuickActionsBar: React.FC<QuickActionsBarProps> = ({
  pendingCount,
  onReviewPending,
  onViewAllDepartments,
  onOpenHistory,
  onExportExcel,
  onExportPdf,
}) => {
  return (
    <View className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Quick Actions
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Pressable
          onPress={onReviewPending}
          className="px-3.5 py-2 rounded-xl bg-maroon flex-row items-center gap-1.5 active:opacity-85"
        >
          <ShieldCheck size={14} color="#ffffff" />
          <Text className="text-white text-xs font-bold">
            Review Pending Tasks ({pendingCount})
          </Text>
        </Pressable>

        <Pressable
          onPress={onViewAllDepartments}
          className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1.5 active:bg-slate-100"
        >
          <Layers size={14} color="#334155" />
          <Text className="text-slate-700 text-xs font-bold">
            View All Departments
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenHistory}
          className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1.5 active:bg-slate-100"
        >
          <History size={14} color="#334155" />
          <Text className="text-slate-700 text-xs font-bold">
            Verification History
          </Text>
        </Pressable>

        <Pressable
          onPress={onExportExcel}
          className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 flex-row items-center gap-1.5 active:opacity-80"
        >
          <FileSpreadsheet size={14} color="#047857" />
          <Text className="text-emerald-700 text-xs font-bold">
            Export Excel
          </Text>
        </Pressable>

        <Pressable
          onPress={onExportPdf}
          className="px-3.5 py-2 rounded-xl bg-maroon-soft border border-maroon-border flex-row items-center gap-1.5 active:opacity-80"
        >
          <FileText size={14} color="#7b0323" />
          <Text className="text-maroon text-xs font-bold">Export PDF</Text>
        </Pressable>
      </View>
    </View>
  );
};

/* =========================================================
 * 2. DEPARTMENT PERFORMANCE GRID
 * ========================================================= */
interface DepartmentPerformanceGridProps {
  departments: DepartmentPerfSummary[];
  onSelectDepartment: (deptId: string) => void;
}

export const DepartmentPerformanceGrid: React.FC<
  DepartmentPerformanceGridProps
> = ({ departments, onSelectDepartment }) => {
  const { isMobile, isTablet } = useResponsive();

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-[17px] font-extrabold text-slate-900">
            Department Performance
          </Text>
          <Text className="text-xs text-slate-500">
            Click any department to open its verification workspace
          </Text>
        </View>
      </View>

      <View className="flex-row flex-wrap gap-3">
        {departments.map((dept) => (
          <Pressable
            key={dept.id}
            onPress={() => onSelectDepartment(dept.id)}
            style={{
              width: isMobile ? '100%' : isTablet ? '48.5%' : '32%',
            }}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm gap-3.5 active:bg-slate-50"
          >
            {/* Card Header */}
            <View className="flex-row items-start justify-between gap-2.5">
              <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
                <View className="w-10 h-10 rounded-xl bg-maroon-soft border border-maroon-border items-center justify-center shrink-0">
                  <SectionIcon name={dept.icon} size={19} color="#7b0323" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text
                    numberOfLines={1}
                    className="text-[14px] font-extrabold text-slate-900"
                  >
                    {dept.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-xs font-semibold text-slate-500"
                  >
                    {dept.staffName}
                  </Text>
                </View>
              </View>
            </View>

            {/* Mini Counters */}
            <View className="flex-row gap-1.5">
              <View className="flex-1 bg-slate-50 rounded-xl border border-slate-200/80 py-2 px-2 items-center">
                <Text className="text-[10px] font-bold uppercase text-slate-400">
                  Total
                </Text>
                <Text className="text-sm font-extrabold text-slate-900">
                  {dept.totalTasks}
                </Text>
              </View>
              <View className="flex-1 bg-slate-50 rounded-xl border border-slate-200/80 py-2 px-2 items-center">
                <Text className="text-[10px] font-bold uppercase text-slate-400">
                  Done
                </Text>
                <Text className="text-sm font-extrabold text-slate-900">
                  {dept.completedTasks}
                </Text>
              </View>
              <View className="flex-1 bg-amber-50 rounded-xl border border-amber-200 py-2 px-2 items-center">
                <Text className="text-[10px] font-bold uppercase text-amber-700">
                  Pending
                </Text>
                <Text className="text-sm font-extrabold text-amber-700">
                  {dept.pendingVerification}
                </Text>
              </View>
              <View className="flex-1 bg-verified-soft rounded-xl border border-verified-border py-2 px-2 items-center">
                <Text className="text-[10px] font-bold uppercase text-verified">
                  Verified
                </Text>
                <Text className="text-sm font-extrabold text-verified">
                  {dept.verifiedTasks}
                </Text>
              </View>
            </View>

            {/* Dual Progress Bars */}
            <View className="gap-2">
              <View className="gap-1">
                <View className="flex-row justify-between">
                  <Text className="text-[11px] font-semibold text-slate-500">
                    Completion Progress
                  </Text>
                  <Text className="text-[11px] font-extrabold text-maroon">
                    {dept.compPct}%
                  </Text>
                </View>
                <View className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <View
                    style={{ width: `${dept.compPct}%` }}
                    className="h-full rounded-full bg-maroon"
                  />
                </View>
              </View>

              <View className="gap-1">
                <View className="flex-row justify-between">
                  <Text className="text-[11px] font-semibold text-slate-500">
                    Verification Progress
                  </Text>
                  <Text className="text-[11px] font-extrabold text-verified">
                    {dept.verPct}%
                  </Text>
                </View>
                <View className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <View
                    style={{ width: `${dept.verPct}%` }}
                    className="h-full rounded-full bg-verified"
                  />
                </View>
              </View>
            </View>

            {/* View Details CTA */}
            <View className="pt-1 border-t border-slate-100 flex-row items-center justify-between">
              <Text className="text-xs font-bold text-maroon">
                View Details
              </Text>
              <ArrowRight size={14} color="#7b0323" />
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

/* =========================================================
 * 3. PENDING VERIFICATION CENTER
 * ========================================================= */
interface PendingVerificationCenterProps {
  pendingTasks: UnifiedTask[];
  onVerifyTask: (task: UnifiedTask) => void;
  onViewTaskDetails: (task: UnifiedTask) => void;
  onOpenHistory: () => void;
}

export const PendingVerificationCenter: React.FC<
  PendingVerificationCenterProps
> = ({ pendingTasks, onVerifyTask, onViewTaskDetails, onOpenHistory }) => {
  const { isMobile } = useResponsive();

  return (
    <View className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <View className="p-4 sm:p-5 border-b border-slate-200 flex-row items-center justify-between gap-3 flex-wrap">
        <View className="flex-row items-center gap-2.5">
          <View className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 items-center justify-center">
            <Clock size={18} color="#c26a0a" />
          </View>
          <View>
            <View className="flex-row items-center gap-2">
              <Text className="text-[16px] font-extrabold text-slate-900">
                Pending Verifications
              </Text>
              <View className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
                <Text className="text-[11px] font-bold text-brandAmber">
                  {pendingTasks.length}
                </Text>
              </View>
            </View>
            <Text className="text-xs text-slate-500">
              Completed staff tasks awaiting Domain Head approval
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onOpenHistory}
          className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1.5 active:bg-slate-100"
        >
          <History size={14} color="#475569" />
          <Text className="text-xs font-bold text-slate-700">
            Verification History
          </Text>
        </Pressable>
      </View>

      {pendingTasks.length === 0 ? (
        <View className="p-8 items-center">
          <View className="w-11 h-11 rounded-2xl bg-verified-soft border border-verified-border items-center justify-center mb-2.5">
            <Check size={20} color="#0a8754" strokeWidth={2.5} />
          </View>
          <Text className="text-sm font-bold text-slate-900 mb-0.5">
            No pending verifications
          </Text>
          <Text className="text-xs text-slate-500 text-center">
            All completed staff tasks have been verified.
          </Text>
        </View>
      ) : (
        pendingTasks.map((task, idx) => (
          <View
            key={task.id}
            className={`p-4 sm:px-5 ${
              isMobile
                ? 'flex-col gap-3'
                : 'flex-row items-center justify-between gap-4'
            } ${
              idx < pendingTasks.length - 1 ? 'border-b border-slate-100' : ''
            }`}
          >
            <View className="flex-1 min-w-0 gap-1">
              <Text className="text-[14.5px] font-bold text-slate-900">
                {task.title}
              </Text>
              <View className="flex-row items-center flex-wrap gap-2">
                <View className="px-2 py-0.5 rounded-md bg-maroon-soft border border-maroon-border">
                  <Text className="text-[11px] font-bold text-maroon">
                    {task.departmentName}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <User size={12} color="#475569" />
                  <Text className="text-xs font-semibold text-slate-700">
                    {task.staffName}
                  </Text>
                </View>
                <Text className="text-[11.5px] text-slate-500">
                  {formatFullTime(task.completedAt)}
                </Text>
                <View className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                  <Text className="text-[10.5px] font-bold text-amber-700">
                    {formatPendingDuration(task.completedAt)}
                  </Text>
                </View>
              </View>
            </View>

            <View className="flex-row items-center gap-2 shrink-0">
              <Pressable
                onPress={() => onViewTaskDetails(task)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1 active:bg-slate-100"
              >
                <Eye size={14} color="#475569" />
                <Text className="text-xs font-bold text-slate-700">
                  Details
                </Text>
              </Pressable>

              <Pressable
                onPress={() => onVerifyTask(task)}
                className="px-4 py-2 rounded-xl bg-maroon flex-row items-center gap-1.5 active:opacity-85"
              >
                <Check size={14} color="#ffffff" strokeWidth={2.6} />
                <Text className="text-xs font-bold text-white">Verify</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </View>
  );
};

/* =========================================================
 * 4. TASK DETAILS MODAL & VERIFICATION HISTORY MODAL
 * ========================================================= */
interface TaskDetailsModalProps {
  task: UnifiedTask | null;
  onClose: () => void;
  onVerify: (task: UnifiedTask) => void;
}

export const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({
  task,
  onClose,
  onVerify,
}) => {
  if (!task) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-[440px] bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl"
        >
          <View className="px-5 py-4 border-b border-slate-200 flex-row items-center justify-between">
            <Text className="text-[16px] font-extrabold text-slate-900">
              Task Verification Details
            </Text>
            <Pressable
              onPress={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={16} color="#475569" />
            </Pressable>
          </View>

          <View className="p-5 gap-3">
            <View>
              <Text className="text-[11px] font-bold uppercase text-slate-400">
                Task Name
              </Text>
              <Text className="text-base font-extrabold text-slate-900 mt-0.5">
                {task.title}
              </Text>
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-[11px] font-bold uppercase text-slate-400">
                  Department
                </Text>
                <Text className="text-xs font-bold text-slate-800 mt-0.5">
                  {task.departmentName}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-[11px] font-bold uppercase text-slate-400">
                  Staff Member
                </Text>
                <Text className="text-xs font-bold text-slate-800 mt-0.5">
                  {task.staffName}
                </Text>
              </View>
            </View>

            <View>
              <Text className="text-[11px] font-bold uppercase text-slate-400">
                Category
              </Text>
              <Text className="text-xs font-semibold text-slate-700 mt-0.5">
                {task.sectionTitle}
              </Text>
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-[11px] font-bold uppercase text-slate-400">
                  Completed At
                </Text>
                <Text className="text-xs font-semibold text-slate-700 mt-0.5">
                  {task.completedAt ? formatFullTime(task.completedAt) : '—'}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-[11px] font-bold uppercase text-slate-400">
                  Verified At
                </Text>
                <Text className="text-xs font-semibold text-slate-700 mt-0.5">
                  {task.verifiedAt ? formatFullTime(task.verifiedAt) : 'Pending'}
                </Text>
              </View>
            </View>
          </View>

          <View className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex-row justify-end gap-2">
            <Pressable
              onPress={onClose}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200"
            >
              <Text className="text-xs font-bold text-slate-700">Close</Text>
            </Pressable>
            {task.completed && !task.verified ? (
              <Pressable
                onPress={() => {
                  onVerify(task);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-maroon flex-row items-center gap-1.5"
              >
                <Check size={14} color="#ffffff" strokeWidth={2.5} />
                <Text className="text-xs font-bold text-white">Verify Now</Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

interface VerificationHistoryModalProps {
  visible: boolean;
  verifiedTasks: UnifiedTask[];
  onClose: () => void;
}

export const VerificationHistoryModal: React.FC<
  VerificationHistoryModalProps
> = ({ visible, verifiedTasks, onClose }) => {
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
          className="w-full max-w-[560px] max-h-[82%] bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl"
        >
          <View className="px-5 py-4 border-b border-slate-200 flex-row items-center justify-between">
            <View>
              <Text className="text-[16px] font-extrabold text-slate-900">
                Verification History
              </Text>
              <Text className="text-xs text-slate-500">
                {verifiedTasks.length} verified{' '}
                {verifiedTasks.length === 1 ? 'task' : 'tasks'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={16} color="#475569" />
            </Pressable>
          </View>

          <ScrollView className="p-4" contentContainerStyle={{ gap: 10 }}>
            {verifiedTasks.length === 0 ? (
              <View className="py-10 items-center">
                <Text className="text-sm font-bold text-slate-700">
                  No verified tasks yet
                </Text>
                <Text className="text-xs text-slate-500 mt-1">
                  Tasks verified by Domain Head will appear here.
                </Text>
              </View>
            ) : (
              verifiedTasks.map((t) => (
                <View
                  key={t.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 gap-1"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-sm font-bold text-slate-900 flex-1">
                      {t.title}
                    </Text>
                    <View className="px-2 py-0.5 rounded-full bg-verified-soft border border-verified-border">
                      <Text className="text-[10.5px] font-bold text-verified">
                        Verified
                      </Text>
                    </View>
                  </View>
                  <Text className="text-xs text-slate-600">
                    {t.departmentName} • {t.staffName}
                  </Text>
                  <Text className="text-[11px] text-slate-400">
                    Completed: {formatFullTime(t.completedAt)} • Verified:{' '}
                    {formatFullTime(t.verifiedAt)}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};
