/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 *
 * @fileoverview Svelte action that closes the course info pane when the user
 * clicks anywhere off it or presses Escape.
 */

/**
 * Whether an event happened off the pane. Schedule blocks do not count: they
 * open, switch and toggle the pane themselves, and closing it here first
 * would turn "click another class" into "close, then reopen".
 */
function isOutside(pane: HTMLElement, target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return true;
  }
  return !pane.contains(target) && target.closest('[data-course-info-key]') === null;
}

/**
 * @param pane The course info pane's element
 * @param close Called when the pane should close
 */
export function dismissCourseInfo(pane: HTMLElement, close: () => void) {
  let onClose = close;

  // A drag that starts in the pane and ends outside it (selecting text) is
  // reported as a click on their common ancestor, so where the press began
  // has to be remembered separately.
  let pressStartedOutside = false;

  const handlePointerDown = (event: PointerEvent) => {
    pressStartedOutside = isOutside(pane, event.target);
  };

  const handleClick = (event: MouseEvent) => {
    if (pressStartedOutside && isOutside(pane, event.target)) {
      onClose();
    }
  };

  const handleKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      onClose();
    }
  };

  document.addEventListener('pointerdown', handlePointerDown);
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);

  return {
    update(nextClose: () => void) {
      onClose = nextClose;
    },
    destroy() {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeydown);
    },
  };
}
