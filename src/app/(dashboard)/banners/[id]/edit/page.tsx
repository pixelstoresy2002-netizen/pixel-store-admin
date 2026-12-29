import ResourceEditor from '@/features/resources/ResourceEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ResourceEditor kind="banners" id={(await params).id} />;
}
