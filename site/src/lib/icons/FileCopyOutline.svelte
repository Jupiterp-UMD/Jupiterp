<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

Icon "flowbite:file-copy-outline" from Iconify (https://icon-sets.iconify.design/flowbite/), MIT licensed.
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
    stroke-linejoin="round"
    stroke-width="2"
    d="M9 8v3a1 1 0 0 1-1 1H5m11 4h2a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-7a1 1 0 0 0-1 1v1m4 3v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7.13a1 1 0 0 1 .24-.65L7.7 8.35A1 1 0 0 1 8.46 8H13a1 1 0 0 1 1 1Z"
  />
</svg>
