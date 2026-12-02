<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

Icon "flowbite:image-outline" from Iconify (https://icon-sets.iconify.design/flowbite/), MIT licensed.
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
    d="m3 16l5-7l6 6.5m6.5 2.5L16 13l-4.286 6M14 10h.01M4 19h16a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1"
  />
</svg>
