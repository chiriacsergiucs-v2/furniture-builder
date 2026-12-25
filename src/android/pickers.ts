import { useAway } from './away';

/** Clicks this module makes itself: they go to Android. */
const passed = new WeakSet<HTMLInputElement>();

/** Open Android's camera or its picker for a picture field, with the attributes Android understands. */
export function openPicker(input: HTMLInputElement, camera: boolean): void {
  const { accept } = input;
  input.accept = 'image/*';
  if (camera) input.setAttribute('capture', 'environment');
  passed.add(input);
  input.click();
  // Android has read them by now.
  passed.delete(input);
  input.accept = accept;
  input.removeAttribute('capture');
}

/** File fields: a picture may come from the camera, and no file the app can read is greyed out. */
export function startPickers(): void {
  document.addEventListener(
    'click',
    (e) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'file' || passed.has(input)) return;
      if (/^image\//.test(input.accept)) {
        e.preventDefault();
        useAway.setState({ picture: input });
        return;
      }
      // Files the phone has no type for (.glb, .csv from a chat) would be greyed out: for this click anything may be
      // chosen, and the app checks what it is given.
      const { accept } = input;
      input.accept = '';
      setTimeout(() => (input.accept = accept));
    },
    true,
  );
}
