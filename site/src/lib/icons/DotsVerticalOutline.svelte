<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

Icon "flowbite:dots-vertical-outline" from Iconify (https://icon-sets.iconify.design/flowbite/), MIT licensed.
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
  <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3" d="M12 6h.01M12 12h.01M12 18h.01" />
</svg>
