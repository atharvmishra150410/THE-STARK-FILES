import { FileText, FileSpreadsheet, AlignLeft, Image as ImageIcon } from 'lucide-react';
import type { FileType } from '../types';

interface FileTypeEmblemProps {
  fileType: FileType | string;
  size?: 'sm' | 'md' | 'lg';
}

export function FileTypeEmblem({ fileType, size = 'md' }: FileTypeEmblemProps) {
  const upper = String(fileType).toUpperCase();

  const dimensions =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-11 h-11 rounded-xl'
        : 'w-9 h-9 rounded-lg';

  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  if (upper === 'PDF') {
    return (
      <div
        className={`${dimensions} bg-[#F9EFEF] border border-[#E7CECE] flex items-center justify-center shrink-0 text-[#9F2929]`}
        title="PDF Document"
      >
        <FileText className={iconSize} strokeWidth={1.75} />
      </div>
    );
  }

  if (upper === 'DOCX') {
    return (
      <div
        className={`${dimensions} bg-[#F4F1EC] border border-[#E2D6C5] flex items-center justify-center shrink-0 text-[#302D2A]`}
        title="DOCX Word Document"
      >
        <FileSpreadsheet className={iconSize} strokeWidth={1.75} />
      </div>
    );
  }

  if (upper === 'JPG' || upper === 'PNG' || upper === 'JPEG') {
    return (
      <div
        className={`${dimensions} bg-[#FBF6EC] border border-[#E7D9C3] flex items-center justify-center shrink-0 text-[#8F6A26]`}
        title="Image Evidence"
      >
        <ImageIcon className={iconSize} strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <div
      className={`${dimensions} bg-[#F7F2E9] border border-[#E8DFD2] flex items-center justify-center shrink-0 text-[#766B60]`}
      title="Text Record"
    >
      <AlignLeft className={iconSize} strokeWidth={1.75} />
    </div>
  );
}
