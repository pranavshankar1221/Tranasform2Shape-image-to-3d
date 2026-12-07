import { useMemo, useState } from 'react';
import { Box, Search } from 'lucide-react';
import { SAMPLE_PROJECTS } from '../data/samples';
import type { JobResponse } from '../lib/api';
import type { SampleProject } from '../types/workspace';

type ProjectsWorkspaceProps = {
  realProjects: JobResponse[];
  dismissedSampleIds: string[];
  onOpenRealProject: (job: JobResponse) => void;
  onOpenSampleProject: (sample: SampleProject) => void;
  onDeleteRealProject: (jobId: string) => void;
  onDeleteSampleProject: (sampleId: string) => void;
  onCreateNew: () => void;
};

type UnifiedProject = {
  kind: 'real' | 'sample';
  id: string;
  title: string;
  dateLabel: string;
  sortKey: string;
  sizeLabel: string;
  status: 'READY' | 'PROCESSING' | 'FAILED';
  thumbnail?: string;
  realJob?: JobResponse;
  sample?: SampleProject;
};

export default function ProjectsWorkspace({
  realProjects,
  dismissedSampleIds,
  onOpenRealProject,
  onOpenSampleProject,
  onDeleteRealProject,
  onDeleteSampleProject,
  onCreateNew,
}: ProjectsWorkspaceProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'READY' | 'PROCESSING' | 'FAILED'>('all');
  const [sortOrder, setSortOrder] = useState<'recent' | 'name'>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [pendingDelete, setPendingDelete] = useState<UnifiedProject | null>(null);

  const allItems = useMemo<UnifiedProject[]>(() => {
    const mappedReal: UnifiedProject[] = realProjects.map((job) => ({
      kind: 'real',
      id: job.jobId,
      title:
        job.recognition?.objectName ||
        job.prompt?.slice(0, 32) ||
        `Model ${job.jobId.slice(-6)}`,
      dateLabel: new Date(job.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      sortKey: job.createdAt,
      sizeLabel: job.status === 'READY' ? 'GLB' : '—',
      status:
        job.status === 'READY'
          ? 'READY'
          : job.status === 'FAILED'
            ? 'FAILED'
            : 'PROCESSING',
      thumbnail: job.assets.sourceUrl,
      realJob: job,
    }));

    const mappedSamples: UnifiedProject[] = SAMPLE_PROJECTS.filter(
      (s) => !dismissedSampleIds.includes(s.id)
    ).map((sample, index) => ({
      kind: 'sample',
      id: sample.id,
      title: sample.name,
      dateLabel: sample.dateLabel,
      sortKey: `2026-12-0${7 - index}`,
      sizeLabel: sample.sizeLabel,
      status: sample.status === 'READY' ? 'READY' : 'PROCESSING',
      thumbnail: sample.image,
      sample,
    }));

    return [...mappedReal, ...mappedSamples];
  }, [realProjects, dismissedSampleIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems
      .filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (q && !item.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) =>
        sortOrder === 'name'
          ? a.title.localeCompare(b.title)
          : b.sortKey.localeCompare(a.sortKey)
      );
  }, [allItems, search, statusFilter, sortOrder]);

  const activeJobItem = allItems.find((item) => item.status === 'PROCESSING');

  const openItem = (item: UnifiedProject) => {
    if (item.kind === 'real' && item.realJob) onOpenRealProject(item.realJob);
    else if (item.kind === 'sample' && item.sample) onOpenSampleProject(item.sample);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'real') onDeleteRealProject(pendingDelete.id);
    else onDeleteSampleProject(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">PERSONAL WORKSPACE</span>
          <h1 className="ws-toolbar-title ws-toolbar-title-lg">My projects</h1>
          <p className="ws-toolbar-sub">
            Manage your source images, generated models, and exports.
          </p>
        </div>

        <div className="ws-toolbar-actions">
          <button type="button" className="t2s-btn-lime" onClick={onCreateNew}>
            <span>＋ &nbsp;New project</span>
          </button>
        </div>
      </div>

      <div className="ws-page-pad">
        <div className="projects-filter-bar">
          <label className="projects-search-wrap">
            <Search size={15} style={{ color: 'var(--color-muted)', flexShrink: 0 }} />
            <input
              type="search"
              placeholder="Search by project name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search by project name"
            />
          </label>

          <select
            aria-label="Filter by status"
            className="ws-select"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="READY">Ready</option>
            <option value="PROCESSING">Processing</option>
            <option value="FAILED">Failed</option>
          </select>

          <select
            aria-label="Sort projects"
            className="ws-select"
            style={{ width: 'auto' }}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
          >
            <option value="recent">Recently edited</option>
            <option value="name">Name (A–Z)</option>
          </select>

          <button
            type="button"
            className="t2s-btn-raised"
            onClick={() => setViewMode((v) => (v === 'grid' ? 'list' : 'grid'))}
          >
            <span aria-hidden="true">{viewMode === 'grid' ? '▦' : '☰'}</span>
            <span>{viewMode === 'grid' ? 'Grid view' : 'List view'}</span>
          </button>
        </div>

        <div className="ws-kv-row">
          <h2 className="ws-card-title" style={{ fontSize: 17 }}>
            All projects
          </h2>
          <span className="t2s-pill-muted">{filtered.length} projects</span>
        </div>

        {filtered.length === 0 ? (
          <section className="ws-card" style={{ alignItems: 'flex-start', padding: 24 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: 'var(--color-dim)',
              }}
            >
              01 / EMPTY
            </span>
            <span className="t2s-pill-muted">◇ &nbsp;Gallery</span>
            <h3 className="ws-card-title">No projects yet</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted)' }}>
              Upload your first image or explore a sample to start building a model.
            </p>
            <button type="button" className="t2s-btn-lime" onClick={onCreateNew}>
              Create a project
            </button>
          </section>
        ) : viewMode === 'grid' ? (
          <div className="projects-grid">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="project-card-v2"
                role="button"
                tabIndex={0}
                onClick={() => openItem(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openItem(item);
                  }
                }}
              >
                <div className="project-thumb-wrap">
                  {item.thumbnail ? (
                    <img src={item.thumbnail} alt={item.title} draggable={false} />
                  ) : (
                    <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--color-dim)' }}>
                      <Box size={34} />
                    </div>
                  )}
                  <span
                    className={`project-thumb-badge ${
                      item.status === 'READY'
                        ? 't2s-pill-accent'
                        : item.status === 'FAILED'
                          ? 't2s-pill-bad'
                          : 't2s-pill-warn'
                    }`}
                  >
                    {item.status === 'READY'
                      ? '●  Ready'
                      : item.status === 'FAILED'
                        ? '!  Failed'
                        : '◔  Processing'}
                  </span>
                </div>

                <div className="project-card-head">
                  <b>{item.title}</b>
                  <button
                    type="button"
                    className="t2s-btn-raised t2s-btn-sm"
                    aria-label={`Project options for ${item.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDelete(item);
                    }}
                  >
                    ⋯
                  </button>
                </div>

                <div className="project-card-meta">
                  {item.dateLabel} &nbsp;·&nbsp; {item.sizeLabel}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="projects-list-view">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="ws-card ws-card-compact"
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => openItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openItem(item);
                    }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', minWidth: 0, flex: 1 }}
                >
                  <div className="source-preview-box" style={{ width: 56, height: 48, flexShrink: 0 }}>
                    {item.thumbnail ? (
                      <img src={item.thumbnail} alt="" />
                    ) : (
                      <Box size={18} style={{ color: 'var(--color-dim)' }} />
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-muted)' }}>
                      {item.dateLabel} &nbsp;·&nbsp; {item.sizeLabel}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    className={
                      item.status === 'READY'
                        ? 't2s-pill-accent'
                        : item.status === 'FAILED'
                          ? 't2s-pill-bad'
                          : 't2s-pill-warn'
                    }
                  >
                    {item.status === 'READY'
                      ? '●  Ready'
                      : item.status === 'FAILED'
                        ? '!  Failed'
                        : '◔  Processing'}
                  </span>
                  <button
                    type="button"
                    className="t2s-btn-raised t2s-btn-sm"
                    onClick={() => setPendingDelete(item)}
                  >
                    ⋯
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeJobItem && (
          <section className="ws-card">
            <h2 className="ws-card-title">Active job</h2>
            <div className="ws-kv-row" style={{ flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <b style={{ fontSize: 14 }}>{activeJobItem.title}</b>
                <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>
                  Reconstructing geometry &nbsp;·&nbsp; Started today
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="t2s-pill-warn">◔ &nbsp;Processing</span>
                <button
                  type="button"
                  className="t2s-btn-raised"
                  onClick={() => openItem(activeJobItem)}
                >
                  View job &nbsp;→
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {pendingDelete && (
        <div
          className="ws-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPendingDelete(null);
          }}
        >
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="delete-project-title">
            <h3 id="delete-project-title">Delete project?</h3>
            <p>
              {pendingDelete.title} and its source image will be removed from this workspace. This
              action can’t be undone.
            </p>
            <div className="ws-modal-actions">
              <button
                type="button"
                className="t2s-btn-raised"
                onClick={() => setPendingDelete(null)}
              >
                Keep project
              </button>
              <button
                type="button"
                className="t2s-btn-raised"
                style={{ color: 'var(--color-bad)' }}
                onClick={confirmDelete}
              >
                Delete project
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
