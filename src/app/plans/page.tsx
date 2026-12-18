import { PlansTemplate } from '@features/Plan/views/templates/Plans.template';
import { Suspense } from 'react';

export default function PlansPage() {
  return (
    <Suspense fallback={null}>
      <PlansTemplate />
    </Suspense>
  );
}
