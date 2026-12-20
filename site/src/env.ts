/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 *
 * @fileoverview Defines the environment variables used in the project.
 */
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  PUBLIC_JUPITERP_API: {
    public: true,
    schema: (value) => value,
  },
  PUBLIC_TURNSTILE_SITE_KEY: {
    public: true,
    schema: (value) => value,
  },
});
