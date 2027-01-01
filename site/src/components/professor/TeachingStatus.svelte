<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
-->
<script lang="ts">
  import { TERM_NAME } from '#lib/term';

  let { current }: { current: boolean } = $props();
</script>

<span
  class="block text-sm"
  class:text-success={current}
  class:font-semibold={current}
  class:text-text-secondary={!current}
>
  {current ? `Teaching in ${TERM_NAME}` : 'Previously taught'}
</span>
