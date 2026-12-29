<!-- 
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

-->
<script lang="ts">
  import { slide } from 'svelte/transition';
  import { AngleRightOutline, PlusOutline, ForwardOutline, TrashBinOutline, FileCopyOutline } from '#lib/icons';
  import {
    AddCustomEventStore,
    CurrentScheduleStore,
    NonselectedScheduleStore,
  } from '../../../stores/CoursePlannerStores';
  import { uniqueScheduleName } from '#lib/course-planner/ScheduleSelector';
  import type { StoredSchedule } from '../../../types';
  import PopupShare from './PopupShare.svelte';

  let dropdownOpen = $state(false);
  let sharePopUpOpen = $state(false);
  let containerElement: HTMLDivElement;
  let schedules = $derived([$CurrentScheduleStore, ...$NonselectedScheduleStore]);

  function rename(input: HTMLInputElement) {
    if (input.value === $CurrentScheduleStore.scheduleName) return;
    const name = uniqueScheduleName(input.value.trim() || 'New schedule', 'New ', $NonselectedScheduleStore);
    input.value = name;
    if (name !== $CurrentScheduleStore.scheduleName) {
      $CurrentScheduleStore = { ...$CurrentScheduleStore, scheduleName: name };
    }
  }

  function activate(schedule: StoredSchedule, others: StoredSchedule[]) {
    $NonselectedScheduleStore = others;
    $CurrentScheduleStore = schedule;
    dropdownOpen = false;
  }

  function switchSchedule(index: number) {
    if (index === 0) {
      dropdownOpen = false;
      return;
    }
    activate(
      schedules[index],
      schedules.filter((_, i) => i !== index)
    );
  }

  function createSchedule(source?: StoredSchedule) {
    const scheduleName = source
      ? uniqueScheduleName(source.scheduleName, 'Copy of ', schedules)
      : uniqueScheduleName('New schedule', 'New ', schedules);
    activate({ scheduleName, selections: source ? $state.snapshot(source.selections) : [] }, schedules);
  }

  function deleteSchedule(index: number) {
    if (schedules.length <= 1) return;
    if (!window.confirm(`Delete “${schedules[index].scheduleName}”? This cannot be undone.`)) return;

    if (index === 0) {
      const [next, ...others] = $NonselectedScheduleStore;
      $CurrentScheduleStore = next;
      $NonselectedScheduleStore = others;
    } else {
      $NonselectedScheduleStore = $NonselectedScheduleStore.filter((_, i) => i !== index - 1);
    }
  }
</script>

<svelte:window
  onmousedown={(event) => {
    if (dropdownOpen && !containerElement.contains(event.target as Node)) dropdownOpen = false;
  }}
  onkeydown={(event) => {
    if (event.key === 'Escape') dropdownOpen = false;
  }}
/>

<div bind:this={containerElement} class="flex w-full flex-col">
  <div class="flex w-full items-center pb-1 text-sm">
    <div class="hover:bg-hover flex min-w-0 grow items-center rounded-md pr-1">
      <button
        title={dropdownOpen ? 'Hide schedules' : 'Show schedules'}
        aria-expanded={dropdownOpen}
        class:rotate-90={dropdownOpen}
        class="p-1"
        onclick={() => (dropdownOpen = !dropdownOpen)}
      >
        <AngleRightOutline class="h-4 w-4" />
      </button>
      <input
        id="schedule-name-input"
        value={$CurrentScheduleStore.scheduleName}
        onblur={(event) => rename(event.currentTarget)}
        title="Schedule name"
        class="2xl:text-md bg-bg-primary outline-hidden min-w-0 grow rounded-sm border-none px-0.5 py-0 text-sm"
      />
    </div>
    <button
      class="hover:bg-hover rounded-md p-1.5"
      title="Add custom event"
      onclick={() => {
        dropdownOpen = false;
        AddCustomEventStore.set(true);
      }}
    >
      <PlusOutline class="h-4 w-4" />
    </button>
    <button
      class="hover:bg-hover rounded-md p-1.5"
      title="Export schedule"
      onclick={() => {
        dropdownOpen = false;
        sharePopUpOpen = true;
      }}
    >
      <ForwardOutline class="h-4 w-4" />
    </button>
  </div>
  {#if dropdownOpen}
    <div class="border-outline w-full border-t pt-1 text-sm" in:slide out:slide>
      {#each schedules as schedule, index (index)}
        <div class="flex w-full items-center rounded-md" class:bg-outline={index === 0}>
          <button
            class="hover:bg-hover min-w-0 flex-1 truncate rounded-md py-1 pl-6 text-left"
            class:font-semibold={index === 0}
            aria-current={index === 0 ? 'true' : undefined}
            title={index === 0 ? 'Current schedule' : 'Switch to ' + schedule.scheduleName}
            onclick={() => switchSchedule(index)}
          >
            {schedule.scheduleName}
          </button>
          <button
            class="hover:bg-hover rounded-md p-1.5"
            title={'Duplicate ' + schedule.scheduleName}
            onclick={() => createSchedule(schedule)}
          >
            <FileCopyOutline class="h-4 w-4" />
          </button>
          <button
            class="enabled:hover:bg-hover rounded-md p-1.5 disabled:cursor-not-allowed disabled:opacity-40"
            title={schedules.length === 1 ? 'Keep at least one schedule' : 'Delete ' + schedule.scheduleName}
            disabled={schedules.length === 1}
            onclick={() => deleteSchedule(index)}
          >
            <TrashBinOutline class="h-4 w-4" />
          </button>
        </div>
      {/each}
    </div>
  {/if}
  <div class="border-outline border-t py-1 text-sm">
    <button
      class="hover:bg-hover flex w-full items-center gap-1 rounded-md p-1 text-left"
      onclick={() => createSchedule()}
    >
      <PlusOutline class="h-4 w-4" /> Create new schedule
    </button>
  </div>
  {#if sharePopUpOpen}
    <PopupShare onCloseExport={() => (sharePopUpOpen = false)} />
  {/if}
</div>
