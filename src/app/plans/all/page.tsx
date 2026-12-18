import { PlansTemplate } from '@features/Plan/views/templates/Plans.template';
import { Suspense } from 'react';

export default function PlansIndexPage() {
  return (
    <Suspense fallback={null}>
      <PlansTemplate />
    </Suspense>
  );
}
