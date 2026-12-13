'use client';

import { useParams } from 'next/navigation';
import QuestView from '@/components/QuestView';

export default function QuestPage() {
  const { id } = useParams<{ id: string }>();
  return <QuestView id={id} />;
}
