import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Activity, BarChart3, CheckCircle2, Clock } from 'lucide-react-native';
import { UnifiedTask } from '../types';
import { TRACKER_CONFIGS } from '../data/trackersData';
import { formatFullTime } from '../utils/formatters';
import { useResponsive } from '../hooks/useResponsive';

interface DomainHeadAnalyticsProps {
  tasks: UnifiedTask[];
}

interface ActivityItem {
  id: string;
  staffName: string;
  departmentName: string;
  description: string;
  timestampIso: string;
  status: 'Verified' | 'Pending Verification';
}

export const DomainHeadAnalytics: React.FC<DomainHeadAnalyticsProps> = ({
  tasks,
}) => {
  const { isMobile, isDesktop } = useResponsive();

  const statusBreakdown = useMemo(() => {
    const total = tasks.length;
    const verified = tasks.filter((t) => t.completed && t.verified).length;
    const pending = tasks.filter((t) => t.completed && !t.verified).length;
    const notCompleted = tasks.filter((t) => !t.completed).length;

    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return {
      total,
      verified,
      pending,
      notCompleted,
      verifiedPct: pct(verified),
      pendingPct: pct(pending),
      notCompletedPct: pct(notCompleted),
    };
  }, [tasks]);

  const deptComparison = useMemo(() => {
    return TRACKER_CONFIGS.map((cfg) => {
      const deptTasks = tasks.filter((t) => t.departmentId === cfg.id);
      const total = deptTasks.length;
      const completed = deptTasks.filter((t) => t.completed).length;
      const verified = deptTasks.filter((t) => t.completed && t.verified).length;
      const compPct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const verPct = total > 0 ? Math.round((verified / total) * 100) : 0;
      return {
        id: cfg.id,
        name: cfg.name,
        shortLabel:
          cfg.id === 'pro'
            ? 'PRO'
            : cfg.id === 'principals-pa'
              ? "Principal's PA"
              : cfg.name,
        compPct,
        verPct,
        completed,
        verified,
        total,
      };
    });
  }, [tasks]);

  const recentActivities = useMemo<ActivityItem[]>(() => {
    const events: ActivityItem[] = [];

    tasks.forEach((t) => {
      if (t.completed && t.completedAt) {
        events.push({
          id: `${t.id}-completed`,
          staffName: t.staffName,
          departmentName: t.departmentName,
          description: `Completed ${t.title}`,
          timestampIso: t.completedAt,
          status: t.verified ? 'Verified' : 'Pending Verification',
        });
      }
      if (t.verified && t.verifiedAt) {
        events.push({
          id: `${t.id}-verified`,
          staffName: 'Domain Head',
          departmentName: t.departmentName,
          description: `Verified ${t.title} (${t.staffName})`,
          timestampIso: t.verifiedAt,
          status: 'Verified',
        });
      }
    });

    return events
      .sort(
        (a, b) =>
          new Date(b.timestampIso).getTime() -
          new Date(a.timestampIso).getTime(),
      )
      .slice(0, 8);
  }, [tasks]);

  return (
    <View className="gap-4">
      {/* Row 1: Department Completion & Comparison Chart + Verification Status Breakdown */}
      <View className={`gap-4 ${isDesktop ? 'flex-row' : 'flex-col'}`}>
        {/* A & C: Department Completion & Verification Comparison */}
        <View className="flex-1 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm gap-4">
          <View className="flex-row items-center justify-between gap-2 flex-wrap">
            <View className="flex-row items-center gap-2">
              <View className="w-8 h-8 rounded-lg bg-maroon-soft border border-maroon-border items-center justify-center">
                <BarChart3 size={16} color="#7b0323" />
              </View>
              <View>
                <Text className="text-[15px] font-extrabold text-slate-900">
                  Department Analytics
                </Text>
                <Text className="text-[11.5px] text-slate-500">
                  Completion vs Verification across departments
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-3">
              <View className="flex-row items-center gap-1.5">
                <View className="w-2.5 h-2.5 rounded-full bg-maroon" />
                <Text className="text-[11px] font-semibold text-slate-600">
                  Completed
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <View className="w-2.5 h-2.5 rounded-full bg-verified" />
                <Text className="text-[11px] font-semibold text-slate-600">
                  Verified
                </Text>
              </View>
            </View>
          </View>

          <View className="gap-3">
            {deptComparison.map((d) => (
              <View key={d.id} className="gap-1.5">
                <View className="flex-row items-center justify-between">
                  <Text
                    numberOfLines={1}
                    className="text-xs font-bold text-slate-800 flex-1 pr-2"
                  >
                    {d.shortLabel}
                  </Text>
                  <Text className="text-[11px] font-semibold text-slate-500">
                    {d.compPct}% done • {d.verPct}% verified
                  </Text>
                </View>
                <View className="gap-1">
                  <View className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <View
                      style={{ width: `${d.compPct}%` }}
                      className="h-full rounded-full bg-maroon"
                    />
                  </View>
                  <View className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <View
                      style={{ width: `${d.verPct}%` }}
                      className="h-full rounded-full bg-verified"
                    />
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* B: Verification Status Breakdown + D: Recent Activity */}
        <View className="flex-1 gap-4">
          <View className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm gap-3.5">
            <Text className="text-[15px] font-extrabold text-slate-900">
              Verification Status Breakdown
            </Text>

            {/* Stacked Progress Bar */}
            <View className="h-3.5 rounded-full bg-slate-100 overflow-hidden flex-row">
              {statusBreakdown.verifiedPct > 0 ? (
                <View
                  style={{ width: `${statusBreakdown.verifiedPct}%` }}
                  className="h-full bg-verified"
                />
              ) : null}
              {statusBreakdown.pendingPct > 0 ? (
                <View
                  style={{ width: `${statusBreakdown.pendingPct}%` }}
                  className="h-full bg-amber-500"
                />
              ) : null}
              {statusBreakdown.notCompletedPct > 0 ? (
                <View
                  style={{ width: `${statusBreakdown.notCompletedPct}%` }}
                  className="h-full bg-slate-300"
                />
              ) : null}
            </View>

            <View className={`gap-2 ${isMobile ? 'flex-col' : 'flex-row'}`}>
              <View className="flex-1 p-2.5 rounded-xl bg-verified-soft border border-verified-border">
                <Text className="text-[10.5px] font-bold uppercase text-verified">
                  Verified
                </Text>
                <Text className="text-lg font-extrabold text-slate-900">
                  {statusBreakdown.verified}{' '}
                  <Text className="text-xs font-semibold text-slate-500">
                    ({statusBreakdown.verifiedPct}%)
                  </Text>
                </Text>
              </View>

              <View className="flex-1 p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                <Text className="text-[10.5px] font-bold uppercase text-amber-700">
                  Pending
                </Text>
                <Text className="text-lg font-extrabold text-slate-900">
                  {statusBreakdown.pending}{' '}
                  <Text className="text-xs font-semibold text-slate-500">
                    ({statusBreakdown.pendingPct}%)
                  </Text>
                </Text>
              </View>

              <View className="flex-1 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <Text className="text-[10.5px] font-bold uppercase text-slate-500">
                  Not Completed
                </Text>
                <Text className="text-lg font-extrabold text-slate-900">
                  {statusBreakdown.notCompleted}{' '}
                  <Text className="text-xs font-semibold text-slate-500">
                    ({statusBreakdown.notCompletedPct}%)
                  </Text>
                </Text>
              </View>
            </View>
          </View>

          {/* Recent Activity Feed */}
          <View className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm gap-3">
            <View className="flex-row items-center gap-2">
              <View className="w-8 h-8 rounded-lg bg-maroon-soft border border-maroon-border items-center justify-center">
                <Activity size={16} color="#7b0323" />
              </View>
              <View>
                <Text className="text-[15px] font-extrabold text-slate-900">
                  Recent Activity
                </Text>
                <Text className="text-[11.5px] text-slate-500">
                  Live completion &amp; verification timeline
                </Text>
              </View>
            </View>

            {recentActivities.length === 0 ? (
              <View className="py-5 items-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <Text className="text-xs font-semibold text-slate-500">
                  No staff completion or verification events recorded yet.
                </Text>
              </View>
            ) : (
              <View className="gap-2.5">
                {recentActivities.map((act) => (
                  <View
                    key={act.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex-row items-start justify-between gap-2.5"
                  >
                    <View className="flex-1 min-w-0 gap-0.5">
                      <View className="flex-row items-center gap-1.5 flex-wrap">
                        <Text className="text-xs font-extrabold text-slate-900">
                          {act.staffName}
                        </Text>
                        <Text className="text-[11px] font-semibold text-slate-400">
                          •
                        </Text>
                        <Text className="text-[11px] font-semibold text-maroon">
                          {act.departmentName}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={2}
                        className="text-xs font-medium text-slate-700"
                      >
                        {act.description}
                      </Text>
                      <Text className="text-[10.5px] text-slate-400">
                        {formatFullTime(act.timestampIso)}
                      </Text>
                    </View>

                    <View
                      className={`px-2 py-0.5 rounded-full border flex-row items-center gap-1 shrink-0 ${
                        act.status === 'Verified'
                          ? 'bg-verified-soft border-verified-border'
                          : 'bg-amber-50 border-amber-200'
                      }`}
                    >
                      {act.status === 'Verified' ? (
                        <CheckCircle2 size={11} color="#0a8754" />
                      ) : (
                        <Clock size={11} color="#b45309" />
                      )}
                      <Text
                        className={`text-[10.5px] font-bold ${
                          act.status === 'Verified'
                            ? 'text-verified'
                            : 'text-amber-700'
                        }`}
                      >
                        {act.status}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};
