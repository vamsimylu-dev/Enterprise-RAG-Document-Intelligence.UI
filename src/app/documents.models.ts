export type DocumentStatus = 'Pending' | 'Processing' | 'Indexed' | 'Failed';

export interface DocumentItem {
  id: string;
  originalFileName: string;
  fileSize: number;
  uploadedAt: string;
  pageCount: number;
  chunkCount: number;
  status: DocumentStatus;
  error?: string;
}
