<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

Icon "flowbite:trash-bin-outline" from Iconify (https://icon-sets.iconify.design/flowbite/), MIT licensed.
-->
<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';

  // Defaults to 1.25rem; a size class like `h-4 w-4` overrides the attributes.
  let { class: className = '', ...restProps }: SVGAttributes<SVGSVGElement> = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width="1.25rem"
  height="1.25rem"
  viewBox="0 0 24 24"
  aria-hidden="true"
  {...restProps}
  class="shrink-0 {className}"
>
  <path
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    stroke-width="2"
    d="M5 7h14m-9 3v8m4-8v8M10 3h4a1 1 0 0 1 1 1v3H9V4a1 1 0 0 1 1-1M6 7h12v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"
  />
</svg>
