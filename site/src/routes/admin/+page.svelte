<!-- This file is part of Jupiterp. See LICENSE at the repository root. -->

<script lang="ts">
  import { resolve } from '$app/paths';
</script>

<svelte:head>
  <title>Admin | Jupiterp</title>
</svelte:head>

<main aria-label="Admin" class="custom-scrollbar fixed inset-x-0 bottom-0 top-12 overflow-y-auto">
  <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-10 sm:px-6 md:grid-cols-2">
    <section
      class="border-outline bg-bg-primary flex min-h-40 flex-wrap items-center justify-between gap-6 rounded-2xl border p-8"
    >
      <h1 class="text-xl font-bold">Review management</h1>
      <a
        href={resolve('/admin/reviews')}
        aria-label="Go to review management"
        class="bg-orange text-bg-primary hover:bg-light-orange focus-visible:outline-orange rounded-lg px-5 py-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        Go there →
      </a>
    </section>
    <section
      class="border-outline bg-bg-primary flex min-h-40 flex-wrap items-center justify-between gap-6 rounded-2xl border p-8"
    >
      <h2 class="text-xl font-bold">Professor management</h2>
      <a
        href={resolve('/admin/professors')}
        aria-label="Go to professor management"
        class="bg-orange text-bg-primary hover:bg-light-orange focus-visible:outline-orange rounded-lg px-5 py-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        Go there →
      </a>
    </section>
  </div>
</main>
