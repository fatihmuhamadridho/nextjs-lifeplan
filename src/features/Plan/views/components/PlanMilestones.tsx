'use client';

import { useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import {
  Alert,
  Badge,
  Box,
  ActionIcon,
  Button,
  Group,
  Menu,
  Modal,
  NumberInput,
  Pagination,
  Paper,
  Progress,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck, IconChevronDown, IconDotsVertical, IconGripVertical, IconPlus } from '@tabler/icons-react';
import { DatePickerInput, MonthPickerInput, YearPickerInput } from '@mantine/dates';
import dayjs from 'dayjs';
import { useListPlans } from '@core/Plan/infrastructure/plan.hook';
import styles from './PlanMilestones.module.css';
import {
  usePlanMilestones,
  useAllPlanMilestones,
  usePlanMilestoneActions,
  type PlanMilestone as Milestone,
  type MilestoneInput,
} from '@core/Plan/infrastructure/plan-milestone.hook';

const statuses = ['To Do', 'In Progress', 'Completed', 'Failed'] as const;
const statusColors = { 'To Do': 'gray', 'In Progress': 'blue', Completed: 'teal', Failed: 'red' };
const milestoneStatus = (item: Milestone) =>
  item.status ??
  item.manualStatus ??
  (item.current >= item.target ? 'Completed' : item.current > 0 ? 'In Progress' : 'To Do');

function periodTiming(item: Milestone): 'past' | 'current' | 'upcoming' {
  const start = new Date(`${item.due}T00:00:00.000Z`);
  const end = new Date(start);
  if (item.period === 'Monthly') end.setUTCMonth(end.getUTCMonth() + 1);
  else if (item.period === 'Quarterly') end.setUTCMonth(end.getUTCMonth() + 3);
  else if (item.period === 'Yearly') end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCDate(end.getUTCDate() + 1);
  const now = Date.now();
  return now < start.getTime() ? 'upcoming' : now >= end.getTime() ? 'past' : 'current';
}

export function PlanMilestones({ planId = '', plans }: { planId?: string; plans?: { id: string; name: string }[] }) {
  const allPlans = !planId;
  const plansQuery = useListPlans();
  const availablePlans = plans ?? plansQuery.data?.data ?? [];
  const planQuery = usePlanMilestones(planId);
  const allQuery = useAllPlanMilestones(allPlans);
  const query = allPlans ? allQuery : planQuery;
  const { create, update, remove, reorder, reorderPeriod } = usePlanMilestoneActions(planId);
  const drag = useRef<{ id: string; startY: number; moved: boolean } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const periodDrag = useRef<{ index: number; startY: number } | null>(null);
  const [periodDrop, setPeriodDrop] = useState<{ from: number; to: number } | null>(null);
  const items = query.data?.data ?? [];
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [duplicating, setDuplicating] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const [filter, setFilter] = useState<string | null>('All periods');
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState(false);
  const [title, setTitle] = useState('');
  const [period, setPeriod] = useState<string | null>('Monthly');
  const [due, setDue] = useState<string | null>(null);
  const [quarter, setQuarter] = useState<string | null>(null);
  const [quarterYear, setQuarterYear] = useState<number | string>(new Date().getFullYear());
  const [target, setTarget] = useState<number | string>(1);
  const [progress, setProgress] = useState<number | string>(0);
  const [editingProgress, setEditingProgress] = useState<Milestone | null>(null);
  const [progressTarget, setProgressTarget] = useState<number | string>(1);
  const [successThreshold, setSuccessThreshold] = useState<number | string>(40);
  const [note, setNote] = useState('');
  const visible = filter === 'All periods' ? items : items.filter((item) => item.period === filter);
  const allGroups = Array.from(new Set(visible.map((item) => `${item.period}|${item.due}`))).map((key) => ({
    key,
    items: visible.filter((item) => `${item.period}|${item.due}` === key),
  }));
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(allGroups.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const groups = allGroups.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function periodAtPointer(event: PointerEvent<HTMLButtonElement>) {
    const rowGroup = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-milestone-period]');
    return rowGroup ? groups.findIndex((group) => group.key === rowGroup.dataset.milestonePeriod) : -1;
  }

  function clearPeriodDrag() {
    periodDrag.current = null;
    setPeriodDrop(null);
  }

  return (
    <Box mt="lg">
      <Group justify="space-between" align="flex-start" className={styles.heading}>
        <Box>
          <Title order={3}>Milestones</Title>
          <Text c="dimmed" size="sm" mt={4}>
            Define the outcomes you want to reach along the way.
          </Text>
        </Box>
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => {
            setEditing(null);
            setDuplicating(false);
            setSelectedPlan(null);
            setTitle('');
            setPeriod('Monthly');
            setDue(null);
            setQuarter(null);
            setTarget(1);
            setNote('');
            create.reset();
            update.reset();
            setOpened(true);
          }}
        >
          Add Milestone
        </Button>
      </Group>
      {query.isLoading && (
        <Text c="dimmed" mt="md">
          Loading milestones...
        </Text>
      )}
      {(query.isError || update.isError) && (
        <Alert color="red" mt="md">
          Unable to load or update milestones. Please try again.
        </Alert>
      )}
      {reorder.isError && (
        <Alert color="red" mt="md">
          Unable to change milestone order. Please try again.
        </Alert>
      )}
      {reorderPeriod.isError && (
        <Alert color="red" mt="md">
          Unable to change period order. Please try again.
        </Alert>
      )}
      <Paper className={styles.list}>
        <Group justify="space-between" className={styles.listHeader}>
          <Box>
            <Text fw={700}>Milestone plan</Text>
            <Text size="sm" c="dimmed">
              See your targets and results for each period.
            </Text>
          </Box>
          <Select
            aria-label="Filter milestones by period"
            value={filter}
            onChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
            allowDeselect={false}
            data={['All periods', 'Monthly', 'Quarterly', 'Yearly', 'Custom']}
            w={155}
          />
        </Group>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Period</th>
                <th>No.</th>
                <th>Milestone</th>
                <th>Progress</th>
                <th>Status</th>
                <th>Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            {groups.map((group, groupIndex) => (
              <tbody
                key={group.key}
                data-milestone-period={group.key}
                className={
                  periodDrop?.to === groupIndex
                    ? periodDrop.from < groupIndex
                      ? styles.periodDropAfter
                      : styles.periodDropBefore
                    : undefined
                }
              >
                {group.items.map((item, index) => {
                  const progress = Math.round((item.current / item.target) * 100);
                  const status = milestoneStatus(item);
                  const timing = periodTiming(item);
                  return (
                    <tr
                      key={item.id}
                      data-milestone-row={item.id}
                      className={`${status === 'Completed' ? styles.achieved : ''} ${draggingId === item.id ? styles.dragging : ''} ${dragTarget === item.id && draggingId !== item.id ? styles.dropTarget : ''}`}
                    >
                      {index === 0 && (
                        <th scope="rowgroup" rowSpan={group.items.length} className={`${styles.period} ${styles[timing]}`}>
                          <div className={styles.periodHeading}>
                            <span>{item.period}</span>
                            {allGroups.length > 1 && (
                              <>
                                <ActionIcon
                                  variant="subtle"
                                  size="xs"
                                  className={styles.periodDragHandle}
                                  aria-label={`Drag to reorder period ${item.period} ${item.due}`}
                                  disabled={reorderPeriod.isPending}
                                  onPointerDown={(event) => {
                                    if (event.button !== 0 || !event.isPrimary) return;
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                    periodDrag.current = { index: groupIndex, startY: event.clientY };
                                  }}
                                  onPointerMove={(event) => {
                                    const active = periodDrag.current;
                                    if (!active || Math.abs(event.clientY - active.startY) <= 5) return;
                                    const to = periodAtPointer(event);
                                    setPeriodDrop(to >= 0 && to !== active.index ? { from: active.index, to } : null);
                                  }}
                                  onPointerUp={(event) => {
                                    const active = periodDrag.current;
                                    clearPeriodDrag();
                                    if (!active || Math.abs(event.clientY - active.startY) <= 5) return;
                                    const to = periodAtPointer(event);
                                    if (to < 0 || to === active.index || reorderPeriod.isPending) return;
                                    reorderPeriod.mutate({
                                      id: item.id,
                                      targetId: groups[to].items[0].id,
                                      position: active.index < to ? 'after' : 'before',
                                    });
                                  }}
                                  onLostPointerCapture={clearPeriodDrag}
                                >
                                  <IconGripVertical size={16} />
                                </ActionIcon>
                                <Menu withinPortal position="bottom-end">
                                  <Menu.Target>
                                    <ActionIcon
                                      variant="subtle"
                                      size="xs"
                                      aria-label={`Actions for period ${item.period} ${item.due}`}
                                    >
                                      <IconDotsVertical size={14} />
                                    </ActionIcon>
                                  </Menu.Target>
                                  <Menu.Dropdown>
                                    <Menu.Item
                                      disabled={(currentPage - 1) * pageSize + groupIndex === 0 || reorderPeriod.isPending}
                                      onClick={() =>
                                        reorderPeriod.mutate(
                                          { id: item.id, targetId: allGroups[0].items[0].id, position: 'before' },
                                          { onSuccess: () => setPage(1) }
                                        )
                                      }
                                    >
                                      Move to first page
                                    </Menu.Item>
                                    <Menu.Item
                                      disabled={(currentPage - 1) * pageSize + groupIndex === 0 || reorderPeriod.isPending}
                                      onClick={() =>
                                        reorderPeriod.mutate({
                                          id: item.id,
                                          targetId: allGroups[(currentPage - 1) * pageSize + groupIndex - 1].items[0].id,
                                          position: 'before',
                                        })
                                      }
                                    >
                                      Move period up
                                    </Menu.Item>
                                    <Menu.Item
                                      disabled={(currentPage - 1) * pageSize + groupIndex === allGroups.length - 1 || reorderPeriod.isPending}
                                      onClick={() =>
                                        reorderPeriod.mutate({
                                          id: item.id,
                                          targetId: allGroups[(currentPage - 1) * pageSize + groupIndex + 1].items[0].id,
                                          position: 'after',
                                        })
                                      }
                                    >
                                      Move period down
                                    </Menu.Item>
                                    <Menu.Item
                                      disabled={(currentPage - 1) * pageSize + groupIndex === allGroups.length - 1 || reorderPeriod.isPending}
                                      onClick={() =>
                                        reorderPeriod.mutate(
                                          { id: item.id, targetId: allGroups[allGroups.length - 1].items[0].id, position: 'after' },
                                          { onSuccess: () => setPage(totalPages) }
                                        )
                                      }
                                    >
                                      Move to last page
                                    </Menu.Item>
                                  </Menu.Dropdown>
                                </Menu>
                              </>
                            )}
                          </div>
                          <strong>
                            {item.period === 'Quarterly'
                              ? `Q${Math.ceil((dayjs(item.due).month() + 1) / 3)} ${dayjs(item.due).year()}`
                              : dayjs(item.due).format(
                                  item.period === 'Monthly'
                                    ? 'MMM YYYY'
                                    : item.period === 'Yearly'
                                      ? 'YYYY'
                                      : 'DD MMM YYYY'
                                )}
                          </strong>
                          <small className={styles.periodTiming}>
                            {timing === 'past' ? 'Past' : timing === 'current' ? 'Current' : 'Upcoming'}
                          </small>
                          {(item.period === 'Quarterly' || item.period === 'Yearly') && (
                            <small className={styles.periodRange}>
                              {dayjs(item.due).format('MMM')} –{' '}
                              {dayjs(item.due)
                                .add(item.period === 'Quarterly' ? 2 : 11, 'month')
                                .format('MMM YYYY')}
                            </small>
                          )}
                          <small>
                            {group.items.filter((entry) => milestoneStatus(entry) === 'Completed').length} /{' '}
                            {group.items.length} achieved
                          </small>
                        </th>
                      )}
                      <td className={styles.index}>
                        {index + 1}
                        <ActionIcon
                          variant="subtle"
                          className={styles.dragHandle}
                          aria-label={`Drag to reorder ${item.title}. Use the milestone menu to move it with the keyboard.`}
                          disabled={reorder.isPending || group.items.length < 2}
                          onPointerDown={(event) => {
                            if (event.button !== 0) return;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            drag.current = { id: item.id, startY: event.clientY, moved: false };
                          }}
                          onPointerMove={(event) => {
                            if (!drag.current || Math.abs(event.clientY - drag.current.startY) <= 5) return;
                            drag.current.moved = true;
                            setDraggingId(drag.current.id);
                            const targetId = document
                              .elementFromPoint(event.clientX, event.clientY)
                              ?.closest<HTMLElement>('[data-milestone-row]')?.dataset.milestoneRow;
                            setDragTarget(
                              group.items.some((entry) => entry.id === targetId) ? (targetId ?? null) : null
                            );
                          }}
                          onPointerUp={(event) => {
                            const active = drag.current;
                            const targetId = document
                              .elementFromPoint(event.clientX, event.clientY)
                              ?.closest<HTMLElement>('[data-milestone-row]')?.dataset.milestoneRow;
                            drag.current = null;
                            setDraggingId(null);
                            setDragTarget(null);
                            if (!active?.moved || !targetId || targetId === active.id) return;
                            const from = group.items.findIndex((entry) => entry.id === active.id);
                            const to = group.items.findIndex((entry) => entry.id === targetId);
                            if (from >= 0 && to >= 0)
                              reorder.mutate({ id: active.id, targetId, position: from < to ? 'after' : 'before' });
                          }}
                          onPointerCancel={() => {
                            drag.current = null;
                            setDraggingId(null);
                            setDragTarget(null);
                          }}
                        >
                          <IconGripVertical size={17} />
                        </ActionIcon>
                      </td>
                      <td className={styles.title}>
                        {item.title}
                        {allPlans && (
                          <Text size="xs" c="dimmed" mt={4}>
                            Plan:{' '}
                            <Link href={`/plans/detail?id=${encodeURIComponent(item.planId)}&tab=milestones`}>
                              {plans?.find((plan) => plan.id === item.planId)?.name ?? 'View plan'}
                            </Link>
                          </Text>
                        )}
                      </td>
                      <td>
                        <Button
                          variant="subtle"
                          size="compact-xs"
                          onClick={() => {
                            setProgress(item.current);
                            setProgressTarget(item.target);
                            setSuccessThreshold(item.successThreshold ?? 40);
                            setEditingProgress(item);
                          }}
                        >
                          {item.current}/{item.target} ({progress}%)
                        </Button>
                        <Progress value={Math.min(100, progress)} size="xs" color={statusColors[status]} mt={4} />
                        <Text size="xs" c="dimmed">Success at {item.successThreshold ?? 40}%</Text>
                      </td>
                      <td>
                        <Menu withinPortal position="bottom-end" shadow="md">
                          <Menu.Target>
                            <UnstyledButton aria-label={`Change status for ${item.title}`}>
                              <Badge
                                variant="light"
                                style={{ width: 'max-content', maxWidth: 'none' }}
                                color={statusColors[status]}
                                rightSection={<IconChevronDown size={12} />}
                              >
                                {status}
                              </Badge>
                            </UnstyledButton>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Label>Change status</Menu.Label>
                            {statuses.map((value) => (
                              <Menu.Item
                                key={value}
                                color={statusColors[value]}
                                leftSection={item.manualStatus === value ? <IconCheck size={14} /> : undefined}
                                disabled={update.isPending}
                                onClick={() =>
                                  update.mutate({
                                    id: item.id,
                                    targetPlanId: item.planId,
                                    input: { manualStatus: value },
                                  })
                                }
                              >
                                {value}
                              </Menu.Item>
                            ))}
                            <Menu.Divider />
                            <Menu.Item
                              leftSection={!item.manualStatus ? <IconCheck size={14} /> : undefined}
                              disabled={update.isPending}
                              onClick={() =>
                                update.mutate({ id: item.id, targetPlanId: item.planId, input: { manualStatus: null } })
                              }
                            >
                              Automatic
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </td>
                      <td className={styles.note}>{item.note || '-'}</td>
                      <td>
                        <Menu withinPortal position="bottom-end">
                          <Menu.Target>
                            <ActionIcon
                              className={styles.rowActions}
                              variant="subtle"
                              aria-label={`Actions for ${item.title}`}
                            >
                              <IconDotsVertical size={16} />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Item
                              disabled={index === 0 || reorder.isPending}
                              onClick={() =>
                                reorder.mutate({ id: item.id, targetId: group.items[index - 1].id, position: 'before' })
                              }
                            >
                              Move up
                            </Menu.Item>
                            <Menu.Item
                              disabled={index === group.items.length - 1 || reorder.isPending}
                              onClick={() =>
                                reorder.mutate({ id: item.id, targetId: group.items[index + 1].id, position: 'after' })
                              }
                            >
                              Move down
                            </Menu.Item>
                            <Menu.Divider />
                            <Menu.Item
                              onClick={() => {
                                setEditing(item);
                                setDuplicating(false);
                                create.reset();
                                update.reset();
                                setSelectedPlan(item.planId);
                                setTitle(item.title);
                                setPeriod(item.period);
                                setDue(item.due);
                                setQuarter(`Q${Math.ceil((dayjs(item.due).month() + 1) / 3)}`);
                                setQuarterYear(dayjs(item.due).year());
                                setTarget(item.target);
                                setNote(item.note);
                                setOpened(true);
                              }}
                            >
                              Edit milestone
                            </Menu.Item>
                            <Menu.Item
                              onClick={() => {
                                setEditing(null);
                                setDuplicating(true);
                                setSelectedPlan(item.planId);
                                setTitle(item.title);
                                setPeriod(item.period);
                                setDue(item.due);
                                setQuarter(`Q${Math.ceil((dayjs(item.due).month() + 1) / 3)}`);
                                setQuarterYear(dayjs(item.due).year());
                                setTarget(item.target);
                                setNote(item.note);
                                create.reset();
                                update.reset();
                                setOpened(true);
                              }}
                            >
                              Duplicate milestone
                            </Menu.Item>
                            <Menu.Item color="red" onClick={() => setDeleting(item)}>
                              Delete milestone
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
        {!query.isLoading && !query.isError && visible.length === 0 && (
          <Text c="dimmed" p="xl" ta="center">
            No milestones in this period.
          </Text>
        )}
        <Text className={styles.scrollHint}>Swipe sideways to see all columns</Text>
        {allGroups.length > 0 && (
          <Group className={styles.pagination} justify="space-between">
            <Text size="sm" c="dimmed">
              Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, allGroups.length)} of {allGroups.length} periods
            </Text>
            {totalPages > 1 && <Pagination value={currentPage} onChange={setPage} total={totalPages} size="sm" />}
          </Group>
        )}
      </Paper>
      <Modal
        opened={opened}
        onClose={() => {
          setOpened(false);
          setEditing(null);
        }}
        title={editing ? 'Edit milestone' : duplicating ? 'Duplicate milestone' : 'Add milestone'}
        centered
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const targetPeriod =
              period === 'Quarterly'
                ? quarter && Number(quarterYear) >= 1 && Number(quarterYear) <= 9999
                  ? `${String(quarterYear).padStart(4, '0')}-${String((Number(quarter.slice(1)) - 1) * 3 + 1).padStart(2, '0')}-01`
                  : ''
                : due
                  ? dayjs(due).format(
                      period === 'Monthly' ? 'YYYY-MM-01' : period === 'Yearly' ? 'YYYY-01-01' : 'YYYY-MM-DD'
                    )
                  : '';
            if (!title.trim() || !targetPeriod || !period || Number(target) <= 0 || (allPlans && !selectedPlan)) return;
            const input: MilestoneInput = {
              title: title.trim(),
              period: period as MilestoneInput['period'],
              due: targetPeriod,
              target: Number(target),
              note: note.trim(),
            };
            const done = () => {
              setTitle('');
              setDue(null);
              setQuarter(null);
              setTarget(1);
              setNote('');
              setOpened(false);
              setEditing(null);
            };
            if (editing) update.mutate({ id: editing.id, targetPlanId: editing.planId, input: { ...input, planId: selectedPlan ?? editing.planId } }, { onSuccess: done });
            else create.mutate({ input, targetPlanId: selectedPlan ?? undefined }, { onSuccess: done });
          }}
        >
          <Stack>
            {(allPlans || editing) && (
              <Select
                label="Plan"
                placeholder="Select a plan"
                data={availablePlans.map((plan) => ({ value: plan.id, label: plan.name }))}
                value={selectedPlan}
                onChange={setSelectedPlan}
                searchable
                required
              />
            )}
            {(create.isError || update.isError) && (
              <Alert color="red">Unable to save this milestone. Please try again.</Alert>
            )}
            <TextInput
              label="Milestone"
              placeholder="What do you want to achieve?"
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              required
            />
            <Select
              label="Period"
              data={['Monthly', 'Quarterly', 'Yearly', 'Custom']}
              value={period}
              onChange={(value) => {
                setPeriod(value);
                setDue(null);
                setQuarter(null);
              }}
              allowDeselect={false}
            />
            {period === 'Monthly' && (
              <MonthPickerInput
                label="Target month"
                placeholder="Select month"
                value={due}
                onChange={setDue}
                required
              />
            )}
            {period === 'Quarterly' && (
              <Group grow align="flex-end">
                <Select
                  label="Quarter"
                  placeholder="Select quarter"
                  data={[
                    { value: 'Q1', label: 'Q1 (Jan–Mar)' },
                    { value: 'Q2', label: 'Q2 (Apr–Jun)' },
                    { value: 'Q3', label: 'Q3 (Jul–Sep)' },
                    { value: 'Q4', label: 'Q4 (Oct–Dec)' },
                  ]}
                  value={quarter}
                  onChange={setQuarter}
                  required
                />
                <NumberInput label="Year" min={1} max={9999} value={quarterYear} onChange={setQuarterYear} required />
              </Group>
            )}
            {period === 'Yearly' && (
              <YearPickerInput label="Target year" placeholder="Select year" value={due} onChange={setDue} required />
            )}
            {period === 'Custom' && (
              <DatePickerInput label="Target date" placeholder="Select date" value={due} onChange={setDue} required />
            )}
            <NumberInput label="Target value" min={0.01} value={target} onChange={setTarget} required />
            <Textarea
              label="Notes"
              placeholder="How will you measure success?"
              value={note}
              onChange={(event) => setNote(event.currentTarget.value)}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setOpened(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={create.isPending || update.isPending}>
                {editing ? 'Save changes' : duplicating ? 'Duplicate milestone' : 'Add milestone'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
      <Modal
        opened={Boolean(editingProgress)}
        onClose={() => setEditingProgress(null)}
        title="Update progress"
        centered
      >
        {editingProgress && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (progress === '' || progressTarget === '' || successThreshold === '' || Number(successThreshold) < 0 || Number(successThreshold) > 100 || Number(progress) < 0 || Number(progressTarget) <= 0)
                return;
              update.mutate(
                {
                  id: editingProgress.id,
                  targetPlanId: editingProgress.planId,
                  input: { current: Number(progress), target: Number(progressTarget), successThreshold: Number(successThreshold) },
                },
                { onSuccess: () => setEditingProgress(null) }
              );
            }}
          >
            <Stack>
              <Text size="sm">{editingProgress.title}</Text>
              <Group grow align="flex-start">
                <NumberInput label="Current amount" min={0} value={progress} onChange={setProgress} required />
                <NumberInput
                  label="Target amount"
                  min={0.01}
                  value={progressTarget}
                  onChange={setProgressTarget}
                  required
                />
              </Group>
              <NumberInput label="Minimum success (%)" min={0} max={100} value={successThreshold} onChange={setSuccessThreshold} required />
              {update.isError && <Alert color="red">Unable to save progress. Please try again.</Alert>}
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setEditingProgress(null)}>
                  Cancel
                </Button>
                <Button type="submit" loading={update.isPending}>
                  Save progress
                </Button>
              </Group>
            </Stack>
          </form>
        )}
      </Modal>
      <Modal opened={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete milestone" centered>
        <Stack>
          <Text>Delete {deleting?.title}?</Text>
          {remove.isError && <Alert color="red">Unable to delete this milestone. Please try again.</Alert>}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              color="red"
              loading={remove.isPending}
              onClick={() => {
                if (deleting)
                  remove.mutate(
                    { id: deleting.id, targetPlanId: deleting.planId },
                    { onSuccess: () => setDeleting(null) }
                  );
              }}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Box>
  );
}
