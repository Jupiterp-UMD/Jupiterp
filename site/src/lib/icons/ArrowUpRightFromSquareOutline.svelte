<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

Icon "flowbite:arrow-up-right-from-square-outline" from Iconify (https://icon-sets.iconify.design/flowbite/), MIT licensed.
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
    d="M18 14v4.833A1.166 1.166 0 0 1 16.833 20H5.167A1.167 1.167 0 0 1 4 18.833V7.167A1.166 1.166 0 0 1 5.167 6h4.618m4.447-2H20v5.768m-7.889 2.121l7.778-7.778"
  />
</svg>
