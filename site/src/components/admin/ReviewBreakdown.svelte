<!-- This file is part of Jupiterp. See LICENSE at the repository root. -->
<script lang="ts">
  import type { RankedCount } from '../../lib/admin/ReviewStats';
  let { rows, label, limit }: { rows: RankedCount[]; label: string; limit?: number } = $props();
  let view = $state('bars');
  const colors = [
    '#ff6828',
    '#38bdf8',
    '#a78bfa',
    '#34d399',
    '#fbbf24',
    '#f472b6',
    '#22d3ee',
    '#fb923c',
    '#818cf8',
    '#94a3b8',
  ];
  const total = $derived(rows.reduce((sum, row) => sum + row.count, 0));
  const positive = $derived([...rows].filter((row) => row.count > 0).sort((a, b) => b.count - a.count));
  const slices = $derived(
    positive.length <= 10
      ? positive
      : [...positive.slice(0, 9), { name: 'Other', count: positive.slice(9).reduce((sum, row) => sum + row.count, 0) }]
  );
  const gradient = $derived.by(() => {
    let position = 0;
    return slices
      .map((row, index) => {
        const start = position;
        position += (row.count / total) * 100;
        return `${colors[index]} ${start}% ${position}%`;
      })
      .join(', ');
  });
  const bars = $derived(limit ? rows.slice(0, limit) : rows);
</script>

<div class="mb-4 flex justify-end gap-1" role="group" aria-label={`${label} chart type`}>
  {#each ['bars', 'pie'] as type (type)}
    <button
      type="button"
      aria-pressed={view === type}
      onclick={() => (view = type)}
      class="border-outline rounded-lg border px-3 py-1 text-sm font-semibold"
      class:bg-orange={view === type}
      class:text-bg-primary={view === type}
    >
      {type === 'bars' ? 'Bars' : 'Pie'}
    </button>
  {/each}
</div>
{#if !total}
  <p class="text-text-secondary text-sm">No reviews in this period.</p>
{:else if view === 'pie'}
  <div class="flex flex-wrap items-center justify-center gap-6">
    <div
      class="h-44 w-44 shrink-0 rounded-full"
      style:background={`conic-gradient(${gradient})`}
      role="img"
      aria-label={`${label}: ${total} reviews. Breakdown listed below.`}
    ></div>
    <ol class="min-w-0 flex-1 space-y-2 text-sm">
      {#each slices as row, index (row.name)}
        <li
          class="flex items-start justify-between gap-3"
          title={`${row.name}: ${row.count} reviews (${((row.count / total) * 100).toFixed(1)}%)`}
        >
          <span class="flex min-w-0 items-start gap-2">
            <span class="mt-1 h-3 w-3 shrink-0 rounded-sm" style:background={colors[index]}></span><span
              class="break-words"
            >
              {row.name}
            </span>
          </span>
          <span class="shrink-0 font-semibold">
            {row.count} <span class="text-text-secondary font-normal">({((row.count / total) * 100).toFixed(1)}%)</span>
          </span>
        </li>
      {/each}
    </ol>
  </div>
  {#if positive.length > 10}<p class="text-text-secondary mt-4 text-xs">
      Nine largest groups shown separately; remaining groups are included in Other. Zero-count groups appear in Bars.
    </p>{/if}
{:else}
  <div class="max-h-96 overflow-y-auto pr-2">
    <ol class="space-y-4">
      {#each bars as row (row.name)}
        <li>
          <div class="mb-1 flex justify-between gap-4 text-sm">
            <span>{row.name}</span><span class="font-bold">{row.count.toLocaleString()}</span>
          </div>
          <div class="bg-bg-secondary h-2 overflow-hidden rounded-full">
            <div
              class="bg-orange h-full rounded-full"
              style:width={`${(row.count / Math.max(1, ...rows.map((r) => r.count))) * 100}%`}
            ></div>
          </div>
        </li>
      {/each}
    </ol>
  </div>
{/if}
