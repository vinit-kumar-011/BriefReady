import type { Metadata } from 'next';
import { Suspense } from 'react';
import { QuestionnairePage } from '@/components/questionnaire/QuestionnairePage';

// The token is a bearer credential: keep the page out of search indexes and out of Referer headers.
export const metadata: Metadata = {
  title: 'Client Clarification \u00b7 BriefReady',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

type RouteParams = Promise<{ token: string }>;

// Next.js 16: params is a Promise, and reading it is runtime data, so it lives inside Suspense.
async function TokenRoute({ params }: { params: RouteParams }) {
  const { token } = await params;
  // key resets all client state if the token ever changes.
  return <QuestionnairePage key={token} token={token} />;
}

export default function PublicQuestionnaireRoute({ params }: { params: RouteParams }) {
  return (
    <Suspense fallback={<QuestionnairePage token={null} />}>
      <TokenRoute params={params} />
    </Suspense>
  );
}
