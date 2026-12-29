import type { ReactNode } from 'react';
import { UploadReceipt } from '@/features/media/UploadReceipt';

export default function MediaLayout({ children }: { children: ReactNode }) {
  return <UploadReceipt>{children}</UploadReceipt>;
}
