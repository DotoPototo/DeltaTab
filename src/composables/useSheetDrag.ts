import { computed, ref, type Ref } from 'vue';

const DRAG_THRESHOLD = 4;
const FLICK_VELOCITY = 0.5; // px per ms
const FLICK_WINDOW = 100; // ms: a pause longer than this before release is no flick

// Drags a sheet that slides down from the top by its handle, which stays on screen when it's closed.
export const useSheetDrag = (sheet: Readonly<Ref<HTMLElement | null>>, open: Ref<boolean>, onDragEnd: () => void) => {
  const dragY = ref<number | null>(null);
  const pressed = ref(false);
  const dragStyle = computed(() => (dragY.value === null ? undefined : { transform: `translateY(${dragY.value}px)` }));
  let suppressClick = false;

  // The click that ends a drag has already been handled by the drag itself.
  const isDragClick = () => {
    const was = suppressClick;
    suppressClick = false;
    return was;
  };

  const startDrag = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    const handle = event.currentTarget as HTMLElement;
    const closedY = -((sheet.value?.offsetHeight ?? window.innerHeight) - handle.offsetHeight);
    const startY = event.clientY;
    const base = open.value ? 0 : closedY;
    let last = { y: startY, t: event.timeStamp };
    let velocity = 0;
    let moved = false;
    handle.setPointerCapture(event.pointerId);
    pressed.value = true;

    const move = (e: PointerEvent) => {
      if (Math.abs(e.clientY - startY) > DRAG_THRESHOLD) moved = true;
      if (!moved) return;
      dragY.value = Math.min(0, Math.max(closedY, base + e.clientY - startY));
      velocity = (e.clientY - last.y) / Math.max(1, e.timeStamp - last.t);
      last = { y: e.clientY, t: e.timeStamp };
    };
    const end = (e: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      pressed.value = false;
      if (!moved) return;
      // Only the click this release fires; a drag released off the handle fires none.
      suppressClick = true;
      setTimeout(() => (suppressClick = false));
      const progress = 1 - (dragY.value ?? base) / closedY;
      let shouldOpen = progress > 0.5;
      if (Math.abs(velocity) > FLICK_VELOCITY && e.timeStamp - last.t < FLICK_WINDOW) shouldOpen = velocity > 0;
      open.value = shouldOpen;
      // Releasing the inline transform lets the CSS transition carry on from where the finger left off.
      dragY.value = null;
      onDragEnd();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  return { dragY, dragStyle, pressed, startDrag, isDragClick };
};
