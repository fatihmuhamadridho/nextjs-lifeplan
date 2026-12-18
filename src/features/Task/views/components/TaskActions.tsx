'use client';
import { useState } from 'react';
import { ActionIcon, Box, Menu, Text } from '@mantine/core';
import { IconDotsVertical, IconPencil, IconTrash } from '@tabler/icons-react';
import { CmsDialog } from '@components/CmsDialog';
import type { Task } from '../data/tasks';
import { useDeleteTask } from '@core/Task/infrastructure/task.hook';
import { TaskCreateDialog } from './TaskCreateDialog';
import styles from '../templates/Tasks.module.css';

export function TaskActions({ task }: { task: Task }) {
  const deleteTask = useDeleteTask();
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  return (
    <>
      <Box onClick={(event) => event.stopPropagation()}>
        <Menu position="bottom-end" withinPortal shadow="md">
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label={`Actions for ${task.title}`}>
              <IconDotsVertical size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconPencil size={15} />} onClick={() => setDialog('edit')}>
              Edit Task
            </Menu.Item>
            <Menu.Item color="red" leftSection={<IconTrash size={15} />} onClick={() => setDialog('delete')}>
              Delete Task
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Box>
      {dialog === 'edit' && <TaskCreateDialog task={task} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <CmsDialog
          title="Delete Task"
          description={task.title}
          actionLabel="Delete Task"
          dialogClassName={styles.taskDialog}
          onClose={() => setDialog(null)}
          onSubmit={() => {
            deleteTask.mutate(task.id, { onSuccess: () => setDialog(null) });
          }}
        >
          <Text size="sm">This task will be removed from all pages.</Text>
          {deleteTask.isError && (
            <Text size="sm" c="red">
              Unable to delete this task. Please try again.
            </Text>
          )}
        </CmsDialog>
      )}
    </>
  );
}
