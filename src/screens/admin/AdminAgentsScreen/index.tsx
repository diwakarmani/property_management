import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ReasonModal from '@/components/common/ReasonModal';
import {
  AdminService,
  type AgentApplicationDTO,
  type AgentSummaryDTO,
} from '@/api/services/admin.service';
import { toast } from '@/utils/toast';
import { colors, spacing, typography } from '@/theme';

type Tab = 'applications' | 'agents';
type ReasonTarget =
  | { kind: 'reject'; id: number; name: string }
  | { kind: 'suspend'; id: number; name: string }
  | null;

const KEYS = {
  applications: ['admin', 'agent-applications', 'PENDING'] as const,
  agents: ['admin', 'agents'] as const,
};

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

type Page<T> = { content?: T[]; last?: boolean; pageNumber?: number } | undefined;
const nextPage = <T,>(last: Page<T>, all: Page<T>[]) =>
  last && last.last === false ? (last.pageNumber ?? all.length - 1) + 1 : undefined;
const flatten = <T,>(pages?: Page<T>[]) => (pages ?? []).flatMap((p) => p?.content ?? []);

const messageOf = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
  'That did not work. Please try again.';

/**
 * Admin: review agent applications, suspend and reinstate agents (ADR-0004). Every decision
 * is confirmed; rejecting and suspending need a reason the person will see.
 */
const AdminAgentsScreen = ({ navigation }: any) => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('applications');
  const [reasonFor, setReasonFor] = useState<ReasonTarget>(null);

  // Paged: newest first, so without paging the longest-waiting applications would be hidden.
  const applications = useInfiniteQuery({
    queryKey: KEYS.applications,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      (await AdminService.listAgentApplications('PENDING', pageParam)).data.data,
    getNextPageParam: nextPage,
  });
  const agents = useInfiniteQuery({
    queryKey: KEYS.agents,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      (await AdminService.listAgents(undefined, pageParam)).data.data,
    getNextPageParam: nextPage,
    enabled: tab === 'agents',
  });
  const applicationRows = flatten(applications.data?.pages);
  const agentRows = flatten(agents.data?.pages);
  const pendingTotal = applications.data?.pages[0]?.totalElements ?? applicationRows.length;

  const refreshAll = useCallback(() => {
    void qc.invalidateQueries({ queryKey: KEYS.applications });
    void qc.invalidateQueries({ queryKey: KEYS.agents });
  }, [qc]);

  const decide = useMutation({
    mutationFn: async (action: {
      kind: 'approve' | 'reject' | 'suspend' | 'reinstate';
      id: number;
      reason?: string;
    }) => {
      switch (action.kind) {
        case 'approve':
          return AdminService.approveAgentApplication(action.id);
        case 'reject':
          return AdminService.rejectAgentApplication(action.id, action.reason ?? '');
        case 'suspend':
          return AdminService.suspendAgent(action.id, action.reason ?? '');
        case 'reinstate':
          return AdminService.reinstateAgent(action.id);
      }
    },
    onSuccess: () => {
      setReasonFor(null);
      refreshAll();
    },
    onError: (error) => Alert.alert('Not done', messageOf(error)),
  });

  const approve = (a: AgentApplicationDTO) =>
    Alert.alert(
      `Approve ${a.applicantName ?? 'this applicant'}?`,
      'They become an agent at once and can list homes. We email them.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: () =>
            decide.mutate(
              { kind: 'approve', id: a.id as number },
              { onSuccess: () => toast.success('Application approved.') },
            ),
        },
      ],
    );

  const reinstate = (agent: AgentSummaryDTO) =>
    Alert.alert(
      `Reinstate ${agent.name ?? 'this agent'}?`,
      'Their listings return to the site with the status they had.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reinstate',
          onPress: () =>
            decide.mutate(
              { kind: 'reinstate', id: agent.id as number },
              { onSuccess: () => toast.success('Agent reinstated.') },
            ),
        },
      ],
    );

  const renderApplication = ({ item }: { item: AgentApplicationDTO }) => (
    <View style={styles.card} testID={`application-${item.id}`}>
      <Text style={styles.name}>{item.applicantName ?? 'Applicant'}</Text>
      <Text style={styles.meta}>{item.applicantEmail}</Text>
      <View style={styles.facts}>
        <Text style={styles.fact}>
          License {item.licenseNumber} ({item.licenseState})
        </Text>
        <Text style={styles.fact}>{item.brokerageName}</Text>
        {item.yearsExperience != null && (
          <Text style={styles.fact}>{item.yearsExperience} years</Text>
        )}
        {!!item.serviceAreas && <Text style={styles.fact}>Serves {item.serviceAreas}</Text>}
        <Text style={styles.metaSmall}>Sent {formatDate(item.createdAt)}</Text>
      </View>
      <Text style={styles.disclaimer}>
        Licenses are not checked with state registries automatically.
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.btn, styles.btnDanger]}
          onPress={() =>
            setReasonFor({ kind: 'reject', id: item.id as number, name: item.applicantName ?? '' })
          }
          accessibilityRole="button"
          accessibilityLabel={`Reject ${item.applicantName ?? 'application'}`}
        >
          <Text style={styles.btnDangerText}>Reject</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.btnPrimary]}
          onPress={() => approve(item)}
          accessibilityRole="button"
          accessibilityLabel={`Approve ${item.applicantName ?? 'application'}`}
        >
          <Text style={styles.btnPrimaryText}>Approve</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderAgent = ({ item }: { item: AgentSummaryDTO }) => {
    const suspended = item.status === 'SUSPENDED';
    return (
      <View style={styles.card} testID={`agent-${item.id}`}>
        <View style={styles.rowBetween}>
          <Text style={styles.name}>{item.name}</Text>
          <View style={[styles.badge, suspended ? styles.badgeWarn : styles.badgeOk]}>
            <Text style={[styles.badgeText, suspended ? styles.badgeWarnText : styles.badgeOkText]}>
              {suspended ? 'Suspended' : 'Active'}
            </Text>
          </View>
        </View>
        <Text style={styles.meta}>{item.email}</Text>
        {!!item.brokerageName && <Text style={styles.fact}>{item.brokerageName}</Text>}
        {suspended && !!item.suspensionReason && (
          <Text style={styles.fact}>
            Suspended {formatDate(item.suspendedAt)}: {item.suspensionReason}
          </Text>
        )}
        <View style={styles.actions}>
          {suspended ? (
            <TouchableOpacity
              style={[styles.btn, styles.btnPrimary]}
              onPress={() => reinstate(item)}
              accessibilityRole="button"
              accessibilityLabel={`Reinstate ${item.name}`}
            >
              <Text style={styles.btnPrimaryText}>Reinstate</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.btn, styles.btnDanger]}
              onPress={() =>
                setReasonFor({ kind: 'suspend', id: item.id as number, name: item.name ?? '' })
              }
              accessibilityRole="button"
              accessibilityLabel={`Suspend ${item.name}`}
            >
              <Text style={styles.btnDangerText}>Suspend</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const active = tab === 'applications' ? applications : agents;
  const empty =
    tab === 'applications'
      ? 'No applications waiting. New ones appear here and in your notifications.'
      : 'No agents yet.';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {navigation?.canGoBack?.() && (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        )}
        <Text style={styles.title} accessibilityRole="header">
          Agents
        </Text>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['applications', 'agents'] as Tab[]).map((t) => {
          const selected = t === tab;
          const count = t === 'applications' ? pendingTotal : undefined;
          return (
            <TouchableOpacity
              key={t}
              style={[styles.tab, selected && styles.tabActive]}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.tabText, selected && styles.tabTextActive]}>
                {t === 'applications' ? `Applications${count ? ` (${count})` : ''}` : 'All agents'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {active.isLoading ? (
        <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />
      ) : active.isError ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>Could not load this list.</Text>
          <TouchableOpacity onPress={() => active.refetch()} accessibilityRole="button">
            <Text style={styles.link}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : tab === 'applications' ? (
        <FlatList
          data={applicationRows}
          onEndReached={() => applications.hasNextPage && void applications.fetchNextPage()}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            applications.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} />
            ) : undefined
          }
          keyExtractor={(a) => String(a.id)}
          renderItem={renderApplication}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.emptyText}>{empty}</Text>}
          refreshControl={
            <RefreshControl refreshing={applications.isRefetching} onRefresh={refreshAll} />
          }
        />
      ) : (
        <FlatList
          data={agentRows}
          onEndReached={() => agents.hasNextPage && void agents.fetchNextPage()}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            agents.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined
          }
          keyExtractor={(a) => String(a.id)}
          renderItem={renderAgent}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.emptyText}>{empty}</Text>}
          refreshControl={
            <RefreshControl refreshing={agents.isRefetching} onRefresh={refreshAll} />
          }
        />
      )}
      <ReasonModal
        visible={reasonFor !== null}
        title={
          reasonFor?.kind === 'suspend'
            ? `Suspend ${reasonFor.name}?`
            : `Reject ${reasonFor?.name ?? ''}?`
        }
        prompt={
          reasonFor?.kind === 'suspend'
            ? 'Their listings leave the site and they cannot list until reinstated. They see this reason.'
            : 'They can correct it and apply again. They see this reason.'
        }
        confirmLabel={reasonFor?.kind === 'suspend' ? 'Suspend' : 'Reject'}
        busy={decide.isPending}
        onCancel={() => setReasonFor(null)}
        onConfirm={(reason) => {
          if (!reasonFor) return;
          decide.mutate(
            { kind: reasonFor.kind, id: reasonFor.id, reason },
            {
              onSuccess: () =>
                toast.success(
                  reasonFor.kind === 'suspend' ? 'Agent suspended.' : 'Application rejected.',
                ),
            },
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  tabs: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabActive: { borderColor: colors.primary, backgroundColor: colors.primarySurface },
  tabText: { fontWeight: typography.fontWeight.semibold, color: colors.textSecondary },
  tabTextActive: { color: colors.primary },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl, gap: spacing.sm },
  card: {
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    flexShrink: 1,
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  meta: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
  metaSmall: { fontSize: typography.fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  facts: { marginTop: spacing.xs, gap: 2 },
  fact: { fontSize: typography.fontSize.sm, color: colors.text },
  disclaimer: {
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  btn: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: colors.white, fontWeight: typography.fontWeight.bold },
  btnDanger: { borderWidth: 1.5, borderColor: colors.error, backgroundColor: colors.surface },
  btnDangerText: { color: colors.error, fontWeight: typography.fontWeight.bold },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeOk: { backgroundColor: '#DCFCE7' },
  badgeOkText: { color: '#166534' },
  badgeWarn: { backgroundColor: '#FEF3C7' },
  badgeWarnText: { color: '#92400E' },
  badgeText: { fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.bold },
  emptyWrap: { alignItems: 'center', marginTop: spacing.xl, gap: spacing.sm },
  emptyText: {
    textAlign: 'center',
    color: colors.textSecondary,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  link: { color: colors.primary, fontWeight: typography.fontWeight.semibold },
});

export default AdminAgentsScreen;
