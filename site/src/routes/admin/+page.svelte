<!-- This file is part of Jupiterp. See LICENSE at the repository root. -->

<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { client } from '../../lib/client';
  import ReviewDashboard from '../../components/admin/ReviewDashboard.svelte';

  const STORAGE_KEY = 'jupiterp-moderation-key';
  let adminKey = $state('');
  let remember = $state(true);
  let authed = $state(false);
  let checking = $state(false);
  let errorMessage = $state('');

  onMount(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      adminKey = saved;
      void unlock();
    }
  });

  async function unlock() {
    if (checking || !adminKey.trim()) return;
    checking = true;
    errorMessage = '';
    authed = false;
    try {
      const response = await fetch(`${client.dbUrl}/v1/admin/reviews?status=pending,escalated&limit=1`, {
        headers: { Authorization: `Bearer ${adminKey.trim()}` },
        cache: 'no-store',
      });
      if (response.status === 401 || response.status === 403) {
        sessionStorage.removeItem(STORAGE_KEY);
        errorMessage = 'That key was not accepted.';
        return;
      }
      if (!response.ok) throw new Error('Admin access could not be verified.');
      if (remember) sessionStorage.setItem(STORAGE_KEY, adminKey.trim());
      else sessionStorage.removeItem(STORAGE_KEY);
      authed = true;
    } catch {
      errorMessage = 'Could not verify access. Please try again.';
    } finally {
      checking = false;
    }
  }
</script>

<svelte:head>
  <title>Admin | Jupiterp</title>
</svelte:head>

<main aria-label="Admin" class="custom-scrollbar fixed inset-x-0 bottom-0 top-12 overflow-y-auto">
  {#if !authed}
    <div class="mx-auto w-full max-w-md px-4 py-10">
      <h1 class="mb-5 text-2xl font-bold">Admin access</h1>
      <form
        class="border-outline flex flex-col gap-4 rounded-3xl border p-6"
        onsubmit={(event) => {
          event.preventDefault();
          void unlock();
        }}
      >
        <label class="flex flex-col gap-2">
          <span class="font-semibold">Moderator key</span>
          <input
            type="password"
            bind:value={adminKey}
            autocomplete="off"
            required
            disabled={checking}
            class="border-outline bg-bg-primary rounded-xl border-2 px-3 py-2"
          />
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" bind:checked={remember} class="accent-orange" />
          Keep it for this tab
        </label>
        {#if errorMessage}<p class="text-danger text-sm" role="alert">{errorMessage}</p>{/if}
        <button
          type="submit"
          disabled={checking || !adminKey.trim()}
          class="bg-orange text-bg-primary rounded-xl px-5 py-3 font-bold disabled:opacity-50"
        >
          {checking ? 'Checking…' : 'Open admin'}
        </button>
      </form>
    </div>
  {:else}
    <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-10 sm:px-6 md:grid-cols-2">
      <section
        class="border-outline bg-bg-primary flex min-h-40 flex-wrap items-center justify-between gap-6 rounded-[2rem] border p-8"
      >
        <h1 class="text-xl font-bold">Review management</h1>
        <a
          href={resolve('/admin/reviews')}
          aria-label="Go to review management"
          class="bg-orange text-bg-primary hover:bg-light-orange focus-visible:outline-orange rounded-xl px-5 py-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Go there →
        </a>
      </section>
      <section
        class="border-outline bg-bg-primary flex min-h-40 flex-wrap items-center justify-between gap-6 rounded-[2rem] border p-8"
      >
        <h2 class="text-xl font-bold">Professor management</h2>
        <a
          href={resolve('/admin/professors')}
          aria-label="Go to professor management"
          class="bg-orange text-bg-primary hover:bg-light-orange focus-visible:outline-orange rounded-xl px-5 py-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Go there →
        </a>
      </section>
    </div>
    <ReviewDashboard
      {adminKey}
      onUnauthorized={(message) => {
        authed = false;
        sessionStorage.removeItem(STORAGE_KEY);
        errorMessage = message;
      }}
    />
  {/if}
</main>
