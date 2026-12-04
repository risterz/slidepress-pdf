export type PageSizeMode = 'slide' | 'a4' | 'letter';
export type PageOrientation = 'auto' | 'landscape' | 'portrait';
export type SlidesPerPage = 1 | 2 | 4;
export type QualityPreset = 'compact' | 'balanced' | 'lossless';
export type BatchMode = 'merged' | 'zip';

export interface ExportSettings {
  filename: string;
  pageSize: PageSizeMode;
  orientation: PageOrientation;
  slidesPerPage: SlidesPerPage;
  quality: QualityPreset;
  includeSlideNumbers: boolean;
  includeSpeakerNotes: boolean;
  includeMargins: boolean;
}

export interface PptxMetadata {
  fileName: string;
  fileSize: number;
  slideCount: number;
  widthEmu: number;
  heightEmu: number;
  widthPt: number;
  heightPt: number;
  aspectRatio: number;
  notes: string[];
}

export interface RenderedFrame {
  slideIndex: number;
  bytes: Uint8Array;
  mime: 'image/jpeg' | 'image/png';
  width: number;
  height: number;
  note?: string;
}

export interface DeckItem {
  id: string;
  file: File;
  buffer: ArrayBuffer;
  metadata: PptxMetadata;
  slideOrder: number[];
  selectedSlides: Set<number>;
  thumbnails: Record<number, string>;
  status: 'loading' | 'ready' | 'error';
  error?: string;
}

export interface ConversionProgress {
  phase: 'preparing' | 'rendering' | 'packaging';
  current: number;
  total: number;
  deckName: string;
}

export interface ConversionResult {
  blob: Blob;
  url: string;
  filename: string;
  pageCount: number;
  byteSize: number;
  elapsedMs: number;
  kind: 'pdf' | 'zip';
}
