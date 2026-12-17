"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MUSCLE_TARGETS, type BlockAnalysis, type ExerciseStats, type MuscleStats } from "@/lib/analysis";
import { formatDate, formatKg } from "@/lib/format";

const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const muscleOrder = new Map(MUSCLE_TARGETS.map((m, i) => [m.muscle, i]));

export function AnalysisView({ blocks }: { blocks: BlockAnalysis[] }) {
  const [selected, setSelected] = useState(blocks[blocks.length - 1].block);
  const block = blocks.find((b) => b.block === selected) ?? blocks[blocks.length - 1];

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Block">
        {blocks.map((b) => (
          <button
            key={b.block}
            type="button"
            role="tab"
            aria-selected={b.block === block.block}
            onClick={() => setSelected(b.block)}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${
              b.block === block.block ? "bg-accent text-white dark:text-zinc-950" : "border border-border bg-surface"
            }`}
          >
            Block {b.block}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">
        {formatDate(block.from)} bis {formatDate(block.to)} · {block.sessions === 1 ? "1 Einheit" : `${block.sessions} Einheiten`} ={" "}
        {block.weeks === 1 ? "1 Woche" : `${block.weeks} Wochen`}
      </p>

      <MuscleSection block={block} />
      <ExerciseSection exercises={block.exercises} />
      <VolumeSection blocks={blocks} current={block.block} onSelect={setSelected} />
      {blocks.length > 1 && <HistorySection blocks={blocks} current={block.block} />}
    </div>
  );
}

function StatusLabel({ m }: { m: MuscleStats }) {
  if (!m.status) return null;
  if (m.status === "im") return <span className="text-accent">✓ im Ziel</span>;
  return <span className="text-warning">{m.status === "unter" ? "↓ unter Ziel" : "↑ über Ziel"}</span>;
}

/** Sätze pro Woche je Muskel als Balken, Zielbereich grau hinterlegt */
function MuscleSection({ block }: { block: BlockAnalysis }) {
  const rows = block.muscles.filter((m) => m.target || m.total > 0);
  const scaleMax = Math.max(25, ...rows.map((m) => m.perWeek));
  const pct = (v: number) => `${(v / scaleMax) * 100}%`;
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-semibold">Sätze pro Woche</h2>
      <p className="mb-3 text-sm text-muted">Hauptmuskel zählt 1,0, Nebenmuskel 0,5. Grau ist der Zielbereich.</p>
      <ul className="space-y-3">
        {rows.map((m) => (
          <li key={m.muscle} title={`direkt ${number.format(m.direct)} · gesamt ${number.format(m.total)} Sätze`}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{m.muscle}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold">{number.format(m.perWeek)}</span>
                {m.target && <span className="text-muted"> / {m.target.min}–{m.target.max}</span>}
                {m.status && <span className="ml-2 text-xs"><StatusLabel m={m} /></span>}
              </span>
            </div>
            <div className="relative mt-1 h-2 rounded-full bg-background">
              {m.target && (
                <div
                  className="absolute inset-y-0 rounded-sm bg-band"
                  style={{ left: pct(m.target.min), width: pct(m.target.max - m.target.min) }}
                />
              )}
              <div
                className={`absolute inset-y-0 left-0 rounded-full ${
                  m.status === "im" ? "bg-accent" : m.status ? "bg-warning" : "bg-muted"
                }`}
                style={{ width: pct(m.perWeek) }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ExerciseSection({ exercises }: { exercises: ExerciseStats[] }) {
  const sorted = [...exercises].sort(
    (a, b) =>
      (muscleOrder.get(a.primaryMuscle) ?? 99) - (muscleOrder.get(b.primaryMuscle) ?? 99) ||
      a.name.localeCompare(b.name, "de"),
  );
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-semibold">Übungen</h2>
      <p className="mb-2 text-sm text-muted">Bestes Gewicht und Veränderung zum Block davor.</p>
      <ul className="divide-y divide-border">
        {sorted.map((e) => (
          <li key={e.exerciseId} className="py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 font-medium leading-snug">{e.name}</span>
              <span className="shrink-0 text-right tabular-nums">
                {e.bestWeight !== null ? <span className="font-semibold">{formatKg(e.bestWeight)} kg</span> : <span className="text-muted">–</span>}
                {e.weightDelta !== null && e.weightDelta !== 0 && (
                  <span className={`ml-1.5 text-sm ${e.weightDelta > 0 ? "text-accent" : "text-warning"}`}>
                    {e.weightDelta > 0 ? "+" : "−"}
                    {formatKg(Math.abs(e.weightDelta))}
                  </span>
                )}
                {e.weightDelta === 0 && <span className="ml-1.5 text-sm text-muted">±0</span>}
              </span>
            </div>
            <p className="text-sm text-muted">
              {e.primaryMuscle} · {e.sets} {e.sets === 1 ? "Satz" : "Sätze"}
              {e.volume !== null && ` · Volumen ${number.format(e.volume)} kg`}
              {e.bestSetVolume !== null && ` · bester Satz ${number.format(e.bestSetVolume)}`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sätze pro Woche je Muskel über alle Blöcke, wie das Excel-Blatt "Fortschritt" */
function HistorySection({ blocks, current }: { blocks: BlockAnalysis[]; current: number }) {
  const muscles = blocks[blocks.length - 1].muscles.filter((m) =>
    blocks.some((b) => (b.muscles.find((x) => x.muscle === m.muscle)?.total ?? 0) > 0),
  );
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-semibold">Verlauf</h2>
      <p className="mb-2 text-sm text-muted">Sätze pro Woche je Block. Abweichungen vom Ziel mit ↓ oder ↑.</p>
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-muted">
              <th className="py-1.5 pr-2 text-left font-medium">Muskel</th>
              {blocks.map((b) => (
                <th key={b.block} className={`px-1.5 py-1.5 text-right font-medium ${b.block === current ? "text-foreground" : ""}`}>
                  B{b.block}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {muscles.map((m) => (
              <tr key={m.muscle}>
                <td className="py-1.5 pr-2 whitespace-nowrap">{m.muscle}</td>
                {blocks.map((b) => {
                  const x = b.muscles.find((y) => y.muscle === m.muscle);
                  return (
                    <td
                      key={b.block}
                      className={`px-1.5 py-1.5 text-right whitespace-nowrap ${b.block === current ? "font-semibold" : ""} ${
                        x?.status && x.status !== "im" ? "text-warning" : ""
                      }`}
                    >
                      {x && x.total > 0 ? number.format(x.perWeek) : "–"}
                      {x?.status === "unter" && " ↓"}
                      {x?.status === "über" && " ↑"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const volumeFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

/** Gesamtvolumen (Gewicht × Wdh. aller Sätze) einer Übung je Block als Säulen */
function VolumeSection({
  blocks,
  current,
  onSelect,
}: {
  blocks: BlockAnalysis[];
  current: number;
  onSelect: (block: number) => void;
}) {
  // Alle Übungen, die in irgendeinem Block Volumen haben
  const options = useMemo(() => {
    const byId = new Map<number, ExerciseStats>();
    for (const b of blocks) for (const e of b.exercises) if (e.volume !== null && !byId.has(e.exerciseId)) byId.set(e.exerciseId, e);
    return [...byId.values()].sort(
      (a, b) =>
        (muscleOrder.get(a.primaryMuscle) ?? 99) - (muscleOrder.get(b.primaryMuscle) ?? 99) ||
        a.name.localeCompare(b.name, "de"),
    );
  }, [blocks]);

  // Voreinstellung: Übung mit dem meisten Volumen im neuesten Block
  const [exerciseId, setExerciseId] = useState<number | null>(() => {
    for (const b of [...blocks].reverse()) {
      const top = b.exercises.filter((e) => e.volume !== null).sort((x, y) => y.volume! - x.volume!)[0];
      if (top) return top.exerciseId;
    }
    return null;
  });

  if (options.length === 0 || exerciseId === null) return null;

  const points = blocks.map((b) => ({
    block: b.block,
    volume: b.exercises.find((e) => e.exerciseId === exerciseId)?.volume ?? null,
  }));
  const currentIndex = points.findIndex((p) => p.block === current);
  const cur = points[currentIndex];
  const prev = points.slice(0, currentIndex).reverse().find((p) => p.volume !== null);
  const change = cur?.volume != null && prev?.volume ? (cur.volume / prev.volume - 1) * 100 : null;

  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-semibold">Volumen pro Block</h2>
      <p className="mb-3 text-sm text-muted">Gewicht × Wiederholungen aller Sätze einer Übung im Block.</p>
      <select
        value={exerciseId}
        onChange={(e) => setExerciseId(Number(e.target.value))}
        aria-label="Übung"
        className="mb-3 h-10 w-full rounded-lg border border-border bg-background px-3"
      >
        {options.map((o) => (
          <option key={o.exerciseId} value={o.exerciseId}>
            {o.name}
          </option>
        ))}
      </select>

      <p className="mb-2 text-sm tabular-nums">
        <span className="text-muted">Block {current}: </span>
        {cur?.volume != null ? <span className="font-semibold">{volumeFormat.format(cur.volume)} kg</span> : <span className="text-muted">kein Volumen</span>}
        {change !== null && (
          <span className={`ml-1.5 ${change >= 0 ? "text-accent" : "text-warning"}`}>
            {change >= 0 ? "↑" : "↓"} {percentFormat.format(Math.abs(change))} % zu Block {prev!.block}
          </span>
        )}
      </p>

      <VolumeLine points={points} current={current} onSelect={onSelect} />
    </section>
  );
}

/** Runde Schrittweite für die y-Achse (1, 2, 2,5 oder 5 × 10^n) */
function niceStep(range: number, ticks: number) {
  const raw = range / Math.max(1, ticks);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

const CHART_HEIGHT = 200;
const MIN_COLUMN = 48;

/** Linie über die Blöcke; Lücken, wo ein Block kein Volumen hat. Tippen auf einen Block wählt ihn. */
function VolumeLine({
  points,
  current,
  onSelect,
}: {
  points: { block: number; volume: number | null }[];
  current: number;
  onSelect: (block: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = points.flatMap((p) => (p.volume !== null ? [p.volume] : []));
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  // Achse nicht ab 0, damit Veränderungen zwischen den Blöcken sichtbar sind
  const pad = max > min ? (max - min) * 0.2 : max * 0.1 || 1;
  const step = niceStep(max - min + 2 * pad, 4);
  const lo = Math.max(0, Math.floor((min - pad) / step) * step);
  const hi = Math.ceil((max + pad) / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(t);

  const left = 8 + 7 * Math.max(...ticks.map((t) => volumeFormat.format(t).length));
  const right = 8;
  const top = 28;
  const bottom = 28;
  const w = Math.max(width, left + right + points.length * MIN_COLUMN);
  const col = (w - left - right) / points.length;
  const plotH = CHART_HEIGHT - top - bottom;
  const x = (i: number) => left + (i + 0.5) * col;
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * plotH;

  // Pfad mit Lücken bei Blöcken ohne Volumen
  let d = "";
  let open = false;
  points.forEach((p, i) => {
    if (p.volume === null) {
      open = false;
      return;
    }
    d += `${open ? "L" : "M"}${x(i).toFixed(1)},${y(p.volume).toFixed(1)}`;
    open = true;
  });

  // Wert unter den Punkt, wenn er tiefer liegt als seine Nachbarn, damit die Linie ihn nicht kreuzt
  const labelBelow = (i: number) => {
    const v = points[i].volume!;
    const around = [points[i - 1]?.volume, points[i + 1]?.volume].filter((n): n is number => n != null);
    return around.length > 0 && around.every((n) => n > v) && y(v) + 24 < top + plotH;
  };

  const label = points
    .map((p) => `Block ${p.block}: ${p.volume !== null ? `${volumeFormat.format(p.volume)} kg` : "kein Volumen"}`)
    .join(", ");

  return (
    <div ref={ref} className="-mx-4 overflow-x-auto px-4">
      <svg width={w} height={CHART_HEIGHT} role="img" aria-label={`Volumen je Block. ${label}`} className="block select-none">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={w - right} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} />
            <text x={left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
              {volumeFormat.format(t)}
            </text>
          </g>
        ))}

        <path d={d} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => {
          const isCurrent = p.block === current;
          return (
            <g key={p.block}>
              {p.volume !== null && (
                <>
                  <circle
                    cx={x(i)}
                    cy={y(p.volume)}
                    r={isCurrent ? 6 : 4}
                    className={isCurrent ? "fill-accent stroke-surface" : "fill-surface stroke-accent"}
                    strokeWidth={2}
                  />
                  {isCurrent && (
                    <text
                      x={x(i)}
                      y={labelBelow(i) ? y(p.volume) + 20 : y(p.volume) - 12}
                      textAnchor="middle"
                      paintOrder="stroke"
                      strokeWidth={4}
                      strokeLinejoin="round"
                      className="fill-foreground stroke-surface text-xs font-semibold tabular-nums"
                    >
                      {volumeFormat.format(p.volume)}
                    </text>
                  )}
                </>
              )}
              <text
                x={x(i)}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
                className={`text-xs ${isCurrent ? "fill-foreground font-semibold" : "fill-muted"}`}
              >
                B{p.block}
              </text>
              {/* Große Trefferfläche je Block */}
              <rect
                x={left + i * col}
                y={0}
                width={col}
                height={CHART_HEIGHT}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => onSelect(p.block)}
              >
                <title>{p.volume !== null ? `Block ${p.block}: ${volumeFormat.format(p.volume)} kg` : `Block ${p.block}: kein Volumen`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
