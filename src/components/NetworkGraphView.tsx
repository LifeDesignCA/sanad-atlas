import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Search,
  Route,
  Sparkles,
  Filter,
  Users,
} from 'lucide-react';
import type { DatasetStats, GradeTier, Lang, Narrator, Theme } from '../types';
import { GRADE_META, TABAQA_LABELS } from '../i18n';
import { findShortestPath, normalizeArabic } from '../utils/hadithUtils';

interface Props {
  lang: Lang;
  theme: Theme;
  narrators: Narrator[];
  byId: Map<number, Narrator>;
  stats: DatasetStats | null;
  focusedNarratorId: number | null;
  onSelectNarrator: (n: Narrator) => void;
  onClearFocus: () => void;
}

interface PositionedNode {
  id: number;
  x: number;
  y: number;
  r: number;
  n: Narrator;
}

const IMAM_RING_LIST = [
  { key: 'bukhari', ar: 'البخاري', fr: 'Al-Bukhari', en: 'Al-Bukhari', id: 336 },
  { key: 'muslim', ar: 'مسلم', fr: 'Muslim', en: 'Muslim', id: 618 },
  { key: 'abudawud', ar: 'أبو داود', fr: 'Abu Dawud', en: 'Abu Dawud', id: 74 },
  { key: 'tirmidhi', ar: 'الترمذي', fr: 'At-Tirmidhi', en: 'Al-Tirmidhi', id: 297 },
  { key: 'nasai', ar: 'النسائي', fr: "An-Nasa'i", en: "Al-Nasa'i", id: 134 },
  { key: 'ibnmajah', ar: 'ابن ماجه', fr: 'Ibn Majah', en: 'Ibn Majah', id: 514 },
  { key: 'malik', ar: 'مالك', fr: 'Malik', en: 'Malik', id: 664 },
  { key: 'ahmad', ar: 'أحمد', fr: 'Ahmad', en: 'Ahmad', id: 353 },
];

export const NetworkGraphView: React.FC<Props> = ({
  lang,
  theme,
  narrators,
  byId,
  stats,
  focusedNarratorId,
  onSelectNarrator,
  onClearFocus,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<'all' | 'top' | 'path'>('top');
  const [maxNodes, setMaxNodes] = useState<number>(1800);
  const [gradeFilter, setGradeFilter] = useState<GradeTier | 'all'>('all');
  const [searchText, setSearchText] = useState('');
  const [rankTab, setRankTab] = useState<'companions' | 'narrators' | 'teachers'>('companions');

  // Path finder state
  const [pathStartId, setPathStartId] = useState<number>(106); // Abu Hurayrah
  const [pathEndId, setPathEndId] = useState<number>(336); // Imam Al-Bukhari
  const [pathResult, setPathResult] = useState<{ path: number[]; directions: ('to-student' | 'to-teacher')[] } | null>(null);

  // Camera transform
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Hover & Isolation
  const [hovered, setHovered] = useState<{ node: PositionedNode; sx: number; sy: number } | null>(null);
  const [isolatedId, setIsolatedId] = useState<number | null>(focusedNarratorId);

  useEffect(() => {
    if (focusedNarratorId !== null) {
      setIsolatedId(focusedNarratorId);
      setMode('all');
    }
  }, [focusedNarratorId]);

  // Compute path when in path mode
  useEffect(() => {
    if (mode === 'path' && byId.size > 0) {
      setPathResult(findShortestPath(pathStartId, pathEndId, byId));
    } else {
      setPathResult(null);
    }
  }, [mode, pathStartId, pathEndId, byId]);

  // Deterministic radial concentric layout by Tabaqa (1..12)
  const { positioned, posById, visibleEdges } = useMemo(() => {
    const imamSet = new Set(IMAM_RING_LIST.map((x) => x.id));
    // Sort by connectivity so top-N includes all major hubs
    const sorted = [...narrators].sort((a, b) => b.o.length + b.f.length - (a.o.length + a.f.length));

    const limit = mode === 'top' ? Math.min(maxNodes, sorted.length) : sorted.length;
    const activeSet = new Set<number>(imamSet);
    if (isolatedId !== null) {
      activeSet.add(isolatedId);
      const iso = byId.get(isolatedId);
      iso?.f.forEach((id) => activeSet.add(id));
      iso?.o.forEach((id) => activeSet.add(id));
    }
    if (pathResult) {
      pathResult.path.forEach((id) => activeSet.add(id));
    }

    const subset: Narrator[] = [];
    for (let i = 0; i < sorted.length; i++) {
      const n = sorted[i];
      if (activeSet.has(n.id)) {
        subset.push(n);
      } else if (subset.length < limit) {
        if (gradeFilter === 'all' || n.g === gradeFilter) {
          subset.push(n);
          activeSet.add(n.id);
        }
      }
    }

    // Group by tabaqa ring (1..12; unknown -> 7)
    const buckets = new Map<number, Narrator[]>();
    for (let t = 1; t <= 12; t++) buckets.set(t, []);
    for (const n of subset) {
      if (imamSet.has(n.id)) continue;
      const ring = n.t >= 1 && n.t <= 12 ? n.t : 7;
      buckets.get(ring)!.push(n);
    }

    const list: PositionedNode[] = [];
    const map = new Map<number, PositionedNode>();

    // Place 8 Imams on outer octagon radius = 430
    IMAM_RING_LIST.forEach((im, idx) => {
      const n = byId.get(im.id);
      if (!n) return;
      const angle = (idx / IMAM_RING_LIST.length) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * 435;
      const y = Math.sin(angle) * 435;
      const pn: PositionedNode = { id: n.id, x, y, r: 9.5, n };
      list.push(pn);
      map.set(n.id, pn);
    });

    // Place concentric rings radius 75 .. 385
    for (let ring = 1; ring <= 12; ring++) {
      const arr = buckets.get(ring)!;
      const baseRadius = 72 + (ring - 1) * 28.5;
      const count = arr.length;
      arr.forEach((n, idx) => {
        // Golden angle jitter within ring band for organic astrolabe spread
        const angle = (idx / Math.max(count, 1)) * Math.PI * 2 + ring * 0.41;
        const jitter = ((n.id * 2654435761) % 100) / 100 - 0.5;
        const rad = baseRadius + jitter * 16;
        const x = Math.cos(angle) * rad;
        const y = Math.sin(angle) * rad;
        const deg = n.o.length + n.f.length;
        const r = Math.max(2.1, Math.min(8.5, 2 + Math.log1p(deg) * 1.05));
        const pn: PositionedNode = { id: n.id, x, y, r, n };
        list.push(pn);
        map.set(n.id, pn);
      });
    }

    // Build edges to render (cap background edges for 60fps smoothness; always show full ego/path edges)
    const edges: [number, number][] = [];
    const maxBgEdges = mode === 'top' ? 6500 : 11000;
    for (const pn of list) {
      if (edges.length >= maxBgEdges && isolatedId === null && !pathResult) break;
      const n = pn.n;
      const maxPerNode = isolatedId === n.id ? 250 : 6;
      let added = 0;
      for (const sid of n.o) {
        if (map.has(sid)) {
          edges.push([n.id, sid]);
          added++;
          if (added >= maxPerNode && isolatedId !== n.id && isolatedId !== sid) break;
        }
      }
    }

    return { positioned: list, posById: map, visibleEdges: edges };
  }, [narrators, byId, mode, maxNodes, gradeFilter, isolatedId, pathResult]);

  // Draw Canvas at 60fps
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const width = container.clientWidth;
    const height = container.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background fill from theme
    const isLight = theme === 'parchment';
    ctx.fillStyle = isLight ? '#EFE8D8' : theme === 'emerald' ? '#03100E' : '#060B18';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2 + pan.x;
    const cy = (height - 34) / 2 + pan.y;
    const baseScale = Math.min(width, height - 68) / 960;
    const s = baseScale * zoom;

    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // Draw 12 concentric Tabaqat rings
    for (let ring = 1; ring <= 12; ring++) {
      const r = 72 + (ring - 1) * 28.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = isLight ? 'rgba(146, 95, 15, 0.14)' : 'rgba(230, 184, 76, 0.1)';
      ctx.lineWidth = ring === 1 ? 1.5 / s : 0.8 / s;
      ctx.stroke();
    }

    // Outer Imam Octagon Guide
    ctx.beginPath();
    ctx.arc(0, 0, 435, 0, Math.PI * 2);
    ctx.setLineDash([5 / s, 7 / s]);
    ctx.strokeStyle = isLight ? 'rgba(15, 118, 110, 0.22)' : 'rgba(230, 184, 76, 0.18)';
    ctx.lineWidth = 1.1 / s;
    ctx.stroke();
    ctx.setLineDash([]);

    // Active highlight set
    const isoNode = isolatedId !== null ? byId.get(isolatedId) : null;
    const isoTeachers = new Set<number>(isoNode?.f ?? []);
    const isoStudents = new Set<number>(isoNode?.o ?? []);
    const pathSet = new Set<number>(pathResult?.path ?? []);
    const pathEdgeKeys = new Set<string>();
    if (pathResult) {
      for (let i = 0; i < pathResult.path.length - 1; i++) {
        const a = pathResult.path[i];
        const b = pathResult.path[i + 1];
        pathEdgeKeys.add(`${a}-${b}`);
        pathEdgeKeys.add(`${b}-${a}`);
      }
    }

    const hasFocus = isolatedId !== null || pathSet.size > 0;

    // 1. Background edges
    ctx.lineWidth = 0.6 / s;
    ctx.strokeStyle = hasFocus
      ? isLight
        ? 'rgba(100, 85, 60, 0.035)'
        : 'rgba(148, 163, 184, 0.035)'
      : isLight
        ? 'rgba(120, 95, 55, 0.12)'
        : 'rgba(148, 163, 184, 0.11)';

    ctx.beginPath();
    for (const [u, v] of visibleEdges) {
      const pu = posById.get(u);
      const pv = posById.get(v);
      if (!pu || !pv) continue;
      ctx.moveTo(pu.x, pu.y);
      ctx.lineTo(pv.x, pv.y);
    }
    ctx.stroke();

    // 2. Highlighted ego-network edges
    if (isolatedId !== null && posById.has(isolatedId)) {
      const center = posById.get(isolatedId)!;
      // Teachers -> center (teal)
      ctx.beginPath();
      ctx.strokeStyle = '#14B8A6';
      ctx.lineWidth = 1.6 / s;
      for (const tid of isoTeachers) {
        const pt = posById.get(tid);
        if (!pt) continue;
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(center.x, center.y);
      }
      ctx.stroke();

      // Center -> students (gold)
      ctx.beginPath();
      ctx.strokeStyle = '#E6B84C';
      ctx.lineWidth = 1.4 / s;
      for (const sid of isoStudents) {
        const ps = posById.get(sid);
        if (!ps) continue;
        ctx.moveTo(center.x, center.y);
        ctx.lineTo(ps.x, ps.y);
      }
      ctx.stroke();
    }

    // 3. Highlighted shortest path edges
    if (pathResult && pathResult.path.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.2 / s;
      for (let i = 0; i < pathResult.path.length - 1; i++) {
        const pa = posById.get(pathResult.path[i]);
        const pb = posById.get(pathResult.path[i + 1]);
        if (!pa || !pb) continue;
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();
    }

    // 4. Draw Nodes
    for (const pn of positioned) {
      const isHighlighted =
        !hasFocus ||
        pn.id === isolatedId ||
        isoTeachers.has(pn.id) ||
        isoStudents.has(pn.id) ||
        pathSet.has(pn.id);

      ctx.beginPath();
      ctx.arc(pn.x, pn.y, pn.id === isolatedId ? pn.r * 1.45 : pn.r, 0, Math.PI * 2);
      const col = GRADE_META[pn.n.g]?.color ?? '#64748B';
      ctx.globalAlpha = isHighlighted ? 0.95 : 0.14;
      ctx.fillStyle = col;
      ctx.fill();

      if (pn.id === isolatedId || pathSet.has(pn.id)) {
        ctx.lineWidth = 2.2 / s;
        ctx.strokeStyle = isLight ? '#18140E' : '#FFFFFF';
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 5. Center Prophet ﷺ Glowing Pill
    const grad = ctx.createRadialGradient(0, 0, 5, 0, 0, 42);
    grad.addColorStop(0, 'rgba(230, 184, 76, 0.55)');
    grad.addColorStop(1, 'rgba(230, 184, 76, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E6B84C';
    ctx.beginPath();
    ctx.roundRect(-38, -14, 76, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#14110B';
    ctx.font = 'bold 13px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('النبي ﷺ', 0, 1);

    // 6. Outer 8 Imams Pill Badges
    IMAM_RING_LIST.forEach((im) => {
      const p = posById.get(im.id);
      if (!p) return;
      const label = im[lang];
      ctx.font = 'bold 11.5px "IBM Plex Sans Arabic", sans-serif';
      const w = Math.max(66, ctx.measureText(label).width + 20);
      ctx.fillStyle = isLight ? '#1B2438' : '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - 12, w, 24, 12);
      ctx.fill();
      ctx.strokeStyle = '#E6B84C';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = isLight ? '#FAF5E8' : '#0F172A';
      ctx.fillText(label, p.x, p.y + 0.5);
    });

    // 7. Labels for Path or Isolated Node + Top hubs when zoomed in (skip outer Imams which already have badges)
    const imamIdSet = new Set(IMAM_RING_LIST.map((x) => x.id));
    ctx.font = `600 ${Math.max(10, 11.5 / Math.sqrt(zoom))}px "IBM Plex Sans Arabic", sans-serif`;
    if (pathResult) {
      pathResult.path.forEach((pid) => {
        if (imamIdSet.has(pid)) return;
        const p = posById.get(pid);
        if (!p) return;
        ctx.fillStyle = isLight ? '#18140E' : '#FEF08A';
        ctx.fillText(p.n.n, p.x, p.y - p.r - 8);
      });
    } else if (isolatedId !== null && posById.has(isolatedId) && !imamIdSet.has(isolatedId)) {
      const p = posById.get(isolatedId)!;
      ctx.fillStyle = isLight ? '#18140E' : '#FFFFFF';
      ctx.fillText(p.n.n, p.x, p.y - p.r - 10);
    } else if (zoom >= 1.55) {
      for (const pn of positioned) {
        if (pn.r >= 5.6 && !imamIdSet.has(pn.id)) {
          ctx.fillStyle = isLight ? 'rgba(24,20,14,0.85)' : 'rgba(241,245,249,0.85)';
          ctx.fillText(pn.n.n, pn.x, pn.y - pn.r - 6);
        }
      }
    }

    ctx.restore();
  }, [positioned, posById, visibleEdges, zoom, pan, isolatedId, pathResult, byId, theme, lang]);

  // Coordinate helper: screen -> world
  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0, sx: 0, sy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cx = rect.width / 2 + pan.x;
    const cy = (rect.height - 34) / 2 + pan.y;
    const s = (Math.min(rect.width, rect.height - 68) / 960) * zoom;
    return { wx: (sx - cx) / s, wy: (sy - cy) / s, sx, sy };
  };

  const findHitNode = (wx: number, wy: number): PositionedNode | null => {
    let best: PositionedNode | null = null;
    let bestDist = 14 / Math.sqrt(zoom);
    for (const pn of positioned) {
      const dx = pn.x - wx;
      const dy = pn.y - wy;
      const d = Math.hypot(dx, dy);
      if (d <= Math.max(pn.r + 3, bestDist)) {
        bestDist = d;
        best = pn;
      }
    }
    return best;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragRef.current.dragging) {
      setPan({
        x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
        y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
      });
      return;
    }
    const { wx, wy, sx, sy } = screenToWorld(e.clientX, e.clientY);
    const hit = findHitNode(wx, wy);
    setHovered(hit ? { node: hit, sx, sy } : null);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { dragging: true, startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const moved = Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY);
    dragRef.current.dragging = false;
    if (moved < 5) {
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const hit = findHitNode(wx, wy);
      if (hit) {
        setIsolatedId(hit.id);
        onSelectNarrator(hit.n);
      } else {
        setIsolatedId(null);
        onClearFocus();
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => Math.max(0.55, Math.min(8, z * factor)));
  };

  // Search narrator dropdown matches
  const searchMatches = useMemo(() => {
    const q = normalizeArabic(searchText);
    if (q.length < 2) return [];
    return narrators
      .filter((n) => normalizeArabic(n.n).includes(q) || n.al.some((a) => normalizeArabic(a).includes(q)))
      .slice(0, 8);
  }, [searchText, narrators]);

  const famousOptions = useMemo(() => {
    const ids = [106, 342, 165, 120, 48, 8, 187, 569, 664, 192, 434, 336, 618, 74, 297, 134, 514, 353];
    return ids.map((id) => byId.get(id)).filter((x): x is Narrator => Boolean(x));
  }, [byId]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) containerRef.current.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Top 4 KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            title: { ar: 'أكثر الصحابة تلاميذ', fr: 'Compagnon le + suivi', en: 'Top Companion (Students)' },
            val: stats?.topCompanions[0]?.n ?? 'عمر بن الخطاب',
            sub: `${stats?.topCompanions[0]?.students ?? 886} ${lang === 'ar' ? 'تلميذًا' : lang === 'fr' ? 'élèves' : 'students'}`,
            id: stats?.topCompanions[0]?.id ?? 165,
          },
          {
            title: { ar: 'أكثر التابعين والأئمة تلاميذ', fr: 'Tabi’i / Maître le + suivi', en: 'Top Later Master' },
            val: stats?.topNarrators[0]?.n ?? 'الحسن البصري',
            sub: `${stats?.topNarrators[0]?.students ?? 437} ${lang === 'ar' ? 'تلميذًا' : lang === 'fr' ? 'élèves' : 'students'}`,
            id: stats?.topNarrators[0]?.id ?? 209,
          },
          {
            title: { ar: 'أكثر الرواة شيوخًا', fr: 'Le + grand nombre de maîtres', en: 'Most Teachers' },
            val: stats?.topByTeachers[0]?.n ?? 'سفيان الثوري',
            sub: `${stats?.topByTeachers[0]?.teachers ?? 642} ${lang === 'ar' ? 'شيخًا' : lang === 'fr' ? 'maîtres' : 'teachers'}`,
            id: stats?.topByTeachers[0]?.id ?? 434,
          },
          {
            title: { ar: 'العقد المعروضة حاليًا', fr: 'Nœuds affichés / Total', en: 'Rendered / Total Nodes' },
            val: `${positioned.length.toLocaleString()} / ${narrators.length.toLocaleString()}`,
            sub: `${visibleEdges.length.toLocaleString()} ${lang === 'ar' ? 'رابط مرئي' : lang === 'fr' ? 'liens visibles' : 'visible edges'}`,
            id: null,
          },
        ].map((k, i) => (
          <button
            key={i}
            type="button"
            disabled={!k.id}
            onClick={() => {
              if (k.id) {
                setIsolatedId(k.id);
                const found = byId.get(k.id);
                if (found) onSelectNarrator(found);
              }
            }}
            className="surface-card rounded-2xl p-3.5 text-start transition hover:border-[var(--border-gold)]"
          >
            <div className="text-[11px] text-[var(--text-muted)]">{k.title[lang]}</div>
            <div
              className="mt-1 truncate text-sm font-bold text-[var(--accent-gold)]"
              dir={k.id !== null ? 'rtl' : 'ltr'}
            >
              {k.val}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">{k.sub}</div>
          </button>
        ))}
      </div>

      {/* Main Split: Canvas + Controls Sidebar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Canvas */}
        <div
          ref={containerRef}
          className="relative h-[580px] overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--canvas-bg)] shadow-2xl lg:col-span-8 lg:h-[680px]"
        >
          <canvas
            ref={canvasRef}
            onMouseMove={handleMouseMove}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              dragRef.current.dragging = false;
              setHovered(null);
            }}
            onWheel={handleWheel}
            className="h-full w-full cursor-grab active:cursor-grabbing"
          />

          {/* Top Left Graph Controls */}
          <div className="absolute start-3 top-3 flex flex-col gap-1.5">
            <button
              onClick={() => setZoom((z) => Math.min(8, z * 1.25))}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-2 text-[var(--text-primary)] backdrop-blur-sm hover:border-[var(--accent-gold)]"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.55, z * 0.8))}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-2 text-[var(--text-primary)] backdrop-blur-sm hover:border-[var(--accent-gold)]"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setIsolatedId(null);
                onClearFocus();
              }}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-2 text-[var(--text-primary)] backdrop-blur-sm hover:border-[var(--accent-gold)]"
              title="Reset"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 p-2 text-[var(--text-primary)] backdrop-blur-sm hover:border-[var(--accent-gold)]"
              title="Fullscreen"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          {/* Isolated indicator pill */}
          {isolatedId !== null && byId.has(isolatedId) && (
            <div className="absolute end-3 top-3 flex items-center gap-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-surface)]/95 px-3.5 py-1.5 text-xs shadow-lg backdrop-blur-sm">
              <span className="font-bold text-[var(--accent-gold)]">{byId.get(isolatedId)!.n}</span>
              <span className="text-[var(--text-muted)]">
                ({byId.get(isolatedId)!.f.length} → • → {byId.get(isolatedId)!.o.length})
              </span>
              <button
                onClick={() => {
                  setIsolatedId(null);
                  onClearFocus();
                }}
                className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] hover:text-[var(--accent-gold)]"
              >
                ✕
              </button>
            </div>
          )}

          {/* Legend Bottom Strip */}
          <div className="pointer-events-none absolute bottom-3 start-3 end-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-3 py-2 text-[11px] backdrop-blur-sm">
            {(['companion', 'thiqa', 'saduq', 'maqbul', 'majhul', 'daif', 'matruk'] as GradeTier[]).map((g) => (
              <span key={g} className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: GRADE_META[g].color }} />
                {GRADE_META[g].label[lang]}
              </span>
            ))}
          </div>

          {/* Hover Tooltip */}
          {hovered && (
            <div
              className="pointer-events-none absolute z-20 w-64 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-surface)]/95 p-3 text-xs shadow-2xl backdrop-blur-md"
              style={{
                left: Math.min(hovered.sx + 14, (containerRef.current?.clientWidth ?? 600) - 270),
                top: Math.max(10, hovered.sy - 85),
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-arabic-classical text-base font-bold text-[var(--accent-gold)]" dir="rtl">
                  {hovered.node.n.n}
                </span>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: GRADE_META[hovered.node.n.g].color }}
                />
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span>{GRADE_META[hovered.node.n.g].label[lang]}</span>
                {hovered.node.n.dy && <span>· {hovered.node.n.dy} AH</span>}
                {hovered.node.n.t > 0 && <span>· {TABAQA_LABELS[hovered.node.n.t]?.[lang]}</span>}
              </div>
              {hovered.node.n.ih && (
                <p className="mt-1.5 line-clamp-2 text-[11px] text-[var(--text-primary)]" dir="rtl">
                  {hovered.node.n.ih}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-1.5 text-[10px] text-[var(--text-muted)]">
                <span>
                  {hovered.node.n.f.length} {lang === 'ar' ? 'شيوخ' : lang === 'fr' ? 'maîtres' : 'teachers'} ·{' '}
                  {hovered.node.n.o.length} {lang === 'ar' ? 'تلاميذ' : lang === 'fr' ? 'élèves' : 'students'}
                </span>
                <span className="text-[var(--accent-gold)]">
                  {lang === 'ar' ? 'اضغط للتفاصيل' : lang === 'fr' ? 'Cliquer pour ouvrir' : 'Click for profile'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Controls & Analytics Sidebar */}
        <div className="surface-card flex flex-col gap-4 rounded-3xl p-4 lg:col-span-4 lg:max-h-[680px] lg:overflow-y-auto">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--accent-gold)]">
              <Sparkles className="h-4 w-4" />
              <span>
                {lang === 'ar'
                  ? 'التحكم في شبكة الأسانيد'
                  : lang === 'fr'
                    ? 'Contrôles du réseau Isnad'
                    : 'Isnad Network Controls'}
              </span>
            </h2>
            {/* 3 Mode Switcher */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-canvas)] p-1 text-xs">
              {[
                { id: 'top', label: { ar: 'الأبرز', fr: 'Piliers', en: 'Key Hubs' } },
                { id: 'all', label: { ar: 'كل الرواة', fr: 'Tout (10k)', en: 'All (10k)' } },
                { id: 'path', label: { ar: 'مسار بين ٢', fr: 'Chemin A→B', en: 'Path A→B' } },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id as 'top' | 'all' | 'path')}
                  className={`rounded-lg py-1.5 font-semibold transition ${
                    mode === m.id
                      ? 'bg-[var(--accent-gold)] text-[#14110b]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label[lang]}
                </button>
              ))}
            </div>
          </div>

          {/* Search a narrator to isolate */}
          <div className="relative">
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {lang === 'ar' ? 'ابحث عن راوٍ لعزل شبكته:' : lang === 'fr' ? 'Chercher un rapporteur :' : 'Find a narrator:'}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="network-narrator-search"
                name="network-narrator-search"
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={lang === 'ar' ? 'مثل: الزهري، أبو هريرة، مالك...' : 'Nom arabe (ex. الزهري / أبو هريرة)'}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pe-3 ps-8 text-xs text-[var(--text-primary)] focus:border-[var(--accent-gold)] focus:outline-none"
              />
            </div>
            {searchMatches.length > 0 && (
              <div className="mt-1.5 max-h-44 space-y-1 overflow-y-auto rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-1.5">
                {searchMatches.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setIsolatedId(m.id);
                      setSearchText('');
                      onSelectNarrator(m);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-start text-xs hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="font-medium text-[var(--text-primary)]" dir="rtl">
                      {m.n}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">{m.dy ? `${m.dy} AH` : ''}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Shortest Path Finder Panel */}
          {mode === 'path' ? (
            <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-3.5 text-xs">
              <div className="mb-2 flex items-center gap-1.5 font-bold text-[var(--accent-gold)]">
                <Route className="h-4 w-4" />
                <span>
                  {lang === 'ar'
                    ? 'أقصر طريق إسنادي بين راويين'
                    : lang === 'fr'
                      ? 'Plus court chemin entre 2 rapporteurs'
                      : 'Shortest Chain Path Between 2 Narrators'}
                </span>
              </div>
              <div className="space-y-2">
                <select
                  aria-label="Start narrator"
                  value={pathStartId}
                  onChange={(e) => setPathStartId(Number(e.target.value))}
                  dir="rtl"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs text-[var(--text-primary)]"
                >
                  {famousOptions.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.n} — {n.dy ?? '?'} هـ
                    </option>
                  ))}
                </select>
                <select
                  aria-label="End narrator"
                  value={pathEndId}
                  onChange={(e) => setPathEndId(Number(e.target.value))}
                  dir="rtl"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs text-[var(--text-primary)]"
                >
                  {famousOptions.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.n} — {n.dy ?? '?'} هـ
                    </option>
                  ))}
                </select>
              </div>
              {pathResult ? (
                <div className="mt-3 space-y-1.5">
                  <div className="text-[11px] text-[var(--accent-teal)]">
                    {lang === 'ar'
                      ? `تم العثور على طريق من ${pathResult.path.length - 1} خطوات:`
                      : lang === 'fr'
                        ? `Chemin trouvé en ${pathResult.path.length - 1} sauts :`
                        : `Path found in ${pathResult.path.length - 1} hops:`}
                  </div>
                  {pathResult.path.map((pid, idx) => {
                    const pn = byId.get(pid);
                    if (!pn) return null;
                    return (
                      <button
                        key={pid}
                        onClick={() => onSelectNarrator(pn)}
                        className="flex w-full items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1.5 text-start hover:border hover:border-[var(--accent-gold)]"
                      >
                        <span className="font-semibold text-[var(--text-primary)]" dir="rtl">
                          {idx + 1}. {pn.n}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">{pn.dy ? `${pn.dy} AH` : ''}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-[var(--text-muted)]">
                  {lang === 'ar' ? 'لا يوجد مسار متصل.' : lang === 'fr' ? 'Aucun chemin trouvé.' : 'No path found.'}
                </p>
              )}
            </div>
          ) : (
            /* Filters */
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                <Filter className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                <span>{lang === 'ar' ? 'تصفية العرض' : lang === 'fr' ? 'Filtres visuels' : 'Visual Filters'}</span>
              </div>
              <div>
                <label className="text-[11px] text-[var(--text-muted)]">
                  {lang === 'ar' ? 'درجة الجرح والتعديل:' : lang === 'fr' ? 'Degré de fiabilité :' : 'Reliability Grade:'}
                </label>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value as GradeTier | 'all')}
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs text-[var(--text-primary)]"
                >
                  <option value="all">{lang === 'ar' ? 'جميع الدرجات' : lang === 'fr' ? 'Tous les degrés' : 'All Grades'}</option>
                  {(Object.keys(GRADE_META) as GradeTier[]).map((g) => (
                    <option key={g} value={g}>
                      {GRADE_META[g].label[lang]}
                    </option>
                  ))}
                </select>
              </div>
              {mode === 'top' && (
                <div>
                  <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{lang === 'ar' ? 'كثافة الشبكة:' : lang === 'fr' ? 'Densité du graphe :' : 'Graph Density:'}</span>
                    <span className="font-bold text-[var(--accent-gold)]">{maxNodes.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    min={300}
                    max={5000}
                    step={100}
                    value={maxNodes}
                    onChange={(e) => setMaxNodes(Number(e.target.value))}
                    className="mt-1 w-full accent-[var(--accent-gold)]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Top Rankings Bar Chart */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <Users className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                {lang === 'ar' ? 'أبرز أعمدة الشبكة' : lang === 'fr' ? 'Piliers du réseau' : 'Network Rankings'}
              </span>
              <div className="flex gap-1 text-[11px]">
                {(['companions', 'narrators', 'teachers'] as const).map((rt) => (
                  <button
                    key={rt}
                    onClick={() => setRankTab(rt)}
                    className={`rounded-md px-2 py-0.5 ${
                      rankTab === rt ? 'bg-[var(--accent-gold)] font-bold text-[#14110b]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {rt === 'companions'
                      ? lang === 'ar'
                        ? 'الصحابة'
                        : lang === 'fr'
                          ? 'Sahaba'
                          : 'Companions'
                      : rt === 'narrators'
                        ? lang === 'ar'
                          ? 'الرواة'
                          : lang === 'fr'
                            ? 'Maîtres'
                            : 'Masters'
                        : lang === 'ar'
                          ? 'الشيوخ'
                          : lang === 'fr'
                            ? 'Étudiants'
                            : 'Teachers'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              {(() => {
                const list =
                  rankTab === 'companions'
                    ? (stats?.topCompanions ?? []).slice(0, 8).map((x) => ({ id: x.id, n: x.n, v: x.students }))
                    : rankTab === 'narrators'
                      ? (stats?.topNarrators ?? []).slice(0, 8).map((x) => ({ id: x.id, n: x.n, v: x.students }))
                      : (stats?.topByTeachers ?? []).slice(0, 8).map((x) => ({ id: x.id, n: x.n, v: x.teachers }));
                const maxVal = list[0]?.v || 1;
                return list.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setIsolatedId(item.id);
                      const found = byId.get(item.id);
                      if (found) onSelectNarrator(found);
                    }}
                    className="group block w-full text-start"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-gold)]" dir="rtl">
                        {item.n}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">{item.v}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--accent-teal)] to-[var(--accent-gold)]"
                        style={{ width: `${Math.max(8, (item.v / maxVal) * 100)}%` }}
                      />
                    </div>
                  </button>
                ));
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
