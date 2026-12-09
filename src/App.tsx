import { useEffect, useState } from 'react';
import { Clapperboard, Film, FolderHeart, UploadCloud } from 'lucide-react';
import type { DemoPreset, ExportedShort, VideoSource, ViralClip } from './types';
import { DEMO_PRESETS } from './data/demoPresets';
import { analyzeVideoWithGemini, extractVideoMetadataAndFrames } from './utils/videoAnalyzer';
import { exportShortToVideo } from './utils/videoExporter';
import { deleteExportedShort, listExportedShorts, saveExportedShort } from './utils/galleryStore';
import { CreateScreen } from './components/CreateScreen';
import { EditorScreen } from './components/EditorScreen';
import { GalleryScreen } from './components/GalleryScreen';
import { OfflineIndicator } from './components/PWAInstallBanner';

type AppTab = 'create' | 'editor' | 'gallery';

function buildDemoSourceAndClips(preset: DemoPreset): {
  source: VideoSource;
  clips: ViralClip[];
} {
  return {
    source: {
      id: `${preset.id}-${Date.now()}`,
      name: preset.title,
      kind: 'demo-motion',
      url: preset.imageUrl,
      posterUrl: preset.imageUrl,
      duration: preset.duration,
      width: 720,
      height: 1280,
      summary: preset.summary,
    },
    clips: preset.clips.map((c) => ({
      ...c,
      captions: c.captions.map((cap) => ({ ...cap })),
    })),
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('create');
  const [videoSource, setVideoSource] = useState<VideoSource | null>(null);
  const [clips, setClips] = useState<ViralClip[]>([]);
  const [activeClipId, setActiveClipId] = useState<string>('');
  const [exportedShorts, setExportedShorts] = useState<ExportedShort[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('');
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Load persisted shorts from IndexedDB & handle ?autostart=1
  useEffect(() => {
    void listExportedShorts()
      .then((items) => setExportedShorts(items))
      .catch(() => undefined);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && DEMO_PRESETS[0]) {
      const demo = buildDemoSourceAndClips(DEMO_PRESETS[0]);
      setVideoSource(demo.source);
      setClips(demo.clips);
      setActiveClipId(demo.clips[0]?.id || '');
      setActiveTab('editor');
    }
  }, []);

  // Revoke object URL when replacing an uploaded video source
  useEffect(() => {
    return () => {
      if (videoSource?.kind === 'video' && videoSource.url.startsWith('blob:')) {
        URL.revokeObjectURL(videoSource.url);
      }
    };
  }, [videoSource]);

  const handleSelectDemo = (preset: DemoPreset) => {
    setAnalysisError(null);
    const demo = buildDemoSourceAndClips(preset);
    setVideoSource(demo.source);
    setClips(demo.clips);
    setActiveClipId(demo.clips[0]?.id || '');
    setActiveTab('editor');
  };

  const handleUploadFile = async (file: File, vibeGoal: string) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisStage('Extracting keyframes and audio track from video...');

    let extractedUrl: string | null = null;
    try {
      const extracted = await extractVideoMetadataAndFrames(file);
      extractedUrl = extracted.url;

      setAnalysisStage('Detecting viral hooks, timing captions, and matching music...');
      const aiResult = await analyzeVideoWithGemini({
        filename: file.name,
        duration: extracted.duration,
        width: extracted.width,
        height: extracted.height,
        vibeGoal,
        frames: extracted.frames,
        audioBase64: extracted.audioBase64,
      });

      setVideoSource({
        id: `upload-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: 'video',
        url: extracted.url,
        duration: extracted.duration,
        width: extracted.width,
        height: extracted.height,
        summary: aiResult.summary,
      });
      setClips(aiResult.clips);
      setActiveClipId(aiResult.clips[0]?.id || '');
      setActiveTab('editor');
    } catch (err: unknown) {
      if (extractedUrl) {
        URL.revokeObjectURL(extractedUrl);
      }
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to analyze uploaded video.'
      );
    } finally {
      setIsAnalyzing(false);
      setAnalysisStage('');
    }
  };

  const handleUpdateClip = (updated: ViralClip) => {
    setClips((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleExportClip = async (clip: ViralClip): Promise<ExportedShort> => {
    if (!videoSource) {
      throw new Error('Load or upload a video first.');
    }
    const exported = await exportShortToVideo({
      source: videoSource,
      clip,
      onProgress: () => undefined,
    });
    await saveExportedShort(exported);
    setExportedShorts((prev) => [exported, ...prev]);
    return exported;
  };

  const handleDeleteShort = async (id: string) => {
    await deleteExportedShort(id);
    setExportedShorts((prev) => prev.filter((s) => s.id !== id));
  };

  const openEditorOrCreate = () => {
    if (!videoSource && DEMO_PRESETS[0]) {
      handleSelectDemo(DEMO_PRESETS[0]);
    } else {
      setActiveTab('editor');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0C10] text-slate-100 pb-20 lg:pb-8">
      {/* Top Bar: Desktop 3-zone contract, Mobile compact 48px bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0C10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-8 px-4 lg:h-16 lg:px-8">
          <a
            href="#create"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('create');
            }}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            ClipForge
          </a>

          <nav aria-label="Primary studio navigation" className="hidden items-center gap-6 lg:flex">
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`min-h-[44px] border-b-2 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'create'
                  ? 'border-[#FF4D3D] text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Create
            </button>
            <button
              type="button"
              onClick={openEditorOrCreate}
              className={`min-h-[44px] border-b-2 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'editor'
                  ? 'border-[#FF4D3D] text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Studio Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gallery')}
              className={`min-h-[44px] border-b-2 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'gallery'
                  ? 'border-[#FF4D3D] text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Saved Gallery ({exportedShorts.length})
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 lg:min-h-[44px] lg:px-4 lg:text-sm ${
                activeTab === 'create'
                  ? 'border border-white/15 bg-[#14161D] text-slate-200 hover:border-white/30 hover:text-white'
                  : 'bg-[#FF4D3D] text-white hover:bg-[#ff6254]'
              }`}
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              New Short
            </button>
          </div>
        </div>
      </header>

      <main>
        {activeTab === 'create' && (
          <CreateScreen
            isAnalyzing={isAnalyzing}
            analysisStage={analysisStage}
            errorMessage={analysisError}
            onClearError={() => setAnalysisError(null)}
            onUploadFile={handleUploadFile}
            onSelectDemo={handleSelectDemo}
          />
        )}

        {activeTab === 'editor' && videoSource && (
          <EditorScreen
            source={videoSource}
            clips={clips}
            activeClipId={activeClipId}
            onSelectClip={setActiveClipId}
            onUpdateClip={handleUpdateClip}
            onExportClip={handleExportClip}
            onOpenGallery={() => setActiveTab('gallery')}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryScreen
            shorts={exportedShorts}
            onDeleteShort={handleDeleteShort}
            onGoCreate={() => setActiveTab('create')}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0B0C10]/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-16 grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'create' ? 'text-[#FF4D3D]' : 'text-slate-400'
            }`}
          >
            <Film className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-medium">Create</span>
          </button>

          <button
            type="button"
            onClick={openEditorOrCreate}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'editor' ? 'text-[#FF4D3D]' : 'text-slate-400'
            }`}
          >
            <Clapperboard className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-medium">Editor</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'gallery' ? 'text-[#FF4D3D]' : 'text-slate-400'
            }`}
          >
            <FolderHeart className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-medium">
              Gallery ({exportedShorts.length})
            </span>
          </button>
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
