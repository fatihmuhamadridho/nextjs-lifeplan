import { TasksTemplate } from '@features/Task/views/templates/Tasks.template';
import { Suspense } from 'react';

export default function TasksPage() {
  return (
    <Suspense fallback={null}>
      <TasksTemplate />
    </Suspense>
  );
}
