import type { MultiImageView } from '../lib/api';

export type WorkspaceScreen =
  | 'landing'
  | 'signin'
  | 'signup'
  | 'projects'
  | 'upload'
  | 'generate'
  | 'editor'
  | 'inspect'
  | 'export'
  | 'settings';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export type GenerationEngineChoice = 'draft' | 'studio';
export type InputMode = 'single' | 'text' | 'multi';

export type DisplayMode = 'material' | 'solid' | 'clay' | 'wireframe';
export type ViewportEnvironment = 'studio_softbox' | 'outdoor_hdri' | 'neutral_studio' | 'dark_studio';
export type CameraViewMode = 'perspective' | 'front' | 'side' | 'back' | 'top';

export type ExportFormat = 'glb' | 'obj' | 'stl';

export type RecognitionDraft = {
  objectName: string;
  category: string;
  length: string;
  width: string;
  height: string;
};

export type MeshTelemetry = {
  vertices: number;
  triangles: number;
  materials: number;
  assetSizeLabel: string;
  boundsMm: { x: number; y: number; z: number };
};

export type SampleProject = {
  id: string;
  name: string;
  category: string;
  fileName: string;
  fileInfo: string;
  image: string;
  status: 'READY' | 'RECONSTRUCTING';
  dateLabel: string;
  sizeLabel: string;
  confidence: number;
  dimensions: { length: number; width: number; height: number };
  vertices: number;
  triangles: number;
  materials: number;
  textureResolution: string;
  isWatertight: boolean;
  warnings: string[];
  modelSrc?: string;
  presetKind: 'sneaker' | 'chair' | 'fox' | 'mug';
};

export type MultiImageSelection = {
  files: File[];
  views: MultiImageView[];
};
