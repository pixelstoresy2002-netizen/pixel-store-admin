import RequestEditor from '@/features/requests/RequestEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <RequestEditor id={(await params).id} />;
}
