<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

-->
<script lang="ts">
  import { tick } from 'svelte';
  import { endMinutes, parseTime, toMinutes, toTime } from './eventTime';

  interface Props {
    label: string;
    value: string;
    start?: string;
    onTimeInput: (value: string) => void;
  }

  let { label, value, start = '', onTimeInput }: Props = $props();
  const id = $props.id();
  let input: HTMLInputElement;
  let list = $state<HTMLDivElement>();
  let draft = $state<string | null>(null);
  let open = $state(false);
  let active = $state(-1);
  let navigated = false;
  let first = $derived(start ? toMinutes(start) + 15 : 0);
  let options = $derived(Array.from({ length: start ? 95 : 96 }, (_, i) => first + i * 15));

  $effect(() => {
    if (value && !open) draft = null;
  });

  function display(minutes: number) {
    const hour = Math.floor(minutes / 60) % 24;
    return `${hour % 12 || 12}:${toTime(minutes).slice(3)} ${hour < 12 ? 'AM' : 'PM'}`;
  }

  function duration(minutes: number) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean).join(' ');
  }

  async function highlight(index: number) {
    active = Math.min(options.length - 1, Math.max(0, index));
    await tick();
    const row = list?.children[active] as HTMLElement | undefined;
    if (list && row) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
  }

  function show(text: string) {
    open = true;
    navigated = false;
    const time = parseTime(text);
    const target = time ? endMinutes(start, time) : start ? first + 45 : 540;
    highlight(Math.round((target - first) / 15));
  }

  function commit() {
    open = false;
    if (draft === null) return;
    const time = parseTime(draft);
    if (time || !draft.trim()) draft = null;
    onTimeInput(time);
  }

  function choose(minutes: number) {
    draft = display(minutes);
    input.blur();
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) show(input.value);
      else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
      navigated = true;
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open && active >= 0 && navigated) choose(options[active]);
      else input.blur();
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation();
      draft = null;
      input.blur();
    }
  }
</script>

<div class="relative min-w-0 flex-1">
  <label class="mb-0.5 block text-sm" for={id}>{label}<span class="text-orange">*</span></label>
  {#if start && value && value < start && !open}
    <span class="text-text-secondary pointer-events-none absolute bottom-1.5 right-2 text-xs">(+1 day)</span>
  {/if}
  <input
    bind:this={input}
    {id}
    role="combobox"
    aria-expanded={open}
    aria-controls={id + '-times'}
    aria-autocomplete="list"
    aria-activedescendant={open && active >= 0 ? id + '-' + active : undefined}
    aria-invalid={!open && draft !== null}
    autocomplete="off"
    placeholder="12:30 PM"
    value={draft ?? (value ? display(toMinutes(value)) : '')}
    onfocus={() => {
      input.select();
      show(input.value);
    }}
    oninput={() => {
      draft = input.value;
      show(draft);
    }}
    onkeydown={handleKey}
    onblur={commit}
    class="border-outline w-full rounded-lg border bg-transparent px-2 py-1 text-sm"
  />
  {#if open}
    <div
      bind:this={list}
      id={id + '-times'}
      class:min-w-60={!!start}
      role="listbox"
      aria-label={label + ' time'}
      class="bg-bg-primary border-outline absolute right-0 z-10 mt-1 max-h-40 w-full overflow-y-auto overscroll-contain rounded-lg border text-sm shadow-lg"
    >
      {#each options as minutes, i (minutes)}
        <button
          type="button"
          role="option"
          id={id + '-' + i}
          tabindex="-1"
          aria-selected={i === active}
          class="hover:bg-hover aria-selected:bg-outline flex h-8 w-full items-center justify-between px-2"
          onmousedown={(event) => event.preventDefault()}
          onclick={() => choose(minutes)}
        >
          <span>{display(minutes)}{minutes >= 1440 ? ' (+1 day)' : ''}</span>
          {#if start}
            <span class="text-text-secondary text-xs">{duration(minutes - toMinutes(start))}</span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
